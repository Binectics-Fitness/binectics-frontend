/** Addresses of the member's own tracking pages (the one bar links some of them). */
export interface SoloNavLink {
  label: string;
  href: string;
}

export const SOLO_HREFS = {
  today: "/dashboard/member",
  fasting: "/dashboard/member/fasting",
  fastingStages: "/dashboard/member/fasting/stages",
  fastingHistory: "/dashboard/member/fasting/history",
  water: "/dashboard/member/water",
  progress: "/dashboard/member/progress",
  targets: "/dashboard/member/progress/targets",
  todayList: "/dashboard/member/today-list",
  log: "/dashboard/member/log",
  explore: "/marketplace",
} as const;

/** The rest of the member app, one step away in the account menu. */
export const SOLO_MENU_LINKS: SoloNavLink[] = [
  { label: "Privacy and sharing", href: "/dashboard/settings/privacy" },
  { label: "Help", href: "/help" },
];
