import { useState } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Select,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { BadgeCheck, Check, Star, Trash, XMark } from "@medusajs/icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { AddReviewModal } from "../../components/add-review-modal"
import {
  type AdminReviewsResponse,
  type ReviewStatus,
  ReviewStatusBadge,
  StarRatingDisplay,
  adminFetch,
  formatReviewDate,
} from "../../components/review-shared"

type StatusFilter = "all" | ReviewStatus

const PAGE_SIZE = 20

const ReviewsPage = () => {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [ratingFilter, setRatingFilter] = useState<string>("all")
  const [page, setPage] = useState(0)

  const offset = page * PAGE_SIZE

  const { data, isLoading } = useQuery({
    queryKey: ["admin-reviews", statusFilter, ratingFilter, page],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
      })
      if (statusFilter !== "all") {
        params.set("status", statusFilter)
      }
      if (ratingFilter !== "all") {
        params.set("rating", ratingFilter)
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
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
      await queryClient.invalidateQueries({ queryKey: ["admin-product-reviews"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to update review status")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      adminFetch(`/admin/reviews/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Review deleted")
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
      await queryClient.invalidateQueries({ queryKey: ["admin-product-reviews"] })
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to delete review")
    },
  })

  const reviews = data?.reviews ?? []
  const totalCount = data?.count ?? 0
  const counts = data?.status_counts ?? {
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  }
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Heading level="h1">Customer Reviews</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Moderate customer ratings, feedback, and photos across all products.
          </Text>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AddReviewModal />
          {(["all", "pending", "approved", "rejected"] as StatusFilter[]).map(
            (tab) => (
              <Button
                key={tab}
                size="small"
                variant={statusFilter === tab ? "primary" : "secondary"}
                type="button"
                onClick={() => {
                  setStatusFilter(tab)
                  setPage(0)
                }}
              >
                <span className="capitalize">{tab}</span>
                <span className="ml-1 opacity-75">({counts[tab]})</span>
              </Button>
            )
          )}

          <div className="w-36">
            <Select
              size="small"
              value={ratingFilter}
              onValueChange={(value) => {
                setRatingFilter(value)
                setPage(0)
              }}
            >
              <Select.Trigger>
                <Select.Value placeholder="All Ratings" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="all">All Ratings</Select.Item>
                <Select.Item value="5">5 Stars</Select.Item>
                <Select.Item value="4">4 Stars</Select.Item>
                <Select.Item value="3">3 Stars</Select.Item>
                <Select.Item value="2">2 Stars</Select.Item>
                <Select.Item value="1">1 Star</Select.Item>
              </Select.Content>
            </Select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-12 text-center text-sm text-ui-fg-muted">
          Loading customer reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-ui-fg-muted">
          No reviews match the selected filters.
        </div>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Product</Table.HeaderCell>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell>Rating & Review</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Date</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {reviews.map((review) => {
              const isBusy =
                statusMutation.isPending || deleteMutation.isPending
              return (
                <Table.Row key={review.id}>
                  <Table.Cell className="max-w-[200px]">
                    <Link
                      to={`/products/${review.product_id}`}
                      className="font-medium text-ui-fg-interactive hover:underline"
                    >
                      {review.product?.title || review.product_id}
                    </Link>
                  </Table.Cell>

                  <Table.Cell className="max-w-[180px]">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Text size="small" weight="plus">
                          {review.customer_name}
                        </Text>
                        {review.is_verified_purchase && (
                          <Badge size="2xsmall" color="green">
                            <BadgeCheck className="mr-0.5 h-3 w-3" />
                            Verified
                          </Badge>
                        )}
                      </div>
                      {review.customer_email && (
                        <Text size="xsmall" className="text-ui-fg-muted">
                          {review.customer_email}
                        </Text>
                      )}
                    </div>
                  </Table.Cell>

                  <Table.Cell className="max-w-[360px] py-3">
                    <div className="space-y-1">
                      <StarRatingDisplay rating={review.rating} />
                      {review.title && (
                        <Text size="small" weight="plus">
                          {review.title}
                        </Text>
                      )}
                      <Text
                        size="small"
                        className="line-clamp-3 text-ui-fg-subtle whitespace-pre-line"
                      >
                        {review.comment}
                      </Text>
                      {Array.isArray(review.images) &&
                        review.images.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {review.images.map((url, idx) => (
                              <a
                                key={`${review.id}-img-${idx}`}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block h-10 w-10 overflow-hidden rounded border border-ui-border-base"
                              >
                                <img
                                  src={url}
                                  alt={`Review ${idx + 1}`}
                                  className="h-full w-full object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                    </div>
                  </Table.Cell>

                  <Table.Cell>
                    <ReviewStatusBadge status={review.status} />
                  </Table.Cell>

                  <Table.Cell>
                    <Text size="small" className="text-ui-fg-subtle">
                      {formatReviewDate(review.created_at)}
                    </Text>
                  </Table.Cell>

                  <Table.Cell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {review.status !== "approved" && (
                        <Button
                          size="small"
                          variant="secondary"
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            statusMutation.mutate({
                              id: review.id,
                              status: "approved",
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                      )}
                      {review.status !== "rejected" && (
                        <Button
                          size="small"
                          variant="secondary"
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            statusMutation.mutate({
                              id: review.id,
                              status: "rejected",
                            })
                          }
                        >
                          <XMark className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      )}
                      <Button
                        size="small"
                        variant="transparent"
                        type="button"
                        disabled={isBusy}
                        aria-label="Delete review"
                        onClick={() => deleteMutation.mutate(review.id)}
                      >
                        <Trash className="h-3.5 w-3.5 text-ui-fg-error" />
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      )}

      <div className="flex items-center justify-between px-6 py-3">
        <Text size="small" className="text-ui-fg-subtle">
          Showing {totalCount === 0 ? 0 : offset + 1}–
          {Math.min(offset + PAGE_SIZE, totalCount)} of {totalCount}
        </Text>
        <div className="flex items-center gap-2">
          <Button
            size="small"
            variant="secondary"
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </Button>
          <Text size="small" className="text-ui-fg-subtle">
            Page {page + 1} of {pageCount}
          </Text>
          <Button
            size="small"
            variant="secondary"
            type="button"
            disabled={page + 1 >= pageCount}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Reviews",
  icon: Star,
})

export default ReviewsPage
