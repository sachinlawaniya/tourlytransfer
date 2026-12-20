// admin/fleet.php
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminDb, named } from "../db";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_DATA_DIR, ensureDir, readJsonFile, writeFileSafe } from "../paths";
import { asciiLower, e, htmlspecialchars, jsonEncode, phpEmpty, phpInt, phpTrim } from "../php";
import { ADMIN_FOOTER, alertBox, jsonEncodeHex, linesToList, phpSlugId, s } from "../catalog-helper";

type Vehicle = Record<string, unknown>;

const or = <T,>(value: unknown, fallback: T) => (phpEmpty(value) ? fallback : (value as T));

function listOf(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return Object.values(value);
  return [];
}

async function getFleetData(ctx: AdminContext, dataPath: string): Promise<Vehicle[]> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `fleet` ORDER BY `sort_order` ASC, `id` ASC");
      if (rows.length) {
        return rows.map((r) => {
          let features: unknown = [];
          if (!phpEmpty(r.features_json)) {
            try {
              features = JSON.parse(r.features_json);
            } catch {
              features = null;
            }
          }
          return {
            id: r.id,
            name: r.name,
            category: or(r.category, "SEDANS"),
            badge: or(r.badge, ""),
            passengers: phpInt(r.passengers ?? 3),
            luggage: phpInt(r.luggage ?? 2),
            image: or(r.image, "assets/s_class.jpg"),
            description: or(r.description, ""),
            features: features && typeof features === "object" ? listOf(features) : [],
            status: or(r.status, "ACTIVE"),
          };
        });
      }
    } catch (error) {
      console.error(`[Fleet] DB query error: ${(error as Error).message}`);
    }
  }

  if (fs.existsSync(dataPath)) {
    const data = readJsonFile<unknown>(dataPath);
    if (data && typeof data === "object") return listOf(data) as Vehicle[];
  }

  return [];
}

export default async function fleetPage(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "fleet"));
  if (guard) return guard;

  let notice = "";
  const noticeType = "success";
  const dataPath = path.join(ADMIN_DATA_DIR, "fleet.json");

  if (!fs.existsSync(ADMIN_DATA_DIR)) {
    try {
      ensureDir(ADMIN_DATA_DIR);
    } catch {
      // @mkdir
    }
  }

  let fleet = await getFleetData(ctx, dataPath);

  // Handle Save / Update
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "save_vehicle") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      let vId = phpTrim(str(ctx.post, "vehicle_id"));
      const name = phpTrim(str(ctx.post, "name"));
      const badge = phpTrim(str(ctx.post, "badge"));
      const cat = phpTrim(str(ctx.post, "category", "SEDANS"));
      const passengers = ctx.post.passengers === undefined ? 3 : phpInt(str(ctx.post, "passengers"));
      const luggage = ctx.post.luggage === undefined ? 2 : phpInt(str(ctx.post, "luggage"));
      const image = phpTrim(str(ctx.post, "image", "assets/s_class.jpg"));
      const desc = phpTrim(str(ctx.post, "description"));
      const status = phpTrim(str(ctx.post, "status", "ACTIVE"));
      const featuresStr = phpTrim(str(ctx.post, "features"));
      const features = linesToList(featuresStr, (v) => phpTrim(v));

      if (phpEmpty(vId)) {
        vId = asciiLower(phpSlugId(name));
      }

      // 1. Save to Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute(
            `
                    INSERT INTO \`fleet\` (\`id\`, \`name\`, \`category\`, \`badge\`, \`passengers\`, \`luggage\`, \`image\`, \`description\`, \`features_json\`, \`status\`, \`updated_at\`)
                    VALUES (:id, :name, :cat, :badge, :pax, :luggage, :img, :desc, :feats, :status, NOW())
                    ON DUPLICATE KEY UPDATE
                      \`name\` = VALUES(\`name\`),
                      \`category\` = VALUES(\`category\`),
                      \`badge\` = VALUES(\`badge\`),
                      \`passengers\` = VALUES(\`passengers\`),
                      \`luggage\` = VALUES(\`luggage\`),
                      \`image\` = VALUES(\`image\`),
                      \`description\` = VALUES(\`description\`),
                      \`features_json\` = VALUES(\`features_json\`),
                      \`status\` = VALUES(\`status\`),
                      \`updated_at\` = NOW()
                `,
            named({
              ":id": vId,
              ":name": name,
              ":cat": cat,
              ":badge": badge,
              ":pax": passengers,
              ":luggage": luggage,
              ":img": image,
              ":desc": desc,
              ":feats": jsonEncode(features, { unescapedUnicode: true }),
              ":status": status,
            }),
          );
        } catch (error) {
          console.error(`[Fleet] DB save error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      const existingIndex = fleet.findIndex((v) => v.id === vId);

      const vehicleRecord: Vehicle = {
        id: vId,
        name,
        category: cat,
        badge,
        passengers,
        luggage,
        image,
        description: desc,
        features,
        status,
      };

      if (existingIndex >= 0) {
        fleet[existingIndex] = vehicleRecord;
        notice = `Vehicle "${htmlspecialchars(name)}" updated successfully in database.`;
      } else {
        fleet.push(vehicleRecord);
        notice = `Vehicle "${htmlspecialchars(name)}" created successfully in database.`;
      }

      writeFileSafe(dataPath, jsonEncode(fleet, { pretty: true, unescapedUnicode: true }));
    }
  }

  // Handle Delete
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "delete_vehicle") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const delId = ctx.post.vehicle_id ?? "";

      // 1. Delete from Hostinger MariaDB
      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute("DELETE FROM `fleet` WHERE `id` = :id", named({ ":id": delId }));
        } catch (error) {
          console.error(`[Fleet] DB delete error: ${(error as Error).message}`);
        }
      }

      // 2. Sync local JSON cache
      const filtered = fleet.filter((v) => v.id !== delId);
      if (filtered.length !== fleet.length) {
        fleet = filtered;
        writeFileSafe(dataPath, jsonEncode(fleet, { pretty: true, unescapedUnicode: true }));
        notice = "Vehicle removed permanently from fleet database.";
      }
    }
  }

  const pageTitle = "Luxury Fleet Management";
  const csrf = e(adminCsrfToken(ctx));

  const cards = fleet
    .map((v) => {
      const features = listOf(v.features);
      const amenities = features
        .slice(0, 3)
        .map(
          (feat) => `
                        <span style="font-size: 0.7rem; background: #FFFFFF; border: 1px solid #E6D8C3; border-radius: 4px; padding: 2px 6px; color: #17191C;">
                          ${e(s(feat))}
                        </span>
                      `,
        )
        .join("");
      const more = features.length > 3 ? `
                        <span style="font-size: 0.7rem; color: #8C877E; padding: 2px 4px;">+${features.length - 3} more</span>
                      ` : "";
      return `
              <div class="vehicle-card" data-cat="${e(s(v.category))}" data-search="${e(asciiLower(`${s(v.name)} ${s(v.badge)} ${s(v.category)}`))}" style="background: #FAF8F4; border: 1px solid #E6D8C3; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column;">
                <div style="height: 200px; background: #111820; position: relative; overflow: hidden;">
                  <img src="../${e(s(v.image))}" alt="${e(s(v.name))}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='../assets/s_class.jpg'">
                  <div style="position: absolute; top: 10px; left: 10px; background: rgba(17, 24, 32, 0.85); color: #C69C50; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.5px; padding: 3px 8px; border-radius: 4px; border: 1px solid #C69C50;">
                    ${e(s(v.badge))}
                  </div>
                  <div style="position: absolute; top: 10px; right: 10px; background: #10B981; color: #FFFFFF; font-size: 0.68rem; font-weight: 700; padding: 2px 7px; border-radius: 4px;">
                    ${e(s(v.status))}
                  </div>
                </div>

                <div style="padding: 1.25rem; flex: 1; display: flex; flex-direction: column;">
                  <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.4rem; margin: 0 0 0.5rem; color: #17191C;">${e(s(v.name))}</h3>
                  
                  <div style="display: flex; gap: 1rem; margin-bottom: 0.85rem; font-size: 0.82rem; color: #666;">
                    <div style="display: flex; align-items: center; gap: 4px;">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C69C50" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                      <strong>${e(s(v.passengers))} Guests</strong>
                    </div>
                    <div style="display: flex; align-items: center; gap: 4px;">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C69C50" stroke-width="2"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                      <strong>${e(s(v.luggage))} Bags</strong>
                    </div>
                  </div>

                  <p style="font-size: 0.82rem; color: #4A4A4A; line-height: 1.45; margin: 0 0 1rem; flex: 1;">${e(s(v.description))}</p>

                  <div style="margin-bottom: 1rem;">
                    <div style="font-size: 0.72rem; font-weight: 700; color: #8C877E; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">Key Amenities</div>
                    <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                      ${amenities}${more}
                    </div>
                  </div>

                  <div style="display: flex; justify-content: flex-end; gap: 8px; border-top: 1px solid #E6D8C3; padding-top: 0.85rem;">
                    <button type="button" class="tt-action-btn" onclick='editVehicle(${jsonEncodeHex(v)})' title="Edit Vehicle Specifications">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      <span style="margin-left: 4px; font-size: 0.75rem;">Edit</span>
                    </button>
                    <button type="button" class="tt-action-btn-danger" onclick="confirmDeleteVehicle('${e(s(v.id))}', '${e(s(v.name))}')" title="Delete Vehicle">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                    </button>
                  </div>
                </div>
              </div>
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
          <h1 class="tt-page-title">Luxury Fleet & Vehicle Specifications (${fleet.length} Vehicles)</h1>
          <p class="tt-page-subtitle">Configure Mercedes-Benz fleet tiers, guest capacities, onboard amenities, and luxury visuals.</p>
        </div>
        <div class="tt-header-actions">
          <button type="button" class="tt-btn-gold" onclick="openNewVehicleModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            <span>+ Add Vehicle</span>
          </button>
          <a href="../fleet.html" target="_blank" rel="noopener noreferrer" class="tt-btn-dark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
            <span>View Public Fleet</span>
          </a>
        </div>
      </div>

      <!-- Filter and Search Bar -->
      <div class="tt-filter-card-dark">
        <form class="tt-search-form" onsubmit="event.preventDefault(); filterFleet();">
          <div class="tt-search-box-wrap">
            <svg class="tt-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C877E" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>
            <input type="text" id="fleetSearchInput" class="tt-search-input-dark" placeholder="Search by model name or category..." oninput="filterFleet()">
          </div>
          <button type="button" class="tt-btn-search-gold" onclick="filterFleet()">Search</button>
        </form>

        <div class="tt-filter-status-row">
          <span class="tt-filter-status-label">CATEGORY:</span>
          <div class="tt-status-pills">
            <button type="button" class="tt-pill-btn active" data-cat="ALL" onclick="setFleetCat('ALL', this)">ALL</button>
            <button type="button" class="tt-pill-btn" data-cat="SEDANS" onclick="setFleetCat('SEDANS', this)">SEDANS</button>
            <button type="button" class="tt-pill-btn" data-cat="VANS" onclick="setFleetCat('VANS', this)">VANS</button>
            <button type="button" class="tt-pill-btn" data-cat="MINIBUSES" onclick="setFleetCat('MINIBUSES', this)">MINIBUSES</button>
          </div>
        </div>
      </div>

      <!-- Outer Dark Frame Container for Vehicles Grid -->
      <div class="tt-table-outer-frame" style="margin-top: 1.5rem;">
        <div style="padding: 1.5rem; background: #FFFFFF; border-radius: 9px;">
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 1.5rem;" id="fleetGrid">
            ${cards}
          </div>
        </div>
      </div>

    </div><!-- /.tt-content -->
  </main>
</div>

<!-- Edit / Add Modal -->
<div id="vehicleModal" class="tt-modal-overlay" style="display: none;">
  <div class="tt-modal-card" style="max-width: 650px;">
    <div class="tt-modal-header">
      <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;" id="vehicleModalTitle">Edit Vehicle</h3>
      <button type="button" class="tt-modal-close" onclick="document.getElementById('vehicleModal').style.display='none'">&times;</button>
    </div>
    <form method="POST" class="tt-modal-body" style="padding: 1.5rem;">
      <input type="hidden" name="action" value="save_vehicle">
      <input type="hidden" name="csrf" value="${csrf}">
      <input type="hidden" name="vehicle_id" id="vFormId">

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Vehicle Name</label>
          <input type="text" name="name" id="vFormName" class="tt-form-control" required placeholder="e.g. Mercedes-Benz S-Class">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Category</label>
          <select name="category" id="vFormCat" class="tt-form-control">
            <option value="SEDANS">SEDANS</option>
            <option value="VANS">VANS</option>
            <option value="MINIBUSES">MINIBUSES</option>
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Badge / Subtitle</label>
          <input type="text" name="badge" id="vFormBadge" class="tt-form-control" placeholder="e.g. First Class VIP Sedan">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Status</label>
          <select name="status" id="vFormStatus" class="tt-form-control">
            <option value="ACTIVE">ACTIVE</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
            <option value="DRAFT">DRAFT</option>
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr 2fr; gap: 12px; margin-bottom: 12px;">
        <div class="tt-form-group">
          <label class="tt-form-label">Max Passengers</label>
          <input type="number" name="passengers" id="vFormPax" class="tt-form-control" min="1" max="50">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Max Bags</label>
          <input type="number" name="luggage" id="vFormLuggage" class="tt-form-control" min="0" max="50">
        </div>
        <div class="tt-form-group">
          <label class="tt-form-label">Image Asset Path</label>
          <input type="text" name="image" id="vFormImage" class="tt-form-control" placeholder="assets/s_class.jpg">
        </div>
      </div>

      <div class="tt-form-group" style="margin-bottom: 12px;">
        <label class="tt-form-label">Description</label>
        <textarea name="description" id="vFormDesc" class="tt-form-control" rows="3" placeholder="Luxury specifications and guest experience details..."></textarea>
      </div>

      <div class="tt-form-group" style="margin-bottom: 1.25rem;">
        <label class="tt-form-label">Features & Amenities (One per line)</label>
        <textarea name="features" id="vFormFeatures" class="tt-form-control" rows="4" placeholder="AIRMATIC Air Suspension&#10;Burmester® 3D Sound&#10;High-Speed Wi-Fi"></textarea>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="tt-btn-dark" onclick="document.getElementById('vehicleModal').style.display='none'">Cancel</button>
        <button type="submit" class="tt-btn-gold">Save Vehicle</button>
      </div>
    </form>
  </div>
</div>

<!-- Hidden Delete Form -->
<form id="deleteVehicleForm" method="POST" style="display: none;">
  <input type="hidden" name="action" value="delete_vehicle">
  <input type="hidden" name="csrf" value="${csrf}">
  <input type="hidden" name="vehicle_id" id="deleteVId">
</form>

<script>
let currentFleetCat = 'ALL';

function setFleetCat(cat, btn) {
  currentFleetCat = cat;
  document.querySelectorAll('.tt-status-pills .tt-pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  filterFleet();
}

function filterFleet() {
  const query = (document.getElementById('fleetSearchInput').value || '').trim().toLowerCase();
  const cards = document.querySelectorAll('.vehicle-card');

  cards.forEach(card => {
    const cat = card.getAttribute('data-cat') || '';
    const text = card.getAttribute('data-search') || '';

    const matchCat = (currentFleetCat === 'ALL') || (cat === currentFleetCat);
    const matchSearch = (!query) || text.includes(query);

    card.style.display = (matchCat && matchSearch) ? 'flex' : 'none';
  });
}

function openNewVehicleModal() {
  document.getElementById('vehicleModalTitle').innerText = 'Add New Fleet Vehicle';
  document.getElementById('vFormId').value = '';
  document.getElementById('vFormName').value = '';
  document.getElementById('vFormBadge').value = '';
  document.getElementById('vFormCat').value = 'SEDANS';
  document.getElementById('vFormStatus').value = 'ACTIVE';
  document.getElementById('vFormPax').value = '3';
  document.getElementById('vFormLuggage').value = '2';
  document.getElementById('vFormImage').value = 'assets/s_class.jpg';
  document.getElementById('vFormDesc').value = '';
  document.getElementById('vFormFeatures').value = '';
  document.getElementById('vehicleModal').style.display = 'flex';
}

function editVehicle(v) {
  document.getElementById('vehicleModalTitle').innerText = 'Edit ' + v.name;
  document.getElementById('vFormId').value = v.id;
  document.getElementById('vFormName').value = v.name;
  document.getElementById('vFormBadge').value = v.badge || '';
  document.getElementById('vFormCat').value = v.category;
  document.getElementById('vFormStatus').value = v.status;
  document.getElementById('vFormPax').value = v.passengers;
  document.getElementById('vFormLuggage').value = v.luggage;
  document.getElementById('vFormImage').value = v.image;
  document.getElementById('vFormDesc').value = v.description;
  document.getElementById('vFormFeatures').value = (v.features || []).join('\\n');
  document.getElementById('vehicleModal').style.display = 'flex';
}

function confirmDeleteVehicle(id, name) {
  if (confirm('Permanently remove vehicle "' + name + '" from fleet list?')) {
    document.getElementById('deleteVId').value = id;
    document.getElementById('deleteVehicleForm').submit();
  }
}
</script>

${ADMIN_FOOTER}`;

  return html(body);
}
