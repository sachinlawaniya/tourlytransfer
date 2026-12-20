// admin/reviews.php
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminDb, named } from "../db";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_DATA_DIR, readFileOrNull, writeFileSafe } from "../paths";
import { asciiLower, e, htmlspecialchars, jsonEncode, numberFormat, phpDate, phpEmpty, phpFloat, phpInt, phpStrtotime, phpTrim, time } from "../php";

type ReviewItem = {
  id: unknown;
  author: unknown;
  country: unknown;
  date: unknown;
  rating: unknown;
  trip: unknown;
  vehicle: unknown;
  content: unknown;
  status: unknown;
};

type ReviewsData = { config?: unknown; items?: unknown; [key: string]: unknown };

const FOOTER = `    </div><!-- /.tt-content -->
  </main><!-- /.tt-main-area -->
</div><!-- /.tt-admin-shell -->

<!-- Admin JS Logic -->
<script src="assets/js/admin.js"></script>
</body>
</html>

`;

const FLOAT_TOKEN = "__TT_PHP_FLOAT_GOOGLE_RATING__";

/** PHP `$v ?: $fallback` */
function elvis<T>(value: unknown, fallback: T): unknown {
  return phpEmpty(value) ? fallback : value;
}

function s(value: unknown): string {
  if (value === undefined || value === null || value === false) return "";
  if (value === true) return "1";
  return String(value);
}

/** json_encode() of a structure holding the (float) google_rating, which PHP prints as "5.0" when integral. */
function encodeWithFloatRating(value: Record<string, unknown>, cfgKey: string | null, opts: Parameters<typeof jsonEncode>[1]): string {
  const clone: Record<string, unknown> = { ...value };
  let target: Record<string, unknown> | null = clone;
  if (cfgKey !== null) {
    const cfg = clone[cfgKey];
    target = cfg && typeof cfg === "object" && !Array.isArray(cfg) ? { ...(cfg as Record<string, unknown>) } : null;
    if (target) clone[cfgKey] = target;
  }
  let token = "";
  if (target && typeof target.google_rating === "number" && Number.isInteger(target.google_rating)) {
    token = `${target.google_rating}.0`;
    target.google_rating = FLOAT_TOKEN;
  }
  const out = jsonEncode(clone, opts);
  return token ? out.replace(`"${FLOAT_TOKEN}"`, token) : out;
}

/** json_encode($v, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) */
function jsonEncodeHex(value: unknown): string {
  return jsonEncode(value).replace(/"(?:[^"\\]|\\.)*"/g, (token) => {
    const inner = token.slice(1, -1).replace(/\\.|[<>'&]/g, (m) => {
      switch (m) {
        case '\\"': return "\\u0022";
        case "<": return "\\u003C";
        case ">": return "\\u003E";
        case "'": return "\\u0027";
        case "&": return "\\u0026";
        default: return m;
      }
    });
    return `"${inner}"`;
  });
}

function mbCharWidth(cp: number): number {
  const wide: [number, number][] = [
    [0x1100, 0x115f], [0x231a, 0x231b], [0x2329, 0x232a], [0x23e9, 0x23ec], [0x23f0, 0x23f0], [0x23f3, 0x23f3],
    [0x25fd, 0x25fe], [0x2614, 0x2615], [0x2648, 0x2653], [0x267f, 0x267f], [0x2693, 0x2693], [0x26a1, 0x26a1],
    [0x26aa, 0x26ab], [0x26bd, 0x26be], [0x26c4, 0x26c5], [0x26ce, 0x26ce], [0x26d4, 0x26d4], [0x26ea, 0x26ea],
    [0x26f2, 0x26f3], [0x26f5, 0x26f5], [0x26fa, 0x26fa], [0x26fd, 0x26fd], [0x2705, 0x2705], [0x270a, 0x270b],
    [0x2728, 0x2728], [0x274c, 0x274c], [0x274e, 0x274e], [0x2753, 0x2755], [0x2757, 0x2757], [0x2795, 0x2797],
    [0x27b0, 0x27b0], [0x27bf, 0x27bf], [0x2b1b, 0x2b1c], [0x2b50, 0x2b50], [0x2b55, 0x2b55], [0x2e80, 0x303e],
    [0x3041, 0x33ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xa000, 0xa4cf], [0xa960, 0xa97f], [0xac00, 0xd7a3],
    [0xf900, 0xfaff], [0xfe10, 0xfe19], [0xfe30, 0xfe6f], [0xff00, 0xff60], [0xffe0, 0xffe6], [0x16fe0, 0x18aff],
    [0x1b000, 0x1b2ff], [0x1f004, 0x1f004], [0x1f0cf, 0x1f0cf], [0x1f18e, 0x1f18e], [0x1f191, 0x1f19a],
    [0x1f200, 0x1f251], [0x1f300, 0x1f64f], [0x1f680, 0x1f6ff], [0x1f7e0, 0x1f7eb], [0x1f90c, 0x1f9ff],
    [0x1fa70, 0x1faff], [0x20000, 0x2fffd], [0x30000, 0x3fffd],
  ];
  for (const [lo, hi] of wide) {
    if (cp < lo) return 1;
    if (cp <= hi) return 2;
  }
  return 1;
}

/** mb_strimwidth($str, 0, $width, $trimMarker) */
function mbStrimwidth(value: string, width: number, trimMarker: string): string {
  const chars = Array.from(value);
  const widthOf = (list: string[]) => list.reduce((sum, c) => sum + mbCharWidth(c.codePointAt(0) ?? 0), 0);
  if (widthOf(chars) <= width) return value;
  const limit = width - widthOf(Array.from(trimMarker));
  let used = 0;
  let out = "";
  for (const c of chars) {
    const w = mbCharWidth(c.codePointAt(0) ?? 0);
    if (used + w > limit) break;
    used += w;
    out += c;
  }
  return out + trimMarker;
}

async function getReviewsData(ctx: AdminContext, dataPath: string): Promise<ReviewsData> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      // Load config
      const [cfgRows] = await pdo.execute<RowDataPacket[]>("SELECT `setting_value` FROM `site_settings` WHERE `setting_key` = 'reviews_config' LIMIT 1");
      const cfgVal: unknown = cfgRows.length ? cfgRows[0].setting_value : false;
      let config: unknown = null;
      if (!phpEmpty(cfgVal)) {
        try {
          config = JSON.parse(String(cfgVal));
        } catch {
          config = null;
        }
      }

      // Load reviews
      const [items] = await pdo.query<RowDataPacket[]>("SELECT * FROM `reviews` ORDER BY `sort_order` ASC, `date` DESC");

      if (items.length) {
        const cleanItems: ReviewItem[] = [];
        for (const r of items) {
          cleanItems.push({
            id: r.id,
            author: r.author,
            country: elvis(r.country, ""),
            date: elvis(r.date, phpDate("Y-m-d")),
            rating: phpInt(r.rating ?? 5),
            trip: elvis(r.trip, ""),
            vehicle: elvis(r.vehicle, ""),
            content: elvis(r.content, ""),
            status: elvis(r.status, "PUBLISHED"),
          });
        }
        return {
          config: config !== null && typeof config === "object" ? config : {
            google_rating: 4.9,
            total_reviews: 90,
            google_maps_url: "https://maps.app.goo.gl/tourlytransfer",
            show_badge_on_site: true,
            min_stars_displayed: 5,
          },
          items: cleanItems,
        };
      }
    } catch (error) {
      console.error(`[Reviews] DB query error: ${(error as Error).message}`);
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
    if (data !== null && typeof data === "object") return (Array.isArray(data) ? { ...data } : data) as ReviewsData;
  }

  return { config: [], items: [] };
}

export default async function reviews(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "reviews"));
  if (guard) return guard;

  let notice = "";
  const noticeType: string = "success";
  const dataPath = path.join(ADMIN_DATA_DIR, "reviews.json");

  if (!fs.existsSync(ADMIN_DATA_DIR)) {
    try {
      fs.mkdirSync(ADMIN_DATA_DIR, { recursive: true, mode: 0o755 });
    } catch {
      // @mkdir
    }
  }

  const reviewsData = await getReviewsData(ctx, dataPath);
  let config = (reviewsData.config ?? []) as Record<string, unknown>;
  let items = (Array.isArray(reviewsData.items) ? reviewsData.items : []) as ReviewItem[];

  const isPost = ctx.method === "POST";

  // Handle Config Update
  if (isPost && ctx.post.action !== undefined && ctx.post.action === "save_config") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const newCfg: Record<string, unknown> = {
        google_rating: ctx.post.google_rating === undefined ? 4.9 : phpFloat(ctx.post.google_rating),
        total_reviews: ctx.post.total_reviews === undefined ? 90 : phpInt(ctx.post.total_reviews),
        google_maps_url: phpTrim(str(ctx.post, "google_maps_url")),
        show_badge_on_site: !phpEmpty(ctx.post.show_badge_on_site),
        min_stars_displayed: 5,
      };

      // 1. Save to Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute(
            `
                    INSERT INTO \`site_settings\` (\`setting_key\`, \`setting_value\`, \`updated_at\`)
                    VALUES ('reviews_config', :v, NOW())
                    ON DUPLICATE KEY UPDATE \`setting_value\` = VALUES(\`setting_value\`), \`updated_at\` = NOW()
                `,
            named({ ":v": encodeWithFloatRating(newCfg, null, { unescapedSlashes: true, unescapedUnicode: true }) }),
          );
        } catch (error) {
          console.error(`[Reviews] DB config save error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      reviewsData.config = newCfg;
      writeFileSafe(dataPath, encodeWithFloatRating(reviewsData, "config", { pretty: true, unescapedUnicode: true }));
      notice = "Google Reviews display settings updated in database.";
      config = reviewsData.config as Record<string, unknown>;
    }
  }

  // Handle Add / Edit Review Item
  if (isPost && ctx.post.action !== undefined && ctx.post.action === "save_review_item") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      let rId = phpTrim(str(ctx.post, "review_id"));
      const author = phpTrim(str(ctx.post, "author"));
      const country = phpTrim(str(ctx.post, "country"));
      const date = phpTrim(str(ctx.post, "date", phpDate("Y-m-d")));
      const rating = ctx.post.rating === undefined ? 5 : phpInt(ctx.post.rating);
      const trip = phpTrim(str(ctx.post, "trip"));
      const vehicle = phpTrim(str(ctx.post, "vehicle"));
      const content = phpTrim(str(ctx.post, "content"));
      const status = phpTrim(str(ctx.post, "status", "PUBLISHED"));

      if (phpEmpty(rId)) rId = `rev-${time()}`;

      // 1. Save to Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute(
            `
                    INSERT INTO \`reviews\` (\`id\`, \`author\`, \`country\`, \`date\`, \`rating\`, \`trip\`, \`vehicle\`, \`content\`, \`status\`, \`updated_at\`)
                    VALUES (:id, :author, :country, :date, :rating, :trip, :vehicle, :content, :status, NOW())
                    ON DUPLICATE KEY UPDATE
                      \`author\` = VALUES(\`author\`),
                      \`country\` = VALUES(\`country\`),
                      \`date\` = VALUES(\`date\`),
                      \`rating\` = VALUES(\`rating\`),
                      \`trip\` = VALUES(\`trip\`),
                      \`vehicle\` = VALUES(\`vehicle\`),
                      \`content\` = VALUES(\`content\`),
                      \`status\` = VALUES(\`status\`),
                      \`updated_at\` = NOW()
                `,
            named({
              ":id": rId,
              ":author": author,
              ":country": country,
              ":date": date,
              ":rating": rating,
              ":trip": trip,
              ":vehicle": vehicle,
              ":content": content,
              ":status": status,
            }),
          );
        } catch (error) {
          console.error(`[Reviews] DB item save error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      let existingIdx = -1;
      for (let idx = 0; idx < items.length; idx++) {
        if (items[idx].id === rId) {
          existingIdx = idx;
          break;
        }
      }

      const revItem: ReviewItem = { id: rId, author, country, date, rating, trip, vehicle, content, status };

      if (existingIdx >= 0) {
        items[existingIdx] = revItem;
        notice = `Testimonial from "${htmlspecialchars(author)}" updated in database.`;
      } else {
        items.push(revItem);
        notice = `Testimonial from "${htmlspecialchars(author)}" added to verified list in database.`;
      }

      reviewsData.items = items;
      writeFileSafe(dataPath, encodeWithFloatRating(reviewsData, "config", { pretty: true, unescapedUnicode: true }));
    }
  }

  // Handle Delete
  if (isPost && ctx.post.action !== undefined && ctx.post.action === "delete_review") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const delId = ctx.post.review_id ?? "";

      // 1. Delete from Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute("DELETE FROM `reviews` WHERE `id` = :id", named({ ":id": delId }));
        } catch (error) {
          console.error(`[Reviews] DB delete error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      const filtered = items.filter((it) => it.id !== delId);
      if (filtered.length !== items.length) {
        items = filtered;
        reviewsData.items = items;
        writeFileSafe(dataPath, encodeWithFloatRating(reviewsData, "config", { pretty: true, unescapedUnicode: true }));
        notice = "Review removed permanently from database.";
      }
    }
  }

  const pageTitle = "Google Reviews & Testimonials";
  const csrf = e(adminCsrfToken(ctx));

  const noticeHtml = notice
    ? `        <div class="tt-alert tt-alert-${noticeType === "err" ? "danger" : "success"}">
          <div class="tt-alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div>${e(notice)}</div>
        </div>
      `
    : "";

  const rows = items
    .map(
      (rev) => `                  <tr class="review-row" data-status="${e(s(rev.status))}" data-search="${e(asciiLower(`${s(rev.author)} ${s(rev.country)} ${s(rev.trip)} ${s(rev.content)}`))}">
                    <td>
                      <strong style="color: #17191C;">${e(s(rev.author))}</strong>
                      <div style="font-size: 0.78rem; color: #8C877E;">${e(s(rev.country))}</div>
                    </td>
                    <td>
                      <div style="color: #F59E0B; font-size: 0.95rem; letter-spacing: 2px;">
                        ${"★".repeat(Math.max(0, phpInt(rev.rating)))}                      </div>
                      <div style="font-size: 0.72rem; color: #8C877E;">${phpDate("M d, Y", phpStrtotime(rev.date) ?? 0)}</div>
                      <span class="${rev.status === "FEATURED" ? "tt-blog-cat-badge" : "tt-badge-published"}" style="font-size: 0.65rem; margin-top: 2px;">
                        ${e(s(rev.status))}                      </span>
                    </td>
                    <td>
                      <div style="font-weight: 600; color: #17191C; font-size: 0.84rem;">${e(s(rev.trip))}</div>
                      <div style="font-size: 0.74rem; color: #C69C50; font-weight: 600;">${e(s(rev.vehicle))}</div>
                    </td>
                    <td>
                      <p style="font-size: 0.8rem; color: #4A4A4A; line-height: 1.4; margin: 0; font-style: italic;">
                        "${e(mbStrimwidth(s(rev.content), 160, "..."))}"
                      </p>
                    </td>
                    <td style="text-align: right;">
                      <div class="tt-action-group" style="justify-content: flex-end;">
                        <button type="button" class="tt-action-btn" onclick='editReview(${jsonEncodeHex(rev)})' title="Edit Testimonial">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button type="button" class="tt-action-btn-danger" onclick="confirmDeleteRev('${e(s(rev.id))}', '${e(s(rev.author))}')" title="Delete Review">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                `,
    )
    .join("");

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
          <h1 class="tt-page-title">Google Reviews & Trust Management (${items.length} Reviews)</h1>
          <p class="tt-page-subtitle">Configure Google Business rating metrics, curate verified VIP guest reviews, and display verified testimonials.</p>
        </div>
        <div class="tt-header-actions">
          <button type="button" class="tt-btn-gold" onclick="openNewReviewModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            <span>+ Add Review</span>
          </button>
          <a href="reviews.php" class="tt-btn-dark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            <span>Refresh</span>
          </a>
        </div>
      </div>

      <!-- Quick Metrics Summary -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin-bottom: 1.5rem;">
        <div style="background: #17191C; border: 1px solid rgba(198, 156, 80, 0.3); border-radius: 8px; padding: 1.25rem;">
          <div style="font-size: 0.75rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px;">Google Overall Rating</div>
          <div style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 2.2rem; color: #C69C50; font-weight: 700; display: flex; align-items: baseline; gap: 6px;">
            <span>★ ${numberFormat(phpFloat(config.google_rating ?? 4.9), 1)}</span>
            <span style="font-size: 0.9rem; color: #8C877E; font-family: Inter, sans-serif;">/ 5.0</span>
          </div>
          <div style="font-size: 0.75rem; color: #10B981;">100% 5-Star Reviews in 2026</div>
        </div>

        <div style="background: #17191C; border: 1px solid rgba(198, 156, 80, 0.3); border-radius: 8px; padding: 1.25rem;">
          <div style="font-size: 0.75rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px;">Total Verified Reviews</div>
          <div style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 2.2rem; color: #FAF8F4; font-weight: 700;">
            ${e(s(config.total_reviews ?? 90))}+
          </div>
          <div style="font-size: 0.75rem; color: #8C877E;">Google & TripAdvisor Combined</div>
        </div>

        <div style="background: #17191C; border: 1px solid rgba(198, 156, 80, 0.3); border-radius: 8px; padding: 1.25rem;">
          <div style="font-size: 0.75rem; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px;">Curated Testimonials</div>
          <div style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 2.2rem; color: #FAF8F4; font-weight: 700;">
            ${items.length}          </div>
          <div style="font-size: 0.75rem; color: #8C877E;">Displayed across Homepage & Day Trips</div>
        </div>
      </div>

      <!-- Filter and Search Bar -->
      <div class="tt-filter-card-dark">
        <form class="tt-search-form" onsubmit="event.preventDefault(); filterReviews();">
          <div class="tt-search-box-wrap">
            <svg class="tt-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C877E" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>
            <input type="text" id="reviewSearchInput" class="tt-search-input-dark" placeholder="Search by reviewer name, country, or content..." oninput="filterReviews()">
          </div>
          <button type="button" class="tt-btn-search-gold" onclick="filterReviews()">Search</button>
        </form>

        <div class="tt-filter-status-row">
          <span class="tt-filter-status-label">STATUS:</span>
          <div class="tt-status-pills">
            <button type="button" class="tt-pill-btn active" data-status="ALL" onclick="setRevStatus('ALL', this)">ALL</button>
            <button type="button" class="tt-pill-btn" data-status="FEATURED" onclick="setRevStatus('FEATURED', this)">FEATURED</button>
            <button type="button" class="tt-pill-btn" data-status="PUBLISHED" onclick="setRevStatus('PUBLISHED', this)">PUBLISHED</button>
          </div>
        </div>
      </div>

      <!-- Outer Dark Frame Container for Reviews Table -->
      <div class="tt-table-outer-frame" style="margin-top: 1.5rem;">
        <div class="tt-table-card-inner">
          <div class="tt-table-responsive">
            <table class="tt-table" id="reviewsTable">
              <thead>
                <tr>
                  <th style="width: 22%;">REVIEWER & ORIGIN</th>
                  <th style="width: 14%;">RATING & DATE</th>
                  <th style="width: 22%;">JOURNEY & VEHICLE</th>
                  <th style="width: 30%;">TESTIMONIAL EXCERPT</th>
                  <th style="width: 12%; text-align: right;">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                ${rows}              </tbody>
            </table>
          </div>
        </div>
      </div>

    </div><!-- /.tt-content -->
  </main>
</div>

<!-- Modal for Edit / Add Review -->
<div id="reviewModal" class="tt-modal-overlay" style="display: none;">
  <div class="tt-modal-card" style="max-width: 600px;">
    <div class="tt-modal-header">
      <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;" id="revModalTitle">Edit Review</h3>
      <button type="button" class="tt-modal-close" onclick="document.getElementById('reviewModal').style.display='none'">&times;</button>
    </div>
    <form method="POST" class="tt-modal-body" style="padding: 1.5rem;">
      <input type="hidden" name="action" value="save_review_item">
      <input type="hidden" name="csrf" value="${csrf}">
      <input type="hidden" name="review_id" id="revFormId">

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Reviewer Name</label>
          <input type="text" name="author" id="revFormAuthor" class="tt-form-control" required placeholder="e.g. Markus & Elena Lindqvist">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Country / Flag</label>
          <input type="text" name="country" id="revFormCountry" class="tt-form-control" placeholder="e.g. Sweden 🇸🇪">
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Stars Rating (1-5)</label>
          <select name="rating" id="revFormRating" class="tt-form-control">
            <option value="5">★★★★★ 5 Stars</option>
            <option value="4">★★★★☆ 4 Stars</option>
            <option value="3">★★★☆☆ 3 Stars</option>
          </select>
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Review Date</label>
          <input type="date" name="date" id="revFormDate" class="tt-form-control">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Display Status</label>
          <select name="status" id="revFormStatus" class="tt-form-control">
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="FEATURED">FEATURED (Hero/Top)</option>
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Journey / Tour Route</label>
          <input type="text" name="trip" id="revFormTrip" class="tt-form-control" placeholder="e.g. Vienna ⇄ Hallstatt Day Trip">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Vehicle Used</label>
          <input type="text" name="vehicle" id="revFormVehicle" class="tt-form-control" placeholder="e.g. Mercedes-Benz V-Class">
        </div>
      </div>

      <div class="tt-form-group" style="margin-bottom: 1.25rem;">
        <label class="tt-form-label">Review Content</label>
        <textarea name="content" id="revFormContent" class="tt-form-control" rows="4" placeholder="Guest testimonial comments..."></textarea>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="tt-btn-dark" onclick="document.getElementById('reviewModal').style.display='none'">Cancel</button>
        <button type="submit" class="tt-btn-gold">Save Review</button>
      </div>
    </form>
  </div>
</div>

<!-- Hidden Delete Form -->
<form id="deleteRevForm" method="POST" style="display: none;">
  <input type="hidden" name="action" value="delete_review">
  <input type="hidden" name="csrf" value="${csrf}">
  <input type="hidden" name="review_id" id="deleteRevId">
</form>

<script>
let currentRevStatus = 'ALL';

function setRevStatus(st, btn) {
  currentRevStatus = st;
  document.querySelectorAll('.tt-status-pills .tt-pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  filterReviews();
}

function filterReviews() {
  const query = (document.getElementById('reviewSearchInput').value || '').trim().toLowerCase();
  const rows = document.querySelectorAll('.review-row');

  rows.forEach(r => {
    const st = r.getAttribute('data-status') || '';
    const text = r.getAttribute('data-search') || '';

    const matchStatus = (currentRevStatus === 'ALL') || (st === currentRevStatus);
    const matchSearch = (!query) || text.includes(query);

    r.style.display = (matchStatus && matchSearch) ? '' : 'none';
  });
}

function openNewReviewModal() {
  document.getElementById('revModalTitle').innerText = 'Add Verified Review';
  document.getElementById('revFormId').value = '';
  document.getElementById('revFormAuthor').value = '';
  document.getElementById('revFormCountry').value = '';
  document.getElementById('revFormDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('revFormRating').value = '5';
  document.getElementById('revFormStatus').value = 'PUBLISHED';
  document.getElementById('revFormTrip').value = 'Vienna Airport Chauffeur Transfer';
  document.getElementById('revFormVehicle').value = 'Mercedes-Benz E-Class';
  document.getElementById('revFormContent').value = '';
  document.getElementById('reviewModal').style.display = 'flex';
}

function editReview(rev) {
  document.getElementById('revModalTitle').innerText = 'Edit Review from ' + rev.author;
  document.getElementById('revFormId').value = rev.id;
  document.getElementById('revFormAuthor').value = rev.author;
  document.getElementById('revFormCountry').value = rev.country || '';
  document.getElementById('revFormDate').value = rev.date;
  document.getElementById('revFormRating').value = rev.rating;
  document.getElementById('revFormStatus').value = rev.status;
  document.getElementById('revFormTrip').value = rev.trip;
  document.getElementById('revFormVehicle').value = rev.vehicle;
  document.getElementById('revFormContent').value = rev.content;
  document.getElementById('reviewModal').style.display = 'flex';
}

function confirmDeleteRev(id, author) {
  if (confirm('Permanently delete review from "' + author + '"?')) {
    document.getElementById('deleteRevId').value = id;
    document.getElementById('deleteRevForm').submit();
  }
}
</script>

${FOOTER}
`;

  return html(body);
}
