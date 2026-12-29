import { useEffect, useState } from "react"
import {
  Button,
  Drawer,
  Input,
  Label,
  Select,
  Switch,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { Plus } from "@medusajs/icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type ReviewStatus, adminFetch } from "./review-shared"

interface AdminProductOption {
  id: string
  title: string
  handle?: string
}

interface AddReviewModalProps {
  defaultProductId?: string
  defaultProductTitle?: string
  buttonVariant?: "primary" | "secondary"
}

export function AddReviewModal({
  defaultProductId,
  defaultProductTitle,
  buttonVariant = "primary",
}: AddReviewModalProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [productId, setProductId] = useState(defaultProductId || "")
  const [customerName, setCustomerName] = useState("")
  const [customerEmail, setCustomerEmail] = useState("")
  const [rating, setRating] = useState("5")
  const [title, setTitle] = useState("")
  const [comment, setComment] = useState("")
  const [status, setStatus] = useState<ReviewStatus>("approved")
  const [isVerifiedPurchase, setIsVerifiedPurchase] = useState(true)
  const [imageUrlsText, setImageUrlsText] = useState("")

  const { data: productsRes, isLoading: productsLoading } = useQuery({
    queryKey: ["admin-review-product-options"],
    queryFn: () =>
      adminFetch<{ products: AdminProductOption[] }>(
        "/admin/products?limit=100&fields=id,title,handle"
      ),
    enabled: open && !defaultProductId,
  })

  useEffect(() => {
    if (open) {
      setProductId(defaultProductId || "")
    }
  }, [open, defaultProductId])

  const resetForm = () => {
    setProductId(defaultProductId || "")
    setCustomerName("")
    setCustomerEmail("")
    setRating("5")
    setTitle("")
    setComment("")
    setStatus("approved")
    setIsVerifiedPurchase(true)
    setImageUrlsText("")
  }

  const createMutation = useMutation({
    mutationFn: async () => {
      const images = imageUrlsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3)

      return adminFetch("/admin/reviews", {
        method: "POST",
        body: JSON.stringify({
          product_id: productId,
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim() || undefined,
          rating: Number(rating),
          title: title.trim() || undefined,
          comment: comment.trim(),
          images: images.length > 0 ? images : undefined,
          is_verified_purchase: isVerifiedPurchase,
          status,
        }),
      })
    },
    onSuccess: async () => {
      toast.success("Customer review added")
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
      await queryClient.invalidateQueries({
        queryKey: ["admin-product-reviews"],
      })
      resetForm()
      setOpen(false)
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to add review")
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!productId) {
      toast.error("Please select a product")
      return
    }
    if (customerName.trim().length < 2) {
      toast.error("Customer name must be at least 2 characters")
      return
    }
    if (comment.trim().length < 3) {
      toast.error("Review comment must be at least 3 characters")
      return
    }

    createMutation.mutate()
  }

  const productOptions = productsRes?.products ?? []

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <Drawer.Trigger asChild>
        <Button size="small" variant={buttonVariant} type="button">
          <Plus className="h-3.5 w-3.5" />
          Add Review
        </Button>
      </Drawer.Trigger>

      <Drawer.Content>
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <Drawer.Header>
            <Drawer.Title>Add Customer Review</Drawer.Title>
            <Drawer.Description>
              Create a review manually for any product (e.g. from Facebook or WhatsApp feedback).
            </Drawer.Description>
          </Drawer.Header>

          <Drawer.Body className="flex-1 space-y-4 overflow-y-auto">
            <div className="space-y-1.5">
              <Label htmlFor="review-product">Product *</Label>
              {defaultProductId ? (
                <Input
                  id="review-product"
                  value={defaultProductTitle || defaultProductId}
                  disabled
                />
              ) : (
                <Select
                  value={productId}
                  onValueChange={setProductId}
                  disabled={productsLoading || createMutation.isPending}
                >
                  <Select.Trigger id="review-product">
                    <Select.Value
                      placeholder={
                        productsLoading
                          ? "Loading products..."
                          : "Select a product"
                      }
                    />
                  </Select.Trigger>
                  <Select.Content>
                    {productOptions.map((prod) => (
                      <Select.Item key={prod.id} value={prod.id}>
                        {prod.title}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="review-customer-name">Customer Name *</Label>
                <Input
                  id="review-customer-name"
                  placeholder="e.g. Tanvir Ahmed"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  disabled={createMutation.isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="review-customer-email">
                  Customer Email (Optional)
                </Label>
                <Input
                  id="review-customer-email"
                  type="email"
                  placeholder="customer@example.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  disabled={createMutation.isPending}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="review-rating">Star Rating *</Label>
                <Select
                  value={rating}
                  onValueChange={setRating}
                  disabled={createMutation.isPending}
                >
                  <Select.Trigger id="review-rating">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="5">5 Stars (Excellent)</Select.Item>
                    <Select.Item value="4">4 Stars (Good)</Select.Item>
                    <Select.Item value="3">3 Stars (Average)</Select.Item>
                    <Select.Item value="2">2 Stars (Poor)</Select.Item>
                    <Select.Item value="1">1 Star (Very Poor)</Select.Item>
                  </Select.Content>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="review-status">Publish Status</Label>
                <Select
                  value={status}
                  onValueChange={(val) => setStatus(val as ReviewStatus)}
                  disabled={createMutation.isPending}
                >
                  <Select.Trigger id="review-status">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="approved">Approved (Live)</Select.Item>
                    <Select.Item value="pending">Pending</Select.Item>
                    <Select.Item value="rejected">Rejected</Select.Item>
                  </Select.Content>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-title">Headline (Optional)</Label>
              <Input
                id="review-title"
                placeholder="e.g. Pure & authentic taste!"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={createMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-comment">Review Comment *</Label>
              <Textarea
                id="review-comment"
                rows={4}
                placeholder="Write customer feedback..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={createMutation.isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-images">
                Image URLs (Optional, max 3, comma or newline separated)
              </Label>
              <Textarea
                id="review-images"
                rows={2}
                placeholder="https://res.cloudinary.com/..."
                value={imageUrlsText}
                onChange={(e) => setImageUrlsText(e.target.value)}
                disabled={createMutation.isPending}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-ui-border-base bg-ui-bg-subtle px-3 py-2.5">
              <div>
                <Text size="small" weight="plus">
                  Verified Buyer Badge
                </Text>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Show verified purchase badge next to customer name
                </Text>
              </div>
              <Switch
                checked={isVerifiedPurchase}
                onCheckedChange={setIsVerifiedPurchase}
                disabled={createMutation.isPending}
              />
            </div>
          </Drawer.Body>

          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button
                type="button"
                variant="secondary"
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
            </Drawer.Close>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending}
              disabled={createMutation.isPending}
            >
              Save Review
            </Button>
          </Drawer.Footer>
        </form>
      </Drawer.Content>
    </Drawer>
  )
}
