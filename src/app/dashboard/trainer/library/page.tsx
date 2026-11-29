"use client";

import { TrainerDashboardShell } from "@/components/ds/TrainerDashboardShell";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";

/** The exercise Library (reference). */
export default function TrainerLibraryPage() {
  return (
    <TrainerDashboardShell activeItem="Library" crumb="Library">
      <ExerciseLibraryView audience="trainer" />
    </TrainerDashboardShell>
  );
}
