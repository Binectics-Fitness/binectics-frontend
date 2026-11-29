"use client";

import { GymDashboardShell } from "@/components/ds/GymDashboardShell";
import { useLibraryRedirect } from "@/hooks/useLibraryRedirect";
import { UserRole } from "@/lib/types";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";

/** The exercise Library (reference). */
export default function GymLibraryPage() {
  // A member who opens this link lands on the member Library, not a bare dashboard.
  const { redirecting } = useLibraryRedirect([UserRole.GYM_OWNER, UserRole.TRAINER]);
  if (redirecting) return null;
  return (
    <GymDashboardShell activeItem="Library" crumb="Library">
      <ExerciseLibraryView audience="gym" />
    </GymDashboardShell>
  );
}
