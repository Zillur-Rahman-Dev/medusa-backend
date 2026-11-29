import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const query = req.scope.resolve("query")

    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: [
        "id",
        "code",
        "is_automatic",
        "type",
        "status",
        "metadata",
        "campaign.*",
        "application_method.*",
        "application_method.target_rules.*",
        "application_method.target_rules.values.*",
        "application_method.buy_rules.*",
        "application_method.buy_rules.values.*",
      ],
      filters: {
        status: "active",
      },
    })

    res.json({ promotions: promotions || [] })
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to list promotions", promotions: [] })
  }
}
