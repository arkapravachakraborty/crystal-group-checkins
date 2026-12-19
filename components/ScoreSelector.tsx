"use client";

import { SCORE_LABELS } from "@/types/review";

interface ScoreSelectorProps {
  id: string;
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

const SCORES = [1, 2, 3, 4, 5];

function getActiveClasses(score: number): string {
  if (score === 5) {
    return "border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20";
  }
  if (score === 4) {
    return "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-600/20";
  }
  if (score === 3) {
    return "border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20";
  }
  if (score === 2) {
    return "border-amber-500 bg-amber-500 text-white shadow-sm shadow-amber-500/20";
  }
  return "border-rose-600 bg-rose-600 text-white shadow-sm shadow-rose-600/20";
}

export function ScoreSelector({
  id,
  label,
  description,
  value,
  onChange,
  disabled = false,
}: ScoreSelectorProps) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <label htmlFor={id} className="text-sm font-semibold text-slate-900">
            {label}
          </label>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700">
          {value}/5 &middot; {SCORE_LABELS[value]}
        </span>
      </div>

      <div
        id={id}
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-5 gap-2"
      >
        {SCORES.map((score) => {
          const isSelected = value === score;
          return (
            <button
              key={score}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(score)}
              className={`flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? getActiveClasses(score)
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100"
              }`}
            >
              {score}
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-slate-400">
        <span>1 &middot; Needs Focus</span>
        <span>5 &middot; Exceptional</span>
      </div>
    </div>
  );
}
