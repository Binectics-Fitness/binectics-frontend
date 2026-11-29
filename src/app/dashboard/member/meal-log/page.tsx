"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useOnline } from "@/hooks/useOnline";
import { useSearchParams } from "next/navigation";
import { MemberDashboardShell } from "@/components/ds/MemberDashboardShell";
import { AsyncSpinner, DSStatCard, EmptySlate, Eyebrow, ListRow, PageHeader } from "@/components/ds";
import { toast } from "@/components/Toast";
import { progressService, MealType, MealRating } from "@/lib/api/progress";
import type { ClientProfile, MealFeedback } from "@/lib/api/progress";
import {
  todayDateInput,
  validateMealForm,
  type MealFormInput,
} from "@/lib/progress/logForms";
import { useClientNow } from "@/lib/ui/useClientNow";
import { mealsToday } from "../_lib/logStats";
import { LOG_LIMIT, logDate } from "../_lib/logFormat";
import { LogDetailDrawer } from "../_components/LogDetailDrawer";
import { LogLoadError } from "../_components/LogLoadError";
import { OFFLINE_SAVE, friendlyLoadError } from "../_lib/logLoad";
import { mealReplyAuthorName } from "@/lib/progress/mealReplies";
import { useRowEnter } from "@/lib/ui/listMotion";

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  [MealType.BREAKFAST]: "Breakfast",
  [MealType.LUNCH]: "Lunch",
  [MealType.DINNER]: "Dinner",
  [MealType.SNACK]: "Snack",
};

/** "breakfast" → "Breakfast"; an unknown type is shown as stored. */
const mealTypeLabel = (type: string) => MEAL_TYPE_LABELS[type as MealType] ?? type;

const EMPTY_MEAL_FORM: MealFormInput = {
  mealType: MealType.BREAKFAST,
  description: "",
  mealDate: "",
  rating: "",
  calories: "",
};

const MEAL_RATING_LABELS: Record<MealRating, string> = {
  [MealRating.GREAT]: "Great",
  [MealRating.GOOD]: "Good",
  [MealRating.OKAY]: "Okay",
  [MealRating.POOR]: "Poor",
};

const fieldLabelStyle = {
  fontFamily: "ui-monospace, monospace",
  fontSize: 10.5,
  color: "var(--fg-3)",
  textTransform: "uppercase" as const,
  letterSpacing: "0.04em",
  display: "block",
  marginBottom: 5,
};

const fieldInputStyle = {
  width: "100%",
  padding: "8px 12px",
  borderRadius: "var(--r-2)",
  border: "1px solid var(--border-2)",
  fontSize: 13,
  background: "var(--bg)",
  color: "var(--ink)",
};

/** useSearchParams needs a Suspense boundary for the static build. */
export default function MealLogPage() {
  return (
    <Suspense fallback={null}>
      <MealLog />
    </Suspense>
  );
}

function MealLog() {
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  // null until the list has loaded: a failed load must not read as "no meals".
  const [meals, setMeals] = useState<MealFeedback[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const rowEnter = useRowEnter((meals ?? []).slice(0, 20).map((m) => m._id), !loading && meals !== null);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<MealFormInput>(EMPTY_MEAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const online = useOnline();
  const queryClient = useQueryClient();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const setField = <K extends keyof MealFormInput>(
    key: K,
    value: MealFormInput[K],
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  /** Re-read the list from the server so a create shows the stored record. */
  const refetchMeals = useCallback(async (profileId: string) => {
    // apiClient reports failures as success:false rather than throwing.
    const mealsRes = await progressService.getMealFeedbacks(profileId, LOG_LIMIT);
    if (!mealsRes.success) {
      throw new Error(mealsRes.message || "Couldn't load your meals. Please try again.");
    }
    setMeals(mealsRes.data ?? []);
  }, []);

  /** Own profile: the existing one, else get-or-create the SELF profile. */
  const ensureProfile = useCallback(async (): Promise<ClientProfile | null> => {
    const profileRes = await progressService.getMyOwnProfiles();
    if (!profileRes.success) throw new Error(profileRes.message || "Couldn't load your meals. Please try again.");
    let mine = profileRes.data?.length ? profileRes.data[0] : null;
    if (!mine) {
      const created = await progressService.getOrCreateMyProfile();
      if (created.success && created.data) mine = created.data;
    }
    if (mine) setProfile(mine);
    return mine;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const myProfile = await ensureProfile();
      if (!myProfile) {
        setError("Could not set up your progress profile. Please try again.");
        return;
      }
      await refetchMeals(myProfile._id);
      setError(null);
    } catch (err) {
      setError(friendlyLoadError(err instanceof Error ? err.message : null, "Couldn't load your meals. Please try again."));
      setMeals(null);
    } finally {
      setLoading(false);
    }
  }, [ensureProfile, refetchMeals]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial read
    void load();
  }, [load]);

  // A failed read must not outlive the outage: read again once when back online.
  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current && error) void load();
    wasOnline.current = online;
  }, [online, error, load]);

  const onDelete = async (meal: MealFeedback) => {
    setDeleteError(null);
    const res = await progressService.deleteMealFeedback(meal._id);
    // 404: already gone (another device); the list should agree.
    if (res.success || res.status === 404) {
      setMeals((prev) => (prev ? prev.filter((m) => m._id !== meal._id) : prev));
      closeDetail();
      void queryClient.invalidateQueries({ queryKey: ["own-records", "history"] });
      toast.success("Deleted.");
    } else {
      setDeleteError(friendlyLoadError(res.message, "Could not delete this meal. Try again."));
    }
  };

  const openForm = () => {
    setForm({ ...EMPTY_MEAL_FORM, mealDate: todayDateInput() });
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setFormError(null);
  };

  const onSubmit = async () => {
    if (saving) return;

    const validated = validateMealForm(form);
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }
    // Offline: say so and keep what was typed; nothing is sent.
    if (!online) {
      setFormError(OFFLINE_SAVE);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      // The list may have failed to load, so the profile may not be known yet.
      const myProfile = profile ?? (await ensureProfile());
      if (!myProfile) {
        setFormError("Could not reach Binectics. What you typed is still here. Try again.");
        return;
      }
      const res = await progressService.createMealFeedback(
        myProfile._id,
        validated.value,
      );
      if (res.success) {
        setFormOpen(false);
        setForm(EMPTY_MEAL_FORM);
        toast.success("Meal logged.");
        // Saved either way; a failed re-read is reported, not blamed on the save.
        await refetchMeals(myProfile._id).catch((err: unknown) =>
          setError(err instanceof Error ? err.message : "Couldn't refresh your meals."),
        );
      } else {
        setFormError(friendlyLoadError(res.message, "Could not save the meal. Please try again."));
      }
    } catch (err) {
      setFormError(friendlyLoadError(err instanceof Error ? err.message : null, "Could not save the meal. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  // "Today" is the viewer's day, known only after mount (null on the server).
  const now = useClientNow();
  const today = useMemo(() => (now && meals ? mealsToday(meals, now) : null), [meals, now]);
  // On a failed load only the error shows, never zeros.
  const showData = !loading && meals !== null;
  const [openId, setOpenId] = useState<string | null>(null);
  // A reply notification links here with ?mealId=: that meal opens once
  // the list has it, and again when another one is opened while the page
  // is open. Closing it keeps it closed until the link names another.
  const linkedMealId = useSearchParams()?.get("mealId") ?? null;
  const [closedLink, setClosedLink] = useState<string | null>(null);
  const shownId = openId ?? (linkedMealId && linkedMealId !== closedLink ? linkedMealId : null);
  const opened = meals?.find((m) => m._id === shownId) ?? null;
  const closeDetail = () => {
    setOpenId(null);
    setClosedLink(linkedMealId);
  };

  return (
    <MemberDashboardShell activeLabel="Activity">
      <PageHeader
        title={{ before: "Meal ", emphasis: "log" }}
        subtitle="Meals you log, and any your dietitian logs for you."
        actions={
          <button
            type="button"
            onClick={formOpen ? closeForm : openForm}
            disabled={loading}
            style={{
              background: "var(--ink)",
              color: "var(--bg)",
              padding: "8px 14px",
              borderRadius: 6,
              border: 0,
              fontSize: 13,
              fontWeight: 500,
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.5 : 1,
              whiteSpace: "nowrap",
            }}
          >
            {formOpen ? "Cancel" : "+ Log meal"}
          </button>
        }
      />

      {formOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit();
          }}
          style={{
            background: "var(--bg)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 22,
            marginBottom: 14,
          }}
        >
          <h3
            style={{ fontSize: 14, fontWeight: 500, marginBottom: 14, color: "var(--ink)" }}
          >
            Log a meal
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="meal-type" style={fieldLabelStyle}>
                Meal
              </label>
              <select
                id="meal-type"
                value={form.mealType}
                onChange={(e) => setField("mealType", e.target.value as MealType)}
                style={fieldInputStyle}
              >
                {Object.values(MealType).map((type) => (
                  <option key={type} value={type}>
                    {MEAL_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="meal-date" style={fieldLabelStyle}>
                Date
              </label>
              <input
                id="meal-date"
                type="date"
                value={form.mealDate}
                max={todayDateInput()}
                onChange={(e) => setField("mealDate", e.target.value)}
                style={fieldInputStyle}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="meal-description" style={fieldLabelStyle}>
                What did you eat?
              </label>
              <textarea
                id="meal-description"
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Grilled chicken, rice and a side salad"
                rows={2}
                autoFocus
                style={{ ...fieldInputStyle, resize: "vertical" }}
              />
            </div>

            <div>
              <label htmlFor="meal-calories" style={fieldLabelStyle}>
                Calories (optional)
              </label>
              <input
                id="meal-calories"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="kcal"
                value={form.calories}
                onChange={(e) => setField("calories", e.target.value)}
                style={fieldInputStyle}
              />
            </div>

            <div>
              <label htmlFor="meal-rating" style={fieldLabelStyle}>
                How did it feel? (optional)
              </label>
              <select
                id="meal-rating"
                value={form.rating}
                onChange={(e) =>
                  setField("rating", e.target.value as MealRating | "")
                }
                style={fieldInputStyle}
              >
                <option value="">No rating</option>
                {Object.values(MealRating).map((rating) => (
                  <option key={rating} value={rating}>
                    {MEAL_RATING_LABELS[rating]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formError && (
            <div
              style={{
                color: "var(--danger-ink)",
                fontSize: 12,
                marginTop: 10,
              }}
              role="alert"
            >
              {formError}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                background: "var(--ink)",
                color: "var(--bg)",
                padding: "8px 14px",
                borderRadius: 6,
                border: 0,
                fontSize: 13,
                fontWeight: 500,
                cursor: saving ? "wait" : "pointer",
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving ? "Saving…" : "Save meal"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              style={{
                background: "var(--bg)",
                color: "var(--fg-2)",
                padding: "8px 14px",
                borderRadius: 6,
                border: "1px solid var(--border)",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <LogLoadError title="We could not load your meals" message={error} onRetry={() => void load()} busy={loading} />
      )}

      {/* Stat pair for today. No calorie target: none is set anywhere, so
          the old "/ 2000" was invented. */}
      {(loading || (showData && !today)) && (
        <div aria-hidden="true" className="grid grid-cols-2 gap-3 mb-3.5">
          {[0, 1].map((i) => (
            <div key={i} className="h-[92px] rounded-[var(--r-3)]" style={{ background: "var(--bg-2)" }} />
          ))}
        </div>
      )}
      {showData && today && (
        <div className="grid grid-cols-2 gap-3 mb-3.5">
          <DSStatCard
            size="sm"
            label="Meals · today"
            value={today.count}
          />
          <DSStatCard
            size="sm"
            label="Kcal · today"
            value={today.withCalories > 0 ? today.calories.toLocaleString() : "-"}
            unit={today.withCalories > 0 ? "kcal" : undefined}
            delta={
              today.withCalories === 0
                ? "No calories recorded today"
                : today.withCalories < today.count
                  ? `From ${today.withCalories} of ${today.count} meals`
                  : undefined
            }
          />
        </div>
      )}

      {(loading || showData) && (
        <section aria-labelledby="recent-meals">
          <Eyebrow id="recent-meals" as="h2" className="mb-2.5 px-1">
            Recent meals
          </Eyebrow>
          {loading || !meals ? (
            <AsyncSpinner label="Loading meals" />
          ) : meals.length === 0 ? (
            <EmptySlate message="No meals logged yet." mt="mt-0" />
          ) : (
            <ul className="flex flex-col gap-1.5">
              {meals.slice(0, 20).map((meal) => (
                <li key={meal._id} {...rowEnter(meal._id)}>
                  <ListRow
                    title={meal.description || mealTypeLabel(meal.meal_type)}
                    meta={[
                      logDate(meal.meal_date, now),
                      mealTypeLabel(meal.meal_type),
                      meal.calories ? `${meal.calories} kcal` : null,
                      meal.rating ? MEAL_RATING_LABELS[meal.rating] : null,
                      meal.reply ? `${mealReplyAuthorName(meal.reply)} replied` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    onClick={() => setOpenId(meal._id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <LogDetailDrawer
        open={opened !== null}
        onClose={() => {
          closeDetail();
          setDeleteError(null);
        }}
        title={opened ? mealTypeLabel(opened.meal_type) : "Meal"}
        onDelete={opened ? () => onDelete(opened) : undefined}
        deleteTitle="Delete this meal?"
        deleteBody="It is removed from your meal log and your history. This cannot be undone."
        deleteError={deleteError}
        fields={
          opened
            ? [
                { label: "Date", value: logDate(opened.meal_date, now) },
                { label: "What you ate", value: opened.description },
                { label: "Calories", value: opened.calories ? `${opened.calories} kcal` : null },
                { label: "How it felt", value: opened.rating ? MEAL_RATING_LABELS[opened.rating] : null },
                { label: "Notes", value: opened.feedback },
                {
                  label: opened.reply ? `Reply from ${mealReplyAuthorName(opened.reply)}` : "Reply",
                  value: opened.reply?.text ?? null,
                },
              ]
            : []
        }
      />
    </MemberDashboardShell>
  );
}
