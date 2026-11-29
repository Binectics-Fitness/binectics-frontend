"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { BinecticsMark } from "@/components/BinecticsLogo";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminGuard } from "@/hooks/useRequireAuth";
import { ShellAccountMenu } from "@/components/ds/ShellAccountMenu";
import { ShellNotificationBell } from "@/components/ds/ShellNotificationBell";
import { ROLE_LABEL, personInitials, shortName } from "@/lib/identity";
import { useNavDrawer } from "@/lib/ui/useNavDrawer";
import { useRegisterShellNav } from "@/hooks/useShellNav";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import {
  AdminPermission as P,
  gateList,
  permissionLabel,
  type AdminPermissionGate,
} from "@/lib/admin/permissions";
import { verificationService } from "@/lib/api/verification";

/* ─── Icon helper ──────────────────────────────────────────── */

function I({ children, d }: { children?: React.ReactNode; d?: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d ? <path d={d} /> : children}
    </svg>
  );
}

/* ─── Sidebar config ───────────────────────────────────────── */

interface SideItem {
  name: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
  alert?: boolean;
  /** What it takes to see this page: one permission, or any one of a list.
   *  None means any admin. The API enforces the same gate on its routes. */
  permission?: AdminPermissionGate;
}

interface SideSection {
  label: string;
  items: SideItem[];
}

/*
 * Fraud, Tickets, Countries, Team & roles and Compliance are not in the nav
 * while their pages are still "coming soon" placeholders: a nav item is a
 * promise the page can keep. Their routes stay, so add each back here when
 * its page is built.
 */
export const SIDEBAR: SideSection[] = [
  { label: "Moderate", items: [
    { name: "Overview", href: "/admin/dashboard", icon: <I><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></I> },
    { name: "Listings", href: "/admin/listings", permission: P.CONTENT_READ, icon: <I d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /> },
    { name: "Verification", href: "/admin/verification", permission: P.VERIFICATION_READ, icon: <I><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3z"/><path d="m9 12 2 2 4-4"/></I> },
    { name: "Reviews", href: "/admin/reviews", permission: P.CONTENT_READ, icon: <I d="m13 3 1 7 7 1-7 1-1 7-1-7-7-1 7-1z" /> },
    { name: "Refunds", href: "/admin/refunds", permission: P.REFUNDS_READ, icon: <I d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /> },
    { name: "Disputes", href: "/admin/disputes", permission: P.REFUNDS_READ, icon: <I><path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/><path d="M16 8 8 16M8 8l8 8"/></I> },
  ]},
  { label: "Platform", items: [
    { name: "Payments", href: "/admin/payments", permission: P.BILLING_READ, icon: <I><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M2 10h20"/></I> },
    { name: "Currencies", href: "/admin/currencies", permission: [P.PLATFORM_READ, P.BILLING_READ], icon: <I><circle cx="12" cy="12" r="9"/><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-3-1.5M12 6.5v1.5M12 16v1.5"/></I> },
    { name: "Plans", href: "/admin/plans", permission: P.BILLING_READ, icon: <I><path d="M4 7h16M4 12h16M4 17h10"/><rect x="2" y="4" width="20" height="16" rx="2"/></I> },
    { name: "Users", href: "/admin/users", permission: P.USERS_READ, icon: <I><circle cx="9" cy="8" r="4"/><circle cx="17" cy="10" r="3"/><path d="M2 21a7 7 0 0 1 14 0M14 21a5 5 0 0 1 10 0"/></I> },
    { name: "Analytics", href: "/admin/analytics", permission: P.ANALYTICS_READ, icon: <I d="M3 3v18h18M7 14l4-4 3 3 5-7" /> },
  ]},
  { label: "Operate", items: [
    { name: "Team & roles", href: "/admin/roles", permission: P.ADMINS_READ, icon: <I><circle cx="9" cy="8" r="4"/><circle cx="17" cy="10" r="3"/><path d="M2 21a7 7 0 0 1 14 0M15 21a5 5 0 0 1 7-4.6"/></I> },
    { name: "Forms", href: "/dashboard/forms", icon: <I><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></I> },
    { name: "Feature flags", href: "/admin/feature-flags", permission: P.PLATFORM_READ, icon: <I><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8M4.6 9a1.7 1.7 0 0 0-.3-1.8"/></I> },
    { name: "Legal details", href: "/admin/legal", permission: P.PLATFORM_READ, icon: <I><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></I> },
    { name: "Audit log", href: "/admin/audit-log", permission: P.AUDIT_READ, icon: <I d="M21 11.5a8.4 8.4 0 0 1-1 4 8.5 8.5 0 0 1-7.5 4.5" /> },
  ]},
];

/**
 * The sidebar this admin can use: items whose permission they lack are
 * dropped, and so is a group left with no items.
 */
export function filterSidebar(
  sections: SideSection[],
  allows: (gate: AdminPermissionGate | undefined) => boolean,
): SideSection[] {
  return sections
    .map((s) => ({ ...s, items: s.items.filter((i) => allows(i.permission)) }))
    .filter((s) => s.items.length > 0);
}

/** The gate of the nav item a page sits under (detail pages share it). */
export function pageGate(activeItem: string): AdminPermissionGate | undefined {
  for (const s of SIDEBAR) {
    const item = s.items.find((i) => i.name === activeItem);
    if (item) return item.permission;
  }
  return undefined;
}

/*
 * The pending-verification count beside "Verification". One fetch shared by
 * every shell mount (a module store, not react-query: the shell also renders
 * in tests without a query client), refreshed at most once a minute and
 * whenever the queue page or a decision calls refreshVerificationCount().
 */
let verificationPending: number | null = null;
let verificationFetchedAt = 0;
let verificationInflight: Promise<void> | null = null;
const verificationListeners = new Set<() => void>();

export function refreshVerificationCount(): Promise<void> {
  if (verificationInflight) return verificationInflight;
  verificationFetchedAt = Date.now();
  verificationInflight = verificationService
    .summary()
    .then((res) => {
      if (res.success && res.data) verificationPending = res.data.pending;
    })
    .catch(() => undefined)
    .finally(() => {
      verificationInflight = null;
      verificationListeners.forEach((l) => l());
    });
  return verificationInflight;
}

function subscribeVerificationCount(listener: () => void) {
  verificationListeners.add(listener);
  return () => {
    verificationListeners.delete(listener);
  };
}

/** Live counts beside nav items, by item name. Only fetched while the
 *  Verification item is in this admin's nav (verification:read). */
function useNavCounts(showVerification: boolean): Record<string, string | undefined> {
  const pending = useSyncExternalStore(
    subscribeVerificationCount,
    () => verificationPending,
    () => null,
  );
  useEffect(() => {
    if (!showVerification) return;
    if (Date.now() - verificationFetchedAt > 60_000) void refreshVerificationCount();
  }, [showVerification]);
  return { Verification: showVerification && pending ? String(pending) : undefined };
}

/* ─── Props ────────────────────────────────────────────────── */

interface AdminDashboardShellProps {
  activeItem: string;
  crumb: string;
  actions?: React.ReactNode;
  /** The page's own gate, when it differs from its nav item's (or it has
   *  no nav item). Defaults to the gate of the `activeItem` nav item. */
  permission?: AdminPermissionGate;
  children: React.ReactNode;
}

/* ─── No access ────────────────────────────────────────────── */

/**
 * A page opened by URL without its permission: say so and name what is
 * missing. No redirect: the address stays, so the admin can ask for it.
 */
export function AdminNoAccess({ gate }: { gate: AdminPermissionGate }) {
  const needed = gateList(gate).map(permissionLabel);
  const which =
    needed.length === 1
      ? `“${needed[0]}”`
      : `one of ${needed.map((n) => `“${n}”`).join(" or ")}`;
  return (
    <section
      role="status"
      className="flex flex-col items-start gap-3 rounded-(--r-3) p-6 lg:p-8 max-w-[560px]"
      style={{ background: "var(--bg)", border: "1px solid var(--border)" }}
    >
      <h1 className="text-[18px] font-semibold" style={{ color: "var(--ink)" }}>
        You don&apos;t have access to this page
      </h1>
      <p className="text-sm" style={{ color: "var(--fg-2)" }}>
        It needs the {which} permission. Ask an admin who manages roles to add it to one of your roles.
      </p>
      <Link href="/admin/dashboard" className="btn-ghost-v2 sm">
        Back to the overview
      </Link>
    </section>
  );
}

/* ─── Sidebar content (shared between desktop + mobile) ───── */

function SidebarContent({ activeItem, sections }: { activeItem: string; sections: SideSection[] }) {
  const { user } = useAuth();
  const name = shortName(user) || "Your account";
  const initials = personInitials(user) || "··";
  const roleLabel = user ? (ROLE_LABEL[user.role] ?? user.role) : "";
  const counts = useNavCounts(sections.some((s) => s.items.some((i) => i.name === "Verification")));
  return (
    <div className="flex flex-col gap-5.5 px-3.5 pb-6">
      {/* Brand */}
      <Link href="/" className="flex items-center gap-2.5 px-1.5 py-1" style={{ color: "var(--bg)" }}>
        <BinecticsMark size={22} />
        <span className="font-semibold text-[17px]" style={{ letterSpacing: "-0.02em" }}>Binectics</span>
      </Link>

      {/* Env pill */}
      <span
        className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.04em] px-2 py-[3px] rounded-full w-fit ml-1"
        style={{ border: "1px solid oklch(0.35 0.01 80)", color: "oklch(0.75 0.005 85)" }}
      >
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--signal)" }} />
        {process.env.NODE_ENV === "production" ? "Production" : "Staging"} · admin
      </span>

      {/* Nav sections */}
      {sections.map((s) => (
        <nav key={s.label} className="flex flex-col gap-0.5" aria-label={s.label}>
          <div
            className="font-mono text-[10.5px] uppercase tracking-[0.06em] px-2 py-1 mb-1"
            style={{ color: "oklch(0.55 0.008 80)" }}
          >
            {s.label}
          </div>
          {s.items.map((navItem) => {
            const item = counts[navItem.name] ? { ...navItem, badge: counts[navItem.name] } : navItem;
            const isActive = item.name === activeItem;
            return (
              <Link
                key={item.name}
                href={item.href}
                className="flex items-center gap-2.5 py-[7px] px-2 rounded-(--r-2) text-[13.5px] cursor-pointer"
                style={{
                  color: isActive ? "var(--bg)" : "oklch(0.80 0.005 85)",
                  background: isActive ? "oklch(0.22 0.008 80)" : "transparent",
                  fontWeight: isActive ? 500 : 400,
                }}
              >
                {item.icon}
                <span className="flex-1">{item.name}</span>
                {item.badge && (
                  <span
                    className="font-mono text-[11px] px-1.5 py-px rounded-full"
                    style={{
                      background: item.alert ? "var(--danger)" : "oklch(0.30 0.01 80)",
                      color: item.alert ? "oklch(0.98 0 0)" : "oklch(0.85 0.005 85)",
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      ))}

      {/* Admin user — opens the account menu (profile / settings / log out) */}
      <div className="mt-auto pt-3.5" style={{ borderTop: "1px solid oklch(0.30 0.008 80)" }}>
        <ShellAccountMenu
          direction="up"
          trigger={
            <span className="flex items-center gap-2.5">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold"
                style={{ background: "oklch(0.30 0.01 80)", color: "var(--bg)" }}
              >
                {initials}
              </span>
              <span className="flex-1">
                <span className="block text-[13px] font-medium" style={{ color: "var(--bg)" }}>{name}</span>
                <span className="block font-mono text-[11px]" style={{ color: "oklch(0.65 0.008 80)" }}>{roleLabel}</span>
              </span>
            </span>
          }
        />
      </div>
    </div>
  );
}

/* ─── Dark mobile nav for admin ───────────────────────────── */

/** Modal behaviour (focus trap, Escape, inert page, close on navigation and at desktop width) comes from useNavDrawer. */
function AdminMobileNav({ activeItem, sections }: { activeItem: string; sections: SideSection[] }) {
  const { open, show, close, triggerRef, overlayRef, panelRef, closeOnLinkClick } = useNavDrawer();

  return (
    <>
      {/* Mobile top bar — dark */}
      <div
        className="lg:hidden flex items-center gap-3 h-14 px-5 sticky top-0 z-20"
        style={{ background: "var(--ink)", borderBottom: "1px solid oklch(0.25 0.005 85)", color: "var(--bg)" }}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={show}
          className="w-9 h-9 rounded-(--r-2) flex items-center justify-center shrink-0"
          style={{ border: "1px solid oklch(0.30 0.008 80)", background: "transparent", color: "var(--bg)" }}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <BinecticsMark size={18} />
        <span className="text-[14px] font-medium">Binectics Admin</span>
      </div>

      {/* Slide-in panel */}
      {open && (
        <div ref={overlayRef} className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0"
            style={{ background: "oklch(0.08 0.005 80 / 0.5)", transition: "opacity var(--motion-base, 220ms)" }}
            onClick={close}
          />
          {/* Dark sidebar panel */}
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            className="absolute top-0 left-0 h-full w-[280px] overflow-y-auto"
            style={{
              background: "var(--ink)",
              borderRight: "1px solid oklch(0.25 0.005 85)",
              color: "oklch(0.85 0.005 85)",
            }}
          >
            {/* Close button */}
            <div className="flex justify-end p-3">
              <button
                type="button"
                onClick={close}
                className="w-8 h-8 rounded-(--r-2) flex items-center justify-center"
                style={{ border: "1px solid oklch(0.30 0.008 80)", color: "oklch(0.65 0.005 85)" }}
                aria-label="Close navigation"
                data-autofocus
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            {/* Sidebar content. Picking a link closes the drawer; the account
                menu doesn't. */}
            <div onClick={closeOnLinkClick}>
              <SidebarContent activeItem={activeItem} sections={sections} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ═══ Shell ═══ */

export function AdminDashboardShell({ activeItem, crumb, actions, permission, children }: AdminDashboardShellProps) {
  const { isAuthorized, isLoading } = useAdminGuard();
  const access = useAdminAccess();
  const sections = filterSidebar(SIDEBAR, access.allows);
  // The command bar offers exactly this sidebar while the shell is on screen.
  useRegisterShellNav(sections);
  const gate = permission ?? pageGate(activeItem);
  // Until the access answer arrives a gated page waits (its own requests
  // would only be refused); once it has, a page without its permission
  // says so instead of rendering.
  const waiting = gate !== undefined && !access.ready;
  const blocked = gate !== undefined && access.ready && !access.allows(gate);
  if (!isLoading && !isAuthorized) return null;
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-2)" }}>
      {/* Mobile nav — dark variant */}
      <AdminMobileNav activeItem={activeItem} sections={sections} />

      {/* ONE content slot: the page and the header actions render once and
          CSS switches the chrome (see ProviderDashboardShell). */}
      <div className="lg:grid lg:min-h-screen lg:grid-cols-[248px_1fr]">
        {/* Desktop sidebar — dark (ink) */}
        <aside
          className="hidden lg:flex flex-col gap-5.5 sticky top-0 h-screen overflow-y-auto"
          style={{
            background: "var(--ink)",
            borderRight: "1px solid var(--ink)",
            padding: "18px 14px",
            color: "oklch(0.85 0.005 85)",
          }}
          aria-label="Sidebar navigation"
        >
          <SidebarContent activeItem={activeItem} sections={sections} />
        </aside>

        {/* Main */}
        <div className="flex flex-col min-w-0">
          {/* Header bar: under the phone top bar (h-12, top-14), at the top
              on desktop (h-14); breadcrumb + actions */}
          <header
            className="flex items-center justify-between gap-3 h-12 px-5 sticky top-14 z-10 lg:h-14 lg:px-7 lg:top-0"
            style={{ background: "var(--bg)", borderBottom: "1px solid var(--border)" }}
          >
            <div className="min-w-0 flex-1 truncate whitespace-nowrap text-[13px]" style={{ color: "var(--fg-3)" }}>
              <span className="hidden lg:inline">
                <Link
                  href="/admin/dashboard"
                  className="hover:underline"
                  style={{ color: "var(--fg-3)", textDecoration: "none" }}
                >
                  Admin
                </Link>
                <span className="mx-1.5" style={{ color: "var(--fg-4)" }}>/</span>
              </span>
              <span className="font-medium" style={{ color: "var(--ink)" }}>{crumb}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <ShellNotificationBell />
              {!waiting && !blocked && actions}
            </div>
          </header>

          {/* Body */}
          <main className="flex flex-col gap-4 sm:gap-6 p-4 lg:p-7 flex-1">
            {waiting ? (
              <div aria-busy="true" className="text-sm" style={{ color: "var(--fg-3)" }}>
                Loading…
              </div>
            ) : blocked && gate !== undefined ? (
              <AdminNoAccess gate={gate} />
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
