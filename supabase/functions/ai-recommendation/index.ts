import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DISCLAIMER =
  "AI recommendations are informational only and do not constitute veterinary diagnosis, treatment, or prescriptions. Always confirm suitability with a licensed veterinarian, especially for pets with allergies or health conditions.";

interface ProductRow {
  id: string;
  name: string;
  description: string;
  ingredients: string;
  nutritional_information: string;
  price: number;
  stock_quantity: number;
  image_url: string | null;
  categories?: { name: string } | null;
}

interface GeminiItem {
  product_id?: unknown;
  reason?: unknown;
  limitations?: unknown;
}

interface ValidatedRecommendation {
  product_id: string;
  name: string;
  category: string | null;
  image_url: string | null;
  price: number;
  stock_quantity: number;
  ingredients: string;
  nutritional_information: string;
  reason: string;
  limitations: string;
  allergy_warnings: string[];
  has_allergy_conflict: boolean;
  ingredients_unknown: boolean;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function parseAllergyTokens(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const ignored = new Set(["none", "n/a", "na", "nil", "no", "no allergies", "nothing", "-"]);
  return raw
    .split(/[,;/\n]+/)
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length >= 2 && !ignored.has(token));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function checkAllergyConflicts(
  allergyTokens: string[],
  product: ProductRow,
): { warnings: string[]; ingredientsUnknown: boolean } {
  const ingredientsText = (product.ingredients ?? "").trim();
  const ingredientsUnknown = ingredientsText.length === 0;
  const warnings: string[] = [];

  if (allergyTokens.length > 0 && ingredientsUnknown) {
    warnings.push(
      "Ingredients are not listed for this product — suitability against your pet's allergies cannot be confirmed.",
    );
    return { warnings, ingredientsUnknown };
  }

  const haystack = `${ingredientsText} ${product.name}`.toLowerCase();
  for (const allergen of allergyTokens) {
    const pattern = new RegExp(`\\b${escapeRegExp(allergen)}\\w*\\b`, "i");
    if (pattern.test(haystack)) {
      warnings.push(
        `Potential allergy conflict: contains or mentions "${allergen}".`,
      );
    }
  }

  return { warnings, ingredientsUnknown };
}

function extractGeminiJson(rawText: string): { summary?: string; recommendations: GeminiItem[] } {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const parsed = JSON.parse(cleaned) as {
    summary?: unknown;
    recommendations?: unknown;
  };

  return {
    summary: typeof parsed.summary === "string" ? parsed.summary.trim() : undefined,
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed. Use POST." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  const geminiModel = Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return jsonResponse({ error: "Supabase server configuration missing." }, 500);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return jsonResponse({ error: "Missing Authorization header." }, 401);
  }

  let petId = "";
  try {
    const body = (await req.json()) as { pet_id?: unknown };
    petId = typeof body.pet_id === "string" ? body.pet_id.trim() : "";
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  if (!petId) {
    return jsonResponse({ error: "pet_id is required." }, 400);
  }

  // Client scoped to caller's JWT so RLS enforces pet ownership
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: "Unauthorized session." }, 401);
  }

  if (!geminiApiKey) {
    return jsonResponse(
      {
        error:
          "GEMINI_API_KEY is not configured in Supabase Edge Function Secrets yet.",
      },
      503,
    );
  }

  // Fetch selected pet (RLS guarantees owner or admin)
  const { data: pet, error: petError } = await userClient
    .from("pets")
    .select(
      "id, owner_id, name, species, breed, age, weight, gender, allergies, dietary_preferences",
    )
    .eq("id", petId)
    .maybeSingle();

  if (petError) {
    return jsonResponse({ error: "Failed to fetch pet profile." }, 500);
  }
  if (!pet) {
    return jsonResponse({ error: "Pet profile not found or access denied." }, 404);
  }

  // Fetch ONLY approved marketplace products with ingredients & nutrition
  const { data: products, error: prodError } = await userClient
    .from("products")
    .select(
      "id, name, description, ingredients, nutritional_information, price, stock_quantity, image_url, categories(name)",
    )
    .eq("approval_status", "approved")
    .gt("stock_quantity", 0)
    .limit(50);

  if (prodError) {
    return jsonResponse({ error: "Failed to fetch approved products." }, 500);
  }

  const catalog = (products ?? []) as unknown as ProductRow[];
  if (catalog.length === 0) {
    return jsonResponse(
      {
        error:
          "No approved, in-stock products are currently available in the marketplace to recommend.",
      },
      400,
    );
  }

  const productMap = new Map<string, ProductRow>(catalog.map((p) => [p.id, p]));
  const allergyTokens = parseAllergyTokens(pet.allergies);

  // Build compact catalog context for Gemini (no unnecessary user PII)
  const catalogContext = catalog.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.categories?.name ?? null,
    description: p.description,
    ingredients: p.ingredients || "UNKNOWN",
    nutritional_information: p.nutritional_information || "UNKNOWN",
    price: p.price,
  }));

  const prompt = [
    "You are a careful pet nutrition assistant for Petopia.",
    "Recommend up to 3 suitable products ONLY from the approved catalog JSON below.",
    "RULES:",
    "1. NEVER invent product IDs. Every product_id MUST match an exact `id` from the catalog.",
    "2. Prioritize pet species (Cat/Dog), age, weight, dietary preferences, and avoid listed allergies.",
    "3. If a product has ingredients marked UNKNOWN, clearly state that suitability cannot be confirmed.",
    "4. Do NOT diagnose medical conditions or prescribe treatments.",
    "5. Respond ONLY with valid JSON matching this exact structure:",
    '{"summary": "short overall note", "recommendations": [{"product_id": "exact-uuid", "reason": "why it may suit this pet", "limitations": "caveats or unknowns"}]}',
    "",
    `PET PROFILE: ${JSON.stringify({
      name: pet.name,
      species: pet.species,
      breed: pet.breed || "Unknown",
      age_years: pet.age,
      weight_kg: pet.weight,
      gender: pet.gender,
      allergies: pet.allergies || "None listed",
      dietary_preferences: pet.dietary_preferences || "None listed",
    })}`,
    "",
    `APPROVED CATALOG: ${JSON.stringify(catalogContext)}`,
  ].join("\n");

  let geminiPayload: { summary?: string; recommendations: GeminiItem[] };
  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel,
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiApiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("Gemini API error:", geminiRes.status, errText.slice(0, 300));
      return jsonResponse(
        { error: `AI service returned an error (${geminiRes.status}). Check your GEMINI_API_KEY and quota.` },
        502,
      );
    }

    const geminiData = (await geminiRes.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!rawText) {
      return jsonResponse({ error: "AI returned an empty response." }, 502);
    }

    geminiPayload = extractGeminiJson(rawText);
  } catch (err) {
    console.error("Gemini request/parse error:", err);
    return jsonResponse(
      { error: "Failed to parse a valid recommendation from the AI service." },
      502,
    );
  }

  // Validate product IDs strictly & perform independent deterministic allergy checks
  const seenIds = new Set<string>();
  const validated: ValidatedRecommendation[] = [];

  for (const item of geminiPayload.recommendations) {
    const productId = typeof item.product_id === "string" ? item.product_id.trim() : "";
    if (!productId || seenIds.has(productId)) continue;

    const realProduct = productMap.get(productId);
    if (!realProduct) continue; // Reject any invented or unapproved product ID

    seenIds.add(productId);
    const { warnings, ingredientsUnknown } = checkAllergyConflicts(
      allergyTokens,
      realProduct,
    );

    validated.push({
      product_id: realProduct.id,
      name: realProduct.name,
      category: realProduct.categories?.name ?? null,
      image_url: realProduct.image_url,
      price: Number(realProduct.price),
      stock_quantity: realProduct.stock_quantity,
      ingredients: realProduct.ingredients,
      nutritional_information: realProduct.nutritional_information,
      reason:
        typeof item.reason === "string" && item.reason.trim()
          ? item.reason.trim()
          : "Selected from the approved catalog based on your pet profile.",
      limitations:
        typeof item.limitations === "string" && item.limitations.trim()
          ? item.limitations.trim()
          : ingredientsUnknown
            ? "Ingredients are not listed; suitability cannot be confirmed."
            : "Always check the physical product label before feeding.",
      allergy_warnings: warnings,
      has_allergy_conflict: warnings.some((w) => w.startsWith("Potential allergy conflict")),
      ingredients_unknown: ingredientsUnknown,
    });

    if (validated.length >= 3) break;
  }

  const resultRecord = {
    summary:
      geminiPayload.summary ||
      `Generated ${validated.length} recommendation(s) from approved Petopia products for ${pet.name}.`,
    pet_allergies_checked: allergyTokens,
    recommendations: validated,
    model: geminiModel,
    generated_at: new Date().toISOString(),
  };

  // Persist using service role (clients only have SELECT access on ai_recommendations)
  const adminClient = createClient(supabaseUrl, supabaseServiceKey);
  const { data: savedRow, error: saveError } = await adminClient
    .from("ai_recommendations")
    .insert({
      owner_id: pet.owner_id,
      pet_id: pet.id,
      recommendation_result: resultRecord,
      recommended_product_ids: validated.map((r) => r.product_id),
      disclaimer: DISCLAIMER,
    })
    .select("id, owner_id, pet_id, recommendation_result, recommended_product_ids, disclaimer, created_at")
    .single();

  if (saveError) {
    console.error("Failed to save recommendation:", saveError.message);
    return jsonResponse({ error: "Generated recommendations, but failed to save history." }, 500);
  }

  return jsonResponse({ recommendation: savedRow }, 200);
});
