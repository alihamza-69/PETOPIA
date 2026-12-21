import {textSimilarities,hybridScore,preferenceScore,speciesMatch} from './ranking.ts'
import { createClient } from "@supabase/supabase-js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DISCLAIMER =
  "AI recommendations are informational only and do not constitute veterinary diagnosis, treatment, or prescriptions. Always confirm suitability with a licensed veterinarian, especially for pets with allergies or health conditions.";

interface ProductRow {
  species: string|null;
  expires_on: string|null;
  similarity?: number;
  matchScore?: number;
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

interface RecommendationItem {
  product_id?: unknown;
  reason?: unknown;
  limitations?: unknown;
}

interface ValidatedRecommendation {
  match_score: number;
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

interface Suggestions {
  summary?: string;
  recommendations: RecommendationItem[];
}

function extractGeminiJson(rawText: string): Suggestions {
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

// Supabase Edge Runtime supplies this global, but functions-js omits its types.
interface EmbeddingSession {
  run(input: string, options: { mean_pool: true; normalize: true }): Promise<ArrayLike<number>>;
}
declare const Supabase: {
  ai: { Session: new (model: "gte-small") => EmbeddingSession };
};
let encoder: EmbeddingSession | undefined;

async function embed(text: string): Promise<number[]> {
  encoder ??= new Supabase.ai.Session("gte-small");
  const vector = await encoder.run(text.slice(0, 512), { mean_pool: true, normalize: true });
  if (!vector?.length) throw new Error("Empty embedding");
  return Array.from(vector);
}

async function rankCatalog(
  catalog: ProductRow[],
  pet: { species: string; age: number; breed: string; dietary_preferences?: string },
  signal: AbortSignal,
) {
  const query = await embed(
    `${pet.species} food for a ${pet.age} year old ${pet.breed}. ${pet.dietary_preferences || ""}`,
  );
  const scores = [];
  for (const product of catalog) {
    signal.throwIfAborted();
    const vector = await embed(
      [product.name, product.categories?.name, product.ingredients, product.description].join(" "),
    );
    const score = query.reduce((sum, value, i) => sum + value * vector[i], 0);
    product.similarity=score; scores.push({ score, product });
  }
  return scores.sort((a, b) => b.score - a.score).map(({ product }) => product);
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

  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(petId)) {
    return jsonResponse({ error: "A valid pet_id is required." }, 400);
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
  const products: ProductRow[] = [];
  for(let offset=0;;offset+=250){
    const {data,error}=await userClient.from("products")
      .select("id,species,expires_on,name,description,ingredients,nutritional_information,price,stock_quantity,image_url,categories(name),vendor_profiles!inner(approval_status)")
      .eq("approval_status","approved").eq("vendor_profiles.approval_status","approved").gt("stock_quantity",0)
      .order("id").range(offset,offset+249);
    if(error) return jsonResponse({error:"Failed to fetch approved products."},500);
    products.push(...(data as unknown as ProductRow[]))
    if(data.length<250)break
  }
  const {data:votes}=await userClient.from("personal_products").select("product_id,kind").neq("kind","saved")
  const feedback=new Map<string,string>((votes||[]).map(v=>[v.product_id,v.kind] as [string,string]))
  const today=new Date().toISOString().slice(0,10)
  const allergyTokens = parseAllergyTokens(pet.allergies);
  const catalog = ((products ?? []) as unknown as ProductRow[]).filter((product) => {
    const label = `${product.categories?.name ?? ""} ${product.name}`;
    if(product.expires_on&&product.expires_on<today)return false
    if(pet.age>=1 && /\b(kitten|puppy)\b/i.test(product.name))return false
    const matches=speciesMatch(pet.species,product.species,label)
    const { warnings, ingredientsUnknown } = checkAllergyConflicts(allergyTokens, product);
    return matches && !ingredientsUnknown && warnings.length === 0;
  });
  if (catalog.length === 0) {
    return jsonResponse(
      {
        error: "No matching products found. Check the species, listed ingredients, allergies and stock.",
      },
      400,
    );
  }

  const preferences=pet.dietary_preferences
  function score(products:ProductRow[],useEmbeddings:boolean){
    for(const product of products){
      const preference=preferenceScore(preferences,[product.name,product.description,product.ingredients].join(" "))
      product.matchScore=hybridScore(useEmbeddings?product.similarity??null:null,preference,feedback.get(product.id))
    }
    return products.slice().sort((a,b)=>(b.matchScore! - a.matchScore!)||a.price-b.price||a.id.localeCompare(b.id))
  }
  const shortlist=score(catalog,false)
  const productMap = new Map<string, ProductRow>(catalog.map((p) => [p.id, p]));
  const getGeminiSuggestions = async (apiKey: string): Promise<Suggestions> => {
    // Build compact catalog context for Gemini (no unnecessary user PII)
    const catalogContext = shortlist.slice(0,30).map((p) => ({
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
      `PET PROFILE: ${
        JSON.stringify({
          name: pet.name,
          species: pet.species,
          breed: pet.breed || "Unknown",
          age_years: pet.age,
          weight_kg: pet.weight,
          gender: pet.gender,
          allergies: pet.allergies || "None listed",
          dietary_preferences: pet.dietary_preferences || "None listed",
        })
      }`,
      "",
      `APPROVED CATALOG: ${JSON.stringify(catalogContext)}`,
    ].join("\n");

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${
        encodeURIComponent(
          geminiModel,
        )
      }:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(12000),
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
      throw new Error(`Gemini HTTP ${geminiRes.status}`);
    }

    const geminiData = (await geminiRes.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return extractGeminiJson(rawText);
  };

  let model = geminiModel;
  let suggestions: Suggestions | undefined;
  if (geminiApiKey) {
    try {
      const response = await getGeminiSuggestions(geminiApiKey);
      if (
        response.recommendations.some((item) =>
          typeof item?.product_id === "string" && productMap.has(item.product_id)
        )
      ) suggestions = response;
    } catch {
      console.warn("Gemini unavailable, using local catalog ranking.");
    }
  }
  if (!suggestions) {
    let matches = catalog;
    model = "gte-small";
    // Hosted workers have a strict compute budget. Use vector-space retrieval for larger catalogs.
    if(catalog.length>4){
      const scores=textSimilarities([pet.species,pet.dietary_preferences].join(" "),catalog.map(p=>[p.name,p.ingredients,p.description].join(" ")))
      catalog.forEach((p,i)=>p.similarity=scores[i])
      model="hybrid-tfidf"
    }else try {
      // A cold model download must not hold up filtered catalog results.
      const deadline = AbortSignal.timeout(15000);
      matches = await Promise.race([
        rankCatalog(shortlist.slice(0,30), pet, deadline),
        new Promise<never>((_, reject) => {
          deadline.addEventListener("abort", () => reject(deadline.reason), { once: true });
        }),
      ]);
    } catch (error) {
      console.warn("Local embeddings unavailable:", String(error).slice(0, 180));
      model = "catalog-filter";
    }
    matches=score(matches,model!=="catalog-filter")
    if(model==="gte-small")matches=matches.filter(p=>p.similarity!==undefined)
    suggestions = {
      summary: model !== "catalog-filter"
        ? `Ranked for ${pet.name} by text similarity, stated preferences and available product feedback. Match scores are relevance estimates only.`
        : "AI ranking unavailable. Showing catalog matches by species and listed ingredients.",
      recommendations: matches.slice(0, 5).map((product) => ({
        product_id: product.id,
        reason: `Listed for ${pet.species.toLowerCase()}s. Ingredients include ${
          product.ingredients.slice(0, 120)
        }.`,
        limitations:
          "Check the label for life stage, portions and allergens. Ingredient lists may be incomplete.",
      })),
    };
  }

  // Validate product IDs strictly & perform independent deterministic allergy checks
  const seenIds = new Set<string>();
  const validated: ValidatedRecommendation[] = [];

  for (const item of suggestions.recommendations) {
    const productId = typeof item?.product_id === "string" ? item.product_id.trim() : "";
    if (!productId || seenIds.has(productId)) continue;

    const realProduct = productMap.get(productId);
    if (!realProduct) continue; // Reject any invented or unapproved product ID

    seenIds.add(productId);
    const { warnings, ingredientsUnknown } = checkAllergyConflicts(
      allergyTokens,
      realProduct,
    );

    validated.push({
      match_score: realProduct.matchScore??0,
      product_id: realProduct.id,
      name: realProduct.name,
      category: realProduct.categories?.name ?? null,
      image_url: realProduct.image_url,
      price: Number(realProduct.price),
      stock_quantity: realProduct.stock_quantity,
      ingredients: realProduct.ingredients,
      nutritional_information: realProduct.nutritional_information,
      reason: typeof item.reason === "string" && item.reason.trim()
        ? item.reason.trim()
        : "Selected from the approved catalog based on your pet profile.",
      limitations: typeof item.limitations === "string" && item.limitations.trim()
        ? item.limitations.trim()
        : ingredientsUnknown
        ? "Ingredients are not listed; suitability cannot be confirmed."
        : "Always check the physical product label before feeding.",
      allergy_warnings: warnings,
      has_allergy_conflict: warnings.some((w) => w.startsWith("Potential allergy conflict")),
      ingredients_unknown: ingredientsUnknown,
    });

    if (validated.length >= 5) break;
  }

  const resultRecord = {
    summary: suggestions.summary ||
      `Generated ${validated.length} recommendation(s) from approved Petopia products for ${pet.name}.`,
    pet_allergies_checked: allergyTokens,
    recommendations: validated,
    model,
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
