import { Badge } from "@medusajs/ui"
import { Star, StarSolid } from "@medusajs/icons"

export type ReviewStatus = "pending" | "approved" | "rejected"

export interface AdminReviewProduct {
  id: string
  title: string
  handle?: string | null
  thumbnail?: string | null
}

export interface AdminReview {
  id: string
  product_id: string
  customer_id: string | null
  customer_name: string
  customer_email: string | null
  rating: number
  title: string | null
  comment: string
  images: string[] | null
  is_verified_purchase: boolean
  status: ReviewStatus
  created_at: string
  updated_at: string
  product?: AdminReviewProduct | null
}

export interface AdminReviewsResponse {
  reviews: AdminReview[]
  count: number
  limit: number
  offset: number
  status_counts: {
    all: number
    pending: number
    approved: number
    rejected: number
  }
}

export async function adminFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  })

  if (!res.ok) {
    const errorBody = await res.json().catch(() => null)
    throw new Error(errorBody?.message || `Request failed (${res.status})`)
  }

  return res.json() as Promise<T>
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const colorMap: Record<ReviewStatus, "orange" | "green" | "red"> = {
    pending: "orange",
    approved: "green",
    rejected: "red",
  }

  const labelMap: Record<ReviewStatus, string> = {
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
  }

  return (
    <Badge size="2xsmall" color={colorMap[status]}>
      {labelMap[status]}
    </Badge>
  )
}

export function StarRatingDisplay({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) =>
        star <= rating ? (
          <StarSolid key={star} className="h-3.5 w-3.5 text-amber-500" />
        ) : (
          <Star key={star} className="h-3.5 w-3.5 text-ui-fg-muted" />
        )
      )}
    </div>
  )
}

export function formatReviewDate(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return isoDate
  }
}
