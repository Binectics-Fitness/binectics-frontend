"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { libraryHrefFor } from "@/lib/exercises/libraryRoute";
import { UserRole } from "@/lib/types";

/**
 * The page's own audience, or a redirect to the signed-in person's Library.
 *
 * `own` lists the roles this page is for. Anyone else with a Library of their
 * own is replaced to it (a member who opens a provider Library link lands on
 * the member Library). `redirecting` is true from the first render for such a
 * person, so the page renders nothing meanwhile instead of bouncing through a
 * dashboard. Roles with no Library (admin) are left to the page's own guard.
 */
export function useLibraryRedirect(own: readonly UserRole[]): { redirecting: boolean } {
  const { user } = useAuth();
  const router = useRouter();
  const target = user && !own.includes(user.role) ? libraryHrefFor(user.role) : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  return { redirecting: !!target };
}
