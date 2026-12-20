// admin/enquiries.php
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminDb, named } from "../db";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_DATA_DIR, ensureDir, readJsonFile, writeFileSafe } from "../paths";
import { asciiLower, e, jsonEncode, numberFormat, phpDate, phpEmpty, phpFloat, phpStrtotime, urlencode } from "../php";
import { ADMIN_FOOTER, jsonEncodeHex, s } from "../catalog-helper";

type Enquiry = Record<string, unknown>;

async function getAllEnquiries(ctx: AdminContext, dataPath: string): Promise<Enquiry[]> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `enquiries` ORDER BY `created_at` DESC");
      if (rows.length) return rows as Enquiry[];
    } catch (error) {
      console.error(`[Enquiries] DB query error: ${(error as Error).message}`);
    }
  }

  if (fs.existsSync(dataPath)) {
    const data = readJsonFile<unknown>(dataPath);
    if (data && typeof data === "object") return (Array.isArray(data) ? data : Object.values(data)) as Enquiry[];
  }

  return [];
}

function badgeStyle(status: unknown): string {
  if (status === "CONFIRMED") return "background: rgba(16, 185, 129, 0.1); color: #059669; border: 1px solid rgba(16, 185, 129, 0.3);";
  if (status === "NEW") return "background: rgba(59, 130, 246, 0.1); color: #2563EB; border: 1px solid rgba(59, 130, 246, 0.3);";
  if (status === "IN_REVIEW") return "background: rgba(245, 158, 11, 0.1); color: #D97706; border: 1px solid rgba(245, 158, 11, 0.3);";
  return "background: rgba(198, 156, 80, 0.12); color: #8E6B20; border: 1px solid rgba(198, 156, 80, 0.35);";
}

export default async function enquiries(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "enquiries"));
  if (guard) return guard;

  let notice = "";
  const noticeType: string = "success";
  const dataPath = path.join(ADMIN_DATA_DIR, "enquiries.json");

  if (!fs.existsSync(ADMIN_DATA_DIR)) {
    try {
      ensureDir(ADMIN_DATA_DIR);
    } catch {
      // @mkdir
    }
  }

  let items = await getAllEnquiries(ctx, dataPath);

  // Handle Status Update
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "update_status") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const id = str(ctx.post, "enquiry_id");
      const newStatus = str(ctx.post, "status", "NEW");
      const newNotes = str(ctx.post, "notes");

      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute(
            "UPDATE `enquiries` SET `status` = :st, `notes` = :n, `updated_at` = NOW() WHERE `id` = :id",
            named({ ":st": newStatus, ":n": newNotes, ":id": id }),
          );
        } catch (error) {
          console.error(`[Enquiries] DB update error: ${(error as Error).message}`);
        }
      }

      let found = false;
      for (const item of items) {
        if (item.id === id) {
          item.status = newStatus;
          if (newNotes !== "") item.notes = newNotes;
          found = true;
          break;
        }
      }

      if (found) {
        writeFileSafe(dataPath, jsonEncode(items, { pretty: true, unescapedUnicode: true }));
        notice = "Enquiry status updated successfully in database.";
      } else {
        notice = "Enquiry updated.";
      }
    }
  }

  // Handle Delete
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "delete") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const id = str(ctx.post, "enquiry_id");

      const pdo = await adminDb(ctx);
      if (pdo) {
        try {
          await pdo.execute("DELETE FROM `enquiries` WHERE `id` = :id", named({ ":id": id }));
        } catch (error) {
          console.error(`[Enquiries] DB delete error: ${(error as Error).message}`);
        }
      }

      items = items.filter((item) => item.id !== id);
      writeFileSafe(dataPath, jsonEncode(items, { pretty: true, unescapedUnicode: true }));
      notice = "Enquiry record deleted permanently from database.";
    }
  }

  const pageTitle = "Customer Enquiries & Custom Tours";
  const csrf = e(adminCsrfToken(ctx));

  const rows = phpEmpty(items)
    ? `
                  <tr>
                    <td colspan="6" style="text-align: center; padding: 3rem 1rem; color: #707070;">
                      No inquiries currently recorded.
                    </td>
                  </tr>
`
    : items
        .map((enq) => {
          const created = phpStrtotime(enq.created_at);
          const search = asciiLower(`${s(enq.reference)} ${s(enq.name)} ${s(enq.email)} ${s(enq.route)} ${s(enq.service)}`);
          return `                    <tr class="enquiry-row" data-status="${e(enq.status)}" data-search="${e(search)}">
                      <td>
                        <strong style="color: #17191C; font-family: monospace; font-size: 0.88rem;">${e(enq.reference)}</strong>
                        <div style="font-size: 0.72rem; color: #8C877E;">${phpDate("M d, Y H:i", created ?? 0)}</div>
                      </td>
                      <td>
                        <strong style="color: #17191C;">${e(enq.name)}</strong>
                        <div style="font-size: 0.78rem; color: #8C877E;">${e(enq.email)}</div>
                        <div style="font-size: 0.75rem; color: #8C877E;">${e(enq.phone)}</div>
                      </td>
                      <td>
                        <div style="font-weight: 600; color: #17191C; font-size: 0.85rem;">${e(enq.service)}</div>
                        <div style="font-size: 0.78rem; color: #666; margin-top: 2px;">${e(enq.route)}</div>
                        <div style="font-size: 0.72rem; color: #C69C50; font-weight: 600;">${e(enq.vehicle)}</div>
                      </td>
                      <td>
                        <div style="font-weight: 600; color: #17191C;">${e(enq.date)}</div>
                        <div style="font-size: 0.75rem; color: #8C877E;">${e(enq.time)} • ${e(enq.pax)} Guests</div>
                        ${!phpEmpty(enq.quote_amount) ? `                          <div style="font-size: 0.78rem; font-weight: 700; color: #10B981; margin-top: 2px;">€${numberFormat(phpFloat(enq.quote_amount), 2)}</div>\n` : ""}                      </td>
                      <td>
                        <span style="display: inline-block; padding: 3px 8px; border-radius: 9999px; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.5px; ${badgeStyle(enq.status)}">
                          ${e(enq.status)}
                        </span>
                      </td>
                      <td style="text-align: right;">
                        <div class="tt-action-group" style="justify-content: flex-end;">
                          <button type="button" class="tt-action-btn" onclick='viewDetails(${jsonEncodeHex(enq)})' title="View / Update Notes">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                          </button>
                          <a href="mailto:${e(enq.email)}?subject=${urlencode(`TourlyTransfer Quote / Ref ${s(enq.reference)}`)}" class="tt-action-btn" title="Reply via Email">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                          </a>
                          <button type="button" class="tt-action-btn-danger" onclick="confirmDeleteEnq('${e(enq.id)}', '${e(enq.reference)}')" title="Delete Inquiry">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
`;
        })
        .join("");

  const noticeHtml = notice
    ? `
        <div class="tt-alert tt-alert-${noticeType === "err" ? "danger" : "success"}">
          <div class="tt-alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div>${e(notice)}</div>
        </div>
`
    : "";

  return html(`${adminHead(pageTitle)}<body>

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
          <h1 class="tt-page-title">Customer Enquiries & Custom Tour Requests (${items.length})</h1>
          <p class="tt-page-subtitle">Track incoming bespoke itinerary inquiries, review quotes, and manage high-touch customer communications.</p>
        </div>
        <div class="tt-header-actions">
          <button type="button" class="tt-btn-gold" onclick="alert('Exporting inquiries to CSV...');">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
            <span>Export CSV</span>
          </button>
          <a href="enquiries.php" class="tt-btn-dark">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            <span>Refresh</span>
          </a>
        </div>
      </div>

      <!-- Filter & Search Bar Matching Vienna Day Trip Dark Container -->
      <div class="tt-filter-card-dark">
        <form class="tt-search-form" onsubmit="event.preventDefault(); filterEnquiries();">
          <div class="tt-search-box-wrap">
            <svg class="tt-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C877E" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>
            <input type="text" id="enqSearchInput" class="tt-search-input-dark" placeholder="Search by customer name, email, route, or reference..." oninput="filterEnquiries()">
          </div>
          <button type="button" class="tt-btn-search-gold" onclick="filterEnquiries()">Search</button>
        </form>

        <div class="tt-filter-status-row">
          <span class="tt-filter-status-label">STATUS:</span>
          <div class="tt-status-pills">
            <button type="button" class="tt-pill-btn active" data-status="ALL" onclick="setEnqStatus('ALL', this)">ALL</button>
            <button type="button" class="tt-pill-btn" data-status="NEW" onclick="setEnqStatus('NEW', this)">NEW</button>
            <button type="button" class="tt-pill-btn" data-status="IN_REVIEW" onclick="setEnqStatus('IN_REVIEW', this)">IN REVIEW</button>
            <button type="button" class="tt-pill-btn" data-status="QUOTED" onclick="setEnqStatus('QUOTED', this)">QUOTED</button>
            <button type="button" class="tt-pill-btn" data-status="CONFIRMED" onclick="setEnqStatus('CONFIRMED', this)">CONFIRMED</button>
          </div>
        </div>
      </div>

      <!-- Outer Dark Frame Container for Table -->
      <div class="tt-table-outer-frame" style="margin-top: 1.5rem;">
        <div class="tt-table-card-inner">
          <div class="tt-table-responsive">
            <table class="tt-table" id="enquiriesTable">
              <thead>
                <tr>
                  <th style="width: 14%;">REFERENCE</th>
                  <th style="width: 24%;">CUSTOMER & CONTACT</th>
                  <th style="width: 26%;">TRIP / SERVICE</th>
                  <th style="width: 14%;">DATE & PAX</th>
                  <th style="width: 10%;">STATUS</th>
                  <th style="width: 12%; text-align: right;">ACTIONS</th>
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

<!-- Details & Status Modal -->
<div id="enqModal" class="tt-modal-overlay" style="display: none;">
  <div class="tt-modal-card" style="max-width: 600px;">
    <div class="tt-modal-header">
      <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;" id="modalRefTitle">Enquiry Details</h3>
      <button type="button" class="tt-modal-close" onclick="document.getElementById('enqModal').style.display='none'">&times;</button>
    </div>
    <form method="POST" class="tt-modal-body" style="padding: 1.5rem;">
      <input type="hidden" name="action" value="update_status">
      <input type="hidden" name="csrf" value="${csrf}">
      <input type="hidden" name="enquiry_id" id="modalEnquiryId">

      <div style="background: #FAF8F4; padding: 1rem; border-radius: 6px; border: 1px solid #E6D8C3; margin-bottom: 1rem; font-size: 0.85rem;">
        <div style="margin-bottom: 4px;"><strong>Customer:</strong> <span id="modalCustomer"></span></div>
        <div style="margin-bottom: 4px;"><strong>Email:</strong> <span id="modalEmail"></span></div>
        <div style="margin-bottom: 4px;"><strong>Phone:</strong> <span id="modalPhone"></span></div>
        <div style="margin-bottom: 4px;"><strong>Route:</strong> <span id="modalRoute"></span></div>
        <div><strong>Vehicle:</strong> <span id="modalVehicle"></span></div>
      </div>

      <div class="tt-form-group" style="margin-bottom: 1rem;">
        <label class="tt-form-label">Update Enquiry Status</label>
        <select name="status" id="modalStatusSelect" class="tt-form-control">
          <option value="NEW">NEW</option>
          <option value="IN_REVIEW">IN_REVIEW</option>
          <option value="QUOTED">QUOTED</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>

      <div class="tt-form-group" style="margin-bottom: 1.25rem;">
        <label class="tt-form-label">Internal Concierge Notes & Requirements</label>
        <textarea name="notes" id="modalNotesTextarea" class="tt-form-control" rows="4" placeholder="Enter notes or customer special requests..."></textarea>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center;">
        <a id="modalWhatsAppBtn" href="#" target="_blank" rel="noopener noreferrer" class="tt-btn-dark" style="font-size: 0.8rem; background: #25D366; color: #FFFFFF; border-color: #25D366;">
          WhatsApp Chat
        </a>
        <div style="display: flex; gap: 8px;">
          <button type="button" class="tt-btn-dark" onclick="document.getElementById('enqModal').style.display='none'">Cancel</button>
          <button type="submit" class="tt-btn-gold">Save Changes</button>
        </div>
      </div>
    </form>
  </div>
</div>

<!-- Hidden Delete Form -->
<form id="deleteEnqForm" method="POST" style="display: none;">
  <input type="hidden" name="action" value="delete">
  <input type="hidden" name="csrf" value="${csrf}">
  <input type="hidden" name="enquiry_id" id="deleteEnqId">
</form>

<script>
let currentEnqStatus = 'ALL';

function setEnqStatus(st, btn) {
  currentEnqStatus = st;
  document.querySelectorAll('.tt-status-pills .tt-pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  filterEnquiries();
}

function filterEnquiries() {
  const query = (document.getElementById('enqSearchInput').value || '').trim().toLowerCase();
  const rows = document.querySelectorAll('.enquiry-row');

  rows.forEach(r => {
    const st = r.getAttribute('data-status') || '';
    const text = r.getAttribute('data-search') || '';

    const matchStatus = (currentEnqStatus === 'ALL') || (st === currentEnqStatus);
    const matchSearch = (!query) || text.includes(query);

    r.style.display = (matchStatus && matchSearch) ? '' : 'none';
  });
}

function viewDetails(enq) {
  document.getElementById('modalEnquiryId').value = enq.id;
  document.getElementById('modalRefTitle').innerText = 'Enquiry ' + enq.reference;
  document.getElementById('modalCustomer').innerText = enq.name;
  document.getElementById('modalEmail').innerText = enq.email;
  document.getElementById('modalPhone').innerText = enq.phone;
  document.getElementById('modalRoute').innerText = enq.route;
  document.getElementById('modalVehicle').innerText = enq.vehicle;
  document.getElementById('modalStatusSelect').value = enq.status;
  document.getElementById('modalNotesTextarea').value = enq.notes || '';

  const cleanPhone = (enq.phone || '').replace(/[^0-9]/g, '');
  const wa = document.getElementById('modalWhatsAppBtn');
  if (cleanPhone) {
    wa.href = 'https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent('Hello ' + enq.name + ', this is TourlyTransfer Concierge regarding your inquiry ' + enq.reference);
    wa.style.display = 'inline-flex';
  } else {
    wa.style.display = 'none';
  }

  document.getElementById('enqModal').style.display = 'flex';
}

function confirmDeleteEnq(id, ref) {
  if (confirm('Are you sure you want to delete inquiry ' + ref + '?')) {
    document.getElementById('deleteEnqId').value = id;
    document.getElementById('deleteEnqForm').submit();
  }
}
</script>

${ADMIN_FOOTER}`);
}
