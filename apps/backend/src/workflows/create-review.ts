import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import {
  ReviewStatus,
  type ReviewStatusType,
} from "../modules/product-review/models/review"
import type ProductReviewModuleService from "../modules/product-review/service"

export interface CreateReviewWorkflowInput {
  product_id: string
  customer_id?: string | null
  customer_name: string
  customer_email?: string | null
  rating: number
  title?: string | null
  comment: string
  images?: string[] | null
  is_admin_creation?: boolean
  status?: ReviewStatusType
  is_verified_purchase?: boolean
}

const verifyProductAndPurchaseStep = createStep(
  "verify-product-and-purchase",
  async (
    input: {
      product_id: string
      customer_id?: string | null
      customer_email?: string | null
      is_admin_creation?: boolean
      is_verified_purchase?: boolean
    },
    { container }
  ) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { id: input.product_id },
    })

    if (!products || products.length === 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product with id "${input.product_id}" was not found`
      )
    }

    const reviewService = container.resolve<ProductReviewModuleService>(
      PRODUCT_REVIEW_MODULE
    )
    const normalizedEmail = input.customer_email
      ? input.customer_email.trim().toLowerCase()
      : null

    const activeStatuses = new Set<string>([
      ReviewStatus.PENDING,
      ReviewStatus.APPROVED,
    ])

    if (!input.is_admin_creation) {
      if (input.customer_id) {
        const existingByCustomer = await reviewService.listReviews({
          product_id: input.product_id,
          customer_id: input.customer_id,
        })
        if (existingByCustomer.some((r) => activeStatuses.has(r.status))) {
          throw new MedusaError(
            MedusaError.Types.DUPLICATE_ERROR,
            "You have already submitted a review for this product."
          )
        }
      } else if (normalizedEmail) {
        const existingByEmail = await reviewService.listReviews({
          product_id: input.product_id,
          customer_email: normalizedEmail,
        })
        if (existingByEmail.some((r) => activeStatuses.has(r.status))) {
          throw new MedusaError(
            MedusaError.Types.DUPLICATE_ERROR,
            "A review with this email has already been submitted for this product."
          )
        }
      }
    }

    let isVerifiedPurchase = Boolean(
      input.is_admin_creation && input.is_verified_purchase
    )

    if (!isVerifiedPurchase && (input.customer_id || normalizedEmail)) {
      try {
        const orderFilters: Record<string, any> = {}
        if (input.customer_id) {
          orderFilters.customer_id = input.customer_id
        } else if (normalizedEmail) {
          orderFilters.email = normalizedEmail
        }

        const { data: orders } = await query.graph({
          entity: "order",
          fields: ["id", "status", "items.product_id"],
          filters: orderFilters,
        })

        isVerifiedPurchase = (orders || []).some(
          (order: any) =>
            order.status !== "canceled" &&
            Array.isArray(order.items) &&
            order.items.some((item: any) => item?.product_id === input.product_id)
        )
      } catch {
        // Non-critical lookup: never block review submission if order check fails
        isVerifiedPurchase = false
      }
    }

    return new StepResponse({ isVerifiedPurchase })
  }
)

const createReviewStep = createStep(
  "create-review",
  async (
    input: CreateReviewWorkflowInput & { is_verified_purchase: boolean },
    { container }
  ) => {
    const reviewService = container.resolve<ProductReviewModuleService>(
      PRODUCT_REVIEW_MODULE
    )

    const normalizedEmail = input.customer_email
      ? input.customer_email.trim().toLowerCase()
      : null

    const review = await reviewService.createReviews({
      product_id: input.product_id,
      customer_id: input.customer_id ?? null,
      customer_name: input.customer_name,
      customer_email: normalizedEmail,
      rating: input.rating,
      title: input.title ?? null,
      comment: input.comment,
      images:
        input.images && input.images.length > 0
          ? (input.images as unknown as Record<string, unknown>)
          : null,
      is_verified_purchase: input.is_verified_purchase,
      status:
        input.is_admin_creation && input.status
          ? input.status
          : ReviewStatus.PENDING,
    })

    return new StepResponse(review, review.id)
  },
  async (reviewId, { container }) => {
    if (!reviewId) return
    const reviewService = container.resolve<ProductReviewModuleService>(
      PRODUCT_REVIEW_MODULE
    )
    await reviewService.deleteReviews(reviewId)
  }
)

export const createReviewWorkflow = createWorkflow(
  "create-review",
  (input: CreateReviewWorkflowInput) => {
    const verification = verifyProductAndPurchaseStep({
      product_id: input.product_id,
      customer_id: input.customer_id,
      customer_email: input.customer_email,
      is_admin_creation: input.is_admin_creation,
      is_verified_purchase: input.is_verified_purchase,
    })

    const reviewPayload = transform(
      { input, verification },
      (data) => ({
        product_id: data.input.product_id,
        customer_id: data.input.customer_id,
        customer_name: data.input.customer_name,
        customer_email: data.input.customer_email,
        rating: data.input.rating,
        title: data.input.title,
        comment: data.input.comment,
        images: data.input.images,
        is_admin_creation: data.input.is_admin_creation,
        status: data.input.status,
        is_verified_purchase: data.verification.isVerifiedPurchase,
      })
    )

    const review = createReviewStep(reviewPayload)

    return new WorkflowResponse(review)
  }
)

export default createReviewWorkflow
