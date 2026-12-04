/**
 * Progress Tracking API Service
 * Handles client profiles, weight logs, meal feedback, activity reports,
 * progress summaries, client invitations, workout plans, and diet plans.
 */

import { apiClient } from "./client";
import type { ApiResponse } from "@/lib/types";
import {
  DifficultyLevel,
  PlanStatus,
  DietPlanDeliveryType,
  MealSlot,
  RecommendationCategory,
  RecommendationPlanType,
} from "@/lib/types";

// ==================== ENUMS ====================

export enum MealType {
  BREAKFAST = "breakfast",
  LUNCH = "lunch",
  DINNER = "dinner",
  SNACK = "snack",
}

export enum MealRating {
  GREAT = "great",
  GOOD = "good",
  OKAY = "okay",
  POOR = "poor",
}

export enum ActivityType {
  CARDIO = "cardio",
  STRENGTH = "strength",
  FLEXIBILITY = "flexibility",
  HIIT = "hiit",
  YOGA = "yoga",
  SWIMMING = "swimming",
  CYCLING = "cycling",
  RUNNING = "running",
  WALKING = "walking",
  OTHER = "other",
}

export enum ClientJournalMood {
  EXCELLENT = "excellent",
  GOOD = "good",
  OKAY = "okay",
  LOW = "low",
  STRESSED = "stressed",
}

// ==================== TYPES ====================

export interface ClientProfile {
  _id: string;
  client_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture?: string;
      };
  organization_id: string | null;
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture?: string;
        user_role?: {
          role?: {
            name?: string;
          };
        };
      };
  notes?: string;
  starting_weight_kg?: number;
  target_weight_kg?: number;
  height_cm?: number;
  /** Absent on profiles created before goals existed; treat as none. */
  goals?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientSummaryStats {
  latest_weight: { weight_kg: number; recorded_at: string } | null;
  journal_count: number;
  workout_plan_count: number;
  diet_plan_count: number;
  activity_count: number;
  meal_count: number;
}

export interface ClientProfileWithSummary extends ClientProfile {
  summary: ClientSummaryStats;
}

export interface WeightLog {
  _id: string;
  client_profile_id: string;
  client_id: string;
  weight_kg: number;
  recorded_at: string;
  logged_by: string | { _id: string; first_name: string; last_name: string };
  note?: string;
  /** Where it came from; absent or "manual" means the member typed it. */
  source?: string;
  created_at: string;
  updated_at: string;
}

export interface MealFeedback {
  _id: string;
  client_profile_id: string;
  client_id: string;
  meal_date: string;
  meal_type: MealType;
  description: string;
  rating?: MealRating;
  calories?: number;
  feedback?: string;
  logged_by: string | { _id: string; first_name: string; last_name: string };
  /** The member's dietitian's reply, author populated on reads. */
  reply?: MealReply | null;
  created_at: string;
  updated_at: string;
}

/** A dietitian's reply to a logged meal: one per meal, its author's to edit. */
export interface MealReply {
  text: string;
  author_id: string | { _id: string; first_name?: string; last_name?: string; profile_picture?: string };
  created_at: string;
  updated_at: string;
}

export interface ActivityReport {
  _id: string;
  client_profile_id: string;
  client_id: string;
  activity_type: ActivityType;
  title: string;
  duration_minutes: number;
  calories_burned?: number;
  intensity?: number;
  performed_at: string;
  notes?: string;
  logged_by: string | { _id: string; first_name: string; last_name: string };
  /** "health_connect" / "healthkit" for an import; absent or "manual" = typed in Binectics. */
  source?: string;
  /** An import's writing app (package name); shown as a badge, never in the title. */
  origin_app?: string;
  /** "manual" = typed in by hand in the writing app. */
  recording_method?: string;
  created_at: string;
  updated_at: string;
}

export interface ClientJournalEntry {
  _id: string;
  client_profile_id: string;
  client_id: string;
  professional_id: string;
  organization_id?: string;
  notes: string;
  weight_kg?: number;
  mood?: ClientJournalMood;
  adherence_score?: number;
  entry_date: string;
  logged_by: string | { _id: string; first_name: string; last_name: string };
  created_at: string;
  updated_at: string;
}

export interface MyJournalEntry extends Omit<
  ClientJournalEntry,
  "professional_id"
> {
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
}

export interface JournalPage {
  entries: MyJournalEntry[];
  next_cursor: string | null;
}

export interface ProgressSummary {
  profile: ClientProfile;
  period_days: number;
  weight: {
    logs: WeightLog[];
    latest_kg: number | null;
    starting_kg: number | null;
    change_kg: number | null;
    target_kg: number | null;
  };
  meals: {
    feedbacks: MealFeedback[];
    total_count: number;
  };
  activities: {
    reports: ActivityReport[];
    total_count: number;
    total_duration_minutes: number;
    total_calories_burned: number;
  };
}

export interface ClientInvitation {
  _id: string;
  id: string;
  email: string;
  status: string;
  expires_at: string;
  invited_by?:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture?: string;
      };
  first_name?: string;
  email_sent?: boolean;
}

// ==================== WORKOUT PLAN TYPES ====================

export interface WorkoutExercise {
  name: string;
  description?: string;
  sets?: number;
  reps?: number;
  duration_minutes?: number;
  rest_seconds?: number;
  order: number;
  notes?: string;
  /** Set when picked from the exercise library; absent for custom exercises. */
  library_exercise_id?: string;
  library_variant?: string;
  media_id?: string;
}

export interface WorkoutPlan {
  _id: string;
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
  organization_id?: string;
  created_by:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
      };
  client_profile_id: string;
  client_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
  title: string;
  description?: string;
  exercises: WorkoutExercise[];
  trainer_notes?: string;
  frequency?: string;
  difficulty_level?: DifficultyLevel;
  status: PlanStatus;
  version: number;
  assigned_at: string;
  created_at: string;
  updated_at: string;
}

// ==================== REQUEST TYPES ====================

export interface AddClientRequest {
  email: string;
  first_name?: string;
  message?: string;
  notes?: string;
  starting_weight_kg?: number;
  target_weight_kg?: number;
  height_cm?: number;
  goals?: string[];
}

export interface AddClientResponse {
  action: "request_sent" | "invitation_sent";
  message: string;
}

export interface ClientRequestItem {
  _id: string;
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture?: string;
      };
  client_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture?: string;
      };
  organization_id: string | null;
  professional_type: string;
  status: string;
  message?: string;
  notes?: string;
  starting_weight_kg?: number;
  target_weight_kg?: number;
  height_cm?: number;
  goals: string[];
  created_at: string;
  updated_at: string;
}

export interface UpdateClientProfileRequest {
  notes?: string;
  target_weight_kg?: number;
  height_cm?: number;
  goals?: string[];
  is_active?: boolean;
}

export interface CreateWeightLogRequest {
  weight_kg: number;
  recorded_at: string;
  note?: string;
}

export interface CreateMealFeedbackRequest {
  meal_date: string;
  meal_type: MealType;
  description: string;
  rating?: MealRating;
  calories?: number;
  feedback?: string;
}

export interface CreateActivityReportRequest {
  activity_type: ActivityType;
  title: string;
  duration_minutes: number;
  calories_burned?: number;
  intensity?: number;
  performed_at: string;
  notes?: string;
}

export interface CreateClientJournalEntryRequest {
  notes: string;
  weight_kg?: number;
  mood?: ClientJournalMood;
  adherence_score?: number;
  entry_date?: string;
}

export interface InviteClientRequest {
  email: string;
  first_name?: string;
  organization_id?: string;
}

export interface AcceptClientInviteRequest {
  token: string;
}

export interface LatestWeight {
  weight_kg: number;
  recorded_at: string;
}

export interface DashboardStats {
  active_clients: number;
  total_clients: number;
  pending_requests: number;
  pending_invitations: number;
}

// ==================== WORKOUT PLAN REQUEST TYPES ====================

export interface CreateWorkoutExerciseRequest {
  name: string;
  description?: string;
  sets?: number;
  reps?: number;
  duration_minutes?: number;
  rest_seconds?: number;
  order: number;
  notes?: string;
  library_exercise_id?: string;
  library_variant?: string;
  media_id?: string;
}

export interface CreateWorkoutPlanRequest {
  title: string;
  description?: string;
  exercises?: CreateWorkoutExerciseRequest[];
  trainer_notes?: string;
  frequency?: string;
  difficulty_level?: DifficultyLevel;
}

export interface UpdateWorkoutPlanRequest {
  title?: string;
  description?: string;
  exercises?: CreateWorkoutExerciseRequest[];
  trainer_notes?: string;
  frequency?: string;
  difficulty_level?: DifficultyLevel;
  status?: PlanStatus;
}

// ==================== DIET PLAN TYPES ====================

export interface DietMeal {
  _id?: string;
  meal_type: MealSlot;
  title: string;
  description?: string;
  foods: string[];
  calories?: number;
  notes?: string;
  /** Position within the meal's day (weekly plans) or the flat list (legacy). */
  order: number;
}

/**
 * Day a meal belongs to within a weekly plan (MEAL_PLAN_WEEKLY_SPEC).
 * `every_day` holds meals that repeat across the week; a weekday's effective
 * menu is its own meals plus the every-day ones (additive, by design).
 */
export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday"
  | "every_day";

export interface DietDay {
  day_of_week: DayOfWeek;
  meals: DietMeal[];
}

export interface DietPlan {
  _id: string;
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
  organization_id?: string;
  created_by:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
      };
  client_profile_id?: string | null;
  client_id?:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      }
    | null;
  title: string;
  description?: string;
  delivery_type: DietPlanDeliveryType;
  /** Legacy flat projection during the weekly migration; `days` is canonical. */
  meals: DietMeal[];
  days?: DietDay[];
  dietitian_notes?: string;
  document_file_name?: string;
  document_mime_type?: string;
  document_file_size?: number;
  status: PlanStatus;
  version: number;
  /** Raw paid-content block (read with normalizeAccess); absent means free. */
  access?: unknown;
  /** Stamp on a bought copy: which catalogue item it came from. */
  paid_access?: { item_id?: string } | null;
  assigned_at: string;
  created_at: string;
  updated_at: string;
}

export interface DietPlanDocumentAccess {
  download_url: string;
  view_url: string;
  format: string;
  expires_in_seconds: number;
}

// ==================== RECOMMENDATION TYPES ====================

export interface Recommendation {
  _id: string;
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
  organization_id?: string;
  client_profile_id: string;
  client_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
  title: string;
  content: string;
  category: RecommendationCategory;
  plan_id?: string;
  plan_type?: RecommendationPlanType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ==================== DIET PLAN REQUEST TYPES ====================

export interface CreateDietMealRequest {
  meal_type: MealSlot;
  title: string;
  description?: string;
  foods?: string[];
  calories?: number;
  notes?: string;
  order: number;
}

export interface CreateDietDayRequest {
  day_of_week: DayOfWeek;
  meals: CreateDietMealRequest[];
}

export interface CreateDietPlanRequest {
  title: string;
  description?: string;
  delivery_type: DietPlanDeliveryType;
  /** Legacy flat list; prefer `days`. Rejected on day-structured plans. */
  meals?: CreateDietMealRequest[];
  days?: CreateDietDayRequest[];
  dietitian_notes?: string;
}

export interface UpdateDietPlanRequest {
  title?: string;
  description?: string;
  /** Legacy flat list; prefer `days`. Rejected on day-structured plans. */
  meals?: CreateDietMealRequest[];
  days?: CreateDietDayRequest[];
  dietitian_notes?: string;
  status?: PlanStatus;
}

// ==================== SERVICE ====================

// ==================== UPDATE CLIENTS (meal plans) ====================

export type MealPlanDiffKind = "added" | "removed" | "changed" | "plan";

export interface MealPlanDiffItem {
  kind: MealPlanDiffKind;
  /** A day bucket ("monday", "every_day"), or null for the plan's own title/description. */
  day_of_week: string | null;
  meal_type: string | null;
  title: string;
  /** Plain names of the parts that differ ("calories", "foods", ...). */
  fields: string[];
  was_title?: string;
}

export interface MealPlanUpdateClientPreview {
  plan_id: string;
  client_profile_id: string;
  client_name: string | null;
  meals: { added: number; changed: number; removed: number; total: number };
  items: MealPlanDiffItem[];
  total_items: number;
  /** First day (YYYY-MM-DD) this client sees the new menu: their own tomorrow. */
  effective_from: string;
  selectable: boolean;
  disabled_reason: string | null;
  /** The dietitian edited this copy by hand; updating replaces the edits. */
  hand_edited: boolean;
  paid: boolean;
  default_checked: boolean;
}

/** The API's code when the library plan changed between preview and apply. */
export const MEAL_PLAN_TEMPLATE_CHANGED = "MEAL_PLAN_TEMPLATE_CHANGED";

export interface MealPlanUpdatePreview {
  template: { id: string; title: string; version: number };
  timezone: string;
  effective_from: string;
  up_to_date_count: number;
  clients: MealPlanUpdateClientPreview[];
}

export type MealPlanUpdateResultStatus =
  | "updated"
  | "replayed"
  | "nothing_to_change"
  | "skipped_edited"
  | "skipped_bought"
  | "failed";

export interface MealPlanUpdateClientResult {
  plan_id: string;
  client_name: string | null;
  status: MealPlanUpdateResultStatus;
  update_id?: string;
  things_changed?: number;
  revert_until?: string;
  error_code?: string;
  message?: string;
}

export interface MealPlanRevertableUpdate {
  plan_id: string;
  update_id: string;
  client_name: string | null;
  things_changed: number;
  applied_at?: string;
  revert_until?: string;
}

export const progressService = {
  // ==================== UPDATE CLIENTS (meal plans) ====================

  /** Step 1: who holds an out-of-date copy and what would change. Writes nothing. */
  async previewMealPlanUpdate(
    planId: string,
    timezone?: string,
  ): Promise<ApiResponse<MealPlanUpdatePreview>> {
    const q = timezone ? `?timezone=${encodeURIComponent(timezone)}` : "";
    return await apiClient.get<MealPlanUpdatePreview>(
      `/progress/diet-plans/${planId}/update-preview${q}`,
    );
  },

  /** Step 2: update the picked copies from tomorrow. Same key = a retry, never a second apply. */
  async updateMealPlanClients(
    planId: string,
    payload: {
      plan_ids: string[];
      overwrite_edited_plan_ids?: string[];
      idempotency_key: string;
      timezone?: string;
      /**
       * The `template.version` the preview showed. The API refuses (409
       * MEAL_PLAN_TEMPLATE_CHANGED) when the plan has moved on since. Optional:
       * an API without the field ignores it.
       */
      expected_template_version?: number;
    },
  ): Promise<ApiResponse<{ results: MealPlanUpdateClientResult[] }>> {
    return await apiClient.post<{ results: MealPlanUpdateClientResult[] }>(
      `/progress/diet-plans/${planId}/update-clients`,
      payload,
    );
  },

  /** Take updates back (the Undo toast; 24 hours). */
  async revertMealPlanUpdates(
    updates: Array<{ plan_id: string; update_id: string }>,
  ): Promise<ApiResponse<MealPlanUpdateClientResult[]>> {
    return await apiClient.post<MealPlanUpdateClientResult[]>(
      "/progress/diet-plan-updates/revert",
      { updates },
    );
  },

  // ==================== ADD CLIENT (unified — by email) ====================

  async addClient(
    data: AddClientRequest,
  ): Promise<ApiResponse<AddClientResponse>> {
    return await apiClient.post<AddClientResponse>(
      "/progress/add-client",
      data,
    );
  },

  async addClientInOrg(
    organizationId: string,
    data: AddClientRequest,
  ): Promise<ApiResponse<AddClientResponse>> {
    return await apiClient.post<AddClientResponse>(
      `/progress/organizations/${organizationId}/add-client`,
      data,
    );
  },

  // ==================== CLIENT REQUESTS (authorization flow) ====================

  async getMyPendingClientRequests(): Promise<
    ApiResponse<ClientRequestItem[]>
  > {
    return await apiClient.get<ClientRequestItem[]>("/progress/my-requests");
  },

  async respondToClientRequest(
    requestId: string,
    approved: boolean,
  ): Promise<ApiResponse<ClientProfile | null>> {
    return await apiClient.post<ClientProfile | null>(
      `/progress/requests/${requestId}/respond`,
      { approved },
    );
  },

  async getSentClientRequests(
    organizationId?: string,
  ): Promise<ApiResponse<ClientRequestItem[]>> {
    const query = organizationId ? `?organization_id=${organizationId}` : "";
    return await apiClient.get<ClientRequestItem[]>(
      `/progress/requests/sent${query}`,
    );
  },

  async getOrgSentClientRequests(
    organizationId: string,
  ): Promise<ApiResponse<ClientRequestItem[]>> {
    return await apiClient.get<ClientRequestItem[]>(
      `/progress/organizations/${organizationId}/requests/sent`,
    );
  },

  async cancelClientRequest(requestId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/requests/${requestId}`);
  },

  // ==================== CLIENT PROFILES (ORG) ====================

  async getOrgClientProfiles(
    organizationId: string,
  ): Promise<ApiResponse<ClientProfile[]>> {
    return await apiClient.get<ClientProfile[]>(
      `/progress/organizations/${organizationId}/clients`,
    );
  },

  async getOrgClientSummaries(
    organizationId: string,
  ): Promise<ApiResponse<ClientProfileWithSummary[]>> {
    return await apiClient.get<ClientProfileWithSummary[]>(
      `/progress/organizations/${organizationId}/clients/summaries`,
    );
  },

  // ==================== CLIENT PROFILES (SOLO) ====================

  /**
   * The professional's client profiles. includeEnded adds former clients
   * (ended links, is_active false) after the active ones: who they were and
   * none of their progress. Their profile pages stay closed to the coach.
   */
  async getMyClientProfiles(options: { includeEnded?: boolean } = {}): Promise<ApiResponse<ClientProfile[]>> {
    return await apiClient.get<ClientProfile[]>(
      options.includeEnded ? "/progress/clients?include_ended=true" : "/progress/clients",
    );
  },

  async getMyClientSummaries(): Promise<
    ApiResponse<ClientProfileWithSummary[]>
  > {
    return await apiClient.get<ClientProfileWithSummary[]>(
      "/progress/clients/summaries",
    );
  },

  // ==================== CLIENT PROFILES (SHARED) ====================

  async getMyOwnProfiles(): Promise<ApiResponse<ClientProfile[]>> {
    return await apiClient.get<ClientProfile[]>("/progress/my-profiles");
  },

  /** Get-or-create the SELF profile (self-tracked weight/meals without a
   *  provider). Idempotent. */
  async getOrCreateMyProfile(): Promise<ApiResponse<ClientProfile>> {
    return await apiClient.post<ClientProfile>("/progress/my-profile");
  },

  async getMyJournalEntries(
    limit = 20,
    cursor?: string,
  ): Promise<ApiResponse<JournalPage>> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    const res = await apiClient.get<{
      data: MyJournalEntry[];
      next_cursor: string | null;
    }>(`/progress/my-journals?${params.toString()}`);
    // Normalise: the API returns { success, data: MyJournalEntry[], next_cursor }
    // We expose it as ApiResponse<JournalPage> for consistent consumption
    if (res.success) {
      const raw = res as unknown as {
        success: boolean;
        data?: MyJournalEntry[];
        next_cursor?: string | null;
        message?: string;
      };
      return {
        success: true,
        data: {
          entries: raw.data ?? [],
          next_cursor: raw.next_cursor ?? null,
        },
      };
    }
    return res as unknown as ApiResponse<JournalPage>;
  },

  async getClientProfile(
    profileId: string,
  ): Promise<ApiResponse<ClientProfile>> {
    return await apiClient.get<ClientProfile>(`/progress/clients/${profileId}`);
  },

  async updateClientProfile(
    profileId: string,
    data: UpdateClientProfileRequest,
  ): Promise<ApiResponse<ClientProfile>> {
    return await apiClient.patch<ClientProfile>(
      `/progress/clients/${profileId}`,
      data,
    );
  },

  // ==================== WEIGHT LOGS ====================

  async createWeightLog(
    profileId: string,
    data: CreateWeightLogRequest,
  ): Promise<ApiResponse<WeightLog>> {
    return await apiClient.post<WeightLog>(
      `/progress/clients/${profileId}/weight`,
      data,
    );
  },

  async getWeightLogs(
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<WeightLog[]>> {
    const query = limit ? `?limit=${limit}` : "";
    return await apiClient.get<WeightLog[]>(
      `/progress/clients/${profileId}/weight${query}`,
    );
  },

  async deleteWeightLog(logId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/weight/${logId}`);
  },

  // ==================== MEAL FEEDBACKS ====================

  async createMealFeedback(
    profileId: string,
    data: CreateMealFeedbackRequest,
  ): Promise<ApiResponse<MealFeedback>> {
    return await apiClient.post<MealFeedback>(
      `/progress/clients/${profileId}/meals`,
      data,
    );
  },

  async getMealFeedbacks(
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<MealFeedback[]>> {
    const query = limit ? `?limit=${limit}` : "";
    return await apiClient.get<MealFeedback[]>(
      `/progress/clients/${profileId}/meals${query}`,
    );
  },

  async deleteMealFeedback(feedbackId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/meals/${feedbackId}`);
  },

  /**
   * Reply to a member's meal, or edit your reply. Only the member's current
   * dietitian may; the API answers 403 for anyone else (an ended link
   * included) and 409 when another dietitian already replied.
   */
  async replyToMeal(feedbackId: string, text: string): Promise<ApiResponse<MealFeedback>> {
    return await apiClient.put<MealFeedback>(`/progress/meals/${feedbackId}/reply`, { text });
  },

  async deleteMealReply(feedbackId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/meals/${feedbackId}/reply`);
  },

  // ==================== ACTIVITY REPORTS ====================

  async createActivityReport(
    profileId: string,
    data: CreateActivityReportRequest,
  ): Promise<ApiResponse<ActivityReport>> {
    return await apiClient.post<ActivityReport>(
      `/progress/clients/${profileId}/activities`,
      data,
    );
  },

  async getActivityReports(
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<ActivityReport[]>> {
    const query = limit ? `?limit=${limit}` : "";
    return await apiClient.get<ActivityReport[]>(
      `/progress/clients/${profileId}/activities${query}`,
    );
  },

  async deleteActivityReport(reportId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/activities/${reportId}`);
  },

  // ==================== CLIENT JOURNALS ====================

  async createClientJournalEntry(
    profileId: string,
    data: CreateClientJournalEntryRequest,
  ): Promise<ApiResponse<ClientJournalEntry>> {
    return await apiClient.post<ClientJournalEntry>(
      `/progress/clients/${profileId}/journals`,
      data,
    );
  },

  async getClientJournalEntries(
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<ClientJournalEntry[]>> {
    const query = limit ? `?limit=${limit}` : "";
    return await apiClient.get<ClientJournalEntry[]>(
      `/progress/clients/${profileId}/journals${query}`,
    );
  },

  async deleteClientJournalEntry(entryId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/journals/${entryId}`);
  },

  // ==================== PROGRESS SUMMARY ====================

  async getProgressSummary(
    profileId: string,
    days?: number,
  ): Promise<ApiResponse<ProgressSummary>> {
    const query = days ? `?days=${days}` : "";
    return await apiClient.get<ProgressSummary>(
      `/progress/clients/${profileId}/summary${query}`,
    );
  },

  // ==================== CLIENT INVITATIONS ====================

  async inviteClient(
    data: InviteClientRequest,
  ): Promise<ApiResponse<ClientInvitation>> {
    return await apiClient.post<ClientInvitation>("/progress/invite", data);
  },

  async inviteClientInOrg(
    organizationId: string,
    data: InviteClientRequest,
  ): Promise<ApiResponse<ClientInvitation>> {
    return await apiClient.post<ClientInvitation>(
      `/progress/organizations/${organizationId}/invite-client`,
      data,
    );
  },

  async acceptClientInvitation(
    data: AcceptClientInviteRequest,
  ): Promise<ApiResponse<ClientProfile>> {
    return await apiClient.post<ClientProfile>("/progress/invite/accept", data);
  },

  async getMyClientInvitations(
    organizationId?: string,
  ): Promise<ApiResponse<ClientInvitation[]>> {
    const query = organizationId ? `?organization_id=${organizationId}` : "";
    return await apiClient.get<ClientInvitation[]>(
      `/progress/invitations${query}`,
    );
  },

  async getOrgClientInvitations(
    organizationId: string,
  ): Promise<ApiResponse<ClientInvitation[]>> {
    return await apiClient.get<ClientInvitation[]>(
      `/progress/organizations/${organizationId}/invitations`,
    );
  },

  async cancelClientInvitation(
    invitationId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/invitations/${invitationId}`,
    );
  },

  async getMyPendingInvitations(): Promise<ApiResponse<ClientInvitation[]>> {
    return await apiClient.get<ClientInvitation[]>("/progress/my-invitations");
  },

  /**
   * Member-facing: pending invitations addressed to me.
   *
   * Prefer this over `getMyPendingInvitations`. Both list invitations sent to
   * the signed-in member, but `/my-invitations` matches on the JWT `username`
   * claim (which is `username || email`, so it misses anyone who set a
   * username), while this endpoint resolves the user's canonical *verified*
   * email server-side.
   */
  async getMyReceivedInvitations(): Promise<ApiResponse<ClientInvitation[]>> {
    return await apiClient.get<ClientInvitation[]>(
      "/progress/my-received-invitations",
    );
  },

  async acceptInvitationById(
    invitationId: string,
  ): Promise<ApiResponse<ClientProfile>> {
    return await apiClient.post<ClientProfile>(
      `/progress/invitations/${invitationId}/accept`,
    );
  },

  /**
   * Refuse an invitation addressed to me. Distinct from the professional
   * cancelling it — the API records DECLINED and notifies them.
   */
  async declineInvitationById(
    invitationId: string,
  ): Promise<ApiResponse<{ declined: true }>> {
    return await apiClient.post<{ declined: true }>(
      `/progress/invitations/${invitationId}/decline`,
    );
  },

  // ==================== LATEST WEIGHTS (batch) ====================

  async getLatestWeights(): Promise<
    ApiResponse<Record<string, LatestWeight | null>>
  > {
    return await apiClient.get<Record<string, LatestWeight | null>>(
      "/progress/clients/latest-weights",
    );
  },

  async getOrgLatestWeights(
    organizationId: string,
  ): Promise<ApiResponse<Record<string, LatestWeight | null>>> {
    return await apiClient.get<Record<string, LatestWeight | null>>(
      `/progress/organizations/${organizationId}/clients/latest-weights`,
    );
  },

  // ==================== DASHBOARD STATS ====================

  async getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
    return await apiClient.get<DashboardStats>("/progress/dashboard-stats");
  },

  // ==================== WORKOUT PLANS — Professional ====================

  async createWorkoutPlan(
    profileId: string,
    data: CreateWorkoutPlanRequest,
  ): Promise<ApiResponse<WorkoutPlan>> {
    return await apiClient.post<WorkoutPlan>(
      `/progress/clients/${profileId}/workout-plans`,
      data,
    );
  },

  async getWorkoutPlans(
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<WorkoutPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<WorkoutPlan[]>(
      `/progress/clients/${profileId}/workout-plans${params}`,
    );
  },

  async getWorkoutPlanById(
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<WorkoutPlan>> {
    return await apiClient.get<WorkoutPlan>(
      `/progress/clients/${profileId}/workout-plans/${planId}`,
    );
  },

  async updateWorkoutPlan(
    profileId: string,
    planId: string,
    data: UpdateWorkoutPlanRequest,
  ): Promise<ApiResponse<WorkoutPlan>> {
    return await apiClient.patch<WorkoutPlan>(
      `/progress/clients/${profileId}/workout-plans/${planId}`,
      data,
    );
  },

  async archiveWorkoutPlan(
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/clients/${profileId}/workout-plans/${planId}`,
    );
  },

  // ==================== WORKOUT PLANS — Organization ====================

  async createWorkoutPlanInOrg(
    organizationId: string,
    profileId: string,
    data: CreateWorkoutPlanRequest,
  ): Promise<ApiResponse<WorkoutPlan>> {
    return await apiClient.post<WorkoutPlan>(
      `/progress/organizations/${organizationId}/clients/${profileId}/workout-plans`,
      data,
    );
  },

  async getWorkoutPlansInOrg(
    organizationId: string,
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<WorkoutPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<WorkoutPlan[]>(
      `/progress/organizations/${organizationId}/clients/${profileId}/workout-plans${params}`,
    );
  },

  async updateWorkoutPlanInOrg(
    organizationId: string,
    profileId: string,
    planId: string,
    data: UpdateWorkoutPlanRequest,
  ): Promise<ApiResponse<WorkoutPlan>> {
    return await apiClient.patch<WorkoutPlan>(
      `/progress/organizations/${organizationId}/clients/${profileId}/workout-plans/${planId}`,
      data,
    );
  },

  async archiveWorkoutPlanInOrg(
    organizationId: string,
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/organizations/${organizationId}/clients/${profileId}/workout-plans/${planId}`,
    );
  },

  // ==================== WORKOUT PLANS — User-facing (my plans) ====================

  async getMyWorkoutPlans(limit?: number): Promise<ApiResponse<WorkoutPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<WorkoutPlan[]>(
      `/progress/my-workout-plans${params}`,
    );
  },

  async getMyWorkoutPlanById(
    planId: string,
  ): Promise<ApiResponse<WorkoutPlan>> {
    return await apiClient.get<WorkoutPlan>(
      `/progress/my-workout-plans/${planId}`,
    );
  },

  // ==================== DIET PLANS — Professional ====================

  async createDietPlan(
    profileId: string,
    data: CreateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.post<DietPlan>(
      `/progress/clients/${profileId}/diet-plans`,
      data,
    );
  },

  /**
   * Assign a template plan to a client via the server-side copy, which keeps
   * the plan's day structure (MEAL_PLAN_WEEKLY_SPEC review C-2). The old
   * client-side copy only knew the flat meals[] and flattened weekly plans.
   */
  async assignDietPlanFromTemplate(
    profileId: string,
    templateId: string,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.post<DietPlan>(
      `/progress/clients/${profileId}/diet-plans/from-template/${templateId}`,
      {},
    );
  },

  async createDietPlanWithDocument(
    profileId: string,
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.postFormData<DietPlan>(
      `/progress/clients/${profileId}/diet-plans`,
      formData,
    );
  },

  async getDietPlans(
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<DietPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<DietPlan[]>(
      `/progress/clients/${profileId}/diet-plans${params}`,
    );
  },

  async getDietPlanById(
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.get<DietPlan>(
      `/progress/clients/${profileId}/diet-plans/${planId}`,
    );
  },

  async updateDietPlan(
    profileId: string,
    planId: string,
    data: UpdateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.patch<DietPlan>(
      `/progress/clients/${profileId}/diet-plans/${planId}`,
      data,
    );
  },

  async replaceDietPlanDocument(
    profileId: string,
    planId: string,
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.patchFormData<DietPlan>(
      `/progress/clients/${profileId}/diet-plans/${planId}/document`,
      formData,
    );
  },

  async archiveDietPlan(
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/clients/${profileId}/diet-plans/${planId}`,
    );
  },

  async getDietPlanDocumentAccess(
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<DietPlanDocumentAccess>> {
    return await apiClient.get<DietPlanDocumentAccess>(
      `/progress/clients/${profileId}/diet-plans/${planId}/document-access`,
    );
  },

  // ==================== DIET PLANS — Standalone (no client) ====================

  async createStandaloneDietPlan(
    data: CreateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.post<DietPlan>(`/progress/diet-plans`, data);
  },

  async createStandaloneDietPlanWithDocument(
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.postFormData<DietPlan>(
      `/progress/diet-plans`,
      formData,
    );
  },

  async getProviderDietPlans(limit?: number): Promise<ApiResponse<DietPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<DietPlan[]>(
      `/progress/provider/diet-plans${params}`,
    );
  },

  async archiveStandaloneDietPlan(planId: string): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(`/progress/diet-plans/${planId}`);
  },

  async getStandaloneDietPlanById(
    planId: string,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.get<DietPlan>(`/progress/diet-plans/${planId}`);
  },

  async getStandaloneDietPlanDocumentAccess(
    planId: string,
  ): Promise<ApiResponse<DietPlanDocumentAccess>> {
    return await apiClient.get<DietPlanDocumentAccess>(
      `/progress/diet-plans/${planId}/document-access`,
    );
  },

  async updateStandaloneDietPlan(
    planId: string,
    data: UpdateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.patch<DietPlan>(
      `/progress/diet-plans/${planId}`,
      data,
    );
  },

  async replaceStandaloneDietPlanDocument(
    planId: string,
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.patchFormData<DietPlan>(
      `/progress/diet-plans/${planId}/document`,
      formData,
    );
  },

  // ==================== DIET PLANS — Standalone, Organization ====================

  async createStandaloneDietPlanInOrg(
    organizationId: string,
    data: CreateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.post<DietPlan>(
      `/progress/organizations/${organizationId}/diet-plans`,
      data,
    );
  },

  async createStandaloneDietPlanWithDocumentInOrg(
    organizationId: string,
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.postFormData<DietPlan>(
      `/progress/organizations/${organizationId}/diet-plans`,
      formData,
    );
  },

  async getProviderDietPlansInOrg(
    organizationId: string,
    limit?: number,
  ): Promise<ApiResponse<DietPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<DietPlan[]>(
      `/progress/organizations/${organizationId}/provider/diet-plans${params}`,
    );
  },

  async archiveStandaloneDietPlanInOrg(
    organizationId: string,
    planId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/organizations/${organizationId}/diet-plans/${planId}`,
    );
  },

  // ==================== DIET PLANS — Organization (client-assigned) ====================

  async createDietPlanInOrg(
    organizationId: string,
    profileId: string,
    data: CreateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.post<DietPlan>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans`,
      data,
    );
  },

  async createDietPlanWithDocumentInOrg(
    organizationId: string,
    profileId: string,
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.postFormData<DietPlan>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans`,
      formData,
    );
  },

  async getDietPlansInOrg(
    organizationId: string,
    profileId: string,
    limit?: number,
  ): Promise<ApiResponse<DietPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<DietPlan[]>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans${params}`,
    );
  },

  async updateDietPlanInOrg(
    organizationId: string,
    profileId: string,
    planId: string,
    data: UpdateDietPlanRequest,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.patch<DietPlan>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans/${planId}`,
      data,
    );
  },

  async replaceDietPlanDocumentInOrg(
    organizationId: string,
    profileId: string,
    planId: string,
    formData: FormData,
  ): Promise<ApiResponse<DietPlan>> {
    return await apiClient.patchFormData<DietPlan>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans/${planId}/document`,
      formData,
    );
  },

  async archiveDietPlanInOrg(
    organizationId: string,
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans/${planId}`,
    );
  },

  async getDietPlanDocumentAccessInOrg(
    organizationId: string,
    profileId: string,
    planId: string,
  ): Promise<ApiResponse<DietPlanDocumentAccess>> {
    return await apiClient.get<DietPlanDocumentAccess>(
      `/progress/organizations/${organizationId}/clients/${profileId}/diet-plans/${planId}/document-access`,
    );
  },

  // ==================== DIET PLANS — User-facing (my plans) ====================

  async getMyDietPlans(limit?: number): Promise<ApiResponse<DietPlan[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<DietPlan[]>(`/progress/my-diet-plans${params}`);
  },

  async getMyDietPlanById(planId: string): Promise<ApiResponse<DietPlan>> {
    return await apiClient.get<DietPlan>(`/progress/my-diet-plans/${planId}`);
  },

  /** Fire-and-forget view ping (the API scopes it to my own plans). */
  async markMyDietPlanViewed(planId: string): Promise<ApiResponse<void>> {
    return await apiClient.post<void>(
      `/progress/my-diet-plans/${planId}/viewed`,
      {},
    );
  },

  async getMyDietPlanDocumentAccess(
    planId: string,
  ): Promise<ApiResponse<DietPlanDocumentAccess>> {
    return await apiClient.get<DietPlanDocumentAccess>(
      `/progress/my-diet-plans/${planId}/document-access`,
    );
  },

  // ==================== RECOMMENDATIONS (retired: read and delete only) ====================
  // Writes return 410 since Recommendations were retired; send a message or
  // a one-off task instead (api docs/nutrition/PROTOCOL_RECOMMENDATION_RETIREMENT.md).

  async getRecommendations(
    profileId: string,
  ): Promise<ApiResponse<Recommendation[]>> {
    return await apiClient.get<Recommendation[]>(
      `/progress/clients/${profileId}/recommendations`,
    );
  },

  async getRecommendationById(
    profileId: string,
    recommendationId: string,
  ): Promise<ApiResponse<Recommendation>> {
    return await apiClient.get<Recommendation>(
      `/progress/clients/${profileId}/recommendations/${recommendationId}`,
    );
  },

  async deleteRecommendation(
    profileId: string,
    recommendationId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/clients/${profileId}/recommendations/${recommendationId}`,
    );
  },

  // ==================== RECOMMENDATIONS — Organization ====================

  async getRecommendationsInOrg(
    organizationId: string,
    profileId: string,
  ): Promise<ApiResponse<Recommendation[]>> {
    return await apiClient.get<Recommendation[]>(
      `/progress/organizations/${organizationId}/clients/${profileId}/recommendations`,
    );
  },

  async deleteRecommendationInOrg(
    organizationId: string,
    profileId: string,
    recommendationId: string,
  ): Promise<ApiResponse<void>> {
    return await apiClient.delete<void>(
      `/progress/organizations/${organizationId}/clients/${profileId}/recommendations/${recommendationId}`,
    );
  },

  // ==================== RECOMMENDATIONS — User-facing (my recommendations) ====================

  async getMyRecommendations(
    limit?: number,
  ): Promise<ApiResponse<Recommendation[]>> {
    const params = limit ? `?limit=${limit}` : "";
    return await apiClient.get<Recommendation[]>(
      `/progress/my-recommendations${params}`,
    );
  },

  async getMyRecommendationById(
    recommendationId: string,
  ): Promise<ApiResponse<Recommendation>> {
    return await apiClient.get<Recommendation>(
      `/progress/my-recommendations/${recommendationId}`,
    );
  },
};
