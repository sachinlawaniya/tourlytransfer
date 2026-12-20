// admin/includes/{sidebar,topbar,footer,access_denied}.php
import type { AdminContext } from "./context";
import { adminCurrentUser, adminHasPermission } from "./auth";
import { e } from "./php";

type NavItem = { perm: string; href: string; label: string; icon: string; activeOn?: string[] };

const NAV_MANAGEMENT: NavItem[] = [
  { perm: "dashboard", href: "dashboard.php", label: "Dashboard", icon: `<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>` },
  { perm: "bookings", href: "bookings.php", label: "Bookings", icon: `<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>` },
  { perm: "enquiries", href: "enquiries.php", label: "Enquiries", icon: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>` },
  { perm: "fleet", href: "fleet.php", label: "Fleet Management", icon: `<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>` },
  { perm: "services", href: "services.php", label: "Services", icon: `<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>` },
  { perm: "pricing", href: "pricing.php", label: "Day Trips", activeOn: ["pricing.php", "day-trips.php"], icon: `<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>` },
  { perm: "blogs", href: "blogs.php", label: "Blog CMS", icon: `<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 6h10"/><path d="M6 10h10"/>` },
  { perm: "cms", href: "cms.php", label: "Website Content", icon: `<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>` },
  { perm: "media", href: "media.php", label: "Media Library", icon: `<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>` },
  { perm: "reviews", href: "reviews.php", label: "Google Reviews", icon: `<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>` },
  { perm: "translations", href: "translations.php", label: "Translations (6)", icon: `<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>` },
  { perm: "seo", href: "seo.php", label: "SEO & Sitemap", icon: `<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>` },
];

const NAV_SECURITY: NavItem[] = [
  { perm: "users", href: "users.php", label: "Admin Users", icon: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>` },
  { perm: "settings", href: "settings.php", label: "Settings", icon: `<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>` },
];

function navLink(item: NavItem, currentPage: string): string {
  const active = (item.activeOn ?? [item.href]).includes(currentPage);
  return `
    <a href="${item.href}" class="tt-nav-link ${active ? "active" : ""}">
      <svg class="tt-nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${item.icon}</svg>
      <span>${e(item.label)}</span>
      ${active ? `<span class="tt-nav-active-pip"></span>` : ""}
    </a>
`;
}

/** includes/sidebar.php */
export async function sidebar(ctx: AdminContext): Promise<string> {
  const currentPage = ctx.script;
  const currentUser = await adminCurrentUser(ctx);
  const currentUserName = currentUser?.name ?? (ctx.session.data.user_name as string) ?? "TourlyTransfer Super Admin";
  const currentUserRole = currentUser?.role ?? (ctx.session.data.user_role as string) ?? "SUPER_ADMIN";
  const userInitial = (Buffer.from(String(currentUserName), "utf8").subarray(0, 1).toString("latin1")).toUpperCase();

  const management = NAV_MANAGEMENT.filter((i) => adminHasPermission(ctx, i.perm)).map((i) => navLink(i, currentPage)).join("");
  const showSecurity = adminHasPermission(ctx, "users") || adminHasPermission(ctx, "settings");
  const security = NAV_SECURITY.filter((i) => adminHasPermission(ctx, i.perm)).map((i) => navLink(i, currentPage)).join("");

  return `<aside class="tt-sidebar" id="sidebar">
  <!-- Brand Header matching Vienna Day Trip -->
  <div class="tt-sidebar-header">
    <a href="dashboard.php" class="tt-sidebar-brand">
      <div class="tt-sidebar-logo-frame">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#c9a35b" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
      </div>
      <div class="tt-sidebar-brand-text">
        <span class="tt-sidebar-title">TOURLYTRANSFER</span>
        <span class="tt-sidebar-sub">MANAGEMENT CONSOLE</span>
      </div>
    </a>
    <button type="button" class="tt-sidebar-close" id="sidebarClose" aria-label="Close sidebar">
      &times;
    </button>
  </div>

  <!-- Navigation Links with Granular Role-Based Permissions -->
  <nav class="tt-sidebar-nav">
    <div class="tt-nav-section-label">MANAGEMENT</div>
    ${management}
    ${showSecurity ? `<div class="tt-nav-section-label" style="margin-top: 1.25rem;">SECURITY & PORTAL</div>` : ""}
    ${security}
  </nav>

  <!-- User Card & Logout (Bottom Sidebar) matching Vienna Day Trip -->
  <div class="tt-sidebar-footer">
    <div class="tt-user-card">
      <div class="tt-user-avatar">${e(userInitial)}</div>
      <div class="tt-user-info">
        <span class="tt-user-name" title="${e(currentUserName)}">${e(currentUserName)}</span>
        <span class="tt-user-role-badge">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          ${e(String(currentUserRole).replace(/_/g, " "))}
        </span>
      </div>
    </div>
    <a href="login.php?logout=1" class="tt-logout-btn" title="Sign Out">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
      <span>Sign Out</span>
    </a>
  </div>
</aside>
`;
}

/** includes/topbar.php */
export function topbar(pageTitle?: string): string {
  return `<header class="tt-topbar">
  <div class="tt-topbar-left">
    <button type="button" class="tt-menu-toggle" id="menuToggle" aria-label="Open sidebar">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
    </button>
    <div class="tt-breadcrumb">
      <span>TourlyTransfer</span>
      <span>&rsaquo;</span>
      <span class="current">${e(pageTitle ?? "Console")}</span>
    </div>
  </div>

  <div class="tt-topbar-right">
    <div class="tt-live-time" id="liveClock">Loading time...</div>
    <a href="../" target="_blank" rel="noopener noreferrer" class="tt-view-site-btn">
      <span>View Site</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
    </a>
  </div>
</header>
`;
}

/** The <head> shared by every admin page; extraHead is inserted before </head> (page-specific <style> blocks). */
export function adminHead(pageTitle: string, extraHead = ""): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${e(pageTitle)} — TourlyTransfer Executive Portal</title>
  <link rel="icon" type="image/svg+xml" href="../assets/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/admin.css">${extraHead}
</head>
`;
}

/** The standard page frame used by dashboard.php, cms.php, settings.php, …: head, shell, sidebar, topbar, content, admin.js. */
export async function adminPage(ctx: AdminContext, pageTitle: string, content: string, opts: { extraHead?: string; afterScripts?: string } = {}): Promise<string> {
  return `${adminHead(pageTitle, opts.extraHead)}<body>

<div class="tt-admin-shell">
  <!-- Sidebar -->
  ${await sidebar(ctx)}
  <!-- Main Content Area -->
  <main class="tt-main-area">
    ${topbar(pageTitle)}
    <div class="tt-content">
${content}
    </div>
  </main>
</div>

<script src="assets/js/admin.js"></script>${opts.afterScripts ?? ""}
</body>
</html>
`;
}

/** includes/access_denied.php */
export async function renderAccessDenied(ctx: AdminContext, pageTitle: string): Promise<string> {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>403 Access Denied — TourlyTransfer Executive Portal</title>
  <link rel="icon" type="image/svg+xml" href="../assets/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/admin.css">
  <style>
    .tt-denied-wrap {
      min-height: 80vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2rem;
    }
    .tt-denied-card {
      background: #121820;
      border: 1px solid rgba(201, 163, 91, 0.25);
      border-radius: 12px;
      max-width: 520px;
      width: 100%;
      padding: 2.5rem;
      text-align: center;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
    }
    .tt-denied-icon {
      width: 64px;
      height: 64px;
      margin: 0 auto 1.5rem auto;
      border-radius: 50%;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ef4444;
    }
    .tt-denied-title {
      font-family: 'Cormorant Garamond', serif;
      font-size: 1.85rem;
      font-weight: 700;
      color: #fff;
      margin-bottom: 0.5rem;
    }
    .tt-denied-desc {
      color: #9ca3af;
      font-size: 0.92rem;
      line-height: 1.6;
      margin-bottom: 1.75rem;
    }
    .tt-denied-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(201, 163, 91, 0.1);
      border: 1px solid rgba(201, 163, 91, 0.3);
      color: #c9a35b;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 4px 12px;
      border-radius: 999px;
      margin-bottom: 1.5rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
  </style>
</head>
<body>
  <div class="tt-admin-shell">
    ${await sidebar(ctx)}
    <main class="tt-main-area">
      ${topbar(pageTitle)}
      <div class="tt-content">
        <div class="tt-denied-wrap">
          <div class="tt-denied-card">
            <div class="tt-denied-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <div class="tt-denied-badge">RESTRICTED PERMISSION</div>
            <h2 class="tt-denied-title">Access Prohibited</h2>
            <p class="tt-denied-desc">
              Your administrator account <strong>(${e((ctx.session.data.user_name as string) ?? "Account")})</strong> is not granted permission to access this module. If you require access, please contact a <strong>Super Admin</strong>.
            </p>
            <div style="display: flex; gap: 10px; justify-content: center;">
              <a href="dashboard.php" class="tt-btn tt-btn-gold">
                &larr; Return to Dashboard
              </a>
              <a href="login.php?logout=1" class="tt-btn tt-btn-outline" style="color: #9ca3af; border-color: #374151;">
                Switch Account
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</body>
</html>
`;
}

/** The green/red notice box most admin pages print after a POST. */
export function noticeBox(notice: string, noticeType: string): string {
  if (!notice) return "";
  const err = noticeType === "err";
  return `
      <div style="background: ${err ? "#fef2f2" : "#ecfdf5"}; border: 1px solid ${err ? "#fecaca" : "#a7f3d0"}; color: ${err ? "#991b1b" : "#065f46"}; padding: 12px 16px; border-radius: 8px; margin-bottom: 1.5rem;">
        ${e(notice)}
      </div>
`;
}
