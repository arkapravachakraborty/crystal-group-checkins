import { Gem } from "lucide-react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandLogo({ size = "md", subtitle }: BrandLogoProps) {
  const iconBoxClasses =
    size === "lg"
      ? "h-11 w-11 rounded-xl"
      : size === "sm"
        ? "h-8 w-8 rounded-lg"
        : "h-9 w-9 rounded-xl";

  const iconClasses =
    size === "lg" ? "h-5 w-5" : size === "sm" ? "h-4 w-4" : "h-4.5 w-4.5";

  const titleClasses =
    size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base";

  return (
    <div className="flex items-center gap-3">
      <div
        className={`${iconBoxClasses} flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-600 to-sky-600 text-white shadow-sm shadow-indigo-500/25`}
      >
        <Gem className={iconClasses} strokeWidth={2.2} />
      </div>
      <div className="flex flex-col leading-tight">
        <span className={`${titleClasses} font-semibold tracking-tight text-slate-900`}>
          Crystal Group
        </span>
        {subtitle && (
          <span className="text-xs font-medium text-slate-500">{subtitle}</span>
        )}
      </div>
    </div>
  );
}
