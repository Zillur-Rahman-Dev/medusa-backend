import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  checkReviewRateLimit,
  extractClientIp,
  recordReviewSubmission,
} from "../../../../../lib/review-rate-limit"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import { ReviewStatus } from "../../../../../modules/product-review/models/review"
import type ProductReviewModuleService from "../../../../../modules/product-review/service"
import createReviewWorkflow from "../../../../../workflows/create-review"

const listReviewsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  rating: z.coerce.number().int().min(1).max(5).optional(),
})

const createReviewBodySchema = z.object({
  customer_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  customer_email: z
    .string()
    .trim()
    .email("Please provide a valid email address")
    .optional()
    .or(z.literal("")),
  rating: z.coerce.number().int().min(1, "Rating must be between 1 and 5").max(5),
  title: z.string().trim().max(150).optional().or(z.literal("")),
  comment: z.string().trim().min(3, "Review must be at least 3 characters").max(2000),
  images: z
    .array(
      z
        .string()
        .trim()
        .url("Each image must be a valid URL")
        .refine(
          (url) => url.startsWith("https://") || url.startsWith("http://"),
          "Image URL must use http or https"
        )
    )
    .max(3, "You can attach up to 3 images")
    .optional(),
  website: z.string().optional(), // Honeypot field for bot filtering
})

function sanitizePublicReview(review: any) {
  const { customer_email: _email, ...publicFields } = review
  return publicFields
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id: productId } = req.params

  const parsedQuery = listReviewsQuerySchema.safeParse(req.query)
  if (!parsedQuery.success) {
    res.status(400).json({
      message: "Invalid query parameters",
      errors: parsedQuery.error.flatten().fieldErrors,
    })
    return
  }

  const { limit, offset, rating } = parsedQuery.data
  const reviewService = req.scope.resolve<ProductReviewModuleService>(
    PRODUCT_REVIEW_MODULE
  )

  const filters: Record<string, any> = {
    product_id: productId,
    status: ReviewStatus.APPROVED,
  }
  if (rating !== undefined) {
    filters.rating = rating
  }

  const [[reviews, count], stats] = await Promise.all([
    reviewService.listAndCountReviews(filters, {
      take: limit,
      skip: offset,
      order: { created_at: "DESC" },
    }),
    reviewService.getProductReviewStats(productId),
  ])

  res.json({
    reviews: reviews.map(sanitizePublicReview),
    count,
    limit,
    offset,
    stats,
  })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id: productId } = req.params

  const parsedBody = createReviewBodySchema.safeParse(req.body)
  if (!parsedBody.success) {
    res.status(400).json({
      message: "Invalid review submission",
      errors: parsedBody.error.flatten().fieldErrors,
    })
    return
  }

  const data = parsedBody.data

  // Silently discard automated bot submissions that fill the hidden honeypot field
  if (data.website && data.website.trim().length > 0) {
    res.status(201).json({
      review: null,
      message: "Thank you! Your review has been submitted for approval.",
    })
    return
  }

  const clientIp = extractClientIp(req)
  const rateCheck = checkReviewRateLimit(clientIp, productId)
  if (!rateCheck.allowed) {
    if (rateCheck.retryAfterSeconds) {
      res.setHeader("Retry-After", String(rateCheck.retryAfterSeconds))
    }
    res.status(429).json({
      message:
        rateCheck.reason ||
        "Too many review submissions. Please try again later.",
    })
    return
  }

  const authContext = (req as any).auth_context
  const customerId =
    authContext?.actor_type === "customer" && authContext?.actor_id
      ? String(authContext.actor_id)
      : null

  try {
    const { result } = await createReviewWorkflow(req.scope).run({
      input: {
        product_id: productId,
        customer_id: customerId,
        customer_name: data.customer_name,
        customer_email: data.customer_email ? data.customer_email : null,
        rating: data.rating,
        title: data.title ? data.title : null,
        comment: data.comment,
        images: data.images ?? null,
      },
    })

    recordReviewSubmission(clientIp, productId)

    res.status(201).json({
      review: sanitizePublicReview(result),
      message: "Thank you! Your review has been submitted and is awaiting approval.",
    })
  } catch (err: any) {
    if (err instanceof MedusaError) {
      if (err.type === MedusaError.Types.NOT_FOUND) {
        res.status(404).json({ message: err.message })
        return
      }
      if (err.type === MedusaError.Types.DUPLICATE_ERROR) {
        res.status(409).json({ message: err.message })
        return
      }
    }
    throw err
  }
}
