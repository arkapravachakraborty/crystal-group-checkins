"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { User } from "@/types/review";
import { getUserById } from "@/lib/users";

const STORAGE_KEY = "crystal_group_active_user_id";
const AUTH_EVENT = "crystal-group-auth-change";

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(AUTH_EVENT, callback);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(AUTH_EVENT, callback);
  };
}

function getSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerSnapshot(): string | null {
  return undefined as unknown as string | null;
}

export function getStoredUserId(): string | null {
  return getSnapshot();
}

export function setStoredUserId(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, userId);
    window.dispatchEvent(new Event(AUTH_EVENT));
  } catch {
    // Ignore storage quota or privacy mode errors gracefully
  }
}

export function clearStoredUser(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
  } catch {
    // Ignore storage errors gracefully
  }
}

export interface UseAuthResult {
  user: User | null;
  isHydrated: boolean;
  loginAs: (userId: string) => void;
  logout: () => void;
}

export function useAuth(): UseAuthResult {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isHydrated = snapshot !== undefined;
  const user = isHydrated && snapshot ? getUserById(snapshot) ?? null : null;

  const loginAs = useCallback((userId: string) => {
    setStoredUserId(userId);
  }, []);

  const logout = useCallback(() => {
    clearStoredUser();
  }, []);

  return { user, isHydrated, loginAs, logout };
}
