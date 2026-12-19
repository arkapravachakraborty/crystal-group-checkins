import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { z } from "zod";
import { GEMINI_MODEL, getGeminiClient, mapGeminiError } from "@/lib/gemini";
import type { CoachFeedbackResponse } from "@/types/ai";

const coachFeedbackSchema = z.object({
  employeeName: z.string().trim().min(1, "Employee name is required.").max(120),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Month must use YYYY-MM format."),
  scores: z.object({
    outputQuality: z.number().int().min(1).max(5),
    attendance: z.number().int().min(1).max(5),
    teamwork: z.number().int().min(1).max(5),
  }),
  draftComment: z
    .string()
    .trim()
    .min(3, "Please write at least a brief draft comment before enhancing.")
    .max(2000, "Draft comment must be 2000 characters or fewer."),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = coachFeedbackSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid request payload.";
    return NextResponse.json(
      { error: firstIssue, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { employeeName, month, scores, draftComment } = parsed.data;

  try {
    const ai = getGeminiClient();

    const prompt = `You are an experienced HR & engineering leadership coach helping a manager at Crystal Group write constructive, specific, bias-free monthly check-in feedback.

Context:
- Employee: ${employeeName}
- Review Month: ${month}
- Scores (1 = Needs Focus, 5 = Exceptional):
  - Output Quality: ${scores.outputQuality}/5
  - Attendance: ${scores.attendance}/5
  - Teamwork: ${scores.teamwork}/5
- Manager's raw draft note:
"""
${draftComment}
"""

Instructions:
1. Rewrite the draft into clear, empathetic, objective, and actionable feedback (2–4 concise sentences).
2. Preserve the manager's actual intent and align the tone honestly with the numerical scores above—do NOT sugarcoat low scores or exaggerate praise.
3. Avoid vague clichés, personal bias, or accusatory phrasing. Focus on observable behavior and practical next steps.
4. Provide a brief "coachingNote" (1 short sentence) explaining what you improved or suggesting a quick follow-up question for the 1:1.
5. Return strictly JSON matching the requested schema.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rewrittenComment: {
              type: Type.STRING,
              description:
                "Constructive, specific, bias-free rewrite of the manager's draft feedback preserving original intent.",
            },
            coachingNote: {
              type: Type.STRING,
              description:
                "One concise sentence explaining what improved or a tip for the 1:1 conversation.",
            },
          },
          required: ["rewrittenComment", "coachingNote"],
        },
        temperature: 0.4,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Please try again." },
        { status: 500 }
      );
    }

    const result = JSON.parse(text) as CoachFeedbackResponse;

    if (!result.rewrittenComment || !result.coachingNote) {
      return NextResponse.json(
        { error: "Unexpected response format from AI model." },
        { status: 500 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error("[POST /api/ai/coach-feedback]", err);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}
