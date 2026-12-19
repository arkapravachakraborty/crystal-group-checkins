import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { z } from "zod";
import { GEMINI_MODEL, getGeminiClient, mapGeminiError } from "@/lib/gemini";
import type { GrowthSummaryResponse } from "@/types/ai";

const reviewItemSchema = z.object({
  id: z.string().optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  output_quality: z.number().int().min(1).max(5),
  attendance: z.number().int().min(1).max(5),
  teamwork: z.number().int().min(1).max(5),
  comment: z.string().max(3000),
  created_at: z.string().optional(),
});

const growthSummarySchema = z.object({
  employeeId: z.string().trim().min(1, "Employee ID is required.").max(64),
  employeeName: z.string().trim().min(1, "Employee name is required.").max(120),
  reviews: z
    .array(reviewItemSchema)
    .min(1, "At least one monthly review is required to generate a growth summary.")
    .max(60),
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

  const parsed = growthSummarySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid request payload.";
    return NextResponse.json(
      { error: firstIssue, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { employeeId, employeeName, reviews } = parsed.data;

  // Sort chronologically (oldest -> newest) so the model reads trends accurately
  const chronological = [...reviews].sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  const formattedHistory = chronological
    .map(
      (r) =>
        `- Month: ${r.month} | Output Quality: ${r.output_quality}/5 | Attendance: ${r.attendance}/5 | Teamwork: ${r.teamwork}/5 | Manager Comment: "${r.comment.trim()}"`
    )
    .join("\n");

  try {
    const ai = getGeminiClient();

    const prompt = `You are a supportive career growth advisor at Crystal Group. Analyze this employee's historical monthly check-in reviews and generate a concise, encouraging, and grounded growth summary addressed directly to the employee ("you" / "your").

Employee: ${employeeName} (${employeeId})
Total Check-Ins Analyzed: ${chronological.length}

Historical Monthly Reviews (chronological, 1 = Needs Focus, 5 = Exceptional):
${formattedHistory}

Instructions:
1. "headline": One crisp summary sentence capturing overall performance trajectory or standout theme.
2. "strengths": 2 to 3 specific, evidence-backed strengths drawn strictly from the scores and manager comments above.
3. "focusAreas": 1 to 3 practical, constructive areas for growth based strictly on lower scores or feedback patterns (if all scores are 5/5, suggest stretch opportunities).
4. "nextCheckInPrompt": One thoughtful, open-ended question the employee can bring to their next 1:1 with their manager.
5. Stay completely grounded in the provided data—never invent projects, dates, or events not mentioned in the comments.
6. Return strictly JSON matching the requested schema.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: {
              type: Type.STRING,
              description: "One crisp sentence summarizing the employee's trajectory.",
            },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "2 to 3 concise evidence-backed strengths.",
            },
            focusAreas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "1 to 3 practical focus areas or stretch opportunities.",
            },
            nextCheckInPrompt: {
              type: Type.STRING,
              description:
                "One thoughtful question for the employee to discuss in their next 1:1.",
            },
          },
          required: ["headline", "strengths", "focusAreas", "nextCheckInPrompt"],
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

    const result = JSON.parse(text) as GrowthSummaryResponse;

    if (
      !result.headline ||
      !Array.isArray(result.strengths) ||
      !Array.isArray(result.focusAreas) ||
      !result.nextCheckInPrompt
    ) {
      return NextResponse.json(
        { error: "Unexpected response format from AI model." },
        { status: 500 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error("[POST /api/ai/growth-summary]", err);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}
