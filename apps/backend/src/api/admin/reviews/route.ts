import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import { ReviewStatus } from "../../../modules/product-review/models/review"
import type ProductReviewModuleService from "../../../modules/product-review/service"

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
