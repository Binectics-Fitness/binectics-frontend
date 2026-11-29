"use client";

import { MemberDashboardShell } from "@/components/ds/MemberDashboardShell";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";
import { useLibraryRedirect } from "@/hooks/useLibraryRedirect";
import { useRoleGuard } from "@/hooks/useRequireAuth";
import { UserRole } from "@/lib/types";

function MemberLibrary() {
  const { isAuthorized } = useRoleGuard(UserRole.USER);
  if (!isAuthorized) return null;
  return (
    <MemberDashboardShell activeLabel="">
      <ExerciseLibraryView audience="member" />
    </MemberDashboardShell>
  );
}

/**
 * Train > Library: the read-only exercise Library for members. The same page
 * the providers use, with the member audience: only exercises approved for
 * members, no builder, no add action. A provider who opens this link lands on
 * their own Library; the role guard (which would send them to a dashboard)
 * only mounts for members.
 */
export default function MemberLibraryPage() {
  const { redirecting } = useLibraryRedirect([UserRole.USER]);
  if (redirecting) return null;
  return <MemberLibrary />;
}
