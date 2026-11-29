"use client";

import { useState } from "react";
import { DSCard } from "@/components/ds";
import { useAuth } from "@/contexts/AuthContext";
import { useFigureChoice } from "@/hooks/useExerciseArt";
import { authService } from "@/lib/api/auth";
import { figureOrDefault, sameFigure, type ExerciseFigure } from "@/lib/exerciseFigure";
import { toast } from "@/components/Toast";
import { ExerciseFigurePicker } from "./ExerciseFigurePicker";

/**
 * Settings > Profile: the exercise figure. Shown while `rendered_figures` and
 * `exercise_figure_choice` are both on (the kill switch hides it). Private:
 * nobody else sees it. A coach, dietitian or gym owner picks their own, which
 * is the figure they see in every program and library view.
 */
export function ExerciseFigureCard() {
  const choice = useFigureChoice();
  const { user, updateUser } = useAuth();
  const saved = figureOrDefault(user?.exercise_figure);
  // The draft is the person's pending pick; until they pick, the saved figure shows.
  const [draft, setDraft] = useState<ExerciseFigure | null>(null);
  const [saving, setSaving] = useState(false);
  if (!choice.available || !choice.index || !choice.baseUrl || !user) return null;
  const figure = draft ?? saved;
  const changed = !sameFigure(figure, saved);

  const save = async () => {
    setSaving(true);
    try {
      const res = await authService.updateProfile({ exercise_figure: figure });
      if (res.success && res.data) {
        updateUser(res.data);
        setDraft(null);
        toast.success("Saved");
      } else {
        toast.error(res.message || "Could not save that change. Please try again.");
      }
    } catch {
      toast.error("Could not save that change. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DSCard className="mb-6 p-4 sm:p-6" style={{ overflow: "visible" }}>
      <h3 className="mb-1 text-[16px] font-medium text-ink">Exercise figure</h3>
      <p className="mb-4 text-sm text-fg-2">Shown in your exercise guides.</p>
      <ExerciseFigurePicker value={figure} onChange={setDraft} baseUrl={choice.baseUrl} index={choice.index} />
      <button
        type="button"
        onClick={() => void save()}
        disabled={!changed || saving}
        className="btn-signal-v2 lg mt-5 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save figure"}
      </button>
    </DSCard>
  );
}
