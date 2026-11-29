// User & Auth Types
export enum UserRole {
  USER = "USER",
  GYM_OWNER = "GYM_OWNER",
  TRAINER = "TRAINER",
  DIETITIAN = "DIETITIAN",
  ADMIN = "ADMIN",
}
export enum AccountType {
  GYM_OWNER = "gym_owner",
  PERSONAL_TRAINER = "personal_trainer",
  DIETITIAN = "dietitian",
  FITNESS_MEMBER = "fitness_member",
}
export enum VerificationStatus {
  PENDING = "PENDING",
  VERIFIED = "VERIFIED",
  REJECTED = "REJECTED",
}
export enum SubscriptionStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  CANCELLED = "CANCELLED",
  EXPIRED = "EXPIRED",
}

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number?: string;
  profile_picture?: string;
  role: UserRole;
  is_email_verified: boolean;
  is_onboarding_complete?: boolean;
  created_at: Date | string;
  updated_at: Date | string;
  country_code?: string;
  /** Profile city, free text from onboarding or settings. */
  city?: string | null;
  /** The exercise figure the member chose (body a|b, skin tone 1, 3 or 5); absent or null shows the default. Private. */
  exercise_figure?: { body: "a" | "b"; tone: number } | null;
  is_suspended?: boolean;
  /** Platform admin flag — orthogonal to role, so a gym owner can also be an admin. */
  is_admin?: boolean;
  company_name?: string;
  company_logo?: string;
  is_company?: boolean;
  fitness_goals?: string[];
  preferred_activities?: string[];
  /** Onboarding step 3 — when the member prefers to train. */
  preferred_training_times?: string[];
  preferred_training_days?: string[];
  other_name?: string;
  /**
   * A plain 'YYYY-MM-DD' day, or null when unset. PATCH /auth/profile takes
   * the same strict 'YYYY-MM-DD' string, or null to clear it; send the day,
   * never a Date or a full timestamp. Edited on web in Settings > Profile
   * and in the mobile app.
   */
  date_of_birth?: string | null;
  /**
   * When true, the user must change their password before accessing
   * any other authenticated route (used for seeded/temporary credentials).
   */
  must_change_password?: boolean;
  /** IANA zone the API uses for server-computed dates; synced from the browser. */
  time_zone?: string | null;
}

export interface AuthTokens {
  access_token: string;
  refresh_token?: string;
  refresh_token_expires_at?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role?: AccountType;
  accept_tos: boolean;
  phone?: string;
  phone_number?: string;
  country_code?: string;
}

// Gym Types
export interface Gym {
  id: string;
  owner_id: string;
  name: string;
  description?: string;
  address: string;
  city: string;
  country: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  email?: string;
  website?: string;
  facilities: string[];
  images: string[];
  opening_hours?: OpeningHours;
  verification_status: VerificationStatus;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface OpeningHours {
  monday?: DayHours;
  tuesday?: DayHours;
  wednesday?: DayHours;
  thursday?: DayHours;
  friday?: DayHours;
  saturday?: DayHours;
  sunday?: DayHours;
}

export interface DayHours {
  open: string;
  close: string;
  closed?: boolean;
}

// Trainer Types
export interface TrainerProfile {
  id: string;
  user_id: string;
  user?: User;
  bio?: string;
  specializations: string[];
  certifications: string[];
  experience?: number;
  brand_name?: string;
  portfolio: string[];
  verification_status: VerificationStatus;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

// Dietitian Types
export interface DietitianProfile {
  id: string;
  user_id: string;
  user?: User;
  bio?: string;
  specializations: string[];
  certifications: string[];
  company_name?: string;
  address?: string;
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  verification_status: VerificationStatus;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

// Plan Types
export type DurationType =
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly";

export interface Plan {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  duration: number;
  duration_type: DurationType;
  features: string[];
  is_active: boolean;
  gym_id?: string;
  trainer_id?: string;
  dietitian_id?: string;
  created_at: Date;
  updated_at: Date;
}

// Subscription Types
export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  plan?: Plan;
  status: SubscriptionStatus;
  start_date: Date;
  end_date: Date;
  payment_id?: string;
  payment_method?: string;
  amount: number;
  currency: string;
  created_at: Date;
  updated_at: Date;
}

// Search & Filter Types
export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface SearchFilters {
  query?: string;
  city?: string;
  country?: string;
  location?: GeoLocation;
  radius?: number; // km
  min_rating?: number;
  max_price?: number;
  facilities?: string[];
  specializations?: string[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

// Marketplace Types
export type MarketplaceAccountType =
  | "gym_owner"
  | "personal_trainer"
  | "dietitian";

export enum MarketplaceRequestType {
  CONNECTION = "connection",
  INQUIRY = "inquiry",
}

/**
 * Mirrors the API's InvitationStatus. A provider declining sets DECLINED;
 * CANCELLED is a member withdrawing, and also every decline recorded before
 * the API made that distinction. There is no "rejected" value on the wire.
 */
export enum MarketplaceRequestStatus {
  PENDING = "pending",
  ACCEPTED = "accepted",
  DECLINED = "declined",
  EXPIRED = "expired",
  CANCELLED = "cancelled",
}

export enum MarketplaceVerificationBadge {
  NONE = "none",
  VERIFIED = "verified",
  PREMIUM_VERIFIED = "premium_verified",
  FEATURED = "featured",
}

export enum MembershipPlanType {
  SUBSCRIPTION = "subscription",
  ONE_TIME = "one_time",
}

export interface MarketplaceMembershipPlan {
  _id: string;
  organization_id: string;
  listing_id?: string;
  created_by: string;
  name: string;
  description?: string;
  plan_type: MembershipPlanType;
  duration_days: number;
  /**
   * Plan price in the currency's MINOR unit (kobo/cents) — ₦5,000 is 500000.
   * Was `price` in major units; rendering this one straight would show 100×
   * the real amount, so read it through minorToMajor()/formatMinorAmount().
   */
  price_minor: number;
  currency: string;
  features: string[];
  is_active: boolean;
  is_public: boolean;
  /**
   * Another of the provider's plans this one is a saving against (e.g.
   * Annual vs Monthly). A label only: the price above is what is charged.
   */
  compare_to_plan_id?: string | null;
  /** The saving the provider set against compare_to_plan_id, 0–90. */
  discount_percent?: number;
  /**
   * Set by the public listing-plans endpoint when members should see
   * "Save N% vs <plan>": both fields are set and the compared plan is still
   * active, public and in the same currency. Null or absent: no saving.
   */
  comparison?: PlanComparison | null;
  created_at: string;
  updated_at: string;
}

export interface PlanComparison {
  plan_id: string;
  plan_name: string;
  discount_percent: number;
}

export type ListingPriceCadence = "session" | "recurring" | "one_off";
export type ListingPriceDisplay = "auto" | "custom";

export interface MarketplaceListing {
  _id: string;
  organization_id?: string | { _id: string; name: string; logo?: string };
  professional_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        profile_picture?: string;
      };
  account_type: MarketplaceAccountType;
  /** Public URL handle: /marketplace/<slug>. Older listings may lack one. */
  slug?: string;
  headline: string;
  bio: string;
  specialties: string[];
  certifications: string[];
  languages: string[];
  facilities: string[];
  amenities: string[];
  facility_items?: FacilityItem[];
  photos: string[];
  profile_image?: string;
  profile_image_public_id?: string;
  gallery_image_public_ids?: string[];
  city?: string;
  country_code?: string;
  address?: string;
  contact_phone?: string;
  contact_email?: string;
  location?: { type: string; coordinates: [number, number] };
  currency: string;
  /** Display "from" price in the currency's MINOR unit (kobo/cents). */
  price_from_minor?: number;
  price_label?: string;
  /** What price_from_minor buys: one session, a recurring membership, or once. */
  price_cadence?: ListingPriceCadence;
  /**
   * Solo listings: "auto" shows the provider's cheapest priced session and
   * follows it; "custom" shows the typed price. Organization listings ignore it.
   */
  price_display?: ListingPriceDisplay;
  /** Days the "from" price recurs every (recurring) or covers (one-off). */
  price_period_days?: number;
  accepting_clients: boolean;
  max_clients?: number;
  is_published: boolean;
  published_at?: string;
  verification_badge: MarketplaceVerificationBadge;
  badge_awarded_at?: string;
  badge_awarded_by?: string;
  supporting_documents_count?: number;
  is_suspended: boolean;
  suspension_reason?: string;
  active_client_count: number;
  average_rating: number;
  review_count: number;
  created_at: string;
  updated_at: string;
  /** Dietitians: specialization codes (labels in lib/credentials/dietitian). */
  specializations?: string[];
  /** Dietitians: population codes. */
  populations?: string[];
  pronouns?: string | null;
  /** True while the dietitian has a licence on file that has not lapsed. */
  licensed?: boolean;
  /** Who issued each live licence, and where. Never the number or document. */
  license_badges?: { issuing_body: string; country_code: string }[];
}

// ─── Facility & Amenity (gym Facilities & Amenities page) ──────────────

export enum FacilityCategory {
  EQUIPMENT = "EQUIPMENT",
  ROOM = "ROOM",
  AMENITY = "AMENITY",
  SERVICE = "SERVICE",
}

export enum FacilityStatus {
  AVAILABLE = "AVAILABLE",
  MAINTENANCE = "MAINTENANCE",
}

export enum FacilityCondition {
  EXCELLENT = "EXCELLENT",
  GOOD = "GOOD",
  FAIR = "FAIR",
}

export enum AmenityKey {
  WIFI = "WIFI",
  TOWEL_SERVICE = "TOWEL_SERVICE",
  PERSONAL_TRAINING = "PERSONAL_TRAINING",
  GROUP_CLASSES = "GROUP_CLASSES",
  CHILDCARE = "CHILDCARE",
  ACCESS_24_7 = "ACCESS_24_7",
  LOCKER_ROOMS = "LOCKER_ROOMS",
  SHOWERS = "SHOWERS",
  PARKING = "PARKING",
  JUICE_BAR = "JUICE_BAR",
  SAUNA = "SAUNA",
  POOL = "POOL",
  STEAM_ROOM = "STEAM_ROOM",
}

export interface FacilityItem {
  _id: string;
  name: string;
  category: FacilityCategory;
  status: FacilityStatus;
  condition: FacilityCondition;
  description: string;
  image_url?: string;
  image_public_id?: string;
  icon_key?: string;
  gradient?: string;
  is_featured: boolean;
}

export interface MarketplaceListingDocument {
  _id: string;
  listing_id: string;
  organization_id: string;
  uploaded_by: string;
  file_url: string;
  file_public_id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceRequest {
  _id: string;
  /** Populated on the provider's list; null once the member's account is gone. */
  client_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
        profile_picture?: string;
      }
    | null;
  listing_id: string | MarketplaceListing;
  organization_id?: string | null;
  professional_id:
    | string
    | { _id: string; first_name: string; last_name: string };
  type: MarketplaceRequestType;
  status: MarketplaceRequestStatus;
  message?: string;
  response_note?: string;
  starting_weight_kg?: number;
  target_weight_kg?: number;
  height_cm?: number;
  goals: string[];
  created_at: string;
  updated_at: string;
}

export interface MarketplaceSearchParams {
  account_type?: MarketplaceAccountType;
  country_code?: string;
  city?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  specialties?: string;
  /** Dietitian specialization codes, comma-separated (any match). */
  specializations?: string;
  /** Dietitian population codes, comma-separated (any match). */
  populations?: string;
  q?: string;
  accepting_clients?: boolean;
  verified_only?: boolean;
  min_rating?: number;
  /** nearest needs lat/lng (without them the API lists top rated); price sorts list unpriced last. */
  sort?: "rating" | "newest" | "nearest" | "price_asc";
  /** The member's own currency (ISO 4217): with price_asc, listings priced in it come first. */
  currency?: string;
  page?: number;
  limit?: number;
}

export interface MarketplaceSearchResult {
  listings: MarketplaceListing[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
}

// API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
  /** Backend error code (e.g. 'BILLING_LIMIT_REACHED') from structured 4xx responses. */
  code?: string;
  /** Backend `details` payload from structured 4xx responses. */
  details?: Record<string, unknown>;
  /** HTTP status code from the response (only set on failures). */
  status?: number;
  /**
   * Success only: top-level fields the API sent beside `data` (other than
   * `success` and `message`), e.g. my-class-bookings' `cancelled_by_gym`.
   * Absent when there are none.
   */
  envelope?: Record<string, unknown>;
}

// ─── Membership Subscriptions ─────────────────────────────────────────────

export interface CheckIn {
  _id: string;
  organization_id: string;
  /** Absent on org-scoped (QR/kiosk) check-ins — the listing is optional advertising. */
  listing_id?: string | { _id: string; headline: string };
  member_user_id:
    | string
    | { _id: string; first_name: string; last_name: string; email: string };
  subscription_id?: string;
  checked_in_at: string;
  note?: string;
  created_at: string;
  updated_at: string;
}

export enum CheckInHistoryPeriod {
  TODAY = "today",
  WEEK = "week",
  MONTH = "month",
}

export interface MyCheckInStatus {
  has_checked_in_today: boolean;
  today_check_in_at?: string;
  last_check_in_at?: string;
  last_listing_id?: string;
}

/**
 * GET /checkins/dashboard-stats. The API still sends its streak fields
 * (current_streak_days and the rest) for older clients; the web reads none of
 * them (owner 19 Nov 2026: no platform streaks).
 */
export interface MyCheckInDashboardStats extends MyCheckInStatus {
  total_check_ins: number;
}

export interface OrgCheckInDashboardStats {
  today_check_ins: number;
  week_check_ins: number;
  month_check_ins: number;
  active_members: number;
  average_rating: number;
  review_count: number;
  /**
   * Legacy: MAJOR units of `revenue_currency`. An API that predates
   * revenue_currency sent these in a currency it didn't name.
   */
  revenue_today: number;
  revenue_week: number;
  revenue_month: number;
  /** Minor units of `revenue_currency`. Absent from older APIs. */
  revenue_today_minor?: number;
  revenue_week_minor?: number;
  revenue_month_minor?: number;
  /**
   * The currency every revenue_* figure is in: the org's currency when set.
   * null when none is known; absent (undefined) from older APIs.
   */
  revenue_currency?: string | null;
  /** Every currency paid in, revenue_currency first. Never summed together. */
  revenue_by_currency?: OrgRevenueByCurrency[];
  city?: string;
  country_code?: string;
  recent_check_ins: CheckIn[];
}

/** One currency's settled revenue per window, in its minor unit. */
export interface OrgRevenueByCurrency {
  currency: string;
  today_minor: number;
  week_minor: number;
  month_minor: number;
}

/**
 * The full membership lifecycle. Mirrors the API's
 * core/enums/membership-subscription-status.enum.ts.
 *
 * Two questions have different answers per state, and the UI must not conflate
 * them (see {@link isEntitlingMembershipStatus} / {@link isSeatBearingMembershipStatus}):
 *
 *   - **the door** — may this member get in? `active` and `past_due` only.
 *   - **the seat** — does the org pay for them? every non-terminal state.
 *
 * `past_due` is a member in a grace window who STILL has access, so it must
 * never be styled or worded as "gone". `paused` is a member on their own
 * break who is coming back — the frozen days are credited to `end_date` on
 * resume. `suspended` is the gym blocking them; the days are not credited.
 */
export enum MembershipSubscriptionStatus {
  PENDING_PAYMENT = "pending_payment",
  ACTIVE = "active",
  PAUSED = "paused",
  SUSPENDED = "suspended",
  PAST_DUE = "past_due",
  EXPIRED = "expired",
  CANCELLED = "cancelled",
}

/** Nothing happens on its own from here — only a new payment revives it. */
export const TERMINAL_MEMBERSHIP_STATUSES: readonly MembershipSubscriptionStatus[] =
  [
    MembershipSubscriptionStatus.EXPIRED,
    MembershipSubscriptionStatus.CANCELLED,
  ];

/**
 * States that occupy a billable seat. Paused and suspended members are
 * included on purpose — a hold is not a churn event, and the org keeps the
 * relationship, history and data.
 */
export const SEAT_BEARING_MEMBERSHIP_STATUSES: readonly MembershipSubscriptionStatus[] =
  [
    MembershipSubscriptionStatus.PENDING_PAYMENT,
    MembershipSubscriptionStatus.ACTIVE,
    MembershipSubscriptionStatus.PAUSED,
    MembershipSubscriptionStatus.SUSPENDED,
    MembershipSubscriptionStatus.PAST_DUE,
  ];

/**
 * States that open the door. `past_due` is here because a renewal that has
 * not completed is not a membership that has ended — the API's door check
 * additionally requires `grace_expires_at` to still be ahead.
 */
export const ENTITLING_MEMBERSHIP_STATUSES: readonly MembershipSubscriptionStatus[] =
  [MembershipSubscriptionStatus.ACTIVE, MembershipSubscriptionStatus.PAST_DUE];

/**
 * Has access right now. **Use this instead of `status === ACTIVE`** anywhere
 * the question is "can this member get in / are they still a customer" —
 * comparing against ACTIVE alone locks a `past_due` member out of the UI
 * while the API still lets them through the door.
 */
export function isEntitlingMembershipStatus(
  status: MembershipSubscriptionStatus | string | undefined,
): boolean {
  return ENTITLING_MEMBERSHIP_STATUSES.includes(
    status as MembershipSubscriptionStatus,
  );
}

/** Counts towards the org's seat usage (and so towards its bill). */
export function isSeatBearingMembershipStatus(
  status: MembershipSubscriptionStatus | string | undefined,
): boolean {
  return SEAT_BEARING_MEMBERSHIP_STATUSES.includes(
    status as MembershipSubscriptionStatus,
  );
}

/** GET my-subscriptions: the member's own pauses against the gym's yearly limit. */
export interface PauseAllowance {
  /** Pauses allowed in any 12 months; null = no limit; 0 = members can't pause themselves. */
  limit: number | null;
  used: number;
  /** limit - used, never below 0; null when there is no limit. */
  remaining: number | null;
  window: "rolling_12_months";
  /** When remaining is 0 (and limit > 0): when the member can pause again. */
  next_available_at: string | null;
}

export interface MembershipSubscription {
  _id: string;
  /**
   * Populated ({_id, name, account_type}) by /marketplace/my-subscriptions:
   * the gym, trainer or dietitian that sold it. Older APIs send no account_type.
   */
  organization_id: string | { _id: string; name: string; account_type?: string };
  plan_id:
    | string
    | {
        _id: string;
        name: string;
        description?: string;
        plan_type: MembershipPlanType;
        duration_days: number;
        /** Minor units (kobo/cents) — see MarketplaceMembershipPlan.price_minor. */
        price_minor: number;
        currency: string;
        features: string[];
        /**
         * False for a negotiated, off-app plan: its price is not one a
         * member can pay in the app. Absent means self-serve (as mobile).
         */
        is_self_serve?: boolean;
      };
  listing_id?:
    | string
    | { _id: string; headline: string; city?: string; country_code?: string };
  member_user_id:
    | string
    | {
        _id: string;
        first_name: string;
        last_name: string;
        email: string;
      };
  enrolled_by?: string;
  status: MembershipSubscriptionStatus;
  start_date: string;
  end_date?: string;
  /**
   * What the member paid, in the currency's MINOR unit (kobo/cents). Was
   * `amount_paid` in major units — this is 100× that number.
   */
  amount_paid_minor: number;
  currency: string;
  payment_reference?: string;
  auto_renew: boolean;
  /**
   * How the next term is paid (recurring member billing, api #204):
   * `card_auto` renews on a saved card the member agreed to; `pay_link`
   * means the member pays each term; `offline` is the gym collecting it.
   * Older APIs send nothing.
   */
  collection_method?: "card_auto" | "pay_link" | "offline";
  /** The saved card a `card_auto` membership renews on. */
  payment_method_id?: string | null;
  /** What the next automatic charge will be, minor units, in `currency`. */
  renewal_price_minor?: number | null;
  /** When the next automatic charge is due (a day before the term ends). */
  next_charge_at?: string | null;
  /**
   * A failed card renewal the API will retry (coming with api #206):
   * while `pending`, the member must not be invited to pay another way,
   * which could charge them twice.
   */
  renewal_retry?: { pending: boolean; next_attempt_at: string | null } | null;
  /**
   * The listing whose checkout renews this membership (my-subscriptions,
   * api #258, refined in #263 and #265): the openable listing that sells the
   * plan, else the membership's own, else its gym's newest. Null when there
   * is none; absent on an older API.
   */
  renewal_listing_id?: string | null;
  /**
   * The plan the renewal checkout pays for (my-subscriptions, api #267):
   * the gym's scheduled next plan, else the current plan, and only when
   * `renewal_listing_id` sells it and it is paid and recurring. Renewal is
   * judged due by this plan when it is set. Null: there is no plan to buy,
   * so the member asks the gym (never fall back to `plan_id`). Absent on an
   * older API: the current `plan_id`.
   */
  renewal_plan_id?: string | null;
  /**
   * Set on the subscribe response when "Renew automatically" was ticked but
   * the card wasn't saved: why, as a code (api #206).
   */
  card_not_saved_reason?: string;
  /** When the current pause began. Null in every state except `paused`. */
  paused_at?: string | null;
  /**
   * Who started the current pause: the member (their own break) or the gym
   * (at the desk, api #282). Null in every state except `paused`; null or
   * absent on pauses made before the API recorded it, which were the member's.
   */
  paused_by?: "member" | "gym" | null;
  /** Total time spent paused, in ms, across all pauses. Credited to end_date. */
  accumulated_pause_ms?: number;
  /**
   * The member's own pauses against their gym's yearly limit (GET
   * my-subscriptions only). Rolling 12 months, across all their memberships
   * at that gym; pauses the gym started never count. `limit` null = no limit.
   */
  pause_allowance?: PauseAllowance;
  /**
   * When the gym suspended it. Null in every state except `suspended`, and
   * absent on suspensions made before the API recorded it.
   */
  suspended_at?: string | null;
  /** The gym's reason, written for the member to read. Null when none given. */
  suspension_reason?: string | null;
  /** When `past_due` grace runs out. Null in every other state. */
  grace_expires_at?: string | null;
  /**
   * The member cancelled a term that is still running: it stays active until
   * end_date and does not renew (owner ruling, Oct 12 2026). Null otherwise.
   */
  cancel_requested_at?: string | null;
  /** Plan change scheduled by the org, applied at renewal (may be populated). */
  next_plan_id?: string | { _id: string; name: string } | null;
  /**
   * Whether this member is off the billable roster (seat freed). A member-level
   * flag the org-subscriptions list attaches to every row for that member, so
   * the table can show archived state and offer Restore. Archive is billing-only
   * — the member keeps their account and data (SEAT_MODEL.md §4.2).
   */
  is_archived?: boolean;
  /** The team member (usually a trainer) the gym assigned this member to. */
  assigned_staff_user_id?: string | null;
  /**
   * `import`: brought over from the gym's previous system (member import).
   * Paid before Binectics: amount_paid_minor is 0 and it is not revenue.
   */
  source?: "import" | null;
  created_at: string;
  updated_at: string;
}

export enum PaymentGateway {
  STRIPE = "stripe",
  FLUTTERWAVE = "flutterwave",
  PAYSTACK = "paystack",
}

// ─── Workout & Diet Plan Enums ────────────────────────────────────────────

export enum DifficultyLevel {
  BEGINNER = "beginner",
  INTERMEDIATE = "intermediate",
  ADVANCED = "advanced",
}

export enum PlanStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  ARCHIVED = "archived",
}

export enum DietPlanDeliveryType {
  PLATFORM = "platform",
  DOCUMENT = "document",
}

export enum MealSlot {
  BREAKFAST = "breakfast",
  MORNING_SNACK = "morning_snack",
  LUNCH = "lunch",
  AFTERNOON_SNACK = "afternoon_snack",
  DINNER = "dinner",
  EVENING_SNACK = "evening_snack",
}

export enum RecommendationCategory {
  RECOVERY = "recovery",
  HYDRATION = "hydration",
  NUTRITION = "nutrition",
  LIFESTYLE = "lifestyle",
  EXERCISE = "exercise",
  GENERAL = "general",
}

export enum RecommendationPlanType {
  WORKOUT_PLAN = "workout_plan",
  DIET_PLAN = "diet_plan",
  GENERAL = "general",
}

// ==================== Loyalty & Rewards ====================
//
// Loyalty is each provider's own opt-in program. Points are earned with one
// provider and spend only on that provider's rewards; there is no
// Binectics-wide balance or reward catalogue.

export enum LoyaltyEventType {
  SUBSCRIPTION_PURCHASE = "subscription_purchase",
  GYM_CHECK_IN = "gym_check_in",
  JOURNAL_LOGGED = "journal_logged",
  REWARD_REDEMPTION = "reward_redemption",
  ADMIN_ADJUSTMENT = "admin_adjustment",
  SIGNUP_BONUS = "signup_bonus",
}

export enum LoyaltyRedemptionStatus {
  PENDING = "pending",
  FULFILLED = "fulfilled",
  CANCELLED = "cancelled",
}

export interface LoyaltyPointsTransaction {
  _id: string;
  user_id: string;
  organization_id?: string | null;
  points: number;
  balance_after: number;
  event_type: LoyaltyEventType;
  reference_type?: string | null;
  reference_id?: string | null;
  metadata?: Record<string, unknown>;
  note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyReward {
  _id: string;
  name: string;
  description?: string;
  points_cost: number;
  image_url?: string | null;
  organization_id?: string | null;
  max_redemptions?: number | null;
  redemption_count: number;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyRedemption {
  _id: string;
  user_id: string;
  reward_id: string | LoyaltyReward;
  organization_id?: string | null;
  points_spent: number;
  status: LoyaltyRedemptionStatus;
  redemption_code?: string;
  fulfilled_at?: string | null;
  fulfilled_by?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * One provider program a member can see (GET /loyalty/programs): a provider
 * they belong to or hold points with, that has loyalty turned on.
 */
export interface LoyaltyProgram {
  organization_id: string;
  organization_name: string;
  account_type: string | null;
  balance: number;
  /** Their membership there opens the door today; redeeming needs it. */
  is_member: boolean;
}

export interface LoyaltyBalance {
  balance: number;
  /**
   * Whether a program exists: for one provider, that it is on (off is a
   * 404); without one, that any of the member's providers runs one.
   */
  enabled?: boolean;
  programs?: LoyaltyProgram[];
}

/** A provider's own switch (GET/PATCH /loyalty/organizations/:id/settings). */
export interface LoyaltySettings {
  organization_id: string;
  enabled: boolean;
  updated_at: string | null;
}

/** The fields a provider sets on one of its rewards. */
export interface LoyaltyRewardInput {
  name: string;
  description?: string;
  points_cost: number;
  image_url?: string;
  /** null clears an edited reward's limit. */
  max_redemptions?: number | null;
  is_active?: boolean;
}

/** Admin (support) create: always inside one provider's program. */
export interface CreateLoyaltyRewardRequest extends LoyaltyRewardInput {
  organization_id: string;
}

export type UpdateLoyaltyRewardRequest = Partial<LoyaltyRewardInput>;

export interface AdjustPointsRequest {
  organization_id: string;
  points: number;
  reason: string;
}

export interface AdminLoyaltyBalances {
  programs: Array<{ organization_id: string; balance: number; enabled: boolean }>;
  unattributed: number;
}

// ==================== Assignment Rules ====================

export enum ClientTier {
  STANDARD = "STANDARD",
  VIP = "VIP",
  PREMIUM = "PREMIUM",
}

export enum AssignmentStrategy {
  ROUND_ROBIN = "ROUND_ROBIN",
  FIRST_AVAILABLE = "FIRST_AVAILABLE",
  LEAST_LOADED = "LEAST_LOADED",
}

export interface AssignmentRule {
  _id: string;
  organization_id: string;
  name: string;
  description?: string;
  is_active: boolean;
  priority: number;
  /**
   * Trigger when `amount_paid_minor` >= this value, in `currency`'s MINOR unit
   * (kobo/cents). Was `min_amount` in major units and with no currency at all,
   * so a rule written as "500" matched ₦500 and $500 alike.
   */
  min_amount_minor?: number | null;
  /**
   * ISO 4217 code for `min_amount_minor`. The API REQUIRES it whenever
   * `min_amount_minor` is set and refuses to compare across currencies.
   */
  currency?: string | null;
  plan_ids: string[];
  client_tiers: ClientTier[];
  strategy: AssignmentStrategy;
  staff_user_ids: string[];
  last_assigned_index: number;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAssignmentRuleRequest {
  name: string;
  description?: string;
  is_active?: boolean;
  priority?: number;
  /** Minor units. Sending this REQUIRES `currency` alongside it. */
  min_amount_minor?: number;
  /** ISO 4217, mandatory whenever `min_amount_minor` is present. */
  currency?: string;
  plan_ids?: string[];
  client_tiers?: ClientTier[];
  strategy: AssignmentStrategy;
  staff_user_ids: string[];
}

export type UpdateAssignmentRuleRequest = Partial<CreateAssignmentRuleRequest>;
