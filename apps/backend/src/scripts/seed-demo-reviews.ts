/**
 * Seeds idempotent demo product reviews across existing products in the store.
 *
 *   npx medusa exec ./src/scripts/seed-demo-reviews.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import {
  ReviewStatus,
  type ReviewStatusType,
} from "../modules/product-review/models/review"
import type ProductReviewModuleService from "../modules/product-review/service"

interface DemoReviewSeed {
  matchKeywords: string[]
  customer_name: string
  customer_email: string
  rating: number
  title: string
  comment: string
  is_verified_purchase: boolean
  status: ReviewStatusType
}

const DEMO_REVIEWS: DemoReviewSeed[] = [
  {
    matchKeywords: ["kalojira", "kalijira", "black-seed", "black seed"],
    customer_name: "ফারহানা করিম",
    customer_email: "farhana.demo@purehoneybd.local",
    rating: 5,
    title: "একদম খাঁটি কালোজিরা ফুলের মধু",
    comment:
      "আমার পরিবারের জন্য নিয়মিত মধু লাগে। কালোজিরা মধুটা খেয়ে শরীর অনেক চাঙ্গা লাগে এবং ঠান্ডা কাশির উপশম হয়। কাচের জারের প্যাকিং খুবই ভালো ছিল।",
    is_verified_purchase: true,
    status: ReviewStatus.APPROVED,
  },
  {
    matchKeywords: ["kholisha", "sundarban"],
    customer_name: "তানভীর আহমেদ",
    customer_email: "tanvir.demo@purehoneybd.local",
    rating: 5,
    title: "সুন্দরবনের আসল খলিশা মধুর স্বাদ",
    comment:
      "খলিশা ফুলের মধুর স্বাদ ও ঘ্রাণ সত্যি চমৎকার! এর আগে অনেক জায়গা থেকে মধু কিনেছি কিন্তু এটা একদম খাঁটি বুনো মধুর ফ্লেভার।",
    is_verified_purchase: true,
    status: ReviewStatus.APPROVED,
  },
  {
    matchKeywords: ["mustard", "sorisha"],
    customer_name: "ড. মাহাবুবুর রহমান",
    customer_email: "mahabub.demo@purehoneybd.local",
    rating: 5,
    title: "শতভাগ বিশুদ্ধ সরিষা ফুলের মধু",
    comment:
      "ল্যাব টেস্টের মতো বিশুদ্ধতা পেয়েছি। প্রাকৃতিকভাবে ক্রিমি টেক্সচার আর সুন্দর ঘ্রাণ—কোনো বাড়তি চিনির মিশ্রণ নেই।",
    is_verified_purchase: true,
    status: ReviewStatus.APPROVED,
  },
  {
    matchKeywords: ["litchi", "lichu", "lychee"],
    customer_name: "সাদিয়া আফরিন",
    customer_email: "sadia.demo@purehoneybd.local",
    rating: 5,
    title: "বাচ্চারা খুব পছন্দ করেছে",
    comment:
      "খুব সুন্দর মিষ্টি গন্ধ এবং স্বচ্ছ টেক্সচার। বাসার বাচ্চারা রুটির সাথে প্রতিদিন খায়। ডেলিভারিও দ্রুত পেয়েছি।",
    is_verified_purchase: true,
    status: ReviewStatus.APPROVED,
  },
  {
    matchKeywords: [],
    customer_name: "ইঞ্জিনিয়ার আরিফুল ইসলাম",
    customer_email: "ariful.demo@purehoneybd.local",
    rating: 4,
    title: "মান ভালো, ডেলিভারি আরেকটু দ্রুত হতে পারত",
    comment:
      "মধুর মান নিয়ে কোনো সন্দেহ নেই, একশতে একশো। তবে ডেলিভারি যদি আরও ১ দিন আগে পাওয়া যেত তবে আরো ভালো হতো। ওভারঅল খুবই সন্তুষ্ট।",
    is_verified_purchase: true,
    status: ReviewStatus.APPROVED,
  },
  {
    matchKeywords: [],
    customer_name: "মো. নাজমুল হাসান",
    customer_email: "nazmul.demo@purehoneybd.local",
    rating: 5,
    title: "অপেক্ষমান টেস্ট রিভিউ (Pending Demo)",
    comment:
      "সকালে লেবু ও কুসুম গরম পানির সাথে খেলে দারুণ রিফ্রেশ লাগে। অ্যাডমিন প্যানেল থেকে Approve/Reject টেস্ট করার জন্য পেন্ডিং রিভিউ।",
    is_verified_purchase: false,
    status: ReviewStatus.PENDING,
  },
]

export default async function seedDemoReviews({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const reviewService = container.resolve<ProductReviewModuleService>(
    PRODUCT_REVIEW_MODULE
  )

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "status"],
    filters: { status: "published" },
  })

  if (!products || products.length === 0) {
    logger.warn("[seed-demo-reviews] No published products found. Skipping.")
    return
  }

  let createdCount = 0
  let skippedCount = 0

  for (let i = 0; i < DEMO_REVIEWS.length; i++) {
    const seed = DEMO_REVIEWS[i]
    const matchedProduct =
      seed.matchKeywords.length > 0
        ? products.find((p: any) => {
            const haystack = `${p.handle || ""} ${p.title || ""}`.toLowerCase()
            return seed.matchKeywords.some((kw) => haystack.includes(kw))
          }) || products[i % products.length]
        : products[i % products.length]

    const existing = await reviewService.listReviews({
      product_id: matchedProduct.id,
      customer_email: seed.customer_email,
    })

    if (existing.length > 0) {
      skippedCount += 1
      continue
    }

    await reviewService.createReviews({
      product_id: matchedProduct.id,
      customer_id: null,
      customer_name: seed.customer_name,
      customer_email: seed.customer_email,
      rating: seed.rating,
      title: seed.title,
      comment: seed.comment,
      images: null,
      is_verified_purchase: seed.is_verified_purchase,
      status: seed.status,
    })

    createdCount += 1
  }

  logger.info(
    `[seed-demo-reviews] Done. Created ${createdCount} demo reviews, skipped ${skippedCount} existing.`
  )
}
