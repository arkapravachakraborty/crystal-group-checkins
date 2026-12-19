"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftRight, ShieldCheck, User as UserIcon } from "lucide-react";
import type { User } from "@/types/review";
import { BrandLogo } from "@/components/BrandLogo";

interface AppHeaderProps {
  user: User;
  onLogout: () => void;
  sectionLabel: string;
}

export function AppHeader({ user, onLogout, sectionLabel }: AppHeaderProps) {
  const router = useRouter();

  const handleSignOut = () => {
    onLogout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-4">
          <BrandLogo size="sm" subtitle={sectionLabel} />
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="hidden items-center gap-3 sm:flex">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${user.avatarColor}`}
            >
              {user.initials}
            </div>
            <div className="text-right leading-tight">
              <div className="flex items-center justify-end gap-1.5">
                <p className="text-sm font-semibold text-slate-900">{user.name}</p>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    user.role === "manager"
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  {user.role === "manager" ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <UserIcon className="h-3 w-3" />
                  )}
                  {user.role}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {user.department} &middot; {user.id}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:text-sm"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
            <span>Sign Out / Switch Role</span>
          </button>
        </div>
      </div>
    </header>
  );
}
