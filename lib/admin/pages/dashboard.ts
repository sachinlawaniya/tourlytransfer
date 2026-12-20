// admin/dashboard.php
import { html, type AdminContext } from "../context";
import { adminRequireAuth, adminRequirePermission } from "../auth";
import { getBookingStats } from "../bookings-helper";
import { adminPage } from "../layout";
import { e, numberFormat, urlencode } from "../php";

export default async function dashboard(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "dashboard"));
  if (guard) return guard;

  const stats = await getBookingStats(ctx);
  const pageTitle = "Executive Dashboard";

  const rows = stats.recent_bookings.length === 0
    ? `
                <tr>
                  <td colspan="7" style="text-align: center; padding: 2rem; color: #86868b;">
                    No bookings recorded yet in system logs.
                  </td>
                </tr>
`
    : stats.recent_bookings
        .map(
          (b) => `
                  <tr>
                    <td>
                      <div style="font-weight: 600; color: #0f1319;">${e(b.name)}</div>
                      <div style="font-size: 0.78rem; color: #86868b;">
                        ${e(b.phone || (b.email || "No direct contact"))}
                      </div>
                    </td>
                    <td>
                      <div style="font-size: 0.85rem; color: #111820; max-width: 280px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${e(`${b.pickup} → ${b.dropoff}`)}">
                        ${e(b.pickup)} &rarr; ${e(b.dropoff)}
                      </div>
                      <div style="font-size: 0.75rem; color: #c9a35b; font-weight: 500;">
                        ${e(b.service)}
                      </div>
                    </td>
                    <td>
                      <div>${e(b.date)}</div>
                      <div style="font-size: 0.78rem; color: #86868b;">${e(b.time)}</div>
                    </td>
                    <td>
                      <span style="font-size: 0.82rem;">${e(b.vehicle)}</span>
                    </td>
                    <td>
                      <strong style="color: #0f1319; font-size: 0.95rem;">&euro;${numberFormat(b.price, 2)}</strong>
                    </td>
                    <td>
                      ${b.status === "PAID"
                        ? `<span class="tt-badge tt-badge-paid">&check; Paid</span>`
                        : b.status === "PENDING"
                          ? `<span class="tt-badge tt-badge-pending">&bull; Checkout</span>`
                          : `<span class="tt-badge tt-badge-new">&bull; New Request</span>`}
                    </td>
                    <td style="text-align: right;">
                      <a href="bookings.php?highlight=${urlencode(b.id)}" class="tt-btn tt-btn-outline tt-btn-sm">
                        Details &rarr;
                      </a>
                    </td>
                  </tr>
`,
        )
        .join("");

  const content = `      <!-- Page Header -->
      <div class="tt-page-header">
        <div class="tt-page-title-box">
          <h1>Executive Dashboard</h1>
          <p>Real-time booking telemetry, revenue metrics, and dispatch operations.</p>
        </div>
        <div style="display: flex; gap: 0.75rem;">
          <a href="bookings.php" class="tt-btn tt-btn-gold">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/></svg>
            Manage Bookings
          </a>
          <a href="blogs.php" class="tt-btn tt-btn-outline">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            New Blog Post
          </a>
        </div>
      </div>

      <!-- KPI Metrics Grid -->
      <div class="tt-kpi-grid">
        <!-- Total Bookings -->
        <div class="tt-kpi-card">
          <div>
            <div class="tt-kpi-label">Total Bookings</div>
            <div class="tt-kpi-value">${numberFormat(stats.total_count, 0)}</div>
            <div class="tt-kpi-sub">${stats.paid_count} verified paid / confirmed</div>
          </div>
          <div class="tt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/></svg>
          </div>
        </div>

        <!-- Total Revenue -->
        <div class="tt-kpi-card">
          <div>
            <div class="tt-kpi-label">Recorded Volume</div>
            <div class="tt-kpi-value">&euro;${numberFormat(stats.total_revenue, 2)}</div>
            <div class="tt-kpi-sub">Total transfer value logged</div>
          </div>
          <div class="tt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/></svg>
          </div>
        </div>

        <!-- Airport Transfers -->
        <div class="tt-kpi-card">
          <div>
            <div class="tt-kpi-label">Airport Transfers</div>
            <div class="tt-kpi-value">${numberFormat(stats.airport_count, 0)}</div>
            <div class="tt-kpi-sub">Vienna Airport (VIE) routes</div>
          </div>
          <div class="tt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>
          </div>
        </div>

        <!-- City-to-City Trips -->
        <div class="tt-kpi-card">
          <div>
            <div class="tt-kpi-label">City-to-City / Day Trips</div>
            <div class="tt-kpi-value">${numberFormat(stats.intercity_count, 0)}</div>
            <div class="tt-kpi-sub">Bratislava, Budapest, Prague</div>
          </div>
          <div class="tt-kpi-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a4.5 4.5 0 0 0 0-9H14"/><circle cx="18" cy="5" r="3"/></svg>
          </div>
        </div>
      </div>

      <!-- Recent Bookings Table -->
      <div class="tt-card">
        <div class="tt-card-header">
          <div>
            <div class="tt-card-title">Recent Chauffeur Bookings</div>
            <div class="tt-card-subtitle">Latest requests received through the online booking system</div>
          </div>
          <a href="bookings.php" class="tt-btn tt-btn-outline tt-btn-sm">
            View All (${stats.total_count}) &rarr;
          </a>
        </div>

        <div class="tt-table-wrapper">
          <table class="tt-table">
            <thead>
              <tr>
                <th>Passenger</th>
                <th>Route</th>
                <th>Date & Time</th>
                <th>Vehicle</th>
                <th>Price</th>
                <th>Status</th>
                <th style="text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Quick Shortcuts Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem;">
        <!-- Content CMS Card -->
        <div class="tt-card" style="margin-bottom: 0;">
          <div class="tt-card-header">
            <div class="tt-card-title">Website Content & Pages</div>
          </div>
          <div class="tt-card-body">
            <p style="font-size: 0.88rem; color: #4b5560; margin-bottom: 1.25rem;">
              Edit headings, body paragraphs, buttons, and translations for all 6 languages across the live website.
            </p>
            <a href="cms.php" class="tt-btn tt-btn-navy tt-btn-sm">
              Open Page Editor &rarr;
            </a>
          </div>
        </div>

        <!-- Blog CMS Card -->
        <div class="tt-card" style="margin-bottom: 0;">
          <div class="tt-card-header">
            <div class="tt-card-title">Blog CMS & SEO Hub</div>
          </div>
          <div class="tt-card-body">
            <p style="font-size: 0.88rem; color: #4b5560; margin-bottom: 1.25rem;">
              Publish luxury travel guides, airport articles, and manage Google SERP snippets with real-time preview.
            </p>
            <a href="blogs.php" class="tt-btn tt-btn-gold tt-btn-sm">
              Open Blog Manager &rarr;
            </a>
          </div>
        </div>
      </div>
`;

  return html(await adminPage(ctx, pageTitle, content));
}
