// Server-side recipe and swap generator for Kcal Kit (Vercel).
// Needs the GEMINI_API_KEY environment variable (free Google AI Studio key).

const LIMIT = Number(process.env.RATE_LIMIT_PER_HOUR || 30);
const DIETS = ["Vegetarian", "Eggetarian", "Non-vegetarian", "Vegan", "Jain"];
const MEALS = ["Lunch", "Dinner", "Breakfast", "Snack", "Dessert"];
const hits = new Map();

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d; };

function recipePrompt(b) {
  const ing = clean(b.ingredients, 400);
  if (!ing) return null;
  const kcal = num(b.kcal, 50, 3000, 450);
  const sv = num(b.servings, 1, 8, 1);
  const diet = DIETS.includes(b.diet) ? b.diet : "Vegetarian";
  const meal = MEALS.includes(b.meal) ? b.meal : "Lunch";
  const cuisine = clean(b.cuisine, 80) || "any";
  return `Write one recipe as JSON.
Ingredients on hand: ${ing}
Target: about ${kcal} kcal per serving, ${sv} serving(s). Diet: ${diet}. Meal: ${meal}. Cuisine or style: ${cuisine}.
Rules: build the dish mainly from the ingredients on hand; you may add common pantry items (salt, spices, water, a little oil). If the ingredients listed are not food, reply {"error":"not_food"}. Give each ingredient an exact amount in grams or ml with a household measure in brackets, and its calories, protein, carbs and fat for that amount, from standard nutrition data (USDA FoodData Central, or the Indian Food Composition Tables for Indian foods). Choose amounts so total kcal divided by servings is within 5% of the target. Steps are short and include times. "swaps" holds up to 3 ways to cut or add calories, each with the kcal change.
Reply with JSON only in this shape: {"title":string,"summary":string,"servings":number,"minutes":number,"ingredients":[{"item":string,"amount":string,"kcal":number,"protein_g":number,"carbs_g":number,"fat_g":number}],"steps":[string],"swaps":[string]}`;
}

function swapsPrompt(b) {
  const food = clean(b.food, 120);
  if (!food) return null;
  return `Suggest 3 lower-calorie swaps for this food and portion: ${food}
If it is not a food, reply {"error":"not_food"}. Swaps should feel similar to eat, use everyday ingredients, and give calories for a comparable portion from standard nutrition data. Order them from smallest to biggest saving. Each note is one practical sentence.
Reply with JSON only: {"food":string,"original_kcal":number,"swaps":[{"swap":string,"kcal":number,"note":string}]}`;
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export async function POST(req) {
  if (!process.env.GEMINI_API_KEY) return json({ error: "not_configured" }, 503);

  const ip = (req.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (recent.length >= LIMIT) return json({ error: "rate_limited" }, 429);
  recent.push(now); hits.set(ip, recent);

  let body;
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const prompt = body.kind === "recipe" ? recipePrompt(body) : body.kind === "swaps" ? swapsPrompt(body) : null;
  if (!prompt) return json({ error: "bad_request" }, 400);

  try {
    const text = await gemini(prompt);
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    const out = JSON.parse(text.slice(start, end + 1));
    if (out.error) return json(out, 422);
    return json(out);
  } catch (e) {
    if (e.status === 429) return json({ error: "rate_limited" }, 429);
    console.error("AI error", e.status || "", e.message || e);
    return json({ error: "upstream" }, 502);
  }
}

async function gemini(prompt) {
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8192 },
    }),
  });
  if (!r.ok) throw Object.assign(new Error(await r.text()), { status: r.status });
  const data = await r.json();
  return (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
}
