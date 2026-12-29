import { model } from "@medusajs/framework/utils"

export const ReviewStatus = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const

export type ReviewStatusType = (typeof ReviewStatus)[keyof typeof ReviewStatus]

export const Review = model.define("review", {
  id: model.id().primaryKey(),
  product_id: model.text().index("IDX_REVIEW_PRODUCT_ID"),
  customer_id: model.text().nullable(),
  customer_name: model.text(),
  customer_email: model.text().nullable(),
  rating: model.number(),
  title: model.text().nullable(),
  comment: model.text(),
  images: model.json().nullable(),
  is_verified_purchase: model.boolean().default(false),
  status: model.enum(Object.values(ReviewStatus)).default(ReviewStatus.PENDING),
})

export default Review
