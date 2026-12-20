// admin/settings.php
import fs from "node:fs";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf, cmsPassword, saveCmsPassword } from "../auth";
import { adminPage, noticeBox } from "../layout";
import { ADMIN_BACKUP_DIR } from "../paths";
import { hashEquals, strlen } from "../php";

export default async function settings(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "settings"));
  if (guard) return guard;

  const pageTitle = "Settings & Security";
  let notice = "";
  let noticeType = "success";

  // Handle Password Change
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "change_password") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const curr = str(ctx.post, "current_password");
      const next = str(ctx.post, "new_password");
      const confirm = str(ctx.post, "confirm_password");

      if (!hashEquals(cmsPassword(), curr)) {
        notice = "Current password is incorrect.";
        noticeType = "err";
      } else if (strlen(next) < 8) {
        notice = "New password must be at least 8 characters long.";
        noticeType = "err";
      } else if (next !== confirm) {
        notice = "New password and confirmation do not match.";
        noticeType = "err";
      } else if (saveCmsPassword(next)) {
        notice = "Administrator password was successfully updated!";
      } else {
        notice = "Could not write to config.php. Please verify file permissions.";
        noticeType = "err";
      }
    } else {
      notice = "CSRF verification failed.";
      noticeType = "err";
    }
  }

  // Check Backups
  let backupCount = 0;
  try {
    backupCount = fs.readdirSync(ADMIN_BACKUP_DIR).filter((f) => f.endsWith(".bak")).length;
  } catch {
    backupCount = 0;
  }

  const content = `      <div class="tt-page-header">
        <div class="tt-page-title-box">
          <h1>Portal Settings & Security</h1>
          <p>Manage access credentials, dispatch notification addresses, and revision archives.</p>
        </div>
      </div>
${noticeBox(notice, noticeType)}
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.75rem;">
        <!-- Change Password Card -->
        <div class="tt-card" style="margin-bottom: 0;">
          <div class="tt-card-header">
            <div>
              <div class="tt-card-title">Change Portal Password</div>
              <div class="tt-card-subtitle">Update administrator credentials for TourlyTransfer</div>
            </div>
          </div>
          <div class="tt-card-body">
            <form method="POST" action="settings.php">
              <input type="hidden" name="action" value="change_password">
              <input type="hidden" name="csrf" value="${adminCsrfToken(ctx)}">

              <div class="tt-form-group">
                <label class="tt-label" for="current_password">Current Password</label>
                <input type="password" id="current_password" name="current_password" class="tt-input" required>
              </div>

              <div class="tt-form-group">
                <label class="tt-label" for="new_password">New Password (Min 8 chars)</label>
                <input type="password" id="new_password" name="new_password" class="tt-input" minlength="8" required>
              </div>

              <div class="tt-form-group">
                <label class="tt-label" for="confirm_password">Confirm New Password</label>
                <input type="password" id="confirm_password" name="confirm_password" class="tt-input" minlength="8" required>
              </div>

              <button type="submit" class="tt-btn tt-btn-navy" style="width: 100%;">
                Update Password &rarr;
              </button>
            </form>
          </div>
        </div>

        <!-- Notification & Telemetry Settings -->
        <div class="tt-card" style="margin-bottom: 0;">
          <div class="tt-card-header">
            <div>
              <div class="tt-card-title">Dispatch Notifications & Mailbox</div>
              <div class="tt-card-subtitle">Active routing for transfer booking confirmations</div>
            </div>
          </div>
          <div class="tt-card-body">
            <div style="margin-bottom: 1.5rem;">
              <div style="font-size: 0.75rem; color: #86868b; text-transform: uppercase; font-weight: 600; margin-bottom: 4px;">Primary Ops Inbox</div>
              <div style="font-size: 1.1rem; font-weight: 600; color: #111820; display: flex; align-items: center; gap: 0.5rem;">
                <span class="tt-badge tt-badge-paid">&check; Active</span>
                booking@tourlytransfer.com
              </div>
              <p style="font-size: 0.82rem; color: #4b5560; margin-top: 6px;">
                New paid customer transfers automatically dispatch notification telemetry to this inbox.
              </p>
            </div>

            <hr style="border: 0; border-top: 1px solid #e5e5ea; margin: 1.5rem 0;">

            <div>
              <div style="font-size: 0.75rem; color: #86868b; text-transform: uppercase; font-weight: 600; margin-bottom: 4px;">Automatic File Revisions</div>
              <div style="font-size: 1.1rem; font-weight: 600; color: #111820;">
                ${backupCount} Revisions Archived
              </div>
              <p style="font-size: 0.82rem; color: #4b5560; margin-top: 6px;">
                Every save in Blog CMS or Website Pages automatically writes a timestamped snapshot into <code>admin/backups/</code>.
              </p>
            </div>
          </div>
        </div>
      </div>
`;

  return html(await adminPage(ctx, pageTitle, content));
}
