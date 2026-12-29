interface RevalidatePayload {
  event: string
  data: Record<string, any>
}

interface LoggerLike {
  info: (msg: string) => void
  warn: (msg: string) => void
  error: (msg: string) => void
}

/**
 * Notifies the Next.js storefront revalidation endpoint so cached pages update immediately.
 */
export async function triggerStorefrontRevalidation(
  payload: RevalidatePayload,
  logger?: LoggerLike
): Promise<void> {
  const storefrontUrl =
    process.env.STOREFRONT_URL || "https://medusa-storefront-drab-psi.vercel.app"
  const secret =
    process.env.REVALIDATE_SECRET || "purehoney_revalidate_secret_2026"

  try {
    const res = await fetch(`${storefrontUrl}/api/revalidate?secret=${secret}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })

    if (res.ok) {
      logger?.info(`[Auto-Sync] Storefront revalidation triggered for: ${payload.event}`)
    } else {
      logger?.warn(
        `[Auto-Sync] Storefront revalidation warning (status: ${res.status}) for ${payload.event}`
      )
    }
  } catch (err: any) {
    logger?.error(
      `[Auto-Sync] Storefront revalidation network warning: ${err?.message || err}`
    )
  }
}
