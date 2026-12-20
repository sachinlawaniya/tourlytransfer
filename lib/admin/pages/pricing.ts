// admin/pricing.php
import type { RowDataPacket } from "mysql2/promise";
import { html, type AdminContext } from "../context";
import { adminRequireAuth, adminRequirePermission } from "../auth";
import { adminDb } from "../db";
import { adminPage } from "../layout";
import { e, phpEmpty } from "../php";

type Route = { route: string; dist: string; time: string; sedan: string; van: string; country: string };

const FALLBACK: Route[] = [
  { route: "Vienna ⇋ Bratislava (Slovakia)", dist: "80 km", time: "1h 00m", sedan: "€120", van: "€320", country: "SK" },
  { route: "Vienna ⇋ Budapest (Hungary)", dist: "245 km", time: "2h 30m", sedan: "€450", van: "€640", country: "HU" },
  { route: "Vienna ⇋ Prague (Czech Republic)", dist: "330 km", time: "3h 30m", sedan: "€590", van: "€750", country: "CZ" },
  { route: "Vienna ⇋ Salzburg (Austria)", dist: "300 km", time: "3h 00m", sedan: "€595", van: "€680", country: "AT" },
  { route: "Vienna ⇋ Hallstatt (Austria)", dist: "290 km", time: "3h 20m", sedan: "€595", van: "€650", country: "AT" },
  { route: "Vienna ⇋ Graz (Austria)", dist: "200 km", time: "2h 10m", sedan: "€370", van: "€440", country: "AT" },
  { route: "Vienna ⇋ Wachau Valley (Austria)", dist: "90 km", time: "1h 30m", sedan: "€416", van: "€490", country: "AT" },
  { route: "Vienna Panoramic Sightseeing (Hourly)", dist: "25 km", time: "1h 00m", sedan: "€208", van: "€260", country: "AT" },
];

const SURCHARGES = [
  { country: "Hungary (HU)", flag: "🇭🇺", surcharge: "+ €80.00 Matrica toll & cross-border fee", note: "Applied automatically in checkout bill breakdown" },
  { country: "Slovakia (SK)", flag: "🇸🇰", surcharge: "+ €15.00 vignette & cross-border fee", note: "Applied automatically in checkout bill breakdown" },
  { country: "Czech Republic (CZ)", flag: "🇨🇿", surcharge: "+ €15.00 vignette & cross-border fee", note: "Applied automatically in checkout bill breakdown" },
  { country: "Germany (DE)", flag: "🇩🇪", surcharge: "+ €15.00 vignette & cross-border fee", note: "Applied automatically in checkout bill breakdown" },
];

export default async function pricing(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "pricing"));
  if (guard) return guard;

  const pageTitle = "Routes & Pricing Engine";
  let fixedRoutes: Route[] = [];
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>(
        "SELECT `route`, `dist`, `time_estimate` AS `time`, `sedan_price` AS `sedan`, `van_price` AS `van`, `country` FROM `pricing_routes` ORDER BY `id` ASC",
      );
      fixedRoutes = rows as Route[];
    } catch (error) {
      console.error(`[Pricing] DB query error: ${(error as Error).message}`);
    }
  }
  if (phpEmpty(fixedRoutes)) fixedRoutes = FALLBACK;

  const routeRows = fixedRoutes
    .map(
      (r) => `                <tr>
                  <td>
                    <strong style="color: #0f1319; font-size: 0.95rem;">${e(r.route)}</strong>
                  </td>
                  <td>${e(r.dist)}</td>
                  <td>${e(r.time)}</td>
                  <td><strong style="color: #c9a35b;">${e(r.sedan)}</strong></td>
                  <td><strong style="color: #111820;">${e(r.van)}</strong></td>
                  <td><span class="tt-badge tt-badge-paid">&check; Live Fixed</span></td>
                </tr>
`,
    )
    .join("");

  const surchargeRows = SURCHARGES.map(
    (s) => `                <tr>
                  <td>
                    <span style="font-size: 1.1rem; margin-right: 6px;">${s.flag}</span>
                    <strong>${e(s.country)}</strong>
                  </td>
                  <td><span class="tt-badge tt-badge-gold">${e(s.surcharge)}</span></td>
                  <td style="color: #4b5560; font-size: 0.85rem;">${e(s.note)}</td>
                </tr>
`,
  ).join("");

  const content = `      <div class="tt-page-header">
        <div class="tt-page-title-box">
          <h1>Routes & Fixed Pricing Reference</h1>
          <p>Official pricing matrix, cross-border vignette surcharges, and vehicle capacity specifications.</p>
        </div>
      </div>

      <!-- Fixed City-to-City Routes Card -->
      <div class="tt-card">
        <div class="tt-card-header">
          <div>
            <div class="tt-card-title">Fixed Intercity & Airport Routes</div>
            <div class="tt-card-subtitle">Active live rates loaded in customer booking engine</div>
          </div>
        </div>
        <div class="tt-table-wrapper">
          <table class="tt-table">
            <thead>
              <tr>
                <th>Route Destination</th>
                <th>Distance</th>
                <th>Est. Time</th>
                <th>Business Sedan</th>
                <th>Business Van</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
${routeRows}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Cross Border Surcharges -->
      <div class="tt-card">
        <div class="tt-card-header">
          <div>
            <div class="tt-card-title">Cross-Border Surcharges & Tolls</div>
            <div class="tt-card-subtitle">Calculated in checkout Fare Breakdown (.estimate-box)</div>
          </div>
        </div>
        <div class="tt-table-wrapper">
          <table class="tt-table">
            <thead>
              <tr>
                <th>Country Destination</th>
                <th>Border Surcharge</th>
                <th>Billing Note</th>
              </tr>
            </thead>
            <tbody>
${surchargeRows}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add-on Extras -->
      <div class="tt-card">
        <div class="tt-card-header">
          <div class="tt-card-title">Add-on Extras & Child Seats</div>
        </div>
        <div class="tt-card-body" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.5rem;">
          <div style="background: #fbf8f2; border: 1px solid #e5e5ea; border-radius: 8px; padding: 1.25rem;">
            <div style="font-size: 0.75rem; color: #86868b; text-transform: uppercase; font-weight: 700;">Child / Baby Seat</div>
            <div style="font-size: 1.5rem; font-weight: 700; color: #111820; font-family: var(--tt-font-heading); margin: 4px 0;">&euro;10.00 / seat</div>
            <p style="font-size: 0.82rem; color: #4b5560; margin: 0;">Infant, toddler, and booster seats sanitized and fitted before passenger pickup.</p>
          </div>
          <div style="background: #fbf8f2; border: 1px solid #e5e5ea; border-radius: 8px; padding: 1.25rem;">
            <div style="font-size: 0.75rem; color: #86868b; text-transform: uppercase; font-weight: 700;">Flight Delay Guarantee</div>
            <div style="font-size: 1.5rem; font-weight: 700; color: #065f46; font-family: var(--tt-font-heading); margin: 4px 0;">FREE (Included)</div>
            <p style="font-size: 0.82rem; color: #4b5560; margin: 0;">60 minutes complimentary waiting time in arrivals hall with live flight tracking.</p>
          </div>
          <div style="background: #fbf8f2; border: 1px solid #e5e5ea; border-radius: 8px; padding: 1.25rem;">
            <div style="font-size: 0.75rem; color: #86868b; text-transform: uppercase; font-weight: 700;">Bottled Water & Wi-Fi</div>
            <div style="font-size: 1.5rem; font-weight: 700; color: #065f46; font-family: var(--tt-font-heading); margin: 4px 0;">FREE (Included)</div>
            <p style="font-size: 0.82rem; color: #4b5560; margin: 0;">Austrian mineral water and high-speed in-car Wi-Fi provided on all journeys.</p>
          </div>
        </div>
      </div>
`;

  return html(await adminPage(ctx, pageTitle, content));
}
