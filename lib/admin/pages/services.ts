// admin/services.php
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminDb, named } from "../db";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_DATA_DIR, ensureDir, readJsonFile, writeFileSafe } from "../paths";
import { asciiLower, e, htmlspecialchars, jsonEncode, phpEmpty, phpTrim } from "../php";
import { ADMIN_FOOTER, alertBox, jsonEncodeHex, linesToList, mbStrimwidth, phpSlugId, s } from "../catalog-helper";

type Service = Record<string, unknown>;

const or = <T,>(value: unknown, fallback: T) => (phpEmpty(value) ? fallback : (value as T));

function listOf(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return Object.values(value);
  return [];
}

async function getServicesData(ctx: AdminContext, dataPath: string): Promise<Service[]> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `services` ORDER BY `sort_order` ASC, `id` ASC");
      if (rows.length) {
        return rows.map((r) => {
          let inclusions: unknown = [];
          if (!phpEmpty(r.inclusions_json)) {
            try {
              inclusions = JSON.parse(r.inclusions_json);
            } catch {
              inclusions = null;
            }
          }
          return {
            id: r.id,
            name: r.name,
            slug: or(r.slug, ""),
            category: or(r.category, "AIRPORT"),
            base_price: or(r.base_price, ""),
            pricing_type: or(r.pricing_type, ""),
            summary: or(r.summary, ""),
            inclusions: inclusions && typeof inclusions === "object" ? listOf(inclusions) : [],
            status: or(r.status, "PUBLISHED"),
          };
        });
      }
    } catch (error) {
      console.error(`[Services] DB query error: ${(error as Error).message}`);
    }
  }

  if (fs.existsSync(dataPath)) {
    const data = readJsonFile<unknown>(dataPath);
    if (data && typeof data === "object") return listOf(data) as Service[];
  }

  return [];
}

export default async function services(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "services"));
  if (guard) return guard;

  let notice = "";
  const noticeType = "success";
  const dataPath = path.join(ADMIN_DATA_DIR, "services.json");

  if (!fs.existsSync(ADMIN_DATA_DIR)) {
    try {
      ensureDir(ADMIN_DATA_DIR);
    } catch {
      // @mkdir
    }
  }

  let list = await getServicesData(ctx, dataPath);

  // Handle Save / Edit
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "save_service") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      let sId = phpTrim(str(ctx.post, "service_id"));
      const name = phpTrim(str(ctx.post, "name"));
      const slug = phpTrim(str(ctx.post, "slug"));
      const cat = phpTrim(str(ctx.post, "category", "AIRPORT"));
      const basePrice = phpTrim(str(ctx.post, "base_price"));
      const pricingType = phpTrim(str(ctx.post, "pricing_type"));
      const summary = phpTrim(str(ctx.post, "summary"));
      const status = phpTrim(str(ctx.post, "status", "PUBLISHED"));
      const inclusionsStr = phpTrim(str(ctx.post, "inclusions"));
      const inclusions = linesToList(inclusionsStr, (v) => phpTrim(v));

      if (phpEmpty(sId)) {
        sId = asciiLower(phpSlugId(name));
      }

      // 1. Save to Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute(
            `
                    INSERT INTO \`services\` (\`id\`, \`name\`, \`slug\`, \`category\`, \`base_price\`, \`pricing_type\`, \`summary\`, \`inclusions_json\`, \`status\`, \`updated_at\`)
                    VALUES (:id, :name, :slug, :cat, :price, :ptype, :summary, :inc, :status, NOW())
                    ON DUPLICATE KEY UPDATE
                      \`name\` = VALUES(\`name\`),
                      \`slug\` = VALUES(\`slug\`),
                      \`category\` = VALUES(\`category\`),
                      \`base_price\` = VALUES(\`base_price\`),
                      \`pricing_type\` = VALUES(\`pricing_type\`),
                      \`summary\` = VALUES(\`summary\`),
                      \`inclusions_json\` = VALUES(\`inclusions_json\`),
                      \`status\` = VALUES(\`status\`),
                      \`updated_at\` = NOW()
                `,
            named({
              ":id": sId,
              ":name": name,
              ":slug": slug,
              ":cat": cat,
              ":price": basePrice,
              ":ptype": pricingType,
              ":summary": summary,
              ":inc": jsonEncode(inclusions, { unescapedUnicode: true }),
              ":status": status,
            }),
          );
        } catch (error) {
          console.error(`[Services] DB save error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      const existingIdx = list.findIndex((item) => item.id === sId);

      const record: Service = {
        id: sId,
        name,
        slug,
        category: cat,
        base_price: basePrice,
        pricing_type: pricingType,
        summary,
        inclusions,
        status,
      };

      if (existingIdx >= 0) {
        list[existingIdx] = record;
        notice = `Service "${htmlspecialchars(name)}" updated successfully in database.`;
      } else {
        list.push(record);
        notice = `Service "${htmlspecialchars(name)}" created successfully in database.`;
      }

      writeFileSafe(dataPath, jsonEncode(list, { pretty: true, unescapedUnicode: true }));
    }
  }

  // Handle Delete
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "delete_service") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const delId = ctx.post.service_id ?? "";

      // 1. Delete from Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute("DELETE FROM `services` WHERE `id` = :id", named({ ":id": delId }));
        } catch (error) {
          console.error(`[Services] DB delete error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      const filtered = list.filter((item) => item.id !== delId);
      if (filtered.length !== list.length) {
        list = filtered;
        writeFileSafe(dataPath, jsonEncode(list, { pretty: true, unescapedUnicode: true }));
        notice = "Service removed permanently from database.";
      }
    }
  }

  const pageTitle = "Executive Services";
  const csrf = e(adminCsrfToken(ctx));

  const rows = list
    .map((srv) => {
      const inclusions = listOf(srv.inclusions)
        .slice(0, 2)
        .map(
          (inc) => `
                          <div style="font-size: 0.74rem; color: #4A4A4A; display: flex; align-items: center; gap: 4px;">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            <span>${e(s(inc))}</span>
                          </div>
                        `,
        )
        .join("");
      return `
                  <tr class="service-row" data-cat="${e(s(srv.category))}" data-search="${e(asciiLower(`${s(srv.name)} ${s(srv.slug)} ${s(srv.category)} ${s(srv.summary)}`))}">
                    <td>
                      <div class="tt-blog-row-title">${e(s(srv.name))}</div>
                      <div class="tt-blog-row-slug">/${e(s(srv.slug))}</div>
                      <div style="font-size: 0.76rem; color: #666; margin-top: 4px; line-height: 1.35;">${e(mbStrimwidth(s(srv.summary), 85, "..."))}</div>
                    </td>
                    <td>
                      <span class="tt-blog-cat-badge">${e(s(srv.category))}</span>
                    </td>
                    <td>
                      <strong style="color: #17191C; font-size: 0.95rem;">${e(s(srv.base_price))}</strong>
                      <div style="font-size: 0.72rem; color: #8C877E;">${e(s(srv.pricing_type))}</div>
                    </td>
                    <td>
                      <div style="display: flex; flex-direction: column; gap: 3px;">
                        ${inclusions}
                      </div>
                    </td>
                    <td>
                      <span class="tt-badge-published">${e(s(srv.status))}</span>
                    </td>
                    <td style="text-align: right;">
                      <div class="tt-action-group" style="justify-content: flex-end;">
                        <a href="../${e(s(srv.slug))}" target="_blank" rel="noopener noreferrer" class="tt-action-btn" title="View Public Landing Page">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
                        </a>
                        <button type="button" class="tt-action-btn" onclick='editService(${jsonEncodeHex(srv)})' title="Edit Service Details">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button type="button" class="tt-action-btn-danger" onclick="confirmDeleteService('${e(s(srv.id))}', '${e(s(srv.name))}')" title="Delete Service">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
    })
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

${alertBox(notice, noticeType)}
      <!-- Top Page Header Matching Vienna Day Trip Screenshot -->
      <div class="tt-page-header">
        <div>
          <h1 class="tt-page-title">Executive Chauffeur Services (${list.length} Lines)</h1>
          <p class="tt-page-subtitle">Manage executive service lines, pricing models, luxury inclusions, and public landing pages.</p>
        </div>
        <div class="tt-header-actions">
          <button type="button" class="tt-btn-gold" onclick="openNewServiceModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            <span>+ Create Service</span>
          </button>
          <a href="../services.html" target="_blank" rel="noopener noreferrer" class="tt-btn-dark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
            <span>View Public Services</span>
          </a>
        </div>
      </div>

      <!-- Filter and Search Bar Matching Vienna Day Trip Dark Container -->
      <div class="tt-filter-card-dark">
        <form class="tt-search-form" onsubmit="event.preventDefault(); filterServices();">
          <div class="tt-search-box-wrap">
            <svg class="tt-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C877E" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>
            <input type="text" id="serviceSearchInput" class="tt-search-input-dark" placeholder="Search by service name, category, or keyword..." oninput="filterServices()">
          </div>
          <button type="button" class="tt-btn-search-gold" onclick="filterServices()">Search</button>
        </form>

        <div class="tt-filter-status-row">
          <span class="tt-filter-status-label">CATEGORY:</span>
          <div class="tt-status-pills">
            <button type="button" class="tt-pill-btn active" data-cat="ALL" onclick="setServiceCat('ALL', this)">ALL</button>
            <button type="button" class="tt-pill-btn" data-cat="AIRPORT" onclick="setServiceCat('AIRPORT', this)">AIRPORT</button>
            <button type="button" class="tt-pill-btn" data-cat="INTERCITY" onclick="setServiceCat('INTERCITY', this)">INTERCITY</button>
            <button type="button" class="tt-pill-btn" data-cat="HOURLY" onclick="setServiceCat('HOURLY', this)">HOURLY</button>
            <button type="button" class="tt-pill-btn" data-cat="TOURS" onclick="setServiceCat('TOURS', this)">TOURS</button>
          </div>
        </div>
      </div>

      <!-- Outer Dark Frame Container for Table -->
      <div class="tt-table-outer-frame" style="margin-top: 1.5rem;">
        <div class="tt-table-card-inner">
          <div class="tt-table-responsive">
            <table class="tt-table" id="servicesTable">
              <thead>
                <tr>
                  <th style="width: 28%;">SERVICE NAME & SLUG</th>
                  <th style="width: 14%;">CATEGORY</th>
                  <th style="width: 16%;">PRICING</th>
                  <th style="width: 24%;">INCLUSIONS HIGHLIGHT</th>
                  <th style="width: 8%;">STATUS</th>
                  <th style="width: 10%; text-align: right;">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>
          </div>
        </div>
      </div>

    </div><!-- /.tt-content -->
  </main>
</div>

<!-- Edit / Add Modal -->
<div id="serviceModal" class="tt-modal-overlay" style="display: none;">
  <div class="tt-modal-card" style="max-width: 650px;">
    <div class="tt-modal-header">
      <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;" id="srvModalTitle">Edit Service</h3>
      <button type="button" class="tt-modal-close" onclick="document.getElementById('serviceModal').style.display='none'">&times;</button>
    </div>
    <form method="POST" class="tt-modal-body" style="padding: 1.5rem;">
      <input type="hidden" name="action" value="save_service">
      <input type="hidden" name="csrf" value="${csrf}">
      <input type="hidden" name="service_id" id="srvFormId">

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Service Name</label>
          <input type="text" name="name" id="srvFormName" class="tt-form-control" required placeholder="e.g. Vienna Airport Chauffeur Transfer">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Category</label>
          <select name="category" id="srvFormCat" class="tt-form-control">
            <option value="AIRPORT">AIRPORT</option>
            <option value="INTERCITY">INTERCITY</option>
            <option value="HOURLY">HOURLY</option>
            <option value="CORPORATE">CORPORATE</option>
            <option value="TOURS">TOURS</option>
            <option value="EVENTS">EVENTS</option>
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Landing Page Slug</label>
          <input type="text" name="slug" id="srvFormSlug" class="tt-form-control" placeholder="airport-transfer.html">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Starting Price</label>
          <input type="text" name="base_price" id="srvFormPrice" class="tt-form-control" placeholder="€65.00">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Pricing Type</label>
          <input type="text" name="pricing_type" id="srvFormPriceType" class="tt-form-control" placeholder="Fixed All-Inclusive">
        </div>
      </div>

      <div class="tt-form-group" style="margin-bottom: 12px;">
        <label class="tt-form-label">Service Summary</label>
        <textarea name="summary" id="srvFormSummary" class="tt-form-control" rows="3" placeholder="Brief service overview displayed on cards and search..."></textarea>
      </div>

      <div class="tt-form-group" style="margin-bottom: 1.25rem;">
        <label class="tt-form-label">Service Inclusions (One per line)</label>
        <textarea name="inclusions" id="srvFormInclusions" class="tt-form-control" rows="4" placeholder="Meet & Greet with Nameboard&#10;Live Flight Tracking&#10;Bottled Mineral Water"></textarea>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="tt-btn-dark" onclick="document.getElementById('serviceModal').style.display='none'">Cancel</button>
        <button type="submit" class="tt-btn-gold">Save Service</button>
      </div>
    </form>
  </div>
</div>

<!-- Hidden Delete Form -->
<form id="deleteServiceForm" method="POST" style="display: none;">
  <input type="hidden" name="action" value="delete_service">
  <input type="hidden" name="csrf" value="${csrf}">
  <input type="hidden" name="service_id" id="deleteSrvId">
</form>

<script>
let currentSrvCat = 'ALL';

function setServiceCat(cat, btn) {
  currentSrvCat = cat;
  document.querySelectorAll('.tt-status-pills .tt-pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  filterServices();
}

function filterServices() {
  const query = (document.getElementById('serviceSearchInput').value || '').trim().toLowerCase();
  const rows = document.querySelectorAll('.service-row');

  rows.forEach(r => {
    const cat = r.getAttribute('data-cat') || '';
    const text = r.getAttribute('data-search') || '';

    const matchCat = (currentSrvCat === 'ALL') || (cat === currentSrvCat);
    const matchSearch = (!query) || text.includes(query);

    r.style.display = (matchCat && matchSearch) ? '' : 'none';
  });
}

function openNewServiceModal() {
  document.getElementById('srvModalTitle').innerText = 'Add New Executive Service';
  document.getElementById('srvFormId').value = '';
  document.getElementById('srvFormName').value = '';
  document.getElementById('srvFormSlug').value = '';
  document.getElementById('srvFormCat').value = 'AIRPORT';
  document.getElementById('srvFormPrice').value = '€';
  document.getElementById('srvFormPriceType').value = 'Fixed All-Inclusive';
  document.getElementById('srvFormSummary').value = '';
  document.getElementById('srvFormInclusions').value = '';
  document.getElementById('serviceModal').style.display = 'flex';
}

function editService(srv) {
  document.getElementById('srvModalTitle').innerText = 'Edit ' + srv.name;
  document.getElementById('srvFormId').value = srv.id;
  document.getElementById('srvFormName').value = srv.name;
  document.getElementById('srvFormSlug').value = srv.slug;
  document.getElementById('srvFormCat').value = srv.category;
  document.getElementById('srvFormPrice').value = srv.base_price;
  document.getElementById('srvFormPriceType').value = srv.pricing_type;
  document.getElementById('srvFormSummary').value = srv.summary;
  document.getElementById('srvFormInclusions').value = (srv.inclusions || []).join('\\n');
  document.getElementById('serviceModal').style.display = 'flex';
}

function confirmDeleteService(id, name) {
  if (confirm('Permanently remove service "' + name + '"?')) {
    document.getElementById('deleteSrvId').value = id;
    document.getElementById('deleteServiceForm').submit();
  }
}
</script>

${ADMIN_FOOTER}`;

  return html(body);
}
