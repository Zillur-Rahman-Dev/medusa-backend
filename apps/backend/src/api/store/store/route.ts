import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const query = req.scope.resolve("query")

    const { data: stores } = await query.graph({
      entity: "store",
      fields: [
        "id",
        "name",
        "metadata",
        "supported_currencies.*",
        "default_currency_code",
      ],
    })

    const store = stores?.[0] || null
    res.json({ store })
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to fetch store", store: null })
  }
}
