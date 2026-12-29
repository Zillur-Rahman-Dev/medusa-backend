import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { triggerStorefrontRevalidation } from "../lib/revalidate-storefront"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import type { ReviewStatusType } from "../modules/product-review/models/review"
import type ProductReviewModuleService from "../modules/product-review/service"

export interface UpdateReviewStatusInput {
  id: string
  status: ReviewStatusType
}

const updateReviewStatusStep = createStep(
  "update-review-status",
  async (input: UpdateReviewStatusInput, { container }) => {
    const reviewService = container.resolve<ProductReviewModuleService>(
      PRODUCT_REVIEW_MODULE
    )

    const existing = await reviewService
      .retrieveReview(input.id)
      .catch(() => null)

    if (!existing) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Review with id "${input.id}" was not found`
      )
    }

    const updated = await reviewService.updateReviews({
      id: input.id,
      status: input.status,
    })

    return new StepResponse(updated, {
      id: input.id,
      previousStatus: existing.status,
    })
  },
  async (compensationData, { container }) => {
    if (!compensationData) return
    const reviewService = container.resolve<ProductReviewModuleService>(
      PRODUCT_REVIEW_MODULE
    )
    await reviewService.updateReviews({
      id: compensationData.id,
      status: compensationData.previousStatus,
    })
  }
)

const revalidateProductReviewsStep = createStep(
  "revalidate-product-reviews",
  async (input: { product_id: string; review_id: string }, { container }) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    await triggerStorefrontRevalidation(
      {
        event: "product.updated",
        data: {
          id: input.product_id,
          review_id: input.review_id,
        },
      },
      logger
    )
    return new StepResponse(void 0)
  }
)

export const updateReviewStatusWorkflow = createWorkflow(
  "update-review-status",
  (input: UpdateReviewStatusInput) => {
    const updated = updateReviewStatusStep(input)
    revalidateProductReviewsStep({
      product_id: updated.product_id,
      review_id: updated.id,
    })
    return new WorkflowResponse(updated)
  }
)

export default updateReviewStatusWorkflow
