import { useState } from "react"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { BadgeCheck } from "@medusajs/icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AddReviewModal } from "../components/add-review-modal"
import {
  type AdminReviewsResponse,
  type ReviewStatus,
  ReviewActionsMenu,
  ReviewStatusBadge,
  StarRatingDisplay,
  adminFetch,
  formatReviewDate,
} from "../components/review-shared"

type FilterTab = "all" | ReviewStatus

const ProductReviewsWidget = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<FilterTab>("all")

  const queryKey = ["admin-product-reviews", data.id, statusFilter]

  const { data: response, isLoading } = useQuery({
    queryKey,
    queryFn: () => {
      const params = new URLSearchParams({
        product_id: data.id,
        limit: "25",
        offset: "0",
      })
      if (statusFilter !== "all") {
        params.set("status", statusFilter)
      }
      return adminFetch<AdminReviewsResponse>(`/admin/reviews?${params.toString()}`)
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReviewStatus }) =>
      adminFetch(`/admin/reviews/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: async () => {
      toast.success("Review status updated")
      await queryClient.invalidateQueries({
        queryKey: ["admin-product-reviews", data.id],
      })
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to update review")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      adminFetch(`/admin/reviews/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Review deleted")
      await queryClient.invalidateQueries({
        queryKey: ["admin-product-reviews", data.id],
      })
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to delete review")
    },
  })

  const counts = response?.status_counts ?? {
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  }
  const reviews = response?.reviews ?? []

  return (
    <Container className="divide-y overflow-hidden p-0">
      <div className="space-y-3 px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Heading level="h2">Product Reviews</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Approve, reject, or delete customer reviews for this product.
            </Text>
          </div>
          <div className="shrink-0">
            <AddReviewModal
              defaultProductId={data.id}
              defaultProductTitle={data.title}
              buttonVariant="secondary"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "pending", "approved", "rejected"] as FilterTab[]).map(
            (tab) => (
              <Button
                key={tab}
                size="small"
                variant={statusFilter === tab ? "primary" : "secondary"}
                type="button"
                onClick={() => setStatusFilter(tab)}
              >
                <span className="capitalize">{tab}</span>
                <span className="ml-1 opacity-75">({counts[tab]})</span>
              </Button>
            )
          )}
        </div>
      </div>

      <div className="divide-y">
        {isLoading ? (
          <div className="px-4 py-8 text-center text-sm text-ui-fg-muted sm:px-6">
            Loading reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-ui-fg-muted sm:px-6">
            No {statusFilter === "all" ? "" : statusFilter} reviews found for
            this product.
          </div>
        ) : (
          reviews.map((review) => {
            const isBusy =
              statusMutation.isPending || deleteMutation.isPending
            return (
              <div
                key={review.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StarRatingDisplay rating={review.rating} />
                    <Text size="small" weight="plus" className="break-words">
                      {review.customer_name}
                    </Text>
                    {review.is_verified_purchase && (
                      <Badge size="2xsmall" color="green">
                        <BadgeCheck className="mr-1 h-3 w-3" />
                        Verified Buyer
                      </Badge>
                    )}
                    <ReviewStatusBadge status={review.status} />
                    <Text size="xsmall" className="text-ui-fg-muted whitespace-nowrap">
                      {formatReviewDate(review.created_at)}
                    </Text>
                  </div>

                  {review.title && (
                    <Text size="small" weight="plus" className="break-words">
                      {review.title}
                    </Text>
                  )}

                  <Text size="small" className="text-ui-fg-subtle whitespace-pre-line break-words">
                    {review.comment}
                  </Text>

                  {Array.isArray(review.images) && review.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {review.images.map((url, idx) => (
                        <a
                          key={`${review.id}-img-${idx}`}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block h-12 w-12 overflow-hidden rounded-md border border-ui-border-base"
                        >
                          <img
                            src={url}
                            alt={`Review attachment ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center justify-end">
                  <ReviewActionsMenu
                    status={review.status}
                    disabled={isBusy}
                    onApprove={() =>
                      statusMutation.mutate({
                        id: review.id,
                        status: "approved",
                      })
                    }
                    onReject={() =>
                      statusMutation.mutate({
                        id: review.id,
                        status: "rejected",
                      })
                    }
                    onDelete={() => deleteMutation.mutate(review.id)}
                  />
                </div>
              </div>
            )
          })
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.after",
})

export default ProductReviewsWidget
