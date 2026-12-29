import { Badge, Button, DropdownMenu } from "@medusajs/ui"
import {
  Check,
  EllipsisHorizontal,
  Star,
  StarSolid,
  Trash,
  XMark,
} from "@medusajs/icons"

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
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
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

interface ReviewActionsMenuProps {
  status: ReviewStatus
  disabled?: boolean
  onApprove: () => void
  onReject: () => void
  onDelete: () => void
}

export function ReviewActionsMenu({
  status,
  disabled = false,
  onApprove,
  onReject,
  onDelete,
}: ReviewActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <Button
          size="small"
          variant="transparent"
          type="button"
          disabled={disabled}
          aria-label="Review actions"
          className="h-7 w-7 p-0 text-ui-fg-subtle hover:text-ui-fg-base"
        >
          <EllipsisHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Content align="end">
        {status !== "approved" && (
          <DropdownMenu.Item onClick={onApprove} className="gap-x-2">
            <Check className="h-3.5 w-3.5 text-ui-fg-interactive" />
            <span>Approve</span>
          </DropdownMenu.Item>
        )}
        {status !== "rejected" && (
          <DropdownMenu.Item onClick={onReject} className="gap-x-2">
            <XMark className="h-3.5 w-3.5 text-ui-fg-subtle" />
            <span>Reject</span>
          </DropdownMenu.Item>
        )}
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          onClick={onDelete}
          className="gap-x-2 text-ui-fg-error"
        >
          <Trash className="h-3.5 w-3.5 text-ui-fg-error" />
          <span>Delete</span>
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  )
}
