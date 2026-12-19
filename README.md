# Crystal Group — Monthly Performance Check-Ins

Internal Next.js (App Router + TypeScript + Tailwind CSS) application for managing monthly performance check-ins for Crystal Group's team of 20 employees, backed by Supabase and enhanced with server-side Google Gemini AI.

## Environment Setup

Add the following variables to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key

# Server-only Google Gemini API key (never prefixed with NEXT_PUBLIC_)
GEMINI_API_KEY=your_gemini_api_key

# Optional: override the default Gemini model (defaults to gemini-3.8-flash)
# GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Security note:** `GEMINI_API_KEY` is only read inside `lib/gemini.ts` and server-side Route Handlers under `app/api/ai/*`. It is never exposed to the browser.

## Getting Started

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to sign in as the Manager (`mgr-01`, Rohan Mehta) or select any of the 20 employees (`emp-01` through `emp-20`).

## AI Features (Google Gemini)

Both features run through validated server-side Next.js Route Handlers using `@google/genai` and structured JSON output—AI assists and summarizes without modifying raw scores stored in Supabase.

1. **Manager Feedback Coach (`POST /api/ai/coach-feedback`)**
   - **Problem solved:** Managers often write brief, blunt, or vague check-in notes under time pressure.
   - **How it works:** On `/manager`, clicking **Enhance Feedback with AI** sends the employee name, month, scores, and draft note to Gemini. It returns a constructive, specific, bias-free rewrite plus a short coaching note while preserving the manager's actual intent and scores. Managers can apply the rewrite with one click (**Use this version**) or **Revert** to their original draft.

2. **Employee Growth Summary (`POST /api/ai/growth-summary`)**
   - **Problem solved:** Reading through multiple months of individual reviews makes it hard for employees to spot patterns or prepare for their next 1:1.
   - **How it works:** On `/employee`, clicking **Generate Summary** sends the employee's historical Supabase reviews to Gemini. It synthesizes a concise **headline**, evidence-backed **strengths**, practical **focus areas**, and a **1:1 discussion prompt**.
