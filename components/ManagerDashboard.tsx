"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Users,
  ClipboardCheck,
  Check,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { EMPLOYEES } from "@/lib/users";
import { useAuth } from "@/lib/auth";
import type { CoachFeedbackResponse } from "@/types/ai";
import {
  formatMonth,
  formatTimestamp,
  getAverageScore,
  getCurrentMonth,
  getScoreColorClasses,
  type Review,
} from "@/types/review";
import { AppHeader } from "@/components/AppHeader";
import { ScoreSelector } from "@/components/ScoreSelector";
import { Toast, type ToastMessage } from "@/components/Toast";

type FilterStatus = "all" | "pending" | "reviewed";

export function ManagerDashboard() {
  const router = useRouter();
  const { user, isHydrated, logout } = useAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    EMPLOYEES[0].id
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");

  // Form state
  const [outputQuality, setOutputQuality] = useState<number>(4);
  const [attendance, setAttendance] = useState<number>(4);
  const [teamwork, setTeamwork] = useState<number>(4);
  const [comment, setComment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // AI Feedback Coach state
  const [isEnhancing, setIsEnhancing] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] =
    useState<CoachFeedbackResponse | null>(null);
  const [previousDraft, setPreviousDraft] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Initialize current month on the client to avoid prerender time mismatch
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedMonth(getCurrentMonth());
  }, []);

  // Redirect to login if not signed in as manager
  useEffect(() => {
    if (isHydrated && (!user || user.role !== "manager")) {
      router.replace("/");
    }
  }, [isHydrated, user, router]);

  // Auto-dismiss toast after 4.5 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchReviews = useCallback(async () => {
    setIsLoadingReviews(true);
    setFetchError(null);

    const { data, error } = await supabase
      .from("reviews")
      .select(
        "id, employee_id, employee_name, month, output_quality, attendance, teamwork, comment, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setFetchError(error.message || "Failed to load reviews from Supabase.");
      setIsLoadingReviews(false);
      return;
    }

    setReviews((data as Review[]) ?? []);
    setIsLoadingReviews(false);
  }, []);

  useEffect(() => {
    if (isHydrated && user?.role === "manager") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void fetchReviews();
    }
  }, [isHydrated, user, fetchReviews]);

  // Map of employee_id -> latest review for selectedMonth
  const reviewedMapForMonth = useMemo(() => {
    const map = new Map<string, Review>();
    for (const review of reviews) {
      if (review.month === selectedMonth && !map.has(review.employee_id)) {
        map.set(review.employee_id, review);
      }
    }
    return map;
  }, [reviews, selectedMonth]);

  const reviewedCount = reviewedMapForMonth.size;
  const pendingCount = Math.max(0, EMPLOYEES.length - reviewedCount);
  const completionPct = Math.round((reviewedCount / EMPLOYEES.length) * 100);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EMPLOYEES.filter((emp) => {
      const isReviewed = reviewedMapForMonth.has(emp.id);
      if (statusFilter === "reviewed" && !isReviewed) return false;
      if (statusFilter === "pending" && isReviewed) return false;

      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, statusFilter, reviewedMapForMonth]);

  const selectedEmployee = useMemo(
    () =>
      EMPLOYEES.find((emp) => emp.id === selectedEmployeeId) ?? EMPLOYEES[0],
    [selectedEmployeeId]
  );

  const liveAverage = getAverageScore({
    output_quality: outputQuality,
    attendance,
    teamwork,
  });

  const existingReviewForSelection = reviewedMapForMonth.get(selectedEmployeeId);

  const clearAiState = useCallback(() => {
    setAiError(null);
    setAiSuggestion(null);
    setPreviousDraft(null);
  }, []);

  const handleEnhanceFeedbackWithAI = async () => {
    const draft = comment.trim();
    if (draft.length < 3) {
      setAiError("Write at least a brief draft note before enhancing with AI.");
      return;
    }

    setIsEnhancing(true);
    setAiError(null);
    setAiSuggestion(null);

    try {
      const response = await fetch("/api/ai/coach-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName: selectedEmployee.name,
          month: selectedMonth,
          scores: {
            outputQuality,
            attendance,
            teamwork,
          },
          draftComment: draft,
        }),
      });

      const data = (await response.json()) as Partial<CoachFeedbackResponse> & {
        error?: string;
      };

      if (!response.ok) {
        setAiError(
          data.error ||
            (response.status === 429
              ? "Rate limit reached. Please wait a moment and try again."
              : "Could not enhance feedback. Please try again.")
        );
        return;
      }

      if (!data.rewrittenComment || !data.coachingNote) {
        setAiError("Received an incomplete suggestion from AI. Please retry.");
        return;
      }

      setAiSuggestion({
        rewrittenComment: data.rewrittenComment,
        coachingNote: data.coachingNote,
      });
    } catch {
      setAiError("Network error while contacting the AI Feedback Coach.");
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleUseAiSuggestion = () => {
    if (!aiSuggestion) return;
    setPreviousDraft(comment);
    setComment(aiSuggestion.rewrittenComment);
    setAiSuggestion(null);
    setAiError(null);
    setFormError(null);
  };

  const handleRevertDraft = () => {
    if (previousDraft === null) return;
    setComment(previousDraft);
    setPreviousDraft(null);
    setAiError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!selectedMonth || !/^\d{4}-\d{2}$/.test(selectedMonth)) {
      setFormError("Please select a valid check-in month.");
      return;
    }

    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      setFormError("Please write a short feedback comment before submitting.");
      return;
    }

    setIsSubmitting(true);

    const payload = {
      employee_id: selectedEmployee.id,
      employee_name: selectedEmployee.name,
      month: selectedMonth,
      output_quality: outputQuality,
      attendance,
      teamwork,
      comment: trimmedComment,
    };

    const { data, error } = await supabase
      .from("reviews")
      .insert(payload)
      .select(
        "id, employee_id, employee_name, month, output_quality, attendance, teamwork, comment, created_at"
      )
      .single();

    setIsSubmitting(false);

    if (error) {
      setFormError(error.message || "Could not submit review. Please try again.");
      setToast({
        type: "error",
        title: "Submission failed",
        description: error.message || "Please verify your Supabase connection.",
      });
      return;
    }

    const inserted = data as Review;
    setReviews((prev) => [inserted, ...prev]);
    setComment("");
    setOutputQuality(4);
    setAttendance(4);
    setTeamwork(4);
    clearAiState();

    setToast({
      type: "success",
      title: "Review submitted",
      description: `Saved ${formatMonth(inserted.month)} check-in for ${inserted.employee_name}.`,
    });
  };

  if (!isHydrated || !user || user.role !== "manager") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          <span>Loading manager workspace…</span>
        </div>
      </div>
    );
  }

  const avgColor = getScoreColorClasses(liveAverage);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        user={user}
        onLogout={logout}
        sectionLabel="Manager Dashboard"
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Top Greeting & Month Context */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Team Check-Ins
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track completion and submit monthly performance feedback for{" "}
              <span className="font-medium text-slate-700">
                {formatMonth(selectedMonth)}
              </span>
              .
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="global-month-picker"
              className="sr-only"
            >
              Active review month
            </label>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <input
                id="global-month-picker"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm font-medium text-slate-800 shadow-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void fetchReviews()}
              disabled={isLoadingReviews}
              title="Refresh reviews"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-slate-500 ${
                  isLoadingReviews ? "animate-spin" : ""
                }`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Team Size</span>
              <Users className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {EMPLOYEES.length}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Active employees</p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Reviewed</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-emerald-700">
              {isLoadingReviews ? "—" : reviewedCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              For {formatMonth(selectedMonth)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pending</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-amber-600">
              {isLoadingReviews ? "—" : pendingCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Awaiting check-in</p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Completion</span>
              <ClipboardCheck className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {isLoadingReviews ? "—" : `${completionPct}%`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${isLoadingReviews ? 0 : completionPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Fetch Error Banner */}
        {fetchError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>
                Unable to fetch reviews from Supabase: <strong>{fetchError}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => void fetchReviews()}
              className="cursor-pointer rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Team Overview Panel */}
          <section className="lg:col-span-5">
            <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white shadow-xs">
              <div className="border-b border-slate-100 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Team Overview
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {filteredEmployees.length} of {EMPLOYEES.length}
                  </span>
                </div>

                {/* Search Input */}
                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name, department, or ID…"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                  />
                </div>

                {/* Status Filter Pills */}
                <div className="mt-3 flex items-center gap-1.5">
                  {(
                    [
                      { key: "all", label: `All (${EMPLOYEES.length})` },
                      { key: "pending", label: `Pending (${pendingCount})` },
                      { key: "reviewed", label: `Reviewed (${reviewedCount})` },
                    ] as const
                  ).map((item) => {
                    const active = statusFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setStatusFilter(item.key)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                          active
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Employee List */}
              <div className="thin-scroll max-h-[540px] flex-1 divide-y divide-slate-100 overflow-y-auto p-2">
                {filteredEmployees.length === 0 ? (
                  <div className="px-4 py-12 text-center">
                    <p className="text-sm font-medium text-slate-600">
                      No matching employees
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Try clearing your search or switching the status filter.
                    </p>
                  </div>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isReviewed = reviewedMapForMonth.has(emp.id);
                    const isSelected = emp.id === selectedEmployeeId;

                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => {
                          setSelectedEmployeeId(emp.id);
                          setFormError(null);
                          clearAiState();
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                          isSelected
                            ? "bg-indigo-50/90 ring-1 ring-indigo-200"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${emp.avatarColor}`}
                          >
                            {emp.initials}
                          </div>
                          <div className="min-w-0">
                            <p
                              className={`truncate text-sm font-semibold ${
                                isSelected
                                  ? "text-indigo-950"
                                  : "text-slate-900"
                              }`}
                            >
                              {emp.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {emp.department} &middot; {emp.id}
                            </p>
                          </div>
                        </div>

                        {isLoadingReviews ? (
                          <span className="h-5 w-16 shrink-0 animate-pulse rounded-full bg-slate-100" />
                        ) : isReviewed ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Reviewed
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                            <Clock className="h-3 w-3" />
                            Pending
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* Right Column: Review Submission Form */}
          <section className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Submit Performance Review
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Score each dimension from 1 to 5 and leave constructive
                    monthly feedback.
                  </p>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${avgColor.pill}`}
                >
                  <span>Avg:</span>
                  <span>{liveAverage.toFixed(1)} / 5.0</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Employee + Month Row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="review-employee"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Employee
                    </label>
                    <div className="relative">
                      <select
                        id="review-employee"
                        value={selectedEmployeeId}
                        onChange={(e) => {
                          setSelectedEmployeeId(e.target.value);
                          setFormError(null);
                          clearAiState();
                        }}
                        disabled={isSubmitting}
                        className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-sm font-medium text-slate-900 transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {EMPLOYEES.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name} ({emp.id})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="review-month"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Check-In Month
                    </label>
                    <input
                      id="review-month"
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      disabled={isSubmitting}
                      required
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Soft notice if employee already has a review for this month */}
                {existingReviewForSelection && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <p>
                      <span className="font-semibold">
                        {selectedEmployee.name}
                      </span>{" "}
                      already has a review for{" "}
                      <span className="font-semibold">
                        {formatMonth(selectedMonth)}
                      </span>{" "}
                      (submitted{" "}
                      {formatTimestamp(existingReviewForSelection.created_at)}).
                      Submitting again will record an additional entry.
                    </p>
                  </div>
                )}

                {/* Score Selectors */}
                <div className="space-y-3 pt-1">
                  <ScoreSelector
                    id="score-output-quality"
                    label="Output Quality"
                    description="Accuracy, craft, and consistency of deliverables"
                    value={outputQuality}
                    onChange={setOutputQuality}
                    disabled={isSubmitting}
                  />

                  <ScoreSelector
                    id="score-attendance"
                    label="Attendance"
                    description="Punctuality, reliability, and availability"
                    value={attendance}
                    onChange={setAttendance}
                    disabled={isSubmitting}
                  />

                  <ScoreSelector
                    id="score-teamwork"
                    label="Teamwork"
                    description="Collaboration, communication, and supporting peers"
                    value={teamwork}
                    onChange={setTeamwork}
                    disabled={isSubmitting}
                  />
                </div>

                {/* Written Comment */}
                <div>
                  <label
                    htmlFor="review-comment"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Written Comment
                  </label>
                  <textarea
                    id="review-comment"
                    rows={4}
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      if (formError) setFormError(null);
                      if (aiError) setAiError(null);
                    }}
                    disabled={isSubmitting}
                    placeholder={`Share specific wins, growth areas, and focus points for ${selectedEmployee.name}…`}
                    className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  />

                  {/* AI Feedback Coach Action Bar */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          isEnhancing ||
                          isSubmitting ||
                          comment.trim().length < 3
                        }
                        onClick={() => void handleEnhanceFeedbackWithAI()}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        {isEnhancing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                            <span>Enhancing…</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                            <span>Enhance Feedback with AI</span>
                          </>
                        )}
                      </button>

                      {previousDraft !== null && (
                        <button
                          type="button"
                          onClick={handleRevertDraft}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Revert</span>
                        </button>
                      )}
                    </div>

                    <span className="text-[11px] text-slate-400">
                      {comment.trim().length} characters
                    </span>
                  </div>

                  {/* Inline AI Error */}
                  {aiError && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                      <span>{aiError}</span>
                    </div>
                  )}

                  {/* AI Suggestion Preview Card */}
                  {aiSuggestion && (
                    <div className="mt-3 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/40 p-4 shadow-xs">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                          <span>Suggested Rewrite</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAiSuggestion(null)}
                          aria-label="Dismiss AI suggestion"
                          className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="text-sm leading-relaxed text-slate-800">
                        {aiSuggestion.rewrittenComment}
                      </p>

                      <p className="mt-2.5 rounded-lg border border-indigo-100 bg-white/80 px-3 py-2 text-xs text-slate-600">
                        <span className="font-semibold text-indigo-700">
                          Coaching note:{" "}
                        </span>
                        {aiSuggestion.coachingNote}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleUseAiSuggestion}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Use this version</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiSuggestion(null)}
                          className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                        >
                          Keep my draft
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {formError && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Submit Button */}
                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving to Supabase…</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>Submit Review for {selectedEmployee.name}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>

        {/* Recent Submissions */}
        <section className="mt-8 rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Submissions
              </h2>
              <p className="text-xs text-slate-500">
                Latest monthly performance check-ins stored in Supabase
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {reviews.length} total
            </span>
          </div>

          {isLoadingReviews ? (
            <div className="space-y-3 p-5 sm:p-6">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-16 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <ClipboardCheck className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No reviews submitted yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Submit your first monthly check-in using the form above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3 sm:px-6">Employee</th>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3 text-center">Avg</th>
                    <th className="px-4 py-3 text-center">Quality</th>
                    <th className="px-4 py-3 text-center">Attendance</th>
                    <th className="px-4 py-3 text-center">Teamwork</th>
                    <th className="px-4 py-3">Comment</th>
                    <th className="px-5 py-3 text-right sm:px-6">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reviews.slice(0, 12).map((review) => {
                    const avg = getAverageScore(review);
                    const avgClasses = getScoreColorClasses(avg);

                    return (
                      <tr
                        key={review.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-slate-900">
                            {review.employee_name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {review.employee_id}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {formatMonth(review.month)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${avgClasses.pill}`}
                          >
                            {avg.toFixed(1)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium text-slate-700">
                          {review.output_quality}/5
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium text-slate-700">
                          {review.attendance}/5
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium text-slate-700">
                          {review.teamwork}/5
                        </td>
                        <td className="max-w-xs px-4 py-3.5">
                          <p className="line-clamp-2 text-xs text-slate-600">
                            {review.comment}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-slate-400 sm:px-6">
                          {formatTimestamp(review.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
