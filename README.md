# Crystal Group — Monthly Performance Check-In Tool

An internal performance check-in portal for **Crystal Group** that helps one manager run structured monthly reviews for a 20-person team—with live completion tracking, Supabase persistence, and an employee self-service score timeline. Server-side Google Gemini integration turns rough manager notes into constructive feedback and distills multi-month history into concise growth summaries without altering raw scores.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Replace_URL-4f46e5?style=flat-square)](https://your-live-demo-url.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e?style=flat-square&logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-@google/genai-4285f4?style=flat-square&logo=google&logoColor=white)

> Looking for the concise 1-page architecture, schema, and AI rationale? Read **[TECHNICAL_DOC.md](./TECHNICAL_DOC.md)**.

---

## Key Features

### Simple Login & Role Switcher (`/`)
- Instant role selection with no password setup required for quick review.
- **Manager access:** One-click entry as **Rohan Mehta** (`mgr-01`, General Manager) to `/manager`.
- **Employee access:** Dropdown selector for all **20 hardcoded employees** (`emp-01` **Aarav Sen** through `emp-20` **Divya Krishnan**) with profile preview to `/employee`.
- Persists the active session in `localStorage` (`crystal_group_active_user_id`) via `useSyncExternalStore` in `lib/auth.ts`, syncing across browser tabs with a **Sign Out / Switch Role** control in both headers.

### Manager Dashboard (`/manager`)
- **Month-Synced KPI Strip:** Displays Team Size (20), Reviewed, Pending, and Completion % for the selected `YYYY-MM` month.
- **Team Overview Panel:** Lists all 20 employees with real-time search (name, department, title, ID), status filters (`All`, `Pending`, `Reviewed`), and color-coded completion badges. Clicking any employee loads them into the review form.
- **Structured Review Form:** Interactive `1–5` pill selectors across **Output Quality**, **Attendance**, and **Teamwork** with a live average badge, soft notice if a review already exists for that employee/month, and instant Supabase insert with toast confirmation.
- **AI Feedback Coach (`POST /api/ai/coach-feedback`):** Polishes rough or brief draft comments into constructive, specific, bias-free feedback alongside a 1-sentence coaching note. Includes a preview card with one-click **Use this version** and **Revert** to restore the original draft.
- **Recent Submissions Table:** Displays the latest reviews fetched from `public.reviews` with average and dimension scores, comment previews, and submission timestamps.

### Employee Dashboard (`/employee`)
- **Profile & Summary Stat Cards:** Shows employee name, department, title, ID, overall average badge, **Total Reviews**, **Avg Output Quality**, **Avg Attendance**, and **Avg Teamwork**.
- **AI Growth Summary (`POST /api/ai/growth-summary`):** One-click synthesis of the employee's historical reviews into a crisp **headline**, evidence-backed **Key Strengths**, practical **Focus Areas**, and a **Prompt for Your Next 1:1**. Handles empty review history, loading skeletons, and API errors gracefully.
- **Vertical Monthly Score History Timeline:** Queries `public.reviews` filtered by `employee_id`, ordered by `month` descending (and `created_at` descending), displaying formatted month badges (e.g., `November 2026`), overall average pill, dimension progress bars, manager feedback, and submission timestamp.

---

## Why AI Here?

> Most internal tools bolt on a generic chatbot. Here, Gemini is scoped to two narrow, high-friction workflow moments:
> 1. **At review time (Manager):** Converting hurried, blunt, or vague notes into specific, bias-free, score-aligned feedback—while keeping the manager in control with one-click apply/revert.
> 2. **Between check-ins (Employee):** Turning a growing list of monthly scores and comments into a grounded summary of trends, strengths, focus areas, and a 1:1 prep prompt.
>
> All human-entered scores (`output_quality`, `attendance`, `teamwork`) are persisted directly to Supabase and never silently modified by AI.

---

## Tech Stack

| Layer | Technology | Why It Fits |
| :--- | :--- | :--- |
| **Frontend** | Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3`, `lucide-react` | Modern component model, strict typing, fast Turbopack builds, and crisp responsive styling |
| **Backend / API** | Next.js Route Handlers (`app/api/ai/*`) + `zod` `4.6.7` | Server-only boundary for `GEMINI_API_KEY` with strict payload validation and clean HTTP status codes |
| **Database** | Supabase Postgres (`@supabase/supabase-js` `2.120.1`) | Managed Postgres with direct client CRUD against `public.reviews` and zero backend boilerplate |
| **AI Layer** | Google Gemini API (`@google/genai` `3.12.0`), default `gemini-3.8-flash` | Free-tier friendly model with native structured JSON output (`responseSchema`) |

---

## Local Setup Guide

### 1. Clone and install dependencies

```bash
git clone <your-repo-url>
cd <repo-folder>
pnpm install
```

### 2. Configure `.env.local`

Create a `.env.local` file in the project root with these exact environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key

# Server-only Google Gemini API key (never prefix with NEXT_PUBLIC_)
GEMINI_API_KEY=your_gemini_api_key

# Optional: override the default model (defaults to gemini-3.8-flash;
# e.g., gemini-3.5-flash-lite for lighter workloads)
# GEMINI_MODEL=gemini-3.8-flash
```

### 3. Set up the Supabase table and seed data

Run the following SQL in the **Supabase SQL Editor**:

```sql
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null,
  employee_name text not null,
  month text not null,
  output_quality int not null check (output_quality between 1 and 5),
  attendance int not null check (attendance between 1 and 5),
  teamwork int not null check (teamwork between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now()
);

-- Open prototype RLS policies (replace with auth-scoped policies in production)
alter table public.reviews enable row level security;

create policy "Allow prototype read access on reviews"
  on public.reviews for select
  using (true);

create policy "Allow prototype insert access on reviews"
  on public.reviews for insert
  with check (true);

-- Sample seed rows matching lib/users.ts (emp-01 Aarav Sen, emp-02 Priya Das)
insert into public.reviews (employee_id, employee_name, month, output_quality, attendance, teamwork, comment)
values
  ('emp-01', 'Aarav Sen', '2026-10', 4, 5, 4, 'Consistently shipped clean frontend features on schedule and supported code reviews across the sprint.'),
  ('emp-01', 'Aarav Sen', '2026-11', 5, 5, 4, 'Led the dashboard performance refactor with measurable load-time gains. Consider documenting architectural trade-offs earlier for newer teammates.'),
  ('emp-02', 'Priya Das', '2026-11', 4, 4, 5, 'Strong collaborator during design handoffs and quick to incorporate stakeholder feedback.');
```

### 4. Start the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```text
├── app/
│   ├── api/ai/
│   │   ├── coach-feedback/route.ts   # POST /api/ai/coach-feedback (Gemini feedback coach)
│   │   └── growth-summary/route.ts   # POST /api/ai/growth-summary (Gemini history summary)
│   ├── employee/page.tsx             # Employee dashboard route
│   ├── manager/page.tsx              # Manager dashboard route
│   ├── globals.css                   # Tailwind v4 theme & scrollbar styles
│   ├── layout.tsx                    # Root layout, Geist fonts, metadata
│   └── page.tsx                      # Login / role switcher route
├── components/
│   ├── AppHeader.tsx                 # Shared header with active profile & Sign Out / Switch Role
│   ├── BrandLogo.tsx                 # Crystal Group brand mark
│   ├── EmployeeDashboard.tsx         # Stats, AI Growth Summary card, vertical timeline
│   ├── LoginCard.tsx                 # Manager quick-login & 20-employee dropdown
│   ├── ManagerDashboard.tsx          # KPI strip, searchable team list, form, AI coach, recent table
│   ├── ScoreSelector.tsx             # Interactive 1–5 pill/radio selector
│   └── Toast.tsx                     # Success/error notification toast
├── lib/
│   ├── auth.ts                       # localStorage session hook (useSyncExternalStore)
│   ├── gemini.ts                     # Server-only GoogleGenAI singleton & error mapper
│   ├── supabase.ts                   # Configured Supabase browser client
│   └── users.ts                      # Hardcoded manager (mgr-01) & 20 employees (emp-01..emp-20)
├── types/
│   ├── ai.ts                         # Request/response types for Gemini endpoints
│   └── review.ts                     # User, Review, score labels & formatting helpers
├── README.md
└── TECHNICAL_DOC.md                  # 1-page architecture & design rationale
```

---

## 60-Second Reviewer Walkthrough

1. **Manager flow (`/manager`):**
   - Click **Continue as Manager** (`Rohan Mehta`).
   - Filter the **Team Overview** panel by `Pending` or search for a team member (e.g., `Priya`).
   - Pick an employee, set scores (`1–5`) for **Output Quality**, **Attendance**, and **Teamwork**, and type a brief rough note (e.g., *"good work but late to standups"*).
   - Click **Enhance Feedback with AI**, review the suggested rewrite and coaching note, click **Use this version** (or test **Revert**), then click **Submit Review**.
   - Confirm the employee badge switches to **Reviewed** and the row appears in **Recent Submissions**.
2. **Employee flow (`/employee`):**
   - Click **Sign Out / Switch Role** in the header.
   - Select **Aarav Sen (`emp-01`)** or **Priya Das (`emp-02`)** and click **Continue as Employee**.
   - Inspect the summary stat cards and vertical **Monthly Score History** timeline.
   - Click **Generate Summary** inside **AI Growth Summary** to synthesize strengths, focus areas, and a 1:1 discussion prompt.
