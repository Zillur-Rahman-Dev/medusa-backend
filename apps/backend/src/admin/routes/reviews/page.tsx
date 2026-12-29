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
import { BadgeCheck, Star } from "@medusajs/icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { AddReviewModal } from "../../components/add-review-modal"
import {
  type AdminReviewsResponse,
  type ReviewStatus,
  ReviewActionsMenu,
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
  const isBusy = statusMutation.isPending || deleteMutation.isPending

  return (
    <Container className="divide-y overflow-hidden p-0">
      {/* Header & Filter Toolbar */}
      <div className="space-y-4 px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Heading level="h1">Customer Reviews</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Moderate customer ratings, feedback, and photos across all products.
            </Text>
          </div>
          <div className="shrink-0">
            <AddReviewModal />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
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
          </div>

          <div className="w-full shrink-0 sm:w-40">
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
        <div className="w-full overflow-x-auto">
          <Table className="w-full min-w-[900px] table-fixed">
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell className="w-[170px]">Product</Table.HeaderCell>
                <Table.HeaderCell className="w-[200px]">Customer</Table.HeaderCell>
                <Table.HeaderCell className="w-auto">
                  Rating & Review
                </Table.HeaderCell>
                <Table.HeaderCell className="w-[100px]">Status</Table.HeaderCell>
                <Table.HeaderCell className="w-[115px]">Date</Table.HeaderCell>
                <Table.HeaderCell className="w-[72px] text-right">
                  Actions
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {reviews.map((review) => (
                <Table.Row key={review.id}>
                  <Table.Cell className="py-3 align-top">
                    <Link
                      to={`/products/${review.product_id}`}
                      className="line-clamp-2 font-medium text-ui-fg-interactive hover:underline break-words"
                      title={review.product?.title || review.product_id}
                    >
                      {review.product?.title || review.product_id}
                    </Link>
                  </Table.Cell>

                  <Table.Cell className="min-w-0 py-3 align-top">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Text size="small" weight="plus" className="break-words">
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
                        <Text
                          size="xsmall"
                          className="block truncate text-ui-fg-muted"
                          title={review.customer_email}
                        >
                          {review.customer_email}
                        </Text>
                      )}
                    </div>
                  </Table.Cell>

                  <Table.Cell className="min-w-0 py-3 align-top">
                    <div className="min-w-0 space-y-1">
                      <StarRatingDisplay rating={review.rating} />
                      {review.title && (
                        <Text size="small" weight="plus" className="break-words">
                          {review.title}
                        </Text>
                      )}
                      <Text
                        size="small"
                        className="line-clamp-3 text-ui-fg-subtle whitespace-pre-line break-words"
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

                  <Table.Cell className="py-3 align-top whitespace-nowrap">
                    <ReviewStatusBadge status={review.status} />
                  </Table.Cell>

                  <Table.Cell className="py-3 align-top whitespace-nowrap">
                    <Text size="small" className="text-ui-fg-subtle">
                      {formatReviewDate(review.created_at)}
                    </Text>
                  </Table.Cell>

                  <Table.Cell className="py-3 align-top text-right whitespace-nowrap">
                    <div className="inline-flex justify-end">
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
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Text size="small" className="text-ui-fg-subtle">
          Showing {totalCount === 0 ? 0 : offset + 1}–
          {Math.min(offset + PAGE_SIZE, totalCount)} of {totalCount}
        </Text>
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <Button
            size="small"
            variant="secondary"
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </Button>
          <Text size="small" className="text-ui-fg-subtle whitespace-nowrap">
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
