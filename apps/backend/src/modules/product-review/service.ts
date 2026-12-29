import { MedusaService } from "@medusajs/framework/utils"
import Review, { ReviewStatus } from "./models/review"

export interface ProductReviewStats {
  average_rating: number
  total_count: number
  rating_counts: Record<1 | 2 | 3 | 4 | 5, number>
}

class ProductReviewModuleService extends MedusaService({
  Review,
}) {
  /**
   * Computes approved review stats (average rating, total count, star breakdown) for a product.
   */
  async getProductReviewStats(productId: string): Promise<ProductReviewStats> {
    const approvedReviews = await this.listReviews({
      product_id: productId,
      status: ReviewStatus.APPROVED,
    })

    const ratingCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    }

    let ratingSum = 0

    for (const review of approvedReviews) {
      const rounded = Math.min(5, Math.max(1, Math.round(review.rating))) as
        | 1
        | 2
        | 3
        | 4
        | 5
      ratingCounts[rounded] += 1
      ratingSum += review.rating
    }

    const totalCount = approvedReviews.length
    const averageRating =
      totalCount > 0 ? Math.round((ratingSum / totalCount) * 10) / 10 : 0

    return {
      average_rating: averageRating,
      total_count: totalCount,
      rating_counts: ratingCounts,
    }
  }
}

export default ProductReviewModuleService
