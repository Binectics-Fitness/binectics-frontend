"use client";

import { TrainerDashboardShell } from "@/components/ds/TrainerDashboardShell";
import { useLibraryRedirect } from "@/hooks/useLibraryRedirect";
import { UserRole } from "@/lib/types";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";

/** The exercise Library (reference). */
export default function TrainerLibraryPage() {
  // A member who opens this link lands on the member Library, not a bare dashboard.
  const { redirecting } = useLibraryRedirect([UserRole.TRAINER]);
  if (redirecting) return null;
  return (
    <TrainerDashboardShell activeItem="Library" crumb="Library">
      <ExerciseLibraryView audience="trainer" />
    </TrainerDashboardShell>
  );
}
