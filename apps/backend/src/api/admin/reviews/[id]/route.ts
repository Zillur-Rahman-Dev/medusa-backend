import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { PRODUCT_REVIEW_MODULE } from "../../../../modules/product-review"
import { ReviewStatus } from "../../../../modules/product-review/models/review"
import type ProductReviewModuleService from "../../../../modules/product-review/service"
import deleteReviewWorkflow from "../../../../workflows/delete-review"
import updateReviewStatusWorkflow from "../../../../workflows/update-review-status"

const updateStatusBodySchema = z.object({
  status: z.enum([
    ReviewStatus.PENDING,
    ReviewStatus.APPROVED,
    ReviewStatus.REJECTED,
  ]),
})

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const reviewService = req.scope.resolve<ProductReviewModuleService>(
    PRODUCT_REVIEW_MODULE
  )

  const review = await reviewService.retrieveReview(id).catch(() => null)
  if (!review) {
    res.status(404).json({ message: `Review with id "${id}" was not found` })
    return
  }

  res.json({ review })
}

async function handleStatusUpdate(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const parsed = updateStatusBodySchema.safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({
      message: "Invalid status value",
      errors: parsed.error.flatten().fieldErrors,
    })
    return
  }

  try {
    const { result } = await updateReviewStatusWorkflow(req.scope).run({
      input: {
        id,
        status: parsed.data.status,
      },
    })

    res.json({ review: result })
  } catch (err: any) {
    if (err instanceof MedusaError && err.type === MedusaError.Types.NOT_FOUND) {
      res.status(404).json({ message: err.message })
      return
    }
    throw err
  }
}

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  return handleStatusUpdate(req, res)
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  return handleStatusUpdate(req, res)
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params

  try {
    await deleteReviewWorkflow(req.scope).run({
      input: { id },
    })

    res.json({
      id,
      object: "review",
      deleted: true,
    })
  } catch (err: any) {
    if (err instanceof MedusaError && err.type === MedusaError.Types.NOT_FOUND) {
      res.status(404).json({ message: err.message })
      return
    }
    throw err
  }
}
