export type UserRole = "manager" | "employee";

export interface User {
  id: string;
  name: string;
  role: UserRole;
  department: string;
  title: string;
  initials: string;
  avatarColor: string;
}

export interface Review {
  id: string;
  employee_id: string;
  employee_name: string;
  month: string; // Format: 'YYYY-MM'
  output_quality: number; // 1–5
  attendance: number; // 1–5
  teamwork: number; // 1–5
  comment: string;
  created_at: string;
}

export interface NewReviewInput {
  employee_id: string;
  employee_name: string;
  month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

export type ScoreKey = "output_quality" | "attendance" | "teamwork";

export const SCORE_LABELS: Record<number, string> = {
  1: "Needs Focus",
  2: "Developing",
  3: "Meets Bar",
  4: "Strong",
  5: "Exceptional",
};

export function getAverageScore(review: Pick<Review, "output_quality" | "attendance" | "teamwork">): number {
  const avg = (review.output_quality + review.attendance + review.teamwork) / 3;
  return Number(avg.toFixed(1));
}

export function getCurrentMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function formatMonth(monthStr: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!match) return monthStr;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const date = new Date(year, monthIndex, 1);
  if (Number.isNaN(date.getTime())) return monthStr;
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getScoreColorClasses(score: number): {
  bar: string;
  pill: string;
  text: string;
} {
  if (score >= 4.5) {
    return {
      bar: "bg-emerald-500",
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
      text: "text-emerald-700",
    };
  }
  if (score >= 3.5) {
    return {
      bar: "bg-indigo-500",
      pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
      text: "text-indigo-700",
    };
  }
  if (score >= 2.5) {
    return {
      bar: "bg-amber-500",
      pill: "bg-amber-50 text-amber-700 border-amber-200",
      text: "text-amber-700",
    };
  }
  return {
    bar: "bg-rose-500",
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    text: "text-rose-700",
  };
}
