// admin/media.php
import fs from "node:fs";
import path from "node:path";
import { html, str, type AdminContext, type UploadedFile } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_BACKUP_DIR, sitePath } from "../paths";
import { asciiLower, e, htmlspecialchars, numberFormat, phpDate, phpEmpty, phpTrim, time } from "../php";

const ALLOWED_EXTS = ["jpg", "jpeg", "png", "webp", "svg", "gif", "avif"];

/** basename() as on the Linux host: trailing slashes dropped, text after the last "/". */
function phpBasename(value: string): string {
  const trimmed = value.replace(/\/+$/, "");
  return trimmed.slice(trimmed.lastIndexOf("/") + 1);
}

/** pathinfo($name, PATHINFO_EXTENSION) / PATHINFO_FILENAME */
function pathinfo(name: string): { extension: string; filename: string } {
  const base = phpBasename(name);
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? { extension: base.slice(dot + 1), filename: base.slice(0, dot) } : { extension: "", filename: base };
}

type MediaItem = { name: string; url: string; rel_url: string; size: number; ext: string; mtime: number; category: string };

export default async function media(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "media"));
  if (guard) return guard;

  let notice = "";
  let noticeType = "success";
  const assetsCandidate = sitePath("assets");
  const assetsDir: string | null = fs.existsSync(assetsCandidate) ? fs.realpathSync(assetsCandidate) : null;

  // Handle File Upload
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "upload") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const raw = ctx.files.media_file;
      const file = raw && "data" in raw && Buffer.isBuffer(raw.data) ? (raw as UploadedFile) : null;
      if (file && !phpEmpty(file.name)) {
        const info = pathinfo(file.name);
        const ext = asciiLower(info.extension);

        if (!ALLOWED_EXTS.includes(ext)) {
          notice = "Unsupported file extension. Allowed formats: JPG, PNG, WEBP, SVG, AVIF.";
          noticeType = "err";
        } else if (file.error !== 0) {
          notice = "Upload failed with error code " + file.error;
          noticeType = "err";
        } else if (file.size > 15 * 1024 * 1024) {
          notice = "File exceeds maximum allowed upload size (15MB).";
          noticeType = "err";
        } else {
          let safeBase = asciiLower(info.filename).replace(/[^a-z0-9_-]/g, "-");
          safeBase = phpTrim(safeBase, "-").replace(/-+/g, "-");
          if (!safeBase || safeBase === "0") safeBase = "media-asset-" + time();
          let targetName = safeBase + "." + ext;
          let targetPath = path.join(assetsDir ?? "", targetName);

          // If file exists, append timestamp
          if (assetsDir && fs.existsSync(targetPath)) {
            targetName = safeBase + "-" + time() + "." + ext;
            targetPath = path.join(assetsDir, targetName);
          }

          let moved = false;
          if (assetsDir) {
            try {
              fs.writeFileSync(targetPath, file.data);
              moved = true;
            } catch {
              moved = false;
            }
          }
          if (moved) {
            notice = 'Asset "' + htmlspecialchars(targetName) + '" uploaded successfully to assets repository.';
            noticeType = "success";
          } else {
            notice = "Failed moving uploaded file to assets folder. Check folder permissions.";
            noticeType = "err";
          }
        }
      } else {
        notice = "Please choose a valid file to upload.";
        noticeType = "err";
      }
    } else {
      notice = "CSRF verification failed.";
      noticeType = "err";
    }
  }

  // Handle File Delete
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "delete") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const fileToDelete = phpBasename(str(ctx.post, "filename"));
      const targetPath = path.join(assetsDir ?? "", fileToDelete);
      if (fileToDelete && fileToDelete !== "0" && assetsDir && fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
        // Backup before delete into admin/backups/media/
        const backupDir = path.join(ADMIN_BACKUP_DIR, "media");
        try {
          fs.mkdirSync(backupDir, { recursive: true });
        } catch {
          // @mkdir
        }
        try {
          fs.copyFileSync(targetPath, path.join(backupDir, time() + "-" + fileToDelete));
        } catch {
          // @copy
        }

        let deleted = false;
        try {
          fs.unlinkSync(targetPath);
          deleted = true;
        } catch {
          deleted = false;
        }
        if (deleted) {
          notice = 'Asset "' + htmlspecialchars(fileToDelete) + '" was safely deleted (backup preserved in admin/backups/).';
          noticeType = "success";
        } else {
          notice = "Could not delete file from server.";
          noticeType = "err";
        }
      } else {
        notice = "File does not exist or invalid name.";
        noticeType = "err";
      }
    }
  }

  // Scan Assets Directory
  const mediaItems: MediaItem[] = [];
  if (assetsDir && fs.statSync(assetsDir).isDirectory()) {
    const files = fs.readdirSync(assetsDir).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
    for (const f of files) {
      const fullPath = path.join(assetsDir, f);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) continue;
      const ext = asciiLower(pathinfo(f).extension);
      if (!ALLOWED_EXTS.includes(ext)) continue;

      // Auto category detection
      let cat = "general";
      const lowerName = asciiLower(f);
      if (/(class|s_class|e_class|v_class|eqs|sprinter|fleet|vehicle|car)/.test(lowerName)) {
        cat = "fleet";
      } else if (/(hallstatt|salzburg|budapest|bratislava|wachau|melk|prague|graz|semmering|trip|tour|card)/.test(lowerName)) {
        cat = "daytrips";
      } else if (/(logo|favicon|badge|wko|partner|icon|brand)/.test(lowerName)) {
        cat = "brand";
      } else if (/(blog|guide|airport|taxi|uber|transfer|chauffeur)/.test(lowerName)) {
        cat = "blogs";
      }

      mediaItems.push({
        name: f,
        url: "../assets/" + f,
        rel_url: "assets/" + f,
        size: stat.size,
        ext: ext.toUpperCase(),
        mtime: Math.floor(stat.mtimeMs / 1000),
        category: cat,
      });
    }

    // Sort latest modified first
    mediaItems.sort((a, b) => b.mtime - a.mtime);
  }

  const pageTitle = "Digital Media Asset Manager";
  const csrf = e(adminCsrfToken(ctx));

  const noticeHtml = notice
    ? `        <div class="tt-alert tt-alert-${noticeType === "err" ? "danger" : "success"}">
          <div class="tt-alert-icon">
${noticeType === "err"
  ? `              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
`
  : `              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
`}          </div>
          <div>${e(notice)}</div>
        </div>
`
    : "";

  const grid = mediaItems.length === 0
    ? `              <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem;">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#C69C50" stroke-width="1.5" style="margin-bottom: 1rem;"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.3rem; color: #17191C;">No media assets found</h3>
                <p style="color: #707070; font-size: 0.88rem;">Click '+ Upload Image' above to upload luxury fleet photos and editorial media.</p>
              </div>
`
    : mediaItems
        .map(
          (item) => `                <div class="tt-media-card" data-filename="${e(asciiLower(item.name))}" data-cat="${e(item.category)}">
                  <div class="tt-media-thumb-frame">
                    <img src="${e(item.url)}" alt="${e(item.name)}" loading="lazy" onerror="this.src='../assets/favicon.svg'">
                    <span style="position: absolute; top: 6px; right: 6px; background: rgba(17, 24, 32, 0.75); color: #FAF8F4; font-size: 0.65rem; padding: 2px 6px; border-radius: 4px; font-weight: 600; letter-spacing: 0.5px;">
                      ${e(item.ext)}
                    </span>
                  </div>
                  <div class="tt-media-info">
                    <div class="tt-media-filename" title="${e(item.name)}">
                      ${e(item.name)}
                    </div>
                    <div class="tt-media-meta">
                      <span>${numberFormat(item.size / 1024, 0)} KB</span>
                      <span>•</span>
                      <span>${phpDate("M d, Y", item.mtime)}</span>
                    </div>
                    <div class="tt-action-group" style="margin-top: 6px; display: flex; gap: 6px;">
                      <button type="button" class="tt-action-btn copy-btn" style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 6px 8px; font-size: 0.75rem;" onclick="copyAssetUrl('assets/${e(item.name)}', this)" title="Copy relative path for blogs and pages">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                        <span>Copy URL</span>
                      </button>
                      <a href="${e(item.url)}" target="_blank" rel="noopener noreferrer" class="tt-action-btn" title="View Full Image">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
                      </a>
                      <button type="button" class="tt-action-btn-danger" onclick="confirmDeleteMedia('${e(item.name)}')" title="Delete Asset">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>
                </div>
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
          <h1 class="tt-page-title">Digital Media Asset Manager (${mediaItems.length} Assets)</h1>
          <p class="tt-page-subtitle">Upload, optimize, and organize luxury photography, vehicle renders, and editorial images.</p>
        </div>
        <div class="tt-header-actions">
          <button type="button" class="tt-btn-gold" onclick="document.getElementById('uploadModal').style.display='flex'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
            <span>+ Upload Image</span>
          </button>
          <a href="media.php" class="tt-btn-dark">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            <span>Refresh</span>
          </a>
        </div>
      </div>

      <!-- Filter and Search Bar Matching Vienna Day Trip Screenshot -->
      <div class="tt-filter-card-dark">
        <form class="tt-search-form" onsubmit="event.preventDefault(); applyMediaFilter();">
          <div class="tt-search-box-wrap">
            <svg class="tt-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C877E" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>
            <input type="text" id="mediaSearchInput" class="tt-search-input-dark" placeholder="Search by original filename or keyword..." oninput="applyMediaFilter()">
          </div>
          <button type="button" class="tt-btn-search-gold" onclick="applyMediaFilter()">Search</button>
        </form>

        <div class="tt-filter-status-row">
          <span class="tt-filter-status-label">CATEGORY:</span>
          <div class="tt-status-pills">
            <button type="button" class="tt-pill-btn active" data-cat="ALL" onclick="setMediaCat('ALL', this)">ALL</button>
            <button type="button" class="tt-pill-btn" data-cat="fleet" onclick="setMediaCat('fleet', this)">FLEET</button>
            <button type="button" class="tt-pill-btn" data-cat="daytrips" onclick="setMediaCat('daytrips', this)">DAY TRIPS</button>
            <button type="button" class="tt-pill-btn" data-cat="blogs" onclick="setMediaCat('blogs', this)">BLOGS</button>
            <button type="button" class="tt-pill-btn" data-cat="brand" onclick="setMediaCat('brand', this)">BRAND & ICONS</button>
          </div>
        </div>
      </div>

      <!-- Outer Dark Frame Wrapper for Media Grid -->
      <div class="tt-table-outer-frame" style="margin-top: 1.5rem;">
        <div style="padding: 1.5rem; background: #FFFFFF; border-radius: 9px;">
          
          <div class="tt-media-grid" id="mediaGrid">
${grid}          </div>

          <div id="noResultsMsg" style="display: none; text-align: center; padding: 3rem 1rem;">
            <p style="color: #707070; font-size: 0.9rem;">No media assets found matching the search criteria.</p>
          </div>

        </div>
      </div>

    </div><!-- /.tt-content -->
  </main>
</div>

<!-- Upload Modal -->
<div id="uploadModal" class="tt-modal-overlay" style="display: none;">
  <div class="tt-modal-card" style="max-width: 520px;">
    <div class="tt-modal-header">
      <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;">Upload Digital Media Asset</h3>
      <button type="button" class="tt-modal-close" onclick="document.getElementById('uploadModal').style.display='none'">&times;</button>
    </div>
    <form method="POST" enctype="multipart/form-data" class="tt-modal-body" style="padding: 1.5rem;">
      <input type="hidden" name="action" value="upload">
      <input type="hidden" name="csrf" value="${csrf}">

      <div style="border: 2px dashed #C69C50; border-radius: 8px; padding: 2rem 1.5rem; text-align: center; background: #FAF8F4; margin-bottom: 1.25rem;">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#C69C50" stroke-width="1.8" style="margin-bottom: 0.75rem;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
        <p style="font-weight: 600; color: #17191C; margin-bottom: 4px;">Select Image to Upload</p>
        <p style="font-size: 0.78rem; color: #707070; margin-bottom: 1rem;">Recommended formats: WEBP, JPG, PNG, SVG (Max 15MB)</p>
        <input type="file" name="media_file" id="mediaFileInput" accept="image/png, image/jpeg, image/webp, image/svg+xml, image/avif" required style="font-size: 0.85rem; color: #4A4A4A;">
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button type="button" class="tt-btn-dark" onclick="document.getElementById('uploadModal').style.display='none'">Cancel</button>
        <button type="submit" class="tt-btn-gold">Upload Asset</button>
      </div>
    </form>
  </div>
</div>

<!-- Hidden Delete Form -->
<form id="deleteMediaForm" method="POST" style="display: none;">
  <input type="hidden" name="action" value="delete">
  <input type="hidden" name="csrf" value="${csrf}">
  <input type="hidden" name="filename" id="deleteFilenameInput">
</form>

<script>
let currentCat = 'ALL';

function setMediaCat(cat, btn) {
  currentCat = cat;
  document.querySelectorAll('.tt-status-pills .tt-pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  applyMediaFilter();
}

function applyMediaFilter() {
  const query = (document.getElementById('mediaSearchInput').value || '').trim().toLowerCase();
  const cards = document.querySelectorAll('.tt-media-card');
  let visibleCount = 0;

  cards.forEach(card => {
    const filename = card.getAttribute('data-filename') || '';
    const cat = card.getAttribute('data-cat') || 'general';

    const matchCat = (currentCat === 'ALL') || (cat === currentCat);
    const matchSearch = (!query) || (filename.includes(query));

    if (matchCat && matchSearch) {
      card.style.display = 'block';
      visibleCount++;
    } else {
      card.style.display = 'none';
    }
  });

  const noResults = document.getElementById('noResultsMsg');
  if (noResults) {
    noResults.style.display = (visibleCount === 0) ? 'block' : 'none';
  }
}

function copyAssetUrl(url, btn) {
  navigator.clipboard.writeText(url).then(() => {
    const originalText = btn.innerHTML;
    btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><span style="color:#10B981;">Copied!</span>';
    setTimeout(() => {
      btn.innerHTML = originalText;
    }, 2000);
  });
}

function confirmDeleteMedia(filename) {
  if (confirm('Permanently delete asset "' + filename + '"?\\nA safe backup will be stored in admin/backups/.')) {
    document.getElementById('deleteFilenameInput').value = filename;
    document.getElementById('deleteMediaForm').submit();
  }
}
</script>

    </div><!-- /.tt-content -->
  </main><!-- /.tt-main-area -->
</div><!-- /.tt-admin-shell -->

<!-- Admin JS Logic -->
<script src="assets/js/admin.js"></script>
</body>
</html>
`;

  return html(body);
}
