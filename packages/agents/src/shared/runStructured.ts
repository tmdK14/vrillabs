import { ZodSchema, ZodArray } from "zod";
import { callLLM } from "./llm";

function extractJSON(text: string): string {
  // Try fenced code block first
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();

  // Find whichever JSON root starts first: [ or {
  const brace = text.indexOf("{");
  const bracket = text.indexOf("[");

  let start: number;
  let open: string;
  let close: string;

  if (brace === -1 && bracket === -1) return text.trim();
  if (brace === -1 || (bracket !== -1 && bracket < brace)) {
    start = bracket; open = "["; close = "]";
  } else {
    start = brace; open = "{"; close = "}";
  }

  // Walk forward tracking depth and string context
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escaped)          { escaped = false; continue; }
    if (ch === "\\" && inString) { escaped = true; continue; }
    if (ch === '"')        { inString = !inString; continue; }
    if (inString)          continue;
    if (ch === open)       depth++;
    else if (ch === close) { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }

  return text.slice(start).trim();
}

/**
 * If the schema is an array schema and the model returned a wrapped object
 * like { "items": [...] } or { "experiments": [...] }, unwrap the first
 * array-valued property automatically.
 */
function unwrapIfNeeded<T>(parsed: unknown, schema: ZodSchema<T>): unknown {
  if (
    schema instanceof ZodArray &&
    parsed !== null &&
    typeof parsed === "object" &&
    !Array.isArray(parsed)
  ) {
    const values = Object.values(parsed as Record<string, unknown>);
    const firstArray = values.find(Array.isArray);
    if (firstArray) return firstArray;
  }
  return parsed;
}

const JSON_REMINDER = `
Return ONLY valid JSON.
No explanation.
No markdown.
No extra text.`;

export async function runStructured<T>({
  system,
  user,
  schema,
}: {
  system: string;
  user: string;
  schema: ZodSchema<T>;
}): Promise<T> {
  const MAX_RETRIES = 3;
  const systemWithReminder = `${system}\n\n${JSON_REMINDER}`;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const raw = await callLLM(systemWithReminder, user);
      const jsonText = extractJSON(raw);
      const parsed = unwrapIfNeeded(JSON.parse(jsonText), schema);
      return schema.parse(parsed);
    } catch (err) {
      const isLast = attempt === MAX_RETRIES - 1;
      console.warn(
        `runStructured attempt ${attempt + 1}/${MAX_RETRIES} failed:`,
        err instanceof Error ? err.message : err
      );
      if (isLast) {
        throw new Error(
          `Failed to produce valid structured output after ${MAX_RETRIES} attempts`
        );
      }
    }
  }

  throw new Error("Unreachable");
}
