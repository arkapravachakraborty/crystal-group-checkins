"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ShieldCheck,
  Users,
  CheckCircle2,
} from "lucide-react";
import { EMPLOYEES, MANAGER } from "@/lib/users";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

export function LoginCard() {
  const router = useRouter();
  const { user, isHydrated, loginAs } = useAuth();
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    EMPLOYEES[0].id
  );

  const selectedEmployee =
    EMPLOYEES.find((emp) => emp.id === selectedEmployeeId) ?? EMPLOYEES[0];

  const handleManagerLogin = () => {
    loginAs(MANAGER.id);
    router.push("/manager");
  };

  const handleEmployeeLogin = (event: React.FormEvent) => {
    event.preventDefault();
    loginAs(selectedEmployeeId);
    router.push("/employee");
  };

  const handleContinueSession = () => {
    if (!user) return;
    router.push(user.role === "manager" ? "/manager" : "/employee");
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 sm:px-6">
      {/* Subtle ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-100/70 via-sky-100/60 to-transparent blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-7 flex flex-col items-center text-center">
          <BrandLogo size="lg" />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">
            Monthly Performance Check-Ins
          </h1>
          <p className="mt-1.5 max-w-sm text-sm text-slate-500">
            Internal portal for reviewing monthly progress, feedback, and team
            growth across Crystal Group.
          </p>
        </div>

        {/* Resume existing session pill if present */}
        {isHydrated && user && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600" />
              <p className="truncate text-xs text-indigo-900">
                Signed in as <span className="font-semibold">{user.name}</span>{" "}
                ({user.role})
              </p>
            </div>
            <button
              type="button"
              onClick={handleContinueSession}
              className="shrink-0 cursor-pointer text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
            >
              Continue &rarr;
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm shadow-slate-900/5 sm:p-7">
          {/* Manager Quick Login */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Manager Access
              </span>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                Full Team View
              </span>
            </div>

            <button
              type="button"
              onClick={handleManagerLogin}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3.5 text-left text-white shadow-xs transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-indigo-200">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Continue as Manager</p>
                  <p className="text-xs text-slate-300">
                    {MANAGER.name} &middot; {MANAGER.title}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-white" />
            </button>
          </div>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Employee Login */}
          <form onSubmit={handleEmployeeLogin}>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Employee Access
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Users className="h-3 w-3" />
                {EMPLOYEES.length} team members
              </span>
            </div>

            <label
              htmlFor="employee-select"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Select your profile
            </label>
            <div className="relative">
              <select
                id="employee-select"
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-10 pl-3.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              >
                {EMPLOYEES.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.department} ({emp.id})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            {/* Selected employee preview */}
            <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${selectedEmployee.avatarColor}`}
              >
                {selectedEmployee.initials}
              </div>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-xs font-semibold text-slate-800">
                  {selectedEmployee.name}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {selectedEmployee.title} &middot; {selectedEmployee.department}
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <span>Continue as Employee</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Crystal Group Internal Workspace &middot; Demo Mode (No Password
          Required)
        </p>
      </div>
    </div>
  );
}
