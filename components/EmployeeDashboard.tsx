"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  Calendar,
  Clock,
  Compass,
  FileText,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { GrowthSummaryResponse } from "@/types/ai";
import {
  formatMonth,
  formatTimestamp,
  getAverageScore,
  getScoreColorClasses,
  type Review,
} from "@/types/review";
import { AppHeader } from "@/components/AppHeader";

interface ScoreBarProps {
  label: string;
  score: number;
}

function ScoreBar({ label, score }: ScoreBarProps) {
  const pct = Math.max(0, Math.min(100, (score / 5) * 100));
  const colors = getScoreColorClasses(score);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className={`font-semibold ${colors.text}`}>{score} / 5</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colors.bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function EmployeeDashboard() {
  const router = useRouter();
  const { user, isHydrated, logout } = useAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // AI Growth Summary state
  const [growthSummary, setGrowthSummary] =
    useState<GrowthSummaryResponse | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState<boolean>(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Redirect to login if not signed in as an employee
  useEffect(() => {
    if (isHydrated && (!user || user.role !== "employee")) {
      router.replace("/");
    }
  }, [isHydrated, user, router]);

  const fetchEmployeeReviews = useCallback(async () => {
    if (!user || user.role !== "employee") return;

    setIsLoading(true);
    setFetchError(null);

    const { data, error } = await supabase
      .from("reviews")
      .select(
        "id, employee_id, employee_name, month, output_quality, attendance, teamwork, comment, created_at"
      )
      .eq("employee_id", user.id)
      .order("month", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setFetchError(error.message || "Failed to load your review history.");
      setIsLoading(false);
      return;
    }

    setReviews((data as Review[]) ?? []);
    setGrowthSummary(null);
    setSummaryError(null);
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    if (isHydrated && user?.role === "employee") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void fetchEmployeeReviews();
    }
  }, [isHydrated, user, fetchEmployeeReviews]);

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return {
        total: 0,
        avgOutput: 0,
        avgAttendance: 0,
        avgTeamwork: 0,
        avgOverall: 0,
      };
    }

    const total = reviews.length;
    const sumOutput = reviews.reduce((acc, r) => acc + r.output_quality, 0);
    const sumAttendance = reviews.reduce((acc, r) => acc + r.attendance, 0);
    const sumTeamwork = reviews.reduce((acc, r) => acc + r.teamwork, 0);

    const avgOutput = Number((sumOutput / total).toFixed(1));
    const avgAttendance = Number((sumAttendance / total).toFixed(1));
    const avgTeamwork = Number((sumTeamwork / total).toFixed(1));
    const avgOverall = Number(
      ((avgOutput + avgAttendance + avgTeamwork) / 3).toFixed(1)
    );

    return { total, avgOutput, avgAttendance, avgTeamwork, avgOverall };
  }, [reviews]);

  const handleGenerateGrowthSummary = async () => {
    if (!user || reviews.length === 0) return;

    setIsGeneratingSummary(true);
    setSummaryError(null);

    try {
      const response = await fetch("/api/ai/growth-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: user.id,
          employeeName: user.name,
          reviews,
        }),
      });

      const data = (await response.json()) as Partial<GrowthSummaryResponse> & {
        error?: string;
      };

      if (!response.ok) {
        setSummaryError(
          data.error ||
            (response.status === 429
              ? "Gemini API rate limit reached. Please wait a moment and try again."
              : "Could not generate growth summary. Please try again.")
        );
        return;
      }

      if (
        !data.headline ||
        !Array.isArray(data.strengths) ||
        !Array.isArray(data.focusAreas) ||
        !data.nextCheckInPrompt
      ) {
        setSummaryError("Received an incomplete summary from AI. Please retry.");
        return;
      }

      setGrowthSummary({
        headline: data.headline,
        strengths: data.strengths,
        focusAreas: data.focusAreas,
        nextCheckInPrompt: data.nextCheckInPrompt,
      });
    } catch {
      setSummaryError("Network error while generating your growth summary.");
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  if (!isHydrated || !user || user.role !== "employee") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          <span>Loading your workspace…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        user={user}
        onLogout={logout}
        sectionLabel="Employee Portal"
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Profile Header Card */}
        <section className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-semibold ${user.avatarColor}`}
            >
              {user.initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                  {user.name}
                </h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {user.id}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-500">
                {user.title} &middot; {user.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {stats.total > 0 && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  getScoreColorClasses(stats.avgOverall).pill
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>Overall {stats.avgOverall.toFixed(1)} / 5.0</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => void fetchEmployeeReviews()}
              disabled={isLoading}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-slate-500 ${
                  isLoading ? "animate-spin" : ""
                }`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Summary Stat Cards */}
        <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Reviews</span>
              <FileText className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {isLoading ? "—" : stats.total}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Monthly check-ins</p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Avg Output Quality</span>
              <Award className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {isLoading ? "—" : stats.total > 0 ? stats.avgOutput.toFixed(1) : "—"}
              {!isLoading && stats.total > 0 && (
                <span className="ml-1 text-sm font-normal text-slate-400">
                  / 5
                </span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Work quality & craft</p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Avg Attendance</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {isLoading
                ? "—"
                : stats.total > 0
                  ? stats.avgAttendance.toFixed(1)
                  : "—"}
              {!isLoading && stats.total > 0 && (
                <span className="ml-1 text-sm font-normal text-slate-400">
                  / 5
                </span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Reliability score</p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Avg Teamwork</span>
              <Users className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {isLoading
                ? "—"
                : stats.total > 0
                  ? stats.avgTeamwork.toFixed(1)
                  : "—"}
              {!isLoading && stats.total > 0 && (
                <span className="ml-1 text-sm font-normal text-slate-400">
                  / 5
                </span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Collaboration score</p>
          </div>
        </section>

        {/* AI Growth Summary Card */}
        <section className="mb-8 rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 p-5 shadow-xs sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    AI Growth Summary
                  </h2>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                    Gemini
                  </span>
                </div>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
                  {reviews.length === 0 && !isLoading
                    ? "Your AI Growth Summary will unlock automatically once your manager submits your first monthly check-in."
                    : "Synthesize your monthly scores and manager feedback into key strengths, focus areas, and a 1:1 discussion prompt."}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isLoading || isGeneratingSummary || reviews.length === 0}
              onClick={() => void handleGenerateGrowthSummary()}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isGeneratingSummary ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Generating…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {growthSummary ? "Regenerate Summary" : "Generate Summary"}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Error Banner */}
          {summaryError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{summaryError}</span>
            </div>
          )}

          {/* Loading Skeleton */}
          {isGeneratingSummary && (
            <div className="mt-5 space-y-3 border-t border-indigo-100 pt-5">
              <div className="h-5 w-3/4 animate-pulse rounded-md bg-indigo-100/70" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="h-24 animate-pulse rounded-xl bg-white/90 ring-1 ring-slate-100" />
                <div className="h-24 animate-pulse rounded-xl bg-white/90 ring-1 ring-slate-100" />
              </div>
              <div className="h-14 animate-pulse rounded-xl bg-indigo-50/80" />
            </div>
          )}

          {/* Generated Summary Result */}
          {!isGeneratingSummary && growthSummary && (
            <div className="mt-5 space-y-4 border-t border-indigo-100 pt-5">
              <p className="text-sm font-semibold leading-snug text-slate-900">
                {growthSummary.headline}
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200/70 bg-white/90 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Key Strengths</span>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                    {growthSummary.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-amber-200/70 bg-white/90 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                    <Compass className="h-3.5 w-3.5" />
                    <span>Focus Areas</span>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                    {growthSummary.focusAreas.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-200/70 bg-white/90 px-4 py-3">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                  <MessageSquareQuote className="h-3.5 w-3.5" />
                  <span>Prompt for Your Next 1:1</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">
                  {growthSummary.nextCheckInPrompt}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Fetch Error Banner */}
        {fetchError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>
                Unable to load your review history:{" "}
                <strong>{fetchError}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => void fetchEmployeeReviews()}
              className="cursor-pointer rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* Monthly Score History Timeline */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Score History
              </h2>
              <p className="text-xs text-slate-500">
                Chronological timeline of your performance check-ins (newest
                first)
              </p>
            </div>
            {!isLoading && reviews.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {reviews.length} {reviews.length === 1 ? "entry" : "entries"}
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <div className="flex justify-between">
                    <div className="h-6 w-36 rounded-full bg-slate-100" />
                    <div className="h-6 w-20 rounded-full bg-slate-100" />
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-4">
                    <div className="h-8 rounded-lg bg-slate-100" />
                    <div className="h-8 rounded-lg bg-slate-100" />
                    <div className="h-8 rounded-lg bg-slate-100" />
                  </div>
                  <div className="mt-5 h-10 rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-14 text-center shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Calendar className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                No check-ins yet
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                Once your manager submits a monthly performance review for{" "}
                <span className="font-medium text-slate-700">{user.name}</span>,
                it will appear here on your timeline.
              </p>
            </div>
          ) : (
            <div className="relative space-y-5 pl-7 before:absolute before:top-3 before:bottom-3 before:left-[9px] before:w-px before:bg-slate-200 sm:pl-9 sm:before:left-[11px]">
              {reviews.map((review, index) => {
                const avg = getAverageScore(review);
                const avgColors = getScoreColorClasses(avg);

                return (
                  <article key={review.id} className="relative">
                    {/* Timeline Node Dot */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-6 -left-7 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-xs sm:-left-9 sm:h-6 sm:w-6 ${
                        index === 0 ? "bg-indigo-600" : "bg-slate-300"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    </span>

                    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-slate-300/90 sm:p-6">
                      {/* Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-800">
                            <Calendar className="h-3.5 w-3.5 text-slate-500" />
                            {formatMonth(review.month)}
                          </span>
                          {index === 0 && (
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                              Latest
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${avgColors.pill}`}
                          >
                            Avg: {avg.toFixed(1)} / 5.0
                          </span>
                        </div>
                      </div>

                      {/* Dimension Progress Bars */}
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <ScoreBar
                          label="Output Quality"
                          score={review.output_quality}
                        />
                        <ScoreBar
                          label="Attendance"
                          score={review.attendance}
                        />
                        <ScoreBar label="Teamwork" score={review.teamwork} />
                      </div>

                      {/* Manager Comment */}
                      <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <MessageSquareQuote className="h-3.5 w-3.5 text-slate-400" />
                          <span>Manager Feedback</span>
                        </div>
                        <p className="text-sm leading-relaxed text-slate-700">
                          {review.comment}
                        </p>
                      </div>

                      {/* Timestamp Footer */}
                      <div className="mt-3.5 flex items-center justify-end gap-1.5 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        <span>Submitted {formatTimestamp(review.created_at)}</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
