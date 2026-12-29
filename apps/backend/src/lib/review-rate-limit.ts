import type { MedusaRequest } from "@medusajs/framework/http"

interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds?: number
  reason?: string
}

const PRODUCT_COOLDOWN_MS = 24 * 60 * 60 * 1000 // 24 hours per IP per product
const BURST_WINDOW_MS = 10 * 60 * 1000 // 10 minutes
const MAX_BURST_REQUESTS = 3
const MAX_ENTRIES = 5000

const productCooldownMap = new Map<string, number>()
const burstWindowMap = new Map<string, number[]>()

function pruneExpiredEntries(now: number) {
  if (productCooldownMap.size >= MAX_ENTRIES) {
    for (const [key, expiresAt] of productCooldownMap.entries()) {
      if (expiresAt <= now) {
        productCooldownMap.delete(key)
      }
    }
    if (productCooldownMap.size >= MAX_ENTRIES) {
      productCooldownMap.clear()
    }
  }

  if (burstWindowMap.size >= MAX_ENTRIES) {
    for (const [key, timestamps] of burstWindowMap.entries()) {
      const valid = timestamps.filter((ts) => now - ts < BURST_WINDOW_MS)
      if (valid.length === 0) {
        burstWindowMap.delete(key)
      } else {
        burstWindowMap.set(key, valid)
      }
    }
    if (burstWindowMap.size >= MAX_ENTRIES) {
      burstWindowMap.clear()
    }
  }
}

export function extractClientIp(req: MedusaRequest): string | null {
  const cfIp = req.headers["cf-connecting-ip"]
  if (typeof cfIp === "string" && cfIp.trim()) {
    return cfIp.trim()
  }

  const forwarded = req.headers["x-forwarded-for"]
  if (typeof forwarded === "string" && forwarded.trim()) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  } else if (Array.isArray(forwarded) && forwarded[0]) {
    const first = forwarded[0].split(",")[0]?.trim()
    if (first) return first
  }

  const realIp = req.headers["x-real-ip"]
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim()
  }

  return req.ip || null
}

/**
 * Checks whether an IP address is allowed to submit a review for a given product.
 * Call `recordReviewSubmission(ip, productId)` after the review is accepted.
 */
export function checkReviewRateLimit(
  ip: string | null,
  productId: string
): RateLimitResult {
  if (!ip) {
    return { allowed: true }
  }

  const now = Date.now()
  pruneExpiredEntries(now)

  const productKey = `${ip}::${productId}`
  const cooldownUntil = productCooldownMap.get(productKey)
  if (cooldownUntil && cooldownUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((cooldownUntil - now) / 1000),
      reason:
        "You have already submitted a review for this product recently. Please try again later.",
    }
  }

  const recentTimestamps = (burstWindowMap.get(ip) || []).filter(
    (ts) => now - ts < BURST_WINDOW_MS
  )
  if (recentTimestamps.length >= MAX_BURST_REQUESTS) {
    const oldest = recentTimestamps[0] ?? now
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((BURST_WINDOW_MS - (now - oldest)) / 1000)
      ),
      reason: "Too many review submissions. Please wait a few minutes and try again.",
    }
  }

  return { allowed: true }
}

export function recordReviewSubmission(
  ip: string | null,
  productId: string
): void {
  if (!ip) return

  const now = Date.now()
  pruneExpiredEntries(now)

  productCooldownMap.set(`${ip}::${productId}`, now + PRODUCT_COOLDOWN_MS)

  const recentTimestamps = (burstWindowMap.get(ip) || []).filter(
    (ts) => now - ts < BURST_WINDOW_MS
  )
  recentTimestamps.push(now)
  burstWindowMap.set(ip, recentTimestamps)
}
