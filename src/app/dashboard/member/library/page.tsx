"use client";

import { MemberDashboardShell } from "@/components/ds/MemberDashboardShell";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";
import { useLibraryRedirect } from "@/hooks/useLibraryRedirect";
import { useRoleGuard } from "@/hooks/useRequireAuth";
import { UserRole } from "@/lib/types";

/**
 * Train > Library: the read-only exercise Library for members. The same page
 * the providers use, with the member audience: only exercises approved for
 * members, no builder, no add action. A provider who opens this link lands on
 * their own Library.
 */
export default function MemberLibraryPage() {
  const { redirecting } = useLibraryRedirect([UserRole.USER]);
  const { isAuthorized } = useRoleGuard(UserRole.USER);
  if (redirecting || !isAuthorized) return null;
  return (
    <MemberDashboardShell activeLabel="">
      <ExerciseLibraryView audience="member" />
    </MemberDashboardShell>
  );
}
