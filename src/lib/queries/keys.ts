export const queryKeys = {
  solo: {
    all: ["solo"] as const,
    state: (userId: string) => [...queryKeys.solo.all, "state", userId] as const,
    waterToday: () => [...queryKeys.solo.all, "water", "today"] as const,
    waterSettings: () => [...queryKeys.solo.all, "water", "settings"] as const,
    checklistToday: () => [...queryKeys.solo.all, "checklist", "today"] as const,
    checklistItems: () => [...queryKeys.solo.all, "checklist", "items"] as const,
    latestWeight: () => [...queryKeys.solo.all, "weight", "latest"] as const,
    fastingSettings: () => [...queryKeys.solo.all, "fasting", "settings"] as const,
    fastingCurrent: () => [...queryKeys.solo.all, "fasting", "current"] as const,
    fastingHistory: () => [...queryKeys.solo.all, "fasting", "history"] as const,
    fastingSummary: (from: string, to: string, tz: string) =>
      [...queryKeys.solo.all, "fasting", "summary", from, to, tz] as const,
    fastingStats: (tz: string, weeks: number) => [...queryKeys.solo.all, "fasting", "stats", tz, weeks] as const,
    series: (metric: string, from: string, to: string, tz: string, bucket: string) =>
      [...queryKeys.solo.all, "series", metric, from, to, tz, bucket] as const,
    weightCompare: (period: string, tz: string) => [...queryKeys.solo.all, "weight", "compare", period, tz] as const,
    targets: () => [...queryKeys.solo.all, "targets"] as const,
    settings: () => [...queryKeys.solo.all, "settings"] as const,
  },

  starter: {
    all: ["starter"] as const,
    options: (q: string) => [...queryKeys.starter.all, "options", q] as const,
    preview: (id: string) => [...queryKeys.starter.all, "preview", id] as const,
    mine: () => [...queryKeys.starter.all, "mine"] as const,
    program: (id: string) => [...queryKeys.starter.all, "program", id] as const,
    history: (id: string) => [...queryKeys.starter.all, "history", id] as const,
    numbers: () => [...queryKeys.starter.all, "numbers"] as const,
  },

  progress: {
    all: ["progress"] as const,
    dashboardStats: () =>
      [...queryKeys.progress.all, "dashboardStats"] as const,
    clientProfiles: (orgId?: string) =>
      [...queryKeys.progress.all, "clientProfiles", orgId ?? "mine"] as const,
    progressSummary: (clientProfileId: string, days?: number) =>
      [...queryKeys.progress.all, "summary", clientProfileId, days] as const,
    latestWeights: () => [...queryKeys.progress.all, "latestWeights"] as const,
    invitations: (orgId?: string) =>
      [...queryKeys.progress.all, "invitations", orgId ?? "mine"] as const,
    sentRequests: (orgId?: string) =>
      [...queryKeys.progress.all, "sentRequests", orgId ?? "mine"] as const,
    myOwnProfiles: () => [...queryKeys.progress.all, "myOwnProfiles"] as const,
    myWorkoutPlans: () =>
      [...queryKeys.progress.all, "myWorkoutPlans"] as const,
    myDietPlans: () => [...queryKeys.progress.all, "myDietPlans"] as const,
    activityReports: (profileId?: string) =>
      [...queryKeys.progress.all, "activityReports", profileId] as const,
    mealFeedbacks: (profileId?: string) =>
      [...queryKeys.progress.all, "mealFeedbacks", profileId] as const,
    myRecommendations: (limit?: number) =>
      [...queryKeys.progress.all, "myRecommendations", limit] as const,
    pendingClientRequests: () =>
      [...queryKeys.progress.all, "pendingClientRequests"] as const,
    pendingInvitations: () =>
      [...queryKeys.progress.all, "pendingInvitations"] as const,
    orgDietPlans: (orgId: string) =>
      [...queryKeys.progress.all, "orgDietPlans", orgId] as const,
    clientSummaryStats: (profileId: string) =>
      [...queryKeys.progress.all, "clientSummaryStats", profileId] as const,
  },

  consultations: {
    all: ["consultations"] as const,
    providerBookings: (params?: Record<string, string>) =>
      [...queryKeys.consultations.all, "providerBookings", params] as const,
    myBookings: (params?: Record<string, string>) =>
      [...queryKeys.consultations.all, "myBookings", params] as const,
    types: () => [...queryKeys.consultations.all, "types"] as const,
  },

  teams: {
    all: ["teams"] as const,
    myOrganizations: () => [...queryKeys.teams.all, "myOrganizations"] as const,
    organization: (orgId: string) =>
      [...queryKeys.teams.all, "detail", orgId] as const,
    members: (orgId: string) =>
      [...queryKeys.teams.all, "members", orgId] as const,
    roles: (orgId: string) => [...queryKeys.teams.all, "roles", orgId] as const,
    invitations: (orgId: string) =>
      [...queryKeys.teams.all, "invitations", orgId] as const,
    orgNotificationSettings: (orgId: string) =>
      [...queryKeys.teams.all, "orgNotificationSettings", orgId] as const,
  },

  marketplace: {
    all: ["marketplace"] as const,
    subscriptions: () =>
      [...queryKeys.marketplace.all, "subscriptions"] as const,
    paymentMethods: () =>
      [...queryKeys.marketplace.all, "paymentMethods"] as const,
    search: (params?: Record<string, unknown>) =>
      [...queryKeys.marketplace.all, "search", params] as const,
    myListing: () => [...queryKeys.marketplace.all, "myListing"] as const,
    mySessionPrice: () =>
      [...queryKeys.marketplace.all, "mySessionPrice"] as const,
    orgLocations: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgLocations", orgId] as const,
    saved: () => [...queryKeys.marketplace.all, "saved"] as const,
    savedIds: () => [...queryKeys.marketplace.all, "savedIds"] as const,
    myListings: () => [...queryKeys.marketplace.all, "myListings"] as const,
    facilityItems: (listingId: string) =>
      [...queryKeys.marketplace.all, "facilityItems", listingId] as const,
    orgListing: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgListing", orgId] as const,
    myListingRequests: () =>
      [...queryKeys.marketplace.all, "myListingRequests"] as const,
    /** Everything about one gym's incoming requests (lists and count). */
    orgRequestsAll: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgRequests", orgId] as const,
    orgRequests: (orgId: string, status: string) =>
      [...queryKeys.marketplace.all, "orgRequests", orgId, "list", status] as const,
    orgPendingRequestCount: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgRequests", orgId, "pendingCount"] as const,
    orgMembershipSubscriptions: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgMembershipSubs", orgId] as const,
    orgMembershipPlans: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgMembershipPlans", orgId] as const,
    orgPaymentConfigs: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgPaymentConfigs", orgId] as const,
    myEnrollmentOffers: () =>
      [...queryKeys.marketplace.all, "myEnrollmentOffers"] as const,
    orgEnrollmentOffers: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgEnrollmentOffers", orgId] as const,
    orgConnectedClients: (orgId: string) =>
      [...queryKeys.marketplace.all, "orgConnectedClients", orgId] as const,
    memberImports: (orgId: string) =>
      [...queryKeys.marketplace.all, "memberImports", orgId] as const,
  },

  privacy: {
    preferences: () => ["privacy", "preferences"] as const,
  },
  onboarding: {
    all: ["onboarding"] as const,
    status: () => [...queryKeys.onboarding.all, "status"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (params?: Record<string, unknown>) =>
      [...queryKeys.notifications.all, "list", params] as const,
    unreadCount: () => [...queryKeys.notifications.all, "unreadCount"] as const,
    preferences: () => [...queryKeys.notifications.all, "preferences"] as const,
  },

  search: {
    all: ["search"] as const,
    unified: (params?: Record<string, unknown>) =>
      [...queryKeys.search.all, "unified", params] as const,
  },

  reviews: {
    all: ["reviews"] as const,
    targetAggregate: (targetType: string, targetId: string) =>
      [...queryKeys.reviews.all, "aggregate", targetType, targetId] as const,
    targetReviews: (
      targetType: string,
      targetId: string,
      params?: { page?: number; sort?: string },
    ) =>
      [...queryKeys.reviews.all, "list", targetType, targetId, params] as const,
  },

  checkins: {
    all: ["checkins"] as const,
    orgDashboardStats: (orgId: string) =>
      [...queryKeys.checkins.all, "orgDashboardStats", orgId] as const,
    myCheckIns: (params?: Record<string, string>) =>
      [...queryKeys.checkins.all, "myCheckIns", params] as const,
    orgCheckIns: (orgId: string, params?: Record<string, string>) =>
      [...queryKeys.checkins.all, "orgCheckIns", orgId, params] as const,
  },

  currencies: {
    all: ["currencies"] as const,
    list: () => [...queryKeys.currencies.all, "list"] as const,
    admin: () => [...queryKeys.currencies.all, "admin"] as const,
    gateways: () => [...queryKeys.currencies.all, "gateways"] as const,
    /** Membership price currencies for one org (platform + its own account). */
    org: (orgId: string) => [...queryKeys.currencies.all, "org", orgId] as const,
  },

  pricing: {
    all: ["pricing"] as const,
    publicPlans: (country: string, audience: string) =>
      [...queryKeys.pricing.all, "publicPlans", country, audience] as const,
  },

  utility: {
    countries: () => ["utility", "countries"] as const,
  },

  loyalty: {
    all: ["loyalty"] as const,
    programs: () => [...queryKeys.loyalty.all, "programs"] as const,
    balance: (orgId?: string) =>
      [...queryKeys.loyalty.all, "balance", orgId ?? "all"] as const,
    history: (limit?: number, skip?: number, orgId?: string) =>
      [...queryKeys.loyalty.all, "history", limit, skip, orgId ?? "all"] as const,
    orgSettings: (orgId: string) =>
      [...queryKeys.loyalty.all, "orgSettings", orgId] as const,
    orgRewards: (orgId: string) =>
      [...queryKeys.loyalty.all, "orgRewards", orgId] as const,
    rewards: (orgId?: string) =>
      [...queryKeys.loyalty.all, "rewards", orgId ?? "all"] as const,
    myRedemptions: () =>
      [...queryKeys.loyalty.all, "myRedemptions"] as const,
    adminUserBalance: (userId: string) =>
      [...queryKeys.loyalty.all, "adminUserBalance", userId] as const,
  },

  refunds: {
    all: ["refunds"] as const,
    attentionCount: (orgId: string) =>
      [...queryKeys.refunds.all, "attentionCount", orgId] as const,
  },

  payoutAccount: {
    all: ["payoutAccount"] as const,
    status: (orgId: string) =>
      [...queryKeys.payoutAccount.all, "status", orgId] as const,
    banks: (orgId: string) =>
      [...queryKeys.payoutAccount.all, "banks", orgId] as const,
  },

  assignmentRules: {
    all: ["assignmentRules"] as const,
    list: (orgId: string) =>
      [...queryKeys.assignmentRules.all, "list", orgId] as const,
    detail: (orgId: string, ruleId: string) =>
      [...queryKeys.assignmentRules.all, "detail", orgId, ruleId] as const,
  },
} as const;
