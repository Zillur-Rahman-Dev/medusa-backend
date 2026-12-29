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
import { ReviewStatus } from "../modules/product-review/models/review"
import type ProductReviewModuleService from "../modules/product-review/service"

const deleteReviewStep = createStep(
  "delete-review",
  async (id: string, { container }) => {
    const reviewService = container.resolve<ProductReviewModuleService>(
      PRODUCT_REVIEW_MODULE
    )

    const existing = await reviewService.retrieveReview(id).catch(() => null)
    if (!existing) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Review with id "${id}" was not found`
      )
    }

    await reviewService.deleteReviews(id)

    return new StepResponse({
      id,
      product_id: existing.product_id,
      was_approved: existing.status === ReviewStatus.APPROVED,
    })
  }
)

const revalidateAfterDeleteStep = createStep(
  "revalidate-after-delete",
  async (
    input: { id: string; product_id: string; was_approved: boolean },
    { container }
  ) => {
    if (!input.was_approved) {
      return new StepResponse(void 0)
    }
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    await triggerStorefrontRevalidation(
      {
        event: "product.updated",
        data: {
          id: input.product_id,
          review_id: input.id,
        },
      },
      logger
    )
    return new StepResponse(void 0)
  }
)

export const deleteReviewWorkflow = createWorkflow(
  "delete-review",
  (input: { id: string }) => {
    const deleted = deleteReviewStep(input.id)
    revalidateAfterDeleteStep(deleted)
    return new WorkflowResponse(deleted)
  }
)

export default deleteReviewWorkflow
