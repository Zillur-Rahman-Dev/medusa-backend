import { useEffect, useState } from "react"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { RichTextEditor } from "../components/rich-text-editor"
import { adminFetch } from "../components/review-shared"

const ProductRichDescriptionWidget = ({
  data,
}: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const initialDescription = data.description ?? ""
  const [content, setContent] = useState<string>(initialDescription)

  useEffect(() => {
    setContent(data.description ?? "")
  }, [data.id, data.description])

  const isDirty = content !== (data.description ?? "")

  const saveMutation = useMutation({
    mutationFn: async (description: string) => {
      return adminFetch(`/admin/products/${data.id}`, {
        method: "POST",
        body: JSON.stringify({ description }),
      })
    },
    onSuccess: async () => {
      toast.success("Product rich description saved")
      await queryClient.invalidateQueries()
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to save product description")
    },
  })

  return (
    <Container className="divide-y overflow-hidden p-0">
      <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <Heading level="h2">Rich Description (Tiptap Editor)</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Format product details with headings, bullet points, bold text, and links.
          </Text>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isDirty && (
            <Button
              size="small"
              variant="secondary"
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => setContent(data.description ?? "")}
            >
              Reset
            </Button>
          )}
          <Button
            size="small"
            variant="primary"
            type="button"
            disabled={!isDirty || saveMutation.isPending}
            isLoading={saveMutation.isPending}
            onClick={() => saveMutation.mutate(content)}
          >
            Save Description
          </Button>
        </div>
      </div>

      <div className="px-4 py-4 sm:px-6">
        <RichTextEditor
          value={content}
          onChange={setContent}
          disabled={saveMutation.isPending}
        />
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.after",
})

export default ProductRichDescriptionWidget
