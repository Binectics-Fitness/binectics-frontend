import { apiClient } from "./client";
import type { ApiResponse } from "@/lib/types";
import type { ExerciseFiguresResponse } from "@/lib/exerciseFigures/types";

export const exerciseFiguresService = {
  /** GET /exercise-figures: the kill switch, the CDN base URL and the sha256-pinned directory. */
  get(): Promise<ApiResponse<ExerciseFiguresResponse>> {
    return apiClient.get<ExerciseFiguresResponse>("/exercise-figures");
  },
};
