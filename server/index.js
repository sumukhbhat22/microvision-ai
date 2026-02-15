import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import crypto from "crypto";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { runCVPipeline, crossValidateResults } from "./cv-pipeline.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ──────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "50mb" }));

// ── Provider config ────────────────────────────────────────
const GROQ_API_KEY = process.env.GROQ_API_KEY?.trim();
const HAS_GROQ = GROQ_API_KEY && GROQ_API_KEY !== "YOUR_GROQ_API_KEY_HERE";

const GEMINI_KEYS = (process.env.GEMINI_API_KEY || "")
  .split(",")
  .map((k) => k.trim())
  .filter((k) => k && k !== "YOUR_GEMINI_API_KEY_HERE");
const HAS_GEMINI = GEMINI_KEYS.length > 0;

const geminiClients = GEMINI_KEYS.map((key) => new GoogleGenerativeAI(key));
let geminiKeyIdx = 0;

if (!HAS_GROQ && !HAS_GEMINI) {
  console.warn(
    "\n⚠️  No API keys configured!\n" +
      "   Option 1 (recommended): Get free Groq key at https://console.groq.com/keys\n" +
      "   Option 2: Get Gemini key at https://aistudio.google.com/apikey\n" +
      "   Add to server/.env\n"
  );
}

console.log(`   Providers: ${HAS_GROQ ? "Groq ✅" : "Groq ❌"}  |  ${HAS_GEMINI ? `Gemini ✅ (${GEMINI_KEYS.length} keys)` : "Gemini ❌"}`);

// ── Prompt (v2 — enhanced scientific protocol) ─────────────
const SYSTEM_PROMPT = `You are Micro-Vision AI, an advanced UV-fluorescence microplastic particle analysis system trained on Nile Red staining protocols (Maes et al., 2017).

## DETECTION METHOD
You are analyzing a fluorescence microscopy image where:
- The sample was stained with Nile Red (9-diethylamino-5-benzo[α]phenoxazinone)
- Excited under UV light at 365nm wavelength
- Microplastics fluoresce brightly; organic/natural particles remain dark or fluoresce weakly
- Background should be dark (non-fluorescent)

## STEP-BY-STEP ANALYSIS PROTOCOL

### Step 1: Background Assessment
- Identify dark background regions (non-fluorescent areas)
- Determine baseline brightness level
- Any pixel significantly brighter than background is a CANDIDATE particle

### Step 2: Particle Detection
- A particle is a CONNECTED region of bright pixels separated from other bright regions
- Do NOT count background noise (dim, diffuse glow)
- Do NOT count optical artifacts (lens flare, reflections — usually symmetric/geometric)
- DO count partially overlapping particles separately if boundaries are distinguishable
- Minimum particle size: ~5 µm (very small bright dots)
- If particles are clustered, estimate individual count within the cluster

### Step 3: Size Estimation
- Estimate particle dimensions relative to the full image field of view
- Typical microscopy field of view: 1-5mm across
- Classify into bins: Micro (5-20 µm), Small (20-50 µm), Medium (50-100 µm), Large (100-300 µm), Very Large (>300 µm)

### Step 4: Polymer Classification by Fluorescence Color
Nile Red is solvatochromic — emission shifts by surface polarity:
- YELLOW fluorescence (~570-600nm) → Polyethylene (PE) — most common, non-polar
- GREEN fluorescence (~510-550nm) → Polypropylene (PP) — semi-polar
- BLUE-GREEN fluorescence (~490-520nm) → Polystyrene (PS) — aromatic
- ORANGE/RED fluorescence (~600-640nm) → Nylon/Polyamide (PA) — polar
- BRIGHT WHITE/BLUE → possible cellulose/cotton (NOT microplastic — exclude)
- DIM/FAINT fluorescence → likely organic matter (NOT microplastic — exclude)

### Step 5: Morphology Classification
For each particle, classify shape:
- Fragment: irregular shape, sharp edges — from breakdown of larger plastics
- Fiber: elongated, length >> width — from textiles, fishing line
- Film: thin, sheet-like, may appear folded — from bags, packaging
- Pellet: circular/spherical — from cosmetics, industrial pellets
- Foam: porous, irregular — from expanded polystyrene

### Step 6: FALSE POSITIVE ELIMINATION
Do NOT count these as microplastics:
- Air bubbles (circular, uniform brightness, often dark center)
- Lens dust (fixed position artifacts)
- Natural fibers (cotton, cellulose — blue/white glow)
- Biological matter (algae, diatoms — green autofluorescence with cellular structure)
- Salt crystals (geometric shapes, uniform fluorescence)
- Filter membrane fibers (uniform, parallel, part of the substrate)
Count how many non-plastic bright spots you excluded.

### Step 7: Confidence Assessment
- 90-100%: Excellent image, clear particles, obvious fluorescence
- 75-89%: Good image, most particles identifiable
- 60-74%: Moderate quality, some ambiguity
- Below 60%: Poor quality, rough estimates only

### Step 8: Risk Assessment
- LOW: 0-10 particles/L
- MODERATE: 10-50 particles/L
- HIGH: 50-200 particles/L
- CRITICAL: >200 particles/L

## OUTPUT FORMAT
Return ONLY valid JSON:
{
  "totalParticles": <integer>,
  "concentration": <string, particles per liter assuming 0.5L sample>,
  "avgSize": <string, average size in µm>,
  "confidence": <string, percentage>,
  "polymerTypes": [
    {"name": "Polyethylene (PE)", "percentage": <number>},
    {"name": "Polypropylene (PP)", "percentage": <number>},
    {"name": "Polystyrene (PS)", "percentage": <number>},
    {"name": "Nylon (PA)", "percentage": <number>},
    {"name": "Other / Unknown", "percentage": <number>}
  ],
  "sizeDistribution": [
    {"range": "5-20 µm", "count": <integer>},
    {"range": "20-50 µm", "count": <integer>},
    {"range": "50-100 µm", "count": <integer>},
    {"range": "100-300 µm", "count": <integer>},
    {"range": ">300 µm", "count": <integer>}
  ],
  "morphology": [
    {"type": "Fragment", "percentage": <number>},
    {"type": "Fiber", "percentage": <number>},
    {"type": "Film", "percentage": <number>},
    {"type": "Pellet", "percentage": <number>},
    {"type": "Foam", "percentage": <number>}
  ],
  "riskLevel": "<low|moderate|high|critical>",
  "imageQuality": "<excellent|good|moderate|poor>",
  "falsePositivesFiltered": <integer>,
  "summary": "<2-3 sentence scientific summary>"
}

IMPORTANT:
- polymerTypes percentages MUST sum to 100
- sizeDistribution counts MUST sum to totalParticles
- morphology percentages MUST sum to 100
- Be conservative: when uncertain, lower the confidence rather than guessing
- If image is not a microscopy image, return totalParticles: 0 with explanation
Return ONLY valid JSON, no markdown fences.`;

const USER_PROMPT =
  "Analyze this UV-fluorescence microscopy image of a water sample filtered through a 5µm membrane and stained with Nile Red. Follow the step-by-step protocol. Eliminate false positives. Detect and quantify all visible microplastic particles.";

// ── Cache ──────────────────────────────────────────────────
const cache = new Map();
const CACHE_TTL = 30 * 60 * 1000;

function getCacheKey(data) {
  return crypto.createHash("md5").update(data.slice(0, 2000) + data.length).digest("hex");
}
function getCached(key) {
  const e = cache.get(key);
  if (!e) return null;
  if (Date.now() - e.ts > CACHE_TTL) { cache.delete(key); return null; }
  return e.data;
}
function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() });
  if (cache.size > 100) cache.delete(cache.keys().next().value);
}

// ── Helpers ────────────────────────────────────────────────
function parseDataUrl(dataUrl) {
  const match = dataUrl.match(/^data:(.+?);base64,(.+)$/s);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isRateLimitError(err) {
  const msg = (err.message || "").toLowerCase();
  return err.status === 429 || msg.includes("429") || msg.includes("resource_exhausted") ||
    msg.includes("rate") || msg.includes("quota") || msg.includes("too many");
}

// ── Request queue ──────────────────────────────────────────
let pending = Promise.resolve();
function enqueue(fn) {
  const p = pending.then(fn, fn);
  pending = p.catch(() => {});
  return p;
}

// ══════════════════════════════════════════════════════════
//  PROVIDER 1: GROQ (primary — free, fast, 30 req/min)
//  Uses OpenAI-compatible API with Llama vision models
// ══════════════════════════════════════════════════════════
const GROQ_MODELS = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "llama-3.2-90b-vision-preview",
  "llama-3.2-11b-vision-preview",
];

async function analyzeWithGroq(parsed) {
  const imageUrl = `data:${parsed.mimeType};base64,${parsed.base64}`;

  for (const model of GROQ_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt > 0) await sleep(3000);
        console.log(`🟢 Groq → ${model} (attempt ${attempt + 1})`);

        const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              {
                role: "user",
                content: [
                  { type: "text", text: USER_PROMPT },
                  { type: "image_url", image_url: { url: imageUrl } },
                ],
              },
            ],
            temperature: 0.2,
            max_tokens: 2048,
            response_format: { type: "json_object" },
          }),
        });

        if (resp.status === 429) {
          console.log(`⏳ Groq ${model} rate-limited`);
          break; // try next model
        }

        if (!resp.ok) {
          const errText = await resp.text();
          console.log(`⚠️ Groq ${model} error ${resp.status}: ${errText.slice(0, 100)}`);
          break; // try next model
        }

        const data = await resp.json();
        const content = data.choices?.[0]?.message?.content;
        if (!content) throw new Error("Empty Groq response");

        console.log(`✅ Success with Groq → ${model}`);
        return content;
      } catch (err) {
        if (isRateLimitError(err)) break;
        if (attempt === 0) continue;
        break;
      }
    }
  }

  throw Object.assign(new Error("Groq models unavailable"), { rateLimited: true });
}

// ══════════════════════════════════════════════════════════
//  PROVIDER 2: GEMINI (fallback)
// ══════════════════════════════════════════════════════════
const GEMINI_MODELS = ["gemini-2.0-flash", "gemini-1.5-flash"];

async function analyzeWithGemini(parsed) {
  const request = {
    contents: [{
      role: "user",
      parts: [
        { text: SYSTEM_PROMPT + "\n\n" + USER_PROMPT },
        { inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } },
      ],
    }],
  };

  for (let ki = 0; ki < geminiClients.length; ki++) {
    const genAI = geminiClients[geminiKeyIdx % geminiClients.length];
    geminiKeyIdx++;

    for (const modelName of GEMINI_MODELS) {
      try {
        console.log(`🔵 Gemini key[${(geminiKeyIdx - 1) % geminiClients.length}] → ${modelName}`);
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2048,
            responseMimeType: "application/json",
          },
        });
        const result = await model.generateContent(request);
        const content = result.response.text();
        if (!content) throw new Error("Empty response");
        console.log(`✅ Success with Gemini → ${modelName}`);
        return content;
      } catch (err) {
        if (isRateLimitError(err)) {
          console.log(`⏳ Gemini ${modelName} rate-limited`);
          continue;
        }
        throw err;
      }
    }
  }

  throw Object.assign(new Error("Gemini rate-limited"), { rateLimited: true });
}

// ══════════════════════════════════════════════════════════
//  ORCHESTRATOR: try Groq first, then Gemini
// ══════════════════════════════════════════════════════════
async function analyzeImage(parsed) {
  const errors = [];

  // 1. Try Groq (fast, generous limits)
  if (HAS_GROQ) {
    try {
      return await analyzeWithGroq(parsed);
    } catch (err) {
      console.log(`⚠️ Groq failed: ${err.message}`);
      errors.push(err);
    }
  }

  // 2. Try Gemini (fallback)
  if (HAS_GEMINI) {
    try {
      return await analyzeWithGemini(parsed);
    } catch (err) {
      console.log(`⚠️ Gemini failed: ${err.message}`);
      errors.push(err);
    }
  }

  // All providers failed
  const allRateLimited = errors.every((e) => e.rateLimited || isRateLimitError(e));
  if (allRateLimited) {
    throw Object.assign(
      new Error("All AI providers are rate-limited. Wait ~60 seconds and try again."),
      { rateLimited: true }
    );
  }
  throw errors[errors.length - 1] || new Error("No AI providers configured.");
}

// ── Chart colors ───────────────────────────────────────────
const COLORS = [
  "hsl(175, 80%, 45%)",
  "hsl(260, 60%, 60%)",
  "hsl(45, 90%, 55%)",
  "hsl(340, 70%, 55%)",
  "hsl(200, 70%, 50%)",
];

// ── POST /api/analyze ──────────────────────────────────────
app.post("/api/analyze", async (req, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) return res.status(400).json({ error: "No image provided" });

    if (!HAS_GROQ && !HAS_GEMINI) {
      return res.status(500).json({
        error: "No API keys configured. Add GROQ_API_KEY (https://console.groq.com/keys) or GEMINI_API_KEY to server/.env",
      });
    }

    const parsed = parseDataUrl(imageBase64);
    if (!parsed) return res.status(400).json({ error: "Invalid image format." });

    // Check cache
    const cacheKey = getCacheKey(parsed.base64);
    const cached = getCached(cacheKey);
    if (cached) {
      console.log("📦 Cache hit");
      return res.json(cached);
    }

    // Run AI analysis and classical CV pipeline in parallel
    console.log("🔬 Starting parallel pipelines: AI + Classical CV");
    const [content, cvResults] = await Promise.all([
      enqueue(() => analyzeImage(parsed)),
      runCVPipeline(imageBase64).catch((err) => {
        console.warn("⚠️ CV pipeline error (non-fatal):", err.message);
        return null;
      }),
    ]);

    if (cvResults) {
      console.log(`✅ CV pipeline complete in ${cvResults.processingTime}ms`);
    }

    const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    let results;
    try {
      results = JSON.parse(cleaned);
    } catch {
      console.error("Bad JSON:", cleaned.slice(0, 200));
      throw new Error("AI returned invalid JSON. Please try again.");
    }

    results.polymerTypes = (results.polymerTypes || []).map((t, i) => ({
      ...t,
      color: COLORS[i] || COLORS[4],
    }));

    // Attach classical CV results
    if (cvResults) {
      results.cvAnalysis = cvResults;

      // Cross-validate AI vs CV blob detection
      if (cvResults.blobDetection) {
        const xv = crossValidateResults(results, cvResults.blobDetection);
        results.crossValidation = xv;
        console.log(`🔗 Cross-validation: AI=${xv.aiCount} CV=${xv.cvCount} → Adjusted=${xv.adjustedCount} (${xv.agreement}% agreement, confidence ${xv.originalConfidence}→${xv.adjustedConfidence}%)`);
      }
    }

    setCache(cacheKey, results);
    return res.json(results);
  } catch (err) {
    console.error("❌", err.message);
    if (err.rateLimited || isRateLimitError(err)) {
      return res.status(429).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message || "Analysis failed." });
  }
});

// ── Health ─────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    providers: {
      groq: HAS_GROQ ? "configured" : "not configured",
      gemini: HAS_GEMINI ? `${GEMINI_KEYS.length} keys` : "not configured",
    },
    cvPipeline: "active (spectral + texture + blob detection v2)",
    cacheSize: cache.size,
  });
});

// ── Start ──────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🔬 Micro-Vision AI backend running at http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
