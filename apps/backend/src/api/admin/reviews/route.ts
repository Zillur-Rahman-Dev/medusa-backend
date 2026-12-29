import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { triggerStorefrontRevalidation } from "../../../lib/revalidate-storefront"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import { ReviewStatus } from "../../../modules/product-review/models/review"
import type ProductReviewModuleService from "../../../modules/product-review/service"
import createReviewWorkflow from "../../../workflows/create-review"

const adminListReviewsQuerySchema = z.object({
  status: z
    .enum([ReviewStatus.PENDING, ReviewStatus.APPROVED, ReviewStatus.REJECTED])
    .optional(),
  product_id: z.string().trim().min(1).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const parsed = adminListReviewsQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({
      message: "Invalid query parameters",
      errors: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { status, product_id, rating, limit, offset } = parsed.data
  const reviewService = req.scope.resolve<ProductReviewModuleService>(
    PRODUCT_REVIEW_MODULE
  )
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const filters: Record<string, any> = {}
  if (status) filters.status = status
  if (product_id) filters.product_id = product_id
  if (rating !== undefined) filters.rating = rating

  const baseFilter = product_id ? { product_id } : {}

  const [
    [reviews, count],
    [, allCount],
    [, pendingCount],
    [, approvedCount],
    [, rejectedCount],
  ] = await Promise.all([
    reviewService.listAndCountReviews(filters, {
      take: limit,
      skip: offset,
      order: { created_at: "DESC" },
    }),
    reviewService.listAndCountReviews(baseFilter, { take: 0 }),
    reviewService.listAndCountReviews(
      { ...baseFilter, status: ReviewStatus.PENDING },
      { take: 0 }
    ),
    reviewService.listAndCountReviews(
      { ...baseFilter, status: ReviewStatus.APPROVED },
      { take: 0 }
    ),
    reviewService.listAndCountReviews(
      { ...baseFilter, status: ReviewStatus.REJECTED },
      { take: 0 }
    ),
  ])

  const productIds = Array.from(
    new Set(reviews.map((r) => r.product_id).filter(Boolean))
  )

  const productMap = new Map<string, any>()
  if (productIds.length > 0) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail"],
      filters: { id: productIds },
    })
    for (const product of products || []) {
      productMap.set(product.id, product)
    }
  }

  const enrichedReviews = reviews.map((review) => ({
    ...review,
    product: productMap.get(review.product_id) ?? null,
  }))

  res.json({
    reviews: enrichedReviews,
    count,
    limit,
    offset,
    status_counts: {
      all: allCount,
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
    },
  })
}

const adminCreateReviewBodySchema = z.object({
  product_id: z.string().trim().min(1, "Product is required"),
  customer_name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters")
    .max(100),
  customer_email: z
    .string()
    .trim()
    .email("Please provide a valid email address")
    .optional()
    .or(z.literal("")),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(150).optional().or(z.literal("")),
  comment: z
    .string()
    .trim()
    .min(3, "Comment must be at least 3 characters")
    .max(2000),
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
  is_verified_purchase: z.boolean().optional().default(false),
  status: z
    .enum([ReviewStatus.PENDING, ReviewStatus.APPROVED, ReviewStatus.REJECTED])
    .optional()
    .default(ReviewStatus.APPROVED),
})

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = adminCreateReviewBodySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      message: "Invalid review payload",
      errors: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const data = parsed.data
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "thumbnail"],
    filters: { id: data.product_id },
  })

  if (!products || products.length === 0) {
    res.status(404).json({
      message: `Product with id "${data.product_id}" was not found`,
    })
    return
  }

  try {
    const { result: review } = await createReviewWorkflow(req.scope).run({
      input: {
        product_id: data.product_id,
        customer_id: null,
        customer_name: data.customer_name,
        customer_email: data.customer_email || null,
        rating: data.rating,
        title: data.title || null,
        comment: data.comment,
        images: data.images ?? null,
        is_admin_creation: true,
        is_verified_purchase: Boolean(data.is_verified_purchase),
        status: data.status,
      },
    })

    if (review.status === ReviewStatus.APPROVED) {
      await triggerStorefrontRevalidation(
        {
          event: "product.updated",
          data: {
            id: data.product_id,
            review_id: review.id,
          },
        },
        logger
      )
    }

    res.status(201).json({
      review: {
        ...review,
        product: products[0],
      },
    })
  } catch (err: any) {
    if (err instanceof MedusaError && err.type === MedusaError.Types.NOT_FOUND) {
      res.status(404).json({ message: err.message })
      return
    }
    throw err
  }
}
