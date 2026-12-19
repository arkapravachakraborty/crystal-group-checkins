# Technical Document — Crystal Group Monthly Check-In Tool

**Live Demo:** [https://crystal-group-checkins.vercel.app/](https://crystal-group-checkins.vercel.app/)  
**Stack:** Next.js `16.5.3` (App Router) · TypeScript `5` · Tailwind CSS `4.3` · Supabase Postgres · Google Gemini (`@google/genai` `3.12.0`) · Zod `4.6.7`  
**Repository Guide:** [README.md](./README.md)

---

## 1. Problem & Scope

Crystal Group needs a lightweight, internal portal for **1 manager** (`mgr-01`, Rohan Mehta) to run monthly performance check-ins across **20 employees** (`emp-01` through `emp-20`) without spreadsheet drift or fragmented chat feedback.

**In scope:**
- Frictionless role switching between Manager and any of the 20 employees (no password wall for prototype evaluation).
- Month-scoped completion tracking (`Reviewed` / `Pending`), `1–5` scoring across **Output Quality**, **Attendance**, and **Teamwork**, and written feedback stored in Postgres.
- Employee self-service view with averaged KPIs and a chronological monthly timeline.
- Two tightly scoped, server-side Google Gemini features to improve feedback quality and summarize multi-month trends.

**Out of scope (for this prototype):**
- Production authentication/SSO, automated notifications, multi-manager org hierarchies, and editing/deleting historical reviews.

---

## 2. Architecture & Data Flow

All reads and writes for review records happen directly against Supabase Postgres via `@supabase/supabase-js` (`lib/supabase.ts`), while AI requests strictly traverse Next.js server-side Route Handlers so `GEMINI_API_KEY` never enters the client bundle.

- **Client UI (`app/page.tsx`, `/manager`, `/employee`):** React Client Components (`LoginCard`, `ManagerDashboard`, `EmployeeDashboard`) manage local session state in `localStorage` via `lib/auth.ts` (`useSyncExternalStore` + custom auth event).
- **Review Persistence Flow:** `ManagerDashboard` inserts `{ employee_id, employee_name, month, output_quality, attendance, teamwork, comment }` into `public.reviews` and optimistically prepends the returned row to local state. `EmployeeDashboard` queries `public.reviews` filtered by `employee_id`, ordered by `month DESC, created_at DESC`.
- **AI Feedback Coach Flow:** `ManagerDashboard` sends `POST /api/ai/coach-feedback` → Zod validates input → `lib/gemini.ts` initializes `GoogleGenAI` → Gemini (`GEMINI_MODEL`, default `gemini-3.8-flash`) returns structured JSON `{ rewrittenComment, coachingNote }` → UI shows a preview with one-click **Use this version** / **Revert**.
- **AI Growth Summary Flow:** `EmployeeDashboard` sends `POST /api/ai/growth-summary` with the employee's historical rows → Zod validates payload → route sorts reviews chronologically (`oldest → newest`) for accurate trend reading → Gemini returns structured JSON `{ headline, strengths, focusAreas, nextCheckInPrompt }`.

---

## 3. Database Schema (`public.reviews`)

A single normalized `public.reviews` table stores one row per submitted monthly check-in. For a 20-person team generating ~240 rows per year, keeping employee metadata hardcoded in `lib/users.ts` and denormalizing `employee_name` on each row eliminates unnecessary joins and keeps prototype setup to a single SQL statement.

| Column | Type | Constraints / Format | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Unique review identifier |
| `employee_id` | `text` | `NOT NULL` (e.g., `emp-01`) | Links review to employee profile in `lib/users.ts` |
| `employee_name` | `text` | `NOT NULL` (e.g., `Aarav Sen`) | Display name snapshot for fast manager tables |
| `month` | `text` | `NOT NULL`, format `YYYY-MM` | Review period used for grouping and sorting |
| `output_quality` | `int` | `NOT NULL`, `1–5` | Accuracy, craft, and consistency score |
| `attendance` | `int` | `NOT NULL`, `1–5` | Punctuality and reliability score |
| `teamwork` | `int` | `NOT NULL`, `1–5` | Collaboration and communication score |
| `comment` | `text` | `NOT NULL` | Manager's written check-in feedback |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Server-generated submission timestamp |

---

## 4. Security & Prototype Decisions

- **Server-only API key isolation:** `GEMINI_API_KEY` is never prefixed with `NEXT_PUBLIC_` and is read exclusively inside `lib/gemini.ts` (which also throws if accidentally executed in a browser context). Only `/api/ai/*` Route Handlers import it.
- **Lazy singleton client & configurable model:** `getGeminiClient()` caches the `GoogleGenAI` instance per server process and defaults to `gemini-3.8-flash` (overridable via `GEMINI_MODEL`, e.g., `gemini-3.5-flash-lite`).
- **Strict validation & predictable HTTP errors:** Both endpoints parse JSON safely, validate shapes/ranges with **Zod** (`1–5` integers, `YYYY-MM` regex, length caps, non-empty reviews), and enforce Gemini JSON `responseSchema`. `mapGeminiError()` translates failures into clean responses:
  - `400` — Malformed JSON or Zod validation failure.
  - `429` — Gemini rate limit / quota / `RESOURCE_EXHAUSTED`.
  - `500` — Missing/invalid `GEMINI_API_KEY`, unknown model, or malformed/empty AI output.
- **Next.js 16 prerender safety:** `getCurrentMonth()` is initialized inside a client `useEffect` in `ManagerDashboard.tsx` to satisfy Next.js 16 `cacheComponents` prerendering and reflect the viewer's local timezone.
- **Intentional prototype trade-offs:** Hardcoded users (`lib/users.ts`), `localStorage` session persistence (`lib/auth.ts`), and open prototype RLS policies prioritize zero-friction evaluation over access control.

---

## 5. AI Rationale

### Why I used AI this way
Instead of adding an open-ended chatbot, AI is embedded directly inside two workflows where managers and employees lose time or clarity:
1. **Manager Feedback Coach (`/api/ai/coach-feedback`):** Managers frequently jot down terse or subjective notes under deadline pressure. Gemini rewrites drafts into clear, observable, bias-free feedback aligned to the manager's actual scores—plus a 1-sentence coaching tip—while keeping human judgment in control via explicit **Use this version** / **Revert** actions.
2. **Employee Growth Summary (`/api/ai/growth-summary`):** Scrolling through multiple monthly cards makes patterns easy to miss. Gemini synthesizes chronological scores and comments into a grounded headline, evidence-backed strengths, practical focus areas, and a 1:1 discussion prompt.

Crucially, raw numerical scores (`output_quality`, `attendance`, `teamwork`) are **never generated or overwritten by AI**—Supabase always stores the manager's authoritative record.

### What I would improve with more time
1. **Real authentication & scoped RLS:** Replace hardcoded `localStorage` login with Supabase Auth, mapping `auth.uid()` to `employees` and restricting managers to their direct reports and employees to their own rows.
2. **Duplicate protection & upsert flow:** Add a `UNIQUE (employee_id, month)` constraint (or intentional version history) in Postgres so re-submitting for the same month updates cleanly instead of inserting an extra row.
3. **Cache AI growth summaries in Postgres:** Persist generated summaries alongside the latest `review.created_at` timestamp (e.g., in a `growth_summaries` table) to cut Gemini token usage, avoid `429` limits, and make `/employee` loads instant.
4. **Manager analytics & trend charts:** Add department-level averages, month-over-month deltas, and outlier alerts to help the manager spot burnout or coaching needs early.
5. **Automated reminders & edit audit trail:** Trigger Slack/email nudges for pending check-ins near month-end and record `updated_at` / revision history when reviews are amended.

---

## 6. Live User Manual

Open **[https://crystal-group-checkins.vercel.app/](https://crystal-group-checkins.vercel.app/)** in any desktop or mobile browser—no account signup or password is required.

### A. Manager Flow (`/manager`)
1. On the home screen, click **Continue as Manager** (`Rohan Mehta`, `mgr-01`).
2. Use the top month picker (`YYYY-MM`) to switch the active review cycle; the KPI strip (**Team Size**, **Reviewed**, **Pending**, **Completion %**) updates automatically.
3. In **Team Overview**, search by name, department, title, or ID, or filter by `All` / `Pending` / `Reviewed`. Click any employee to load them into the form.
4. Score **Output Quality**, **Attendance**, and **Teamwork** (`1–5`) and enter a short draft note in **Written Comment**.
5. *(Optional AI)* Click **Enhance Feedback with AI** (available once the note has ≥ 3 characters), review the suggested rewrite and coaching note, then click **Use this version** or **Revert**.
6. Click **Submit Review**. The employee badge flips to **Reviewed** immediately and the new row appears in **Recent Submissions**.

### B. Employee Flow (`/employee`)
1. Click **Sign Out / Switch Role** in the header to return to the login card.
2. Under **Employee Access**, select a profile (e.g., **Aarav Sen `emp-01`** or **Priya Das `emp-02`**) and click **Continue as Employee**.
3. Review the summary stat cards (**Total Reviews**, **Avg Output Quality**, **Avg Attendance**, **Avg Teamwork**) and scroll the **Monthly Score History** vertical timeline.
4. *(Optional AI)* Click **Generate Summary** inside **AI Growth Summary** to view synthesized **Key Strengths**, **Focus Areas**, and a **Prompt for Your Next 1:1** (enabled once at least one review exists).

### C. Quick Notes
- **Session persistence:** Your active role stays saved in `localStorage` across refreshes; use **Sign Out / Switch Role** anytime to change views.
- **Data refresh:** Click **Refresh** in either dashboard header to re-fetch the latest rows from Supabase.
- **AI rate limits:** If you hit a temporary `429` rate limit on the free Gemini tier, wait a few seconds and retry—core review submission and history viewing continue to work normally.
