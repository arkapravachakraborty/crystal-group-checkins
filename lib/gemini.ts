import { GoogleGenAI } from "@google/genai";

/**
 * Default free-tier Gemini model. Override anytime via the GEMINI_MODEL env var
 * (e.g., `gemini-3.5-flash-lite` for ultra-lightweight tasks or `gemini-3.8-flash`).
 */
export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";

let cachedClient: GoogleGenAI | null = null;

/**
 * Server-side singleton initializer for the Google Gen AI SDK.
 * Never import this module from a Client Component.
 */
export function getGeminiClient(): GoogleGenAI {
  if (typeof window !== "undefined") {
    throw new Error("lib/gemini.ts must only be used on the server.");
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your .env.local file and restart the server."
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }

  return cachedClient;
}

export interface GeminiErrorPayload {
  status: number;
  error: string;
}

/**
 * Maps errors thrown by `@google/genai` or configuration checks into clean HTTP responses.
 */
export function mapGeminiError(err: unknown): GeminiErrorPayload {
  const message =
    err instanceof Error ? err.message : "An unexpected AI service error occurred.";
  const lower = message.toLowerCase();

  // Check for missing API key configuration
  if (lower.includes("gemini_api_key is not configured")) {
    return {
      status: 500,
      error: message,
    };
  }

  // Check SDK status property if present
  const statusProp =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status: unknown }).status)
      : NaN;

  if (
    statusProp === 429 ||
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota")
  ) {
    return {
      status: 429,
      error:
        "Gemini API rate limit reached. Please wait a moment and try again.",
    };
  }

  if (statusProp === 400 || lower.includes("api key not valid") || lower.includes("invalid_argument")) {
    return {
      status: statusProp === 400 ? 400 : 500,
      error: lower.includes("api key")
        ? "Invalid GEMINI_API_KEY. Please verify your key in .env.local."
        : "The AI request could not be processed. Please check your input and try again.",
    };
  }

  if (statusProp === 404 || lower.includes("not found")) {
    return {
      status: 500,
      error: `Configured Gemini model "${GEMINI_MODEL}" was not found. Check GEMINI_MODEL in .env.local.`,
    };
  }

  return {
    status: 500,
    error: "Failed to generate AI response. Please try again shortly.",
  };
}
