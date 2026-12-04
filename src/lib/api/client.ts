/**
 * API Client for Binectics Frontend
 * Handles all HTTP requests with authentication
 */

import type { ApiResponse } from "@/lib/types";
import { clearAuthStorage, userStorage } from "@/lib/utils/storage";
import { isAuthRoute } from "@/lib/constants/routes";
import { isAdminLoginPath } from "@/lib/routing/adminPaths";
import { getDeviceId } from "@/lib/device/deviceId";
import { ORG_CLOSED_MESSAGE } from "@/lib/orgClosure/closure";
import {
  ADMIN_PERMISSION_MISSING,
  ADMIN_PERMISSION_MISSING_MESSAGE,
  notifyAdminPermissionMissing,
} from "@/lib/admin/accessEvents";
import {
  ACCOUNT_STATE_ROUTES,
  isAccountStateRoute,
} from "@/lib/routing/accountState";

// Default to the same-origin path served by the netlify.toml proxy. The API
// must be same-origin in production so the httpOnly auth cookies are
// first-party; a direct cross-site URL here breaks login in browsers that
// block third-party cookies. All API consumers run in the browser, so a
// relative path is safe. Local dev overrides this via NEXT_PUBLIC_API_URL.
/** What a throttled request says when the API sent only a class name. */
export const RATE_LIMIT_MESSAGE = "Too many requests. Please wait a moment and try again.";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

/** The loosely-typed envelope every API response is parsed into before it is
 *  narrowed to a concrete ApiResponse<T>. Replaces an untyped `any`. */
interface RawResponseBody {
  data?: unknown;
  message?: unknown;
  error?: unknown;
  code?: unknown;
  errors?: Record<string, string[]>;
  details?: unknown;
  /** Why a currency can't be used (CURRENCY_NOT_SELECTABLE). */
  reasons?: unknown;
  /** Payments in progress (CURRENCY_IN_USE). */
  in_flight?: unknown;
  /** Uses a change would switch off (CURRENCY_IN_USE). */
  uses_lost?: unknown;
  /** What holds a provider-account currency in place (CURRENCY_LOCKED). */
  locked_by?: unknown;
  /** Why the account was suspended, or null (AUTH_ACCOUNT_SUSPENDED). */
  suspension_reason?: unknown;
  /** When the account was suspended, or null (AUTH_ACCOUNT_SUSPENDED). */
  suspended_at?: unknown;
  /** Seconds until sign-in reopens (AUTH_ACCOUNT_LOCKED). */
  retry_after_seconds?: unknown;
  /** Whose lock it is: email | account | device | ip (AUTH_ACCOUNT_LOCKED). */
  lock_scope?: unknown;
  /** Fresh auto-renew consent (CONSENT_TEXT_CHANGED, CONSENT_REQUIRED). */
  consent?: unknown;
  /** What would unlock a paid item (CONTENT_ENTITLEMENT_REQUIRED, frozen). */
  offer?: unknown;
  /** Paid meal plans in the way of a free program (PAID_MEAL_PLAN_IN_FREE_PROGRAM). */
  conflicts?: unknown;
  /** Lowest chargeable price (CONTENT_PRICE_BELOW_MINIMUM). */
  minimum_minor?: unknown;
  currency?: unknown;
  /** Which availability rule was refused, by position in `rules`
   *  (AVAILABILITY_END_BEFORE_START, AVAILABILITY_OVERLAP). */
  index?: unknown;
  /** The input to outline on that rule: "startTime" | "endTime". */
  field?: unknown;
  /** For an overlap, the earlier rule it runs into. */
  overlaps_index?: unknown;
  /** Why auto-renew isn't offered (AUTO_RENEW_NOT_AVAILABLE). */
  reason?: unknown;
  /** The admin permissions a refused route needs (ADMIN_PERMISSION_MISSING). */
  required?: unknown;
  /** Whether it needs all of `required` or any one (ADMIN_PERMISSION_MISSING). */
  match?: unknown;
  /** How many people hold a role that can't be deleted (ADMIN_ROLE_IN_USE). */
  holder_count?: unknown;
  /** Required legal values still missing (400 on publishing the legal profile). */
  missing?: unknown;
}

/**
 * Structured fields a 4xx may carry beside its message. The API's exception
 * filter passes these through at the top level of the body (not under
 * `details`), so they are folded into `details` here where callers look.
 */
const TOP_LEVEL_DETAIL_FIELDS = [
  "reasons",
  "in_flight",
  "uses_lost",
  "locked_by",
  "suspension_reason",
  "suspended_at",
  "retry_after_seconds",
  "lock_scope",
  "consent",
  "reason",
  "offer",
  "conflicts",
  "minimum_minor",
  "currency",
  // A refused availability rule (AVAILABILITY_END_BEFORE_START,
  // AVAILABILITY_OVERLAP): its position in the request's `rules`, the input
  // to outline, and the earlier rule it overlaps.
  "index",
  "field",
  "overlaps_index",
  // A refused admin route (403 ADMIN_PERMISSION_MISSING): what it needs.
  "required",
  "match",
  // 409 ADMIN_ROLE_IN_USE: how many people hold the role.
  "holder_count",
  // 400 on publishing the legal profile: the values still missing.
  "missing",
] as const;

function detailsOf(
  body: RawResponseBody,
  response: Response,
): Record<string, unknown> | undefined {
  const out: Record<string, unknown> =
    body.details && typeof body.details === "object"
      ? { ...(body.details as Record<string, unknown>) }
      : {};
  for (const field of TOP_LEVEL_DETAIL_FIELDS) {
    if (body[field] !== undefined) out[field] = body[field];
  }
  // The throttler's 429 says when to retry in a header, not the body. Only
  // the delta-seconds form is used; an HTTP-date is ignored.
  if (response.status === 429 && out.retry_after_seconds === undefined) {
    const header = response.headers.get("retry-after");
    if (header && /^\d+$/.test(header.trim())) {
      out.retry_after_seconds = Number(header.trim());
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Endpoints whose 401 means "those credentials are wrong", not "your session
 * expired": sign-in, sign-up, OTP, password reset/change, account deletion
 * (password-confirmed), and the refresh/logout calls themselves.
 */
const CREDENTIAL_ENDPOINTS = [
  "/auth/login",
  "/auth/register",
  "/auth/verify-otp",
  "/auth/resend-otp",
  "/auth/verify-email",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/change-password",
  "/auth/account/delete",
  "/auth/refresh",
  "/auth/logout",
];

export function isCredentialEndpoint(endpoint: string): boolean {
  const path = endpoint.split("?")[0].replace(/\/+$/, "");
  return CREDENTIAL_ENDPOINTS.includes(path);
}

/** Pages where a 401 must not trigger a redirect: the sign-in pages (the
 *  admin one included), and the account-state pages a refused or ended
 *  session lands on. */
function staysPut(pathname: string): boolean {
  return isAuthRoute(pathname) || isAdminLoginPath(pathname) || isAccountStateRoute(pathname);
}

class ApiClient {
  private baseUrl: string;
  private isRefreshing: boolean = false;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * Build JSON headers. Auth is handled by the httpOnly access_token cookie
   * sent automatically on every credentialed request — no Authorization header needed.
   */
  private getHeaders(endpoint?: string): HeadersInit {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    // The random per-browser id rides on the account endpoints only (sign-in,
    // sign-up, reset), where the API uses it as a weak lockout hint.
    if (endpoint && endpoint.startsWith("/auth/")) {
      const deviceId = getDeviceId();
      if (deviceId) headers["X-Device-Id"] = deviceId;
    }
    return headers;
  }

  /** Headers for multipart/form-data requests (no Content-Type so fetch sets the boundary). */
  private getAuthHeaders(): HeadersInit {
    return {};
  }

  /**
   * Handle API response
   */
  private async handleResponse<T>(
    response: Response,
    retryFn?: () => Promise<Response>,
    endpoint?: string,
  ): Promise<ApiResponse<T>> {
    const contentType = response.headers.get("content-type");
    const isJson = contentType?.includes("application/json");

    // Guard the parse: a non-2xx response that advertises JSON but sends an
    // empty/truncated/HTML body (gateway 502/504 pages, 204s) would otherwise
    // throw here and be reported as a misleading "Network error" — dropping the
    // real HTTP status that 401-refresh handling depends on.
    let parsed: unknown = undefined;
    try {
      parsed = isJson ? await response.json() : await response.text();
    } catch {
      parsed = undefined;
    }
    const body: RawResponseBody =
      parsed && typeof parsed === "object" ? (parsed as RawResponseBody) : {};

    // A 401 from an endpoint that checks credentials (wrong password, wrong
    // code) is an answer, not an expired session: never refresh, retry or
    // redirect. A retry would count a wrong password twice toward lockout.
    const credentialAnswer =
      response.status === 401 &&
      endpoint !== undefined &&
      isCredentialEndpoint(endpoint);

    if (!response.ok) {
      // Handle 401 - Unauthorized (token expired)
      if (credentialAnswer) {
        // fall through to the error result below
      } else if (response.status === 401 && retryFn) {
        const refreshed = await this.tryRefreshToken();
        if (refreshed) {
          // Retry the original request with the new token
          const retryResponse = await retryFn();
          return this.handleResponse<T>(retryResponse);
        }

        // Refresh tokens are single-use and the API now refuses a second
        // concurrent use of one. When two tabs refresh at the same moment,
        // the other tab wins and the browser already holds its fresh
        // cookies, so retry the original request once before giving up.
        // Only for the auth guard's own 401 (an expired or missing session):
        // the API's exception filter labels it AUTH_UNAUTHORIZED, and older
        // responses carry no code. Never for a business 401 with its own code.
        if (
          (body.code === undefined || body.code === "AUTH_UNAUTHORIZED") &&
          body.error === undefined
        ) {
          const raceRetry = await retryFn();
          if (raceRetry.status !== 401) {
            return this.handleResponse<T>(raceRetry);
          }
        }

        // Refresh failed — clear auth and redirect. Someone who was signed
        // in (a cached user) had their session expire: say so, and offer to
        // bring them back here after signing in. Anyone else just signs in.
        const hadSession = userStorage.get() !== null;
        clearAuthStorage();
        if (
          typeof window !== "undefined" &&
          !staysPut(window.location.pathname)
        ) {
          const here = `${window.location.pathname}${window.location.search}`;
          window.location.replace(
            hadSession
              ? `${ACCOUNT_STATE_ROUTES.SESSION_EXPIRED}?redirect=${encodeURIComponent(here)}`
              : "/login",
          );
          return new Promise<ApiResponse<T>>(() => {});
        }
      } else if (response.status === 401) {
        // No retry function (e.g. this is already a retry or a refresh call)
        clearAuthStorage();
        if (
          typeof window !== "undefined" &&
          !staysPut(window.location.pathname)
        ) {
          window.location.replace("/login");
          return new Promise<ApiResponse<T>>(() => {});
        }
      }

      const rawMsg = body.message || body.error || "An error occurred";
      let message = Array.isArray(rawMsg) ? rawMsg.join(". ") : String(rawMsg);
      // A closed gym refuses new business with the same code from every flow
      // (booking, membership, purchase, invitation): one friendly sentence.
      // Older API builds send the throttler's class name as the message.
      if (response.status === 429 && /^ThrottlerException/.test(message)) {
        message = RATE_LIMIT_MESSAGE;
      }
      // Older API builds said "Authentication failed" for a wrong password.
      if (body.code === "AUTH_INVALID_CREDENTIALS" && message === "Authentication failed") {
        message = "Invalid email or password";
      }
      if (response.status === 409 && (body.code === "ORG_CLOSED" || body.error === "ORG_CLOSED")) {
        message = ORG_CLOSED_MESSAGE;
      }
      // An admin route refused for a missing permission: the admin's access
      // changed under them (or the UI offered something it shouldn't). Say
      // it in words, and tell useAdminAccess to refetch so the nav and the
      // actions catch up.
      if (response.status === 403 && body.code === ADMIN_PERMISSION_MISSING) {
        message = ADMIN_PERMISSION_MISSING_MESSAGE;
        notifyAdminPermissionMissing({
          required: Array.isArray(body.required)
            ? body.required.filter((r): r is string => typeof r === "string")
            : undefined,
          match: body.match === "all" || body.match === "any" ? body.match : undefined,
        });
      }

      return {
        success: false,
        message,
        errors: body.errors,
        // Two error shapes exist: billing errors carry `error`
        // ("BILLING_LIMIT_REACHED"), auth errors carry `code`
        // ("AUTH_TOKEN_USED").
        code:
          typeof body.error === "string"
            ? body.error
            : typeof body.code === "string"
              ? body.code
              : undefined,
        details: detailsOf(body, response),
        status: response.status,
      };
    }

    // Unwrap a `{ data }` envelope when the `data` key is present, else return
    // the payload as-is. Uses a key-presence check (not truthiness) so a
    // legitimately falsy payload (`0`, `false`, `""`, `null`) isn't discarded
    // in favour of the whole envelope.
    const hasDataKey =
      parsed !== null && typeof parsed === "object" && "data" in parsed;
    // Fields beside `data` in the envelope are kept apart, so a caller that
    // needs one (a second list, say) can read it without changing `data`.
    const envelope: Record<string, unknown> = {};
    if (hasDataKey) {
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (key !== "data" && key !== "success" && key !== "message") envelope[key] = value;
      }
    }
    return {
      success: true,
      data: (hasDataKey ? body.data : parsed) as T,
      message: typeof body.message === "string" ? body.message : undefined,
      ...(Object.keys(envelope).length > 0 ? { envelope } : {}),
    };
  }

  async get<T>(endpoint: string, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "GET",
          headers: this.getHeaders(),
          credentials: "include",
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  async post<T>(endpoint: string, body?: unknown, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "POST",
          headers: this.getHeaders(endpoint),
          body: JSON.stringify(body),
          credentials: "include",
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  async put<T>(endpoint: string, body?: unknown, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "PUT",
          headers: this.getHeaders(),
          body: JSON.stringify(body),
          credentials: "include",
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  async patch<T>(endpoint: string, body?: unknown, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "PATCH",
          headers: this.getHeaders(),
          body: JSON.stringify(body),
          credentials: "include",
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  async postFormData<T>(endpoint: string, body: FormData, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "POST",
          headers: this.getAuthHeaders(),
          body,
          credentials: "include",
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  async patchFormData<T>(endpoint: string, body: FormData, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "PATCH",
          headers: this.getAuthHeaders(),
          body,
          credentials: "include",
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  async delete<T>(endpoint: string, body?: unknown, _includeAuth = true): Promise<ApiResponse<T>> {
    try {
      const makeFetch = () =>
        fetch(`${this.baseUrl}${endpoint}`, {
          method: "DELETE",
          headers: this.getHeaders(),
          credentials: "include",
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
      return this.handleResponse<T>(
        await makeFetch(),
        isCredentialEndpoint(endpoint) ? undefined : makeFetch,
        endpoint,
      );
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : "Network error" };
    }
  }

  /**
   * Attempt to refresh the access token.
   * The httpOnly refresh_token cookie is sent automatically with credentials:"include".
   * De-duplicates concurrent refresh attempts.
   */
  private async tryRefreshToken(): Promise<boolean> {
    if (this.isRefreshing && this.refreshPromise) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    this.refreshPromise = (async () => {
      try {
        const response = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
          credentials: "include",
        });

        return response.ok;
      } catch {
        return false;
      } finally {
        this.isRefreshing = false;
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  /** Clear UI-state auth data (token cookies are cleared server-side on logout). */
  clearAuth(): void {
    clearAuthStorage();
  }
}

// Export singleton instance
export const apiClient = new ApiClient(API_BASE_URL);
