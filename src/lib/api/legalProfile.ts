import { apiClient } from "./client";
import type { ApiResponse } from "@/lib/types";

/** Values the legal profile holds: null means "not supplied yet". */
export type LegalValue = string | number | boolean | null;
export type LegalValues = Record<string, LegalValue>;

export type LegalStatus = "draft" | "in_review" | "published";

export interface LegalProcessorState {
  key: string;
  confirmed: boolean;
  region: string | null;
}

export interface LegalProcessorSpec {
  key: string;
  name: string;
  category: string;
  purpose: string;
  consent_only?: boolean;
}

export interface LegalCompleteness {
  total: number;
  supplied: number;
  /** Field keys, and `processor:<key>` for an unconfirmed service. */
  missing: string[];
}

/** GET /admin/legal-profile. */
export interface AdminLegalProfile {
  values: LegalValues;
  processors: LegalProcessorState[];
  processor_catalogue: LegalProcessorSpec[];
  status: LegalStatus;
  counsel_reviewed_by: string | null;
  counsel_reviewed_on: string | null;
  counsel_notes: string | null;
  version: number;
  updated_at: string | null;
  updated_by: { id: string; name: string | null } | null;
  completeness: LegalCompleteness;
}

export interface LegalHistoryRow {
  id: string;
  version: number;
  actor: { id: string; name: string | null };
  changes: { field: string; previous: LegalValue; value: LegalValue }[];
  status_before: string;
  status_after: string;
  created_at: string | null;
}

/** GET /legal-profile (public, no login). */
export interface PublicLegalProfile {
  status: LegalStatus;
  version: number;
  updated_at: string | null;
  /** YYYY-MM-DD, only while published. */
  reviewed_on: string | null;
  values: LegalValues;
  processors: (LegalProcessorSpec & { region: string | null; confirmed: boolean; consent_only: boolean })[];
  missing: string[];
}

export interface UpdateLegalProfileBody {
  values: Record<string, LegalValue>;
  processors?: { key: string; confirmed: boolean; region?: string | null }[];
  base_version?: number;
}

export interface UpdateLegalReviewBody {
  status?: LegalStatus;
  counsel_reviewed_by?: string | null;
  counsel_reviewed_on?: string | null;
  counsel_notes?: string | null;
  base_version?: number;
}

export const legalProfileService = {
  adminGet(): Promise<ApiResponse<AdminLegalProfile>> {
    return apiClient.get<AdminLegalProfile>("/admin/legal-profile");
  },
  adminHistory(limit = 50): Promise<ApiResponse<LegalHistoryRow[]>> {
    return apiClient.get<LegalHistoryRow[]>(`/admin/legal-profile/history?limit=${limit}`);
  },
  save(body: UpdateLegalProfileBody): Promise<ApiResponse<AdminLegalProfile>> {
    return apiClient.put<AdminLegalProfile>("/admin/legal-profile", body);
  },
  review(body: UpdateLegalReviewBody): Promise<ApiResponse<AdminLegalProfile>> {
    return apiClient.put<AdminLegalProfile>("/admin/legal-profile/review", body);
  },
};

export const legalProfileKeys = {
  all: ["legalProfile"] as const,
  admin: () => [...legalProfileKeys.all, "admin"] as const,
  history: () => [...legalProfileKeys.all, "history"] as const,
};
