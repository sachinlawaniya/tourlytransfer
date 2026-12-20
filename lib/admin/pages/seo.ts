// admin/seo.php
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminDb, named } from "../db";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_DATA_DIR, readFileOrNull, sitePath, writeFileSafe } from "../paths";
import { asciiLower, e, htmlspecialchars, jsonEncode, phpDate, phpEmpty, phpTrim, urlencode } from "../php";

type SeoRoute = Record<string, unknown>;

const FOOTER = `    </div><!-- /.tt-content -->
  </main><!-- /.tt-main-area -->
</div><!-- /.tt-admin-shell -->

<!-- Admin JS Logic -->
<script src="assets/js/admin.js"></script>
</body>
</html>

`;

const DEFAULT_ROUTES: SeoRoute[] = [
  {
    path: "/",
    name: "Homepage",
    title: "Vienna Private Chauffeur & Airport Transfer | TourlyTransfer",
    desc: "Licensed private chauffeur and luxury airport transfers in Vienna. Executive Mercedes E-Class, S-Class and V-Class with fixed pricing, meet & greet, and 24/7 service.",
    canonical: "https://tourlytransfer.com/",
  },
  {
    path: "/airport-transfer.html",
    name: "Airport Transfer",
    title: "Vienna Airport Chauffeur Transfer (VIE) | Fixed Rates from €65",
    desc: "Private Vienna airport transfer with flight tracking, 60 minutes free wait time, and meet & greet in the arrivals hall. Professional Mercedes chauffeurs.",
    canonical: "https://tourlytransfer.com/airport-transfer",
  },
  {
    path: "/austria-private-transfers.html",
    name: "Intercity Transfers",
    title: "Austria & Central Europe Private Transfers | TourlyTransfer",
    desc: "Private chauffeur transfers between Vienna, Budapest, Prague, Salzburg, Graz, and Bratislava. Fixed prices with tolls and vignettes included.",
    canonical: "https://tourlytransfer.com/austria-private-transfers",
  },
  {
    path: "/fleet.html",
    name: "Luxury Fleet",
    title: "Mercedes-Benz Luxury Chauffeur Fleet Vienna | TourlyTransfer",
    desc: "Compare our Mercedes-Benz E-Class Business, S-Class First Class, and V-Class VIP Van by passenger and luggage capacity before booking.",
    canonical: "https://tourlytransfer.com/fleet",
  },
  {
    path: "/services.html",
    name: "Services Overview",
    title: "Executive Chauffeur Services in Vienna | TourlyTransfer",
    desc: "Full range of executive transportation: airport transfers, hourly chauffeur hire, corporate roadshows, and bespoke day tours.",
    canonical: "https://tourlytransfer.com/services",
  },
  {
    path: "/tours.html",
    name: "Private Day Trips",
    title: "Luxury Private Day Trips from Vienna | Hallstatt, Salzburg, Budapest",
    desc: "Private door-to-door day trips from Vienna to Hallstatt, Wachau Wine Valley, Salzburg, and Budapest in Mercedes sedans and vans.",
    canonical: "https://tourlytransfer.com/tours",
  },
  {
    path: "/hallstatt-day-trip.html",
    name: "Hallstatt Day Trip",
    title: "Private Hallstatt Day Trip from Vienna | TourlyTransfer",
    desc: "Full-day private tour from Vienna to Hallstatt with scenic stops at Traunkirchen and Gmunden. Flexible schedule and luggage assistance.",
    canonical: "https://tourlytransfer.com/hallstatt-day-trip",
  },
  {
    path: "/salzburg-day-trip.html",
    name: "Salzburg Day Trip",
    title: "Vienna to Salzburg Private Day Trip | Mozart City Chauffeur Tour",
    desc: "Explore Salzburg Fortress, Mirabell Palace, and Old Town with a dedicated private driver from Vienna. Return on your schedule.",
    canonical: "https://tourlytransfer.com/salzburg-day-trip",
  },
  {
    path: "/budapest-day-trip.html",
    name: "Budapest Day Trip",
    title: "Private Day Trip Vienna to Budapest | City-to-City Chauffeur",
    desc: "Travel between Vienna and Budapest in luxury. Explore Buda Castle, Fisherman’s Bastion, and Parliament with private hotel pickup.",
    canonical: "https://tourlytransfer.com/budapest-day-trip",
  },
  {
    path: "/wachau-valley-day-trip.html",
    name: "Wachau Valley Day Trip",
    title: "Wachau Valley & Melk Abbey Day Trip from Vienna | TourlyTransfer",
    desc: "Private scenic day tour through UNESCO Wachau wine country, Melk Benedictine Abbey, and Dürnstein castle ruins.",
    canonical: "https://tourlytransfer.com/wachau-valley-day-trip",
  },
  {
    path: "/blog.html",
    name: "Travel Journal",
    title: "The Vienna Travel Journal | Executive Chauffeur & Day Trip Guides",
    desc: "80+ comprehensive travel guides, airport advice, local etiquette, and day trip itineraries for exploring Vienna and Central Europe.",
    canonical: "https://tourlytransfer.com/blog",
  },
  {
    path: "/contact.html",
    name: "Contact Concierge",
    title: "Contact TourlyTransfer | 24/7 VIP Chauffeur Concierge Desk",
    desc: "Contact our 24/7 private chauffeur concierge desk for bespoke travel itineraries, airport transfers, and tailored Central European day trips.",
    canonical: "https://tourlytransfer.com/contact",
  },
];

function s(value: unknown): string {
  if (value === undefined || value === null || value === false) return "";
  if (value === true) return "1";
  return String(value);
}

async function getSeoRoutes(ctx: AdminContext, dataPath: string, defaultRoutes: SeoRoute[]): Promise<SeoRoute[]> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `seo_routes` ORDER BY `id` ASC");
      if (rows.length) {
        const routes: SeoRoute[] = [];
        for (const r of rows) {
          routes.push({
            path: r.path,
            name: r.name,
            title: r.title,
            desc: phpEmpty(r.description) ? "" : r.description,
            canonical: phpEmpty(r.canonical) ? "" : r.canonical,
          });
        }
        return routes;
      }
    } catch (error) {
      console.error(`[SEO] DB query error: ${(error as Error).message}`);
    }
  }

  if (fs.existsSync(dataPath)) {
    const json = readFileOrNull(dataPath);
    let data: unknown = null;
    try {
      data = json === null ? null : JSON.parse(json);
    } catch {
      data = null;
    }
    if (Array.isArray(data) && data.length) return data as SeoRoute[];
  }
  return defaultRoutes.map((r) => ({ ...r }));
}

export default async function seo(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "seo"));
  if (guard) return guard;

  let notice = "";
  const noticeType: string = "success";
  const dataPath = path.join(ADMIN_DATA_DIR, "seo_routes.json");

  if (!fs.existsSync(ADMIN_DATA_DIR)) {
    try {
      fs.mkdirSync(ADMIN_DATA_DIR, { recursive: true, mode: 0o755 });
    } catch {
      // @mkdir
    }
  }

  const routes = await getSeoRoutes(ctx, dataPath, DEFAULT_ROUTES);

  // Handle Save SEO Record
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "save_seo") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const targetPath = phpTrim(str(ctx.post, "route_path"));
      const title = phpTrim(str(ctx.post, "title"));
      const desc = phpTrim(str(ctx.post, "desc"));
      const canonical = phpTrim(str(ctx.post, "canonical"));

      // 1. Save to Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute(
            `
                    UPDATE \`seo_routes\` 
                    SET \`title\` = :t, \`description\` = :d, \`canonical\` = :c, \`updated_at\` = NOW()
                    WHERE \`path\` = :p
                `,
            named({ ":t": title, ":d": desc, ":c": canonical, ":p": targetPath }),
          );
        } catch (error) {
          console.error(`[SEO] DB update error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      let found = false;
      for (const r of routes) {
        if (r.path === targetPath) {
          r.title = title;
          r.desc = desc;
          r.canonical = canonical;
          found = true;
          break;
        }
      }

      if (found) {
        writeFileSafe(dataPath, jsonEncode(routes, { pretty: true, unescapedUnicode: true }));
        notice = `SEO metadata for "${htmlspecialchars(targetPath)}" updated successfully in database.`;
      }
    }
  }

  // Active selected route
  const selectedPath = ctx.get.path !== undefined ? ctx.get.path : routes[0].path;
  let activeRoute: SeoRoute | null = null;
  for (const r of routes) {
    if (r.path === selectedPath) {
      activeRoute = r;
      break;
    }
  }
  if (!activeRoute) activeRoute = routes[0];
  const active = activeRoute;

  // Sitemap statistics
  const sitemapPath = sitePath("sitemap.xml");
  let sitemapCount = 0;
  let sitemapMtime: number | null = null;
  if (fs.existsSync(sitemapPath)) {
    const content = readFileOrNull(sitemapPath) ?? "";
    sitemapCount = content.split("<loc>").length - 1;
    sitemapMtime = Math.floor(fs.statSync(sitemapPath).mtimeMs / 1000);
  }

  const pageTitle = "SEO & Sitemap Engine";

  const noticeHtml = notice
    ? `        <div class="tt-alert tt-alert-${noticeType === "err" ? "danger" : "success"}">
          <div class="tt-alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div>${e(notice)}</div>
        </div>
      `
    : "";

  const routeItems = routes
    .map(
      (r) => `                <a href="seo.php?path=${urlencode(s(r.path))}" class="route-item" data-text="${e(asciiLower(`${s(r.name)} ${s(r.path)}`))}" style="text-decoration: none; padding: 10px 12px; border-radius: 6px; border: 1px solid ${r.path === active.path ? "#C69C50" : "#E6D8C3"}; background: ${r.path === active.path ? "rgba(198, 156, 80, 0.12)" : "#FAF8F4"}; transition: all 0.2s ease; display: block;">
                  <div style="font-weight: 600; font-size: 0.85rem; color: #17191C;">${e(s(r.name))}</div>
                  <div style="font-size: 0.72rem; color: #8C877E;">${e(s(r.path))}</div>
                </a>
              `,
    )
    .join("");

  const activePath = s(active.path);
  const activeTrimmed = activePath.replace(/^\/+/, "");

  const body = `${adminHead(pageTitle)}<body>

<div class="tt-admin-shell">
  <!-- Sidebar -->
  ${await sidebar(ctx)}
  <!-- Main Area -->
  <main class="tt-main-area">
    <!-- Topbar -->
    ${topbar(pageTitle)}
    <div class="tt-content">

      ${noticeHtml}
      <!-- Top Page Header Matching Vienna Day Trip Screenshot -->
      <div class="tt-page-header">
        <div>
          <h1 class="tt-page-title">SEO & XML Sitemap Engine</h1>
          <p class="tt-page-subtitle">Configure search engine indexing, SERP previews, canonical URLs, and structured XML sitemaps.</p>
        </div>
        <div class="tt-header-actions">
          <a href="../sitemap.xml" target="_blank" rel="noopener noreferrer" class="tt-btn-gold">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
            <span>View sitemap.xml</span>
          </a>
          <a href="../robots.txt" target="_blank" rel="noopener noreferrer" class="tt-btn-dark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <span>View robots.txt</span>
          </a>
        </div>
      </div>

      <!-- Quick SEO Overview Metrics -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin-bottom: 1.5rem;">
        <div style="background: #17191C; border: 1px solid rgba(198, 156, 80, 0.3); border-radius: 8px; padding: 1.25rem;">
          <div style="font-size: 0.75rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px;">Indexed Sitemap URLs</div>
          <div style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 2.2rem; color: #C69C50; font-weight: 700;">
            ${sitemapCount} URLs
          </div>
          <div style="font-size: 0.75rem; color: #10B981;">Valid & Live in sitemap.xml</div>
        </div>

        <div style="background: #17191C; border: 1px solid rgba(198, 156, 80, 0.3); border-radius: 8px; padding: 1.25rem;">
          <div style="font-size: 0.75rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px;">Core Landing Pages</div>
          <div style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 2.2rem; color: #FAF8F4; font-weight: 700;">
            ${routes.length} Core Routes
          </div>
          <div style="font-size: 0.75rem; color: #8C877E;">Primary Search Landing Pages</div>
        </div>

        <div style="background: #17191C; border: 1px solid rgba(198, 156, 80, 0.3); border-radius: 8px; padding: 1.25rem;">
          <div style="font-size: 0.75rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px;">Last Sitemap Update</div>
          <div style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.8rem; color: #FAF8F4; font-weight: 700; line-height: 1.3;">
            ${sitemapMtime ? phpDate("M d, Y", sitemapMtime) : "Active"}          </div>
          <div style="font-size: 0.75rem; color: #8C877E;">Googlebot & Bingbot crawling active</div>
        </div>
      </div>

      <!-- Main 2-Column Split: Route List Left + Editor Right -->
      <div style="display: grid; grid-template-columns: 340px 1fr; gap: 1.5rem;">
        
        <!-- Left: Route Navigation List -->
        <div class="tt-table-outer-frame">
          <div style="padding: 1.25rem; background: #FFFFFF; border-radius: 9px;">
            <div style="margin-bottom: 0.85rem;">
              <input type="text" id="routeSearch" placeholder="Search pages..." class="tt-form-control" oninput="filterRouteList()" style="font-size: 0.82rem; padding: 7px 10px;">
            </div>

            <div style="display: flex; flex-direction: column; gap: 6px; max-height: 520px; overflow-y: auto;" id="routesList">
              ${routeItems}            </div>
          </div>
        </div>

        <!-- Right: Active Route Editor & SERP Preview -->
        <div class="tt-table-outer-frame">
          <div style="padding: 1.5rem; background: #FFFFFF; border-radius: 9px;">
            
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem; border-bottom: 1px solid #E6D8C3; padding-bottom: 0.85rem;">
              <div>
                <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.4rem; margin: 0; color: #17191C;">
                  ${e(s(active.name))} (${e(activePath)})
                </h3>
                <span style="font-size: 0.74rem; color: #8C877E;">Primary Landing Page SEO Configuration</span>
              </div>
              <a href="../${activePath === "/" ? "" : activeTrimmed}" target="_blank" rel="noopener noreferrer" class="tt-action-btn" title="Open page in new tab">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
              </a>
            </div>

            <!-- Google Search Snippet Preview Box -->
            <div style="margin-bottom: 1.5rem; padding: 1.25rem; background: #FFFFFF; border: 1px solid #DFE1E5; border-radius: 8px; box-shadow: 0 1px 6px rgba(32, 33, 36, 0.08);">
              <div style="font-size: 0.72rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; font-weight: 700;">Google Search SERP Preview</div>
              <div style="font-size: 0.8rem; color: #202124; display: flex; align-items: center; gap: 6px; margin-bottom: 3px;">
                <span style="background: #FAF8F4; padding: 2px 6px; border-radius: 4px; border: 1px solid #E6D8C3; font-size: 0.7rem; font-weight: 600;">https://tourlytransfer.com</span>
                <span style="color: #5F6368; font-size: 0.72rem;">&rsaquo; ${e(activeTrimmed)}</span>
              </div>
              <div id="serpTitlePreview" style="font-size: 1.15rem; color: #1a0dab; font-weight: 500; text-decoration: underline; margin-bottom: 4px; line-height: 1.3; cursor: pointer;">
                ${e(s(active.title))}              </div>
              <div id="serpDescPreview" style="font-size: 0.84rem; color: #4d5156; line-height: 1.45;">
                ${e(s(active.desc))}              </div>
            </div>

            <!-- SEO Edit Form -->
            <form method="POST">
              <input type="hidden" name="action" value="save_seo">
              <input type="hidden" name="csrf" value="${e(adminCsrfToken(ctx))}">
              <input type="hidden" name="route_path" value="${e(activePath)}">

              <div class="tt-form-group" style="margin-bottom: 1rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                  <label class="tt-form-label" style="margin: 0;">SEO Meta Title (Title Tag)</label>
                  <span id="titleCount" style="font-size: 0.72rem; color: #8C877E;">0 / 60 chars</span>
                </div>
                <input type="text" name="title" id="seoTitleInput" class="tt-form-control" value="${e(s(active.title))}" required oninput="updateSerpPreview()">
                <div style="font-size: 0.72rem; color: #8C877E; margin-top: 3px;">Recommended length: 50-60 characters for optimal desktop & mobile display.</div>
              </div>

              <div class="tt-form-group" style="margin-bottom: 1rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                  <label class="tt-form-label" style="margin: 0;">SEO Meta Description</label>
                  <span id="descCount" style="font-size: 0.72rem; color: #8C877E;">0 / 160 chars</span>
                </div>
                <textarea name="desc" id="seoDescInput" class="tt-form-control" rows="3" required oninput="updateSerpPreview()">${e(s(active.desc))}</textarea>
                <div style="font-size: 0.72rem; color: #8C877E; margin-top: 3px;">Recommended length: 140-160 characters. Clearly convey value proposition and CTA.</div>
              </div>

              <div class="tt-form-group" style="margin-bottom: 1.5rem;">
                <label class="tt-form-label">Canonical URL</label>
                <input type="url" name="canonical" class="tt-form-control" value="${e(s(active.canonical))}" required>
              </div>

              <button type="submit" class="tt-btn-gold">Save SEO Settings</button>
            </form>

          </div>
        </div>

      </div>

    </div><!-- /.tt-content -->
  </main>
</div>

<script>
function updateSerpPreview() {
  const titleVal = document.getElementById('seoTitleInput').value;
  const descVal = document.getElementById('seoDescInput').value;

  document.getElementById('serpTitlePreview').innerText = titleVal || 'Enter page title';
  document.getElementById('serpDescPreview').innerText = descVal || 'Enter page description';

  const tCount = titleVal.length;
  const dCount = descVal.length;

  const tBadge = document.getElementById('titleCount');
  tBadge.innerText = tCount + ' / 60 chars';
  tBadge.style.color = (tCount >= 45 && tCount <= 65) ? '#10B981' : (tCount > 65 ? '#EF4444' : '#8C877E');

  const dBadge = document.getElementById('descCount');
  dBadge.innerText = dCount + ' / 160 chars';
  dBadge.style.color = (dCount >= 130 && dCount <= 165) ? '#10B981' : (dCount > 165 ? '#EF4444' : '#8C877E');
}

function filterRouteList() {
  const query = (document.getElementById('routeSearch').value || '').trim().toLowerCase();
  const items = document.querySelectorAll('.route-item');

  items.forEach(it => {
    const text = it.getAttribute('data-text') || '';
    it.style.display = (!query || text.includes(query)) ? 'block' : 'none';
  });
}

// Run initial counter
updateSerpPreview();
</script>

${FOOTER}
`;

  return html(body);
}
