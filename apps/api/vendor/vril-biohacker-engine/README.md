# vril-biohacker-engine

Standalone biohacker lab analysis engine powered by Claude AI. Analyzes bloodwork through the lens of **optimal health** — not just conventional "normal" ranges — to detect suboptimal function before disease manifests.

Follows the biohacker biomarker stack: ~32 markers across 3 tiers covering performance optimization, peptide protocol safety monitoring, and longevity tracking.

Built for [VRIL Labs](https://vril.com). Zero frontend dependencies. Pure backend/SDK.

---

## Installation

```bash
npm install vril-biohacker-engine
```

Requires Node.js 18+. You'll need an [Anthropic API key](https://console.anthropic.com).

---

## Quick Start

```ts
import { analyzeBiohackerLab } from "vril-biohacker-engine";

const result = await analyzeBiohackerLab({
  labData: {
    "Glucose (Fasting)": 94,
    "HbA1c": 5.1,
    "Insulin (Fasting)": 8.2,
    "Total Cholesterol": 226,
    "LDL Cholesterol": 141,
    "HDL Cholesterol": 75,
    "Triglycerides": 58,
    "Vitamin D (25-OH)": 28.5,
    "TSH": 1.67,
    "Ferritin": 45,
    "hs-CRP": 0.4,
  },
  patientContext: {
    age: 33,
    sex: "male",
    goals: ["longevity", "cardiovascular health", "performance"],
    flagged: ["Total Cholesterol 226 (High)", "LDL 141 (High)", "Vitamin D 28.5 (Low)"],
  },
  apiKey: process.env.ANTHROPIC_API_KEY,
});

if (result.success) {
  const { data, usage, model } = result;
  console.log("Score:", data.healthReport.score);
  console.log("Biological Age:", data.healthReport.biologicalAge.estimate);
  console.log("Issues:", data.monitoredIssues.map(i => i.title));
  console.log("Tokens used:", usage.totalTokens);
} else {
  console.error("Analysis failed:", result.error);
}
```

---

## API Reference

### `analyzeBiohackerLab(options)`

Core function. Calls Claude, validates the response against the Zod schema, and returns a structured action plan.

```ts
const result = await analyzeBiohackerLab({
  labData,        // required — see "Lab Data Format" below
  patientContext, // optional — age, sex, goals, peptide usage, etc.
  apiKey,         // optional — falls back to ANTHROPIC_API_KEY env var
  model,          // optional — defaults to "claude-opus-4-5"
  temperature,    // optional — defaults to 0 (deterministic)
  maxTokens,      // optional — defaults to 10000
  debug,          // optional — logs raw responses and timing
});
```

**Returns `AnalyzeResponse`:**

```ts
// Success
{
  success: true,
  data: AnalysisResult,   // full structured action plan
  usage: {
    inputTokens: number,
    outputTokens: number,
    totalTokens: number,
  },
  model: string,           // model ID that was used
}

// Failure
{
  success: false,
  error: string,
}
```

---

### `generateActionPlanPDF(data, options)`

Generates a multi-page A4 PDF action plan from an `AnalysisResult`.

```ts
import { analyzeBiohackerLab } from "vril-biohacker-engine";
import { generateActionPlanPDF } from "vril-biohacker-engine/pdf"; // built separately

await generateActionPlanPDF(result.data, {
  patientName: "Gregory",
  date: "Jan 9, 2026",
  outputPath: "./output/action-plan.pdf",
});
```

> **Note:** Import from `../src/pdf/generate` in development, or build and import from `dist/pdf/generate` after `npm run build`.

---

### `generatePrompt({ labData, patientContext })`

Returns the exact `{ system, user }` prompt strings that would be sent to Claude — useful for debugging without making an API call.

```ts
import { generatePrompt } from "vril-biohacker-engine";

const { system, user } = generatePrompt({
  labData: { "Glucose (Fasting)": 94 },
  patientContext: { age: 33, sex: "male" },
});
console.log(user);
```

---

### `scoreBiomarkers(labData)`

Scores markers against the biohacker optimal ranges locally — no API call needed.

```ts
import { scoreBiomarkers } from "vril-biohacker-engine";

const scores = scoreBiomarkers({
  "Glucose (Fasting)": 94,
  "HbA1c": 5.1,
  "hs-CRP": 0.4,
});

scores.forEach(s => {
  console.log(`${s.name}: ${s.status} (${s.score}/100)`);
});
```

---

### `normalizeLabData(labData)`

Normalizes raw input — handles string values, `{ value, unit }` objects, and name variations.

### `validateInput(labData, patientContext?)`

Pre-flight validation. Returns `{ valid, errors, warnings }`.

### `findBiomarkerReference(name)`

Looks up a marker's conventional and optimal ranges by name (fuzzy match).

### `callClaude(options)`

Low-level LLM abstraction. Swap this function to change providers.

```ts
import { callClaude } from "vril-biohacker-engine";

const { text, usage, model } = await callClaude({
  system: "You are a helpful assistant.",
  userInput: "Hello",
  apiKey: process.env.ANTHROPIC_API_KEY!,
});
```

---

## Output Schema

```ts
type AnalysisResult = {
  healthReport: {
    score: number;                    // 0–100, scored against biohacker optimal ranges
    scoreLabel: string;               // e.g. "You're very healthy. Keep going!"
    biologicalAge: {
      estimate: number | null;        // estimated biological age
      comparison: string | null;      // e.g. "2 years younger than your actual age"
    };
    biomarkerSummary: {
      optimal: number;                // count within biohacker optimal range
      inRange: number;                // within conventional range, not optimal
      outOfRange: number;             // outside conventional range
    };
    categoryGrades: Array<{
      name: string;                   // e.g. "Metabolism", "Heart", "Hormones"
      grade: "A" | "B" | "C" | "D" | "F";
    }>;
  };

  monitoredIssues: Array<{
    title: string;                    // action-oriented: "Fix X to [benefit]"
    priority: "high" | "medium" | "low";
    summary: string;
    markers: Array<{
      name: string;
      status: "optimal" | "normal" | "out_of_range";
      value: string;                  // e.g. "141 mg/dL"
    }>;
    whatThisMeans: string;            // personalized clinical significance
    potentialCauses: string;          // likely root causes for this patient
    recommendedActions: Array<{
      label: string;                  // e.g. "Supplementation", "Re-test", "Dietary Changes"
      detail: string;
    }>;
  }>;

  protocol: {
    lifestyle: {
      sleep: string[];
      exercise: string[];
      stress: string[];
      environment: string[];
    };
    nutrition: Array<{
      title: string;
      whatItLooksLike: string;
      whyAdoptThis: string;
      examples: string[];
    }>;
    supplements: Array<{
      name: string;                   // includes form + dose e.g. "Vitamin D3 5000 IU"
      whatItIs: string;
      whyItMatters: string;
      howToTakeIt: string;            // exact dosage, timing, interactions
    }>;
    diagnosticTests: Array<{
      name: string;
      whatItIs: string;
      whyTestIt: string;
    }>;
  };

  disclaimer: string;
};
```

---

## Lab Data Format

Pass markers as key-value pairs. The key is the marker name (case-insensitive, fuzzy-matched against the reference library):

```ts
const labData = {
  // Simple numeric value (unit is looked up from reference)
  "Glucose (Fasting)": 94,
  "HbA1c": 5.1,

  // Or with explicit unit
  "Vitamin D (25-OH)": { value: 28.5, unit: "ng/mL" },
};
```

---

## Biomarker Stack

The engine applies **biohacker-calibrated optimal ranges** — stricter than conventional lab ranges — across 3 tiers:

### Tier 1 — Foundation (retest every 3–6 months)

| Category | Markers |
|---|---|
| Metabolic | Fasting Glucose, HbA1c, Fasting Insulin, HOMA-IR, Uric Acid |
| GH Axis | IGF-1, GH Serum |
| Hormones (M) | Total & Free Testosterone, SHBG, Estradiol, DHEA-S, Cortisol, LH, FSH |
| Inflammation | hs-CRP, IL-6, ESR, Homocysteine, Creatine Kinase (CK) |
| Lipids / CV | ApoB *(primary marker)*, Lp(a), LDL-C, HDL-C, Triglycerides, VEGF |
| Organ Safety | ALT, AST, eGFR, Creatinine, CBC |
| Thyroid | TSH, Free T3, Free T4, Reverse T3 |
| Nutrients | Ferritin *(athlete floor 35+)*, Vitamin D *(target 40–60 ng/mL)*, Magnesium, Zinc, B12 |

### Tier 2 — Longevity (annually or around major protocol changes)

NAD+, Biological Age Score, Telomere Length, CoQ10, Leptin, Omega-3 Index

### Peptide → Marker Map (test at 0, 4, 8 weeks)

| Peptide | Watch markers |
|---|---|
| Sermorelin / Ipamorelin / CJC-1295 | IGF-1 · GH serum · fasting glucose · HbA1c |
| MK-677 (Ibutamoren) | IGF-1 · fasting glucose (serial) · HbA1c · insulin |
| BPC-157 | hs-CRP · CK · ALT/AST · VEGF |
| TB-500 | CK · VEGF · ferritin · CBC |
| Epitalon | Telomere length · IGF-1 · biological age |
| Thymosin Alpha-1 | IL-6 · hs-CRP · CBC (WBC differential) |
| GLP-1s (Semaglutide / Tirzepatide) | Fasting insulin · HOMA-IR · ApoB · thyroid · leptin |
| NAD+ / NMN / NR | NAD+ intracellular · biological age · CoQ10 |

---

## VRIL Labs Integration

### Next.js API route

```ts
// app/api/analyze/route.ts
import { analyzeBiohackerLab } from "vril-biohacker-engine";

export async function POST(req: Request) {
  const { labData, patientContext } = await req.json();

  const result = await analyzeBiohackerLab({
    labData,
    patientContext,
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  if (!result.success) {
    return Response.json({ error: result.error }, { status: 500 });
  }

  return Response.json({
    data: result.data,
    usage: result.usage,
    model: result.model,
  });
}
```

### Background job / queue worker

```ts
import { analyzeBiohackerLab } from "vril-biohacker-engine";

export async function processLabAnalysis(job: {
  labData: Record<string, unknown>;
  patientContext: Record<string, unknown>;
}) {
  const result = await analyzeBiohackerLab({
    labData: job.labData,
    patientContext: job.patientContext,
    apiKey: process.env.ANTHROPIC_API_KEY,
    debug: process.env.NODE_ENV !== "production",
  });

  if (!result.success) throw new Error(result.error);

  await saveAnalysisResult(result.data);

  return {
    score: result.data.healthReport.score,
    tokensUsed: result.usage.totalTokens,
  };
}
```

### Monorepo (Turborepo / Nx)

Place at `packages/biohacker-engine/` and reference in your app's `package.json`:

```json
{
  "dependencies": {
    "vril-biohacker-engine": "workspace:*"
  }
}
```

---

## Running the dev script

To run the sample Labcorp analysis script locally:

```bash
# 1. Copy .env.example → .env and add your API key
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Run the analysis
export $(grep -v '^#' .env | xargs) && node node_modules/vite-node/dist/cli.mjs scripts/run-labcorp.ts
```

Output is saved to `output/action-plan-gregory.pdf`.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes* | Anthropic API key |

*Can also be passed directly via the `apiKey` parameter.

---

## Cost Reference

Using `claude-opus-4-5` at Anthropic's current pricing ($5/M input, $25/M output):

A typical 35-marker full panel costs approximately **$0.17 per analysis** (~2,500 input tokens + ~6,500 output tokens).

---

## License

MIT
