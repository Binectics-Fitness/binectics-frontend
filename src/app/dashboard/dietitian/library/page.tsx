"use client";

import { DietitianDashboardShell } from "@/components/ds/DietitianDashboardShell";
import { useLibraryRedirect } from "@/hooks/useLibraryRedirect";
import { UserRole } from "@/lib/types";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";

/** The exercise Library (reference). */
export default function DietitianLibraryPage() {
  // A member who opens this link lands on the member Library, not a bare dashboard.
  const { redirecting } = useLibraryRedirect([UserRole.DIETITIAN]);
  if (redirecting) return null;
  return (
    <DietitianDashboardShell activeItem="Library" crumb="Library">
      <ExerciseLibraryView audience="dietitian" />
    </DietitianDashboardShell>
  );
}
