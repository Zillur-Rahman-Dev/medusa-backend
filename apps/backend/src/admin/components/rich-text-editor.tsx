import { useEffect, useState } from "react"
import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import { Button, Input, clx } from "@medusajs/ui"
import {
  ArrowPath,
  ArrowUturnLeft,
  Link as LinkIcon,
  ListBullet,
  QueueList,
  XMark,
} from "@medusajs/icons"

export interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  disabled?: boolean
  size?: "default" | "compact"
}

interface ToolbarButtonProps {
  active?: boolean
  disabled?: boolean
  title: string
  onClick: () => void
  children: React.ReactNode
}

function ToolbarButton({
  active = false,
  disabled = false,
  title,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={clx(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-xs font-medium transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-40",
        active
          ? "bg-ui-bg-interactive text-ui-fg-on-color shadow-sm"
          : "text-ui-fg-subtle hover:bg-ui-bg-base-hover hover:text-ui-fg-base"
      )}
    >
      {children}
    </button>
  )
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write formatted product details, benefits, and usage instructions...",
  disabled = false,
  size = "default",
}: RichTextEditorProps) {
  const [linkMenuOpen, setLinkMenuOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState("")

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3, 4],
        },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            rel: "noopener noreferrer nofollow",
            target: "_blank",
          },
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value || "",
    editable: !disabled,
    onUpdate: ({ editor: currentEditor }) => {
      const html = currentEditor.getHTML()
      onChange(html === "<p></p>" ? "" : html)
    },
  })

  useEffect(() => {
    if (!editor) return
    editor.setEditable(!disabled)
  }, [editor, disabled])

  useEffect(() => {
    if (!editor) return
    const currentHtml = editor.getHTML()
    const normalizedCurrent = currentHtml === "<p></p>" ? "" : currentHtml
    const normalizedIncoming = value || ""
    if (normalizedIncoming !== normalizedCurrent) {
      editor.commands.setContent(normalizedIncoming, { emitUpdate: false })
    }
  }, [editor, value])

  const openLinkEditor = () => {
    if (!editor) return
    const existingHref = editor.getAttributes("link").href || ""
    setLinkUrl(existingHref)
    setLinkMenuOpen((prev) => !prev)
  }

  const applyLink = () => {
    if (!editor) return
    const trimmed = linkUrl.trim()
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run()
      setLinkMenuOpen(false)
      return
    }
    const safeUrl =
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("/")
        ? trimmed
        : `https://${trimmed}`

    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: safeUrl })
      .run()
    setLinkMenuOpen(false)
  }

  if (!editor) {
    return (
      <div
        className={clx(
          "rounded-lg border border-ui-border-base bg-ui-bg-field p-4 text-sm text-ui-fg-muted",
          size === "compact" ? "min-h-[140px]" : "min-h-[220px]"
        )}
      >
        Loading editor...
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-ui-border-base bg-ui-bg-base shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-ui-border-base bg-ui-bg-subtle px-2 py-1.5">
        <ToolbarButton
          title="Bold"
          disabled={disabled}
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <span className="font-bold">B</span>
        </ToolbarButton>

        <ToolbarButton
          title="Italic"
          disabled={disabled}
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <span className="italic">I</span>
        </ToolbarButton>

        <ToolbarButton
          title="Underline"
          disabled={disabled}
          active={editor.isActive("underline")}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <span className="underline">U</span>
        </ToolbarButton>

        <ToolbarButton
          title="Strikethrough"
          disabled={disabled}
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <span className="line-through">S</span>
        </ToolbarButton>

        <div className="mx-1 h-4 w-px bg-ui-border-base" />

        <ToolbarButton
          title="Heading 2"
          disabled={disabled}
          active={editor.isActive("heading", { level: 2 })}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          H2
        </ToolbarButton>

        <ToolbarButton
          title="Heading 3"
          disabled={disabled}
          active={editor.isActive("heading", { level: 3 })}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
        >
          H3
        </ToolbarButton>

        <div className="mx-1 h-4 w-px bg-ui-border-base" />

        <ToolbarButton
          title="Bullet List"
          disabled={disabled}
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <ListBullet className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Numbered List"
          disabled={disabled}
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <QueueList className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Quote"
          disabled={disabled}
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          &ldquo;&rdquo;
        </ToolbarButton>

        <ToolbarButton
          title="Add or edit link"
          disabled={disabled}
          active={editor.isActive("link") || linkMenuOpen}
          onClick={openLinkEditor}
        >
          <LinkIcon className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="mx-1 h-4 w-px bg-ui-border-base" />

        <ToolbarButton
          title="Clear formatting"
          disabled={disabled}
          onClick={() =>
            editor.chain().focus().unsetAllMarks().clearNodes().run()
          }
        >
          <XMark className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Undo"
          disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <ArrowUturnLeft className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          title="Redo"
          disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <ArrowPath className="h-3.5 w-3.5" />
        </ToolbarButton>
      </div>

      {/* Inline Link Bar */}
      {linkMenuOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-ui-border-base bg-ui-bg-subtle-hover px-3 py-2">
          <div className="min-w-[180px] flex-1">
            <Input
              size="small"
              placeholder="https://example.com"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  applyLink()
                }
              }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="small" variant="primary" type="button" onClick={applyLink}>
              Apply
            </Button>
            {editor.isActive("link") && (
              <Button
                size="small"
                variant="secondary"
                type="button"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run()
                  setLinkMenuOpen(false)
                }}
              >
                Remove
              </Button>
            )}
            <Button
              size="small"
              variant="transparent"
              type="button"
              onClick={() => setLinkMenuOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Editor Area */}
      <EditorContent
        editor={editor}
        className={clx(
          "bg-ui-bg-field px-4 py-3 text-sm text-ui-fg-base",
          "[&_.ProseMirror]:outline-none",
          size === "compact"
            ? "[&_.ProseMirror]:min-h-[140px]"
            : "[&_.ProseMirror]:min-h-[220px]",
          "[&_.ProseMirror_p]:my-2 [&_.ProseMirror_p]:leading-relaxed",
          "[&_.ProseMirror_h2]:mt-4 [&_.ProseMirror_h2]:mb-2 [&_.ProseMirror_h2]:text-lg [&_.ProseMirror_h2]:font-semibold",
          "[&_.ProseMirror_h3]:mt-3 [&_.ProseMirror_h3]:mb-1.5 [&_.ProseMirror_h3]:text-base [&_.ProseMirror_h3]:font-semibold",
          "[&_.ProseMirror_h4]:mt-2 [&_.ProseMirror_h4]:mb-1 [&_.ProseMirror_h4]:text-sm [&_.ProseMirror_h4]:font-semibold",
          "[&_.ProseMirror_ul]:my-2 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5",
          "[&_.ProseMirror_ol]:my-2 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5",
          "[&_.ProseMirror_li]:my-0.5",
          "[&_.ProseMirror_blockquote]:my-2 [&_.ProseMirror_blockquote]:border-l-2 [&_.ProseMirror_blockquote]:border-ui-border-strong [&_.ProseMirror_blockquote]:pl-3 [&_.ProseMirror_blockquote]:text-ui-fg-subtle [&_.ProseMirror_blockquote]:italic",
          "[&_.ProseMirror_a]:text-ui-fg-interactive [&_.ProseMirror_a]:underline",
          "[&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left [&_.ProseMirror_p.is-editor-empty:first-child::before]:h-0 [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-ui-fg-muted [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]"
        )}
      />
    </div>
  )
}
