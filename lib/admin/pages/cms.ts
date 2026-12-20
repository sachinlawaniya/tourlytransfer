// admin/cms.php
import fs from "node:fs";
import { html, str, type AdminContext, type PhpArray } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { cmsExtractFields, cmsListPages, cmsMakeBackup, cmsValidPage } from "../cms-engine";
import { adminPage, noticeBox } from "../layout";
import { sitePath } from "../paths";
import { e, htmlspecialchars, strlen, urlencode } from "../php";

export default async function cms(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "cms"));
  if (guard) return guard;

  const pageTitle = "Website Pages Content Editor";
  const pages = cmsListPages();

  let selectedPage = str(ctx.get, "page", "index.html");
  if (!cmsValidPage(selectedPage)) selectedPage = "index.html";

  let notice = "";
  let noticeType = "success";

  // Handle Save
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "save_fields") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const pageToSave = str(ctx.post, "page");
      if (cmsValidPage(pageToSave)) {
        const filePath = sitePath(pageToSave);
        let pageHtml = fs.readFileSync(filePath, "utf8");
        const fields = cmsExtractFields(pageHtml);

        cmsMakeBackup(pageToSave);

        // Reconstruct HTML from reverse offset order so positions don't shift
        const inputs = (typeof ctx.post.fields === "object" ? ctx.post.fields : {}) as PhpArray;
        const replacements: { offset: number; len: number; next: string }[] = [];

        fields.forEach((f, i) => {
          const value = inputs[String(i)];
          if (value !== undefined) {
            replacements.push({ offset: f.offset, len: f.raw.length, next: typeof value === "string" ? value : "Array" });
          }
        });

        // Sort descending by offset
        replacements.sort((a, b) => b.offset - a.offset);

        for (const r of replacements) {
          pageHtml = pageHtml.slice(0, r.offset) + r.next + pageHtml.slice(r.offset + r.len);
        }

        fs.writeFileSync(filePath, pageHtml);
        notice = `Changes to ${htmlspecialchars(pageToSave)} were successfully saved and backed up!`;
      }
    } else {
      notice = "CSRF verification failed.";
      noticeType = "err";
    }
  }

  const currentHtml = fs.readFileSync(sitePath(selectedPage), "utf8");
  const editableFields = cmsExtractFields(currentHtml);

  const options = pages
    .map(
      (p) => `
                <option value="${e(p.file)}" ${p.file === selectedPage ? "selected" : ""}>
                  ${e(p.file)} — ${e(p.title)}
                </option>
`,
    )
    .join("");

  const fieldsHtml = editableFields
    .map(
      (f, idx) => `
              <div class="tt-form-group" style="background: #fbf8f2; padding: 1rem; border-radius: 8px; border: 1px solid #e5e5ea; margin-bottom: 1rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.4rem;">
                  <span class="tt-badge tt-badge-gold">&lt;${e(f.tag || "text")}&gt;</span>
                  <span style="font-family: var(--tt-font-mono); font-size: 0.72rem; color: #86868b;">Field #${idx + 1}</span>
                </div>

                ${strlen(f.raw) > 120 || f.raw.includes("\n")
                  ? `<textarea name="fields[${idx}]" class="tt-textarea" style="min-height: 80px;">${e(f.raw)}</textarea>`
                  : `<input type="text" name="fields[${idx}]" class="tt-input" value="${e(f.raw)}">`}
              </div>
`,
    )
    .join("");

  const content = `      <div class="tt-page-header">
        <div class="tt-page-title-box">
          <h1>Website Pages Content Editor</h1>
          <p>Direct text and metadata editor for TourlyTransfer static pages with automated backup guards.</p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <a href="../${e(selectedPage)}" target="_blank" rel="noopener noreferrer" class="tt-btn tt-btn-outline tt-btn-sm">
            View "${e(selectedPage)}" Live &nearr;
          </a>
        </div>
      </div>
${noticeBox(notice, noticeType)}
      <!-- Page Switcher Bar -->
      <div class="tt-card" style="margin-bottom: 1.5rem;">
        <div class="tt-card-body" style="padding: 1rem 1.5rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem;">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <label class="tt-label" style="margin: 0;" for="pageSelect">Select Page:</label>
            <select id="pageSelect" class="tt-select" style="min-width: 260px;" onchange="window.location.href='cms.php?page=' + encodeURIComponent(this.value);">
${options}
            </select>
          </div>

          <div style="font-size: 0.82rem; color: #86868b;">
            Found <strong>${editableFields.length}</strong> editable text nodes
          </div>
        </div>
      </div>

      <!-- Editor Form -->
      <form method="POST" action="cms.php?page=${urlencode(selectedPage)}">
        <input type="hidden" name="action" value="save_fields">
        <input type="hidden" name="page" value="${e(selectedPage)}">
        <input type="hidden" name="csrf" value="${adminCsrfToken(ctx)}">

        <div class="tt-card">
          <div class="tt-card-header">
            <div>
              <div class="tt-card-title">${e(selectedPage)} Content Fields</div>
              <div class="tt-card-subtitle">Headings, paragraphs, button labels, and SEO meta tags</div>
            </div>
            <button type="submit" class="tt-btn tt-btn-gold">
              &check; Save Changes to ${e(selectedPage)}
            </button>
          </div>

          <div class="tt-card-body">
${fieldsHtml}
            <div style="margin-top: 1.5rem; text-align: right;">
              <button type="submit" class="tt-btn tt-btn-gold" style="padding: 0.8rem 2.5rem; font-size: 0.95rem;">
                &check; Save Changes to ${e(selectedPage)}
              </button>
            </div>
          </div>
        </div>
      </form>
`;

  return html(await adminPage(ctx, pageTitle, content));
}
