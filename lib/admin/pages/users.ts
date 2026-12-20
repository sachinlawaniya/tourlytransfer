// admin/users.php
import { html, str, type AdminContext } from "../context";
import {
  ADMIN_PERMISSIONS,
  ADMIN_ROLE_PRESETS,
  adminCsrfToken,
  adminCurrentUser,
  adminGetUsers,
  adminRequireAuth,
  adminRequirePermission,
  adminSaveUsers,
  adminVerifyCsrf,
  type AdminUser,
} from "../auth";
import { adminHead, sidebar, topbar } from "../layout";
import { asciiLower, e, isValidEmail, jsonEncode, passwordHash, phpDate, phpEmpty, phpStrtotime, phpTrim, randomHex, strlen } from "../php";

/** addslashes() */
function addslashes(value: unknown): string {
  return String(value ?? "").replace(/[\\'"\0]/g, (c) => (c === "\0" ? "\\0" : `\\${c}`));
}

/** strtoupper(substr($s, 0, 1)) passed through e(): a lone non-ASCII byte is invalid UTF-8, which htmlspecialchars turns into "". */
function initialOf(name: unknown): string {
  const first = Buffer.from(String(name ?? ""), "utf8").subarray(0, 1);
  if (!first.length || first[0] >= 0x80) return "";
  return String.fromCharCode(first[0]).replace(/[a-z]/, (c) => c.toUpperCase());
}

function permList(value: unknown): string[] {
  return value && typeof value === "object" ? (Object.values(value) as string[]) : [];
}

const STYLE = `
  <style>
    .tt-perm-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
      margin-top: 10px;
    }
    .tt-perm-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 14px;
      background: #FAF8F4;
      border: 1px solid #E6D8C3;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .tt-perm-item:hover {
      background: #F4EFE6;
      border-color: #C69C50;
    }
    .tt-perm-item.checked {
      background: #FDF9F0;
      border-color: #C69C50;
      box-shadow: 0 0 0 1px #C69C50;
    }
    .tt-perm-item input[type="checkbox"] {
      margin-top: 3px;
      accent-color: #C69C50;
      width: 16px;
      height: 16px;
      cursor: pointer;
    }
    .tt-perm-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: #17191C;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .tt-perm-group {
      font-size: 0.68rem;
      color: #7A7468;
      background: rgba(230, 216, 195, 0.4);
      padding: 1px 6px;
      border-radius: 4px;
      text-transform: uppercase;
      font-weight: 700;
      letter-spacing: 0.3px;
    }
    .tt-perm-desc {
      font-size: 0.74rem;
      color: #7A7468;
      margin-top: 2px;
      line-height: 1.35;
    }
    .tt-user-avatar-circle {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #17191C;
      border: 1.5px solid #C69C50;
      color: #C69C50;
      font-weight: 700;
      font-size: 0.88rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .tt-perm-pill-container {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 320px;
    }
    .tt-perm-pill {
      font-size: 0.7rem;
      font-weight: 500;
      padding: 2px 7px;
      border-radius: 4px;
      background: #FAF8F4;
      border: 1px solid #E6D8C3;
      color: #17191C;
      white-space: nowrap;
    }
    .tt-perm-pill-gold {
      background: rgba(198, 156, 80, 0.12);
      border-color: rgba(198, 156, 80, 0.4);
      color: #8c6a28;
      font-weight: 600;
    }
  </style>`;

function roleBadge(uRole: string): string {
  if (uRole === "SUPER_ADMIN") {
    return `                      <span class="tt-badge" style="background: rgba(198, 156, 80, 0.15); color: #8c6a28; border: 1px solid rgba(198, 156, 80, 0.4); font-weight: 700;">
                        SUPER ADMIN
                      </span>
`;
  }
  if (uRole === "BOOKING_MANAGER") {
    return `                      <span class="tt-badge" style="background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; font-weight: 600;">
                        BOOKING MGR
                      </span>
`;
  }
  if (uRole === "CONTENT_EDITOR") {
    return `                      <span class="tt-badge" style="background: #faf5ff; color: #6b21a8; border: 1px solid #e9d5ff; font-weight: 600;">
                        CONTENT EDITOR
                      </span>
`;
  }
  if (uRole === "OPERATIONS_MANAGER") {
    return `                      <span class="tt-badge" style="background: #f0fdfa; color: #0f766e; border: 1px solid #99f6e4; font-weight: 600;">
                        OPERATIONS MGR
                      </span>
`;
  }
  return `                      <span class="tt-badge" style="background: #f3f4f6; color: #374151; border: 1px solid #d1d5db; font-weight: 600;">
                        CUSTOM ROLE
                      </span>
`;
}

function permPills(uRole: string, uPerms: string[]): string {
  if (uRole === "SUPER_ADMIN" || uPerms.includes("*")) {
    return `                        <span class="tt-perm-pill tt-perm-pill-gold">★ All 14 Modules (Full Access)</span>
`;
  }
  if (uPerms.length === 0) {
    return `                        <span class="tt-perm-pill" style="color: #9ca3af;">No permissions assigned</span>
`;
  }
  let out = "                        ";
  let shown = 0;
  for (const pKey of uPerms) {
    if (shown >= 4) {
      const rem = uPerms.length - shown;
      out += `<span class='tt-perm-pill tt-perm-pill-gold'>+${rem} more</span>`;
      break;
    }
    const pLabel = Object.hasOwn(ADMIN_PERMISSIONS, pKey) ? ADMIN_PERMISSIONS[pKey].label : pKey;
    out += `<span class='tt-perm-pill'>${e(pLabel)}</span>`;
    shown++;
  }
  return out;
}

function userRow(u: AdminUser, currentUserId: string): string {
  const isSelf = (u.id ?? "") === currentUserId;
  const uRole = u.role ?? "CUSTOM";
  const uPerms = permList(u.permissions ?? []);
  const initial = initialOf(u.name ?? "A");
  const lastLogin = !phpEmpty(u.lastLogin) ? phpDate("M d, Y H:i", phpStrtotime(u.lastLogin) ?? 0) : "Never";

  return `                <tr>
                  <td>
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <div class="tt-user-avatar-circle">${e(initial)}</div>
                      <div>
                        <div style="font-weight: 600; color: #17191C; display: flex; align-items: center; gap: 6px;">
                          ${e(u.name)}
${isSelf ? `                            <span style="font-size: 0.68rem; background: rgba(198, 156, 80, 0.15); color: #8c6a28; border: 1px solid rgba(198, 156, 80, 0.4); padding: 1px 6px; border-radius: 4px; font-weight: 700;">(You)</span>
` : ""}                        </div>
                        <div style="font-size: 0.75rem; color: #7A7468;">ID: ${e(u.id ?? "")}</div>
                      </div>
                    </div>
                  </td>

                  <td style="font-family: var(--tt-font-mono); font-size: 0.85rem; color: #374151;">
                    ${e(u.email)}
                  </td>

                  <td>
${roleBadge(uRole)}                  </td>

                  <td>
                    <div class="tt-perm-pill-container">
${permPills(uRole, uPerms)}                    </div>
                  </td>

                  <td>
${!phpEmpty(u.isActive) ? `                      <span class="tt-badge tt-badge-confirmed">ACTIVE</span>
` : `                      <span class="tt-badge" style="background: #f3f4f6; color: #6b7280; border: 1px solid #e5e7eb;">INACTIVE</span>
`}                  </td>

                  <td style="font-size: 0.8rem; color: #6b7280;">
                    ${lastLogin}
                  </td>

                  <td style="text-align: right;">
                    <div style="display: inline-flex; gap: 6px; justify-content: flex-end;">
                      <button 
                        type="button" 
                        class="tt-btn tt-btn-outline" 
                        style="padding: 6px 12px; font-size: 0.8rem;"
                        onclick='openEditUserModal(${jsonEncode(u)})'
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        <span>Edit</span>
                      </button>

${!isSelf ? `                        <button 
                          type="button" 
                          class="tt-btn tt-btn-outline" 
                          style="padding: 6px 10px; color: #dc2626; border-color: #fecaca; background: #fef2f2;" 
                          title="Delete User"
                          onclick="confirmDeleteUser('${e(u.id)}', '${e(addslashes(u.name))}')"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
` : ""}                    </div>
                  </td>
                </tr>
`;
}

export default async function users(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "users"));
  if (guard) return guard;

  const pageTitle = "Admin User Management";
  const currentUser = await adminCurrentUser(ctx);
  const currentUserId = currentUser?.id ?? "usr_master_admin";

  let notice = "";
  let noticeType = "success";

  // Handle Form Submissions
  if (ctx.method === "POST" && ctx.post.action !== undefined) {
    if (!adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      notice = "Security verification failed. Please try again.";
      noticeType = "err";
    } else {
      const action = ctx.post.action;
      const allUsers = await adminGetUsers(ctx);

      if (action === "save_user") {
        const userId = phpTrim(str(ctx.post, "user_id"));
        const name = phpTrim(str(ctx.post, "name"));
        const email = asciiLower(phpTrim(str(ctx.post, "email")));
        const role = phpTrim(str(ctx.post, "role", "CUSTOM"));
        const password = str(ctx.post, "password");
        const isActive = !phpEmpty(ctx.post.is_active);
        const rawPerms = ctx.post.permissions;
        const submittedPerms: string[] = rawPerms && typeof rawPerms === "object" ? (Object.values(rawPerms) as string[]) : [];
        const unique = (list: string[]) => list.filter((v, i) => list.indexOf(v) === i);

        // Determine effective permissions
        let permissions: string[];
        if (role === "SUPER_ADMIN") {
          permissions = ["*"];
        } else if (Object.hasOwn(ADMIN_ROLE_PRESETS, role) && role !== "CUSTOM") {
          permissions = submittedPerms.length ? unique(submittedPerms) : ADMIN_ROLE_PRESETS[role].permissions;
        } else {
          permissions = unique(submittedPerms);
        }

        if (phpEmpty(name)) {
          notice = "Administrator name is required.";
          noticeType = "err";
        } else if (phpEmpty(email) || !isValidEmail(email)) {
          notice = "A valid email address is required.";
          noticeType = "err";
        } else {
          // Check email uniqueness (except current user if editing)
          let duplicate = false;
          for (const u of allUsers) {
            if (asciiLower(u.email ?? "") === email && (u.id ?? "") !== userId) {
              duplicate = true;
              break;
            }
          }

          if (duplicate) {
            notice = "An administrator account with this email address already exists.";
            noticeType = "err";
          } else if (phpEmpty(userId)) {
            // CREATE USER
            if (phpEmpty(password) || strlen(password) < 6) {
              notice = "Password must be at least 6 characters long for new accounts.";
              noticeType = "err";
            } else {
              const newUser: AdminUser = {
                id: "usr_" + randomHex(6),
                name,
                email,
                password_hash: passwordHash(password),
                role,
                permissions,
                isActive,
                createdAt: phpDate("c"),
                lastLogin: null,
              };
              allUsers.push(newUser);
              if (await adminSaveUsers(ctx, allUsers)) {
                notice = `Administrator '${name}' was created successfully.`;
                noticeType = "success";
              } else {
                notice = "Could not save user data. Please check write permissions for admin/data/.";
                noticeType = "err";
              }
            }
          } else {
            // UPDATE USER
            let found = false;
            for (const u of allUsers) {
              if (u.id === userId) {
                found = true;
                // Prevent logged-in user from deactivating themselves
                if (userId === currentUserId && !isActive) {
                  notice = "You cannot deactivate your own active administrator account.";
                  noticeType = "err";
                  break;
                }

                u.name = name;
                u.email = email;
                u.role = role;
                u.permissions = permissions;
                u.isActive = isActive;

                // Update password if provided
                if (!phpEmpty(password)) {
                  if (strlen(password) < 6) {
                    notice = "Password must be at least 6 characters.";
                    noticeType = "err";
                    break;
                  }
                  u.password_hash = passwordHash(password);
                }

                // If updating own session, sync session permissions
                if (userId === currentUserId) {
                  ctx.session.data.user_name = name;
                  ctx.session.data.user_email = email;
                  ctx.session.data.user_role = role;
                  ctx.session.data.user_permissions = permissions;
                }

                if (await adminSaveUsers(ctx, allUsers)) {
                  notice = `Administrator '${name}' was updated successfully.`;
                  noticeType = "success";
                } else {
                  notice = "Failed to write updated user data.";
                  noticeType = "err";
                }
                break;
              }
            }
            if (!found && phpEmpty(notice)) {
              notice = "Administrator account not found.";
              noticeType = "err";
            }
          }
        }
      } else if (action === "delete_user") {
        const deleteId = phpTrim(str(ctx.post, "user_id"));
        if (deleteId === currentUserId) {
          notice = "You cannot delete your own logged-in administrator account.";
          noticeType = "err";
        } else {
          // Ensure at least 1 Super Admin remains
          let superAdminCount = 0;
          for (const u of allUsers) {
            if ((u.role ?? "") === "SUPER_ADMIN" && (u.id ?? "") !== deleteId) {
              superAdminCount++;
            }
          }

          const filtered = allUsers.filter((u) => (u.id ?? "") !== deleteId);
          if (filtered.length === allUsers.length) {
            notice = "Administrator not found.";
            noticeType = "err";
          } else if (superAdminCount === 0) {
            notice = "Operation blocked: At least one Super Administrator account must remain active.";
            noticeType = "err";
          } else if (await adminSaveUsers(ctx, filtered)) {
            notice = "Administrator account has been removed.";
            noticeType = "success";
          } else {
            notice = "Could not delete administrator. Please check file permissions.";
            noticeType = "err";
          }
        }
      }
    }
  }

  const userList = await adminGetUsers(ctx);
  const totalUsers = userList.length;
  const activeUsers = userList.filter((u) => !phpEmpty(u.isActive)).length;
  const superAdminUsers = userList.filter((u) => (u.role ?? "") === "SUPER_ADMIN").length;
  const customUsers = userList.filter((u) => (u.role ?? "") !== "SUPER_ADMIN").length;

  const err = noticeType === "err";
  const noticeHtml = notice
    ? `        <div style="background: ${err ? "#fef2f2" : "#ecfdf5"}; border: 1px solid ${err ? "#fecaca" : "#a7f3d0"}; color: ${err ? "#991b1b" : "#065f46"}; padding: 12px 16px; border-radius: 8px; margin-bottom: 1.5rem; display: flex; align-items: center; justify-content: space-between;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
            <span>${e(notice)}</span>
          </div>
          <button type="button" onclick="this.parentElement.remove()" style="background:none; border:none; font-size:1.2rem; cursor:pointer; color:inherit;">&times;</button>
        </div>
`
    : "";

  const permItems = Object.entries(ADMIN_PERMISSIONS)
    .map(
      ([pKey, pMeta]) => `            <label class="tt-perm-item" id="perm_item_${e(pKey)}">
              <input 
                type="checkbox" 
                name="permissions[]" 
                value="${e(pKey)}" 
                id="perm_${e(pKey)}"
                onchange="handlePermCheckboxChange()"
              >
              <div>
                <div class="tt-perm-title">
                  <span>${e(pMeta.label)}</span>
                  <span class="tt-perm-group">${e(pMeta.group)}</span>
                </div>
                <div class="tt-perm-desc">${e(pMeta.desc)}</div>
              </div>
            </label>
`,
    )
    .join("");

  const csrf = adminCsrfToken(ctx);

  const body = `${adminHead(pageTitle, STYLE)}<body>

<div class="tt-admin-shell">
  <!-- Sidebar -->
  ${await sidebar(ctx)}
  <!-- Main Content Area -->
  <main class="tt-main-area">
    ${topbar(pageTitle)}
    <div class="tt-content">
      <!-- Page Header -->
      <div class="tt-page-header">
        <div class="tt-page-title-box">
          <h1>Administrator Accounts & Roles</h1>
          <p>Create portal users and configure granular role-based permissions across all 14 management modules.</p>
        </div>
        <div class="tt-page-actions">
          <button type="button" class="tt-btn tt-btn-gold" onclick="openAddUserModal()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Create Admin User</span>
          </button>
          <a href="users.php" class="tt-btn tt-btn-outline">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            <span>Refresh</span>
          </a>
        </div>
      </div>

      <!-- Notice Banner -->
${noticeHtml}
      <!-- KPI Summary Cards matching Vienna Day Trip -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.25rem; margin-bottom: 1.75rem;">
        <div class="tt-card" style="padding: 1.25rem; margin-bottom: 0;">
          <div style="font-size: 0.75rem; text-transform: uppercase; color: #7A7468; font-weight: 700; letter-spacing: 0.5px;">TOTAL ADMINISTRATORS</div>
          <div style="font-family: 'Cormorant Garamond', serif; font-size: 2.2rem; font-weight: 700; color: #17191C; margin-top: 4px;">${totalUsers}</div>
          <div style="font-size: 0.75rem; color: #7A7468; margin-top: 4px;">Configured Portal Accounts</div>
        </div>

        <div class="tt-card" style="padding: 1.25rem; margin-bottom: 0;">
          <div style="font-size: 0.75rem; text-transform: uppercase; color: #C69C50; font-weight: 700; letter-spacing: 0.5px;">SUPER ADMINISTRATORS</div>
          <div style="font-family: 'Cormorant Garamond', serif; font-size: 2.2rem; font-weight: 700; color: #C69C50; margin-top: 4px;">${superAdminUsers}</div>
          <div style="font-size: 0.75rem; color: #7A7468; margin-top: 4px;">Full System Access Granted</div>
        </div>

        <div class="tt-card" style="padding: 1.25rem; margin-bottom: 0;">
          <div style="font-size: 0.75rem; text-transform: uppercase; color: #10b981; font-weight: 700; letter-spacing: 0.5px;">ACTIVE ACCOUNTS</div>
          <div style="font-family: 'Cormorant Garamond', serif; font-size: 2.2rem; font-weight: 700; color: #10b981; margin-top: 4px;">${activeUsers}</div>
          <div style="font-size: 0.75rem; color: #7A7468; margin-top: 4px;">Available for Immediate Sign In</div>
        </div>

        <div class="tt-card" style="padding: 1.25rem; margin-bottom: 0;">
          <div style="font-size: 0.75rem; text-transform: uppercase; color: #6366f1; font-weight: 700; letter-spacing: 0.5px;">ROLE-BASED & CUSTOM</div>
          <div style="font-family: 'Cormorant Garamond', serif; font-size: 2.2rem; font-weight: 700; color: #6366f1; margin-top: 4px;">${customUsers}</div>
          <div style="font-size: 0.75rem; color: #7A7468; margin-top: 4px;">Granular Permission Sets</div>
        </div>
      </div>

      <!-- Users Table Card -->
      <div class="tt-card">
        <div class="tt-card-header">
          <div>
            <div class="tt-card-title">Configured Portal Accounts</div>
            <div class="tt-card-subtitle">List of users who can sign in and manage TourlyTransfer</div>
          </div>
        </div>

        <div class="tt-table-wrapper">
          <table class="tt-table">
            <thead>
              <tr>
                <th style="min-width: 220px;">Administrator</th>
                <th style="min-width: 200px;">Email / Username</th>
                <th style="min-width: 150px;">System Role</th>
                <th style="min-width: 240px;">Granted Permissions</th>
                <th>Status</th>
                <th>Last Login</th>
                <th style="text-align: right; min-width: 140px;">Actions</th>
              </tr>
            </thead>
            <tbody>
${userList.map((u) => userRow(u, currentUserId)).join("")}            </tbody>
          </table>
        </div>
      </div>
    </div>
  </main>
</div>

<!-- ============================================================== -->
<!-- CREATE / EDIT USER MODAL                                       -->
<!-- ============================================================== -->
<div id="userModal" class="tt-modal-backdrop" style="display: none;">
  <div class="tt-modal-card" style="max-width: 780px; width: 95%; max-height: 90vh; display: flex; flex-direction: column;">
    <div class="tt-modal-header" style="background: #17191C; border-bottom: 1px solid rgba(198, 156, 80, 0.3);">
      <div>
        <span style="font-size: 0.72rem; color: #C69C50; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">RBAC ACCESS CONTROL</span>
        <h3 id="modalTitle" style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.45rem; margin: 0; color: #FFFFFF;">
          Create Administrator Account
        </h3>
      </div>
      <button type="button" class="tt-modal-close" onclick="closeUserModal()">&times;</button>
    </div>

    <form method="POST" action="users.php" id="userForm" style="display: flex; flex-direction: column; overflow: hidden; margin: 0;">
      <input type="hidden" name="action" value="save_user">
      <input type="hidden" name="csrf" value="${csrf}">
      <input type="hidden" name="user_id" id="userId" value="">

      <div class="tt-modal-body" style="overflow-y: auto; padding: 1.5rem; flex: 1;">
        <!-- Top Row: Name, Email -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
          <div class="tt-form-group">
            <label class="tt-label" for="userName">Full Name *</label>
            <input type="text" id="userName" name="name" class="tt-input" placeholder="e.g. Alexander Weber" required>
          </div>

          <div class="tt-form-group">
            <label class="tt-label" for="userEmail">Email Address / Username *</label>
            <input type="email" id="userEmail" name="email" class="tt-input" placeholder="alexander@tourlytransfer.com" required>
          </div>
        </div>

        <!-- Middle Row: Role Preset, Password -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.25rem;">
          <div class="tt-form-group">
            <label class="tt-label" for="userRole">System Role Preset *</label>
            <select id="userRole" name="role" class="tt-select" onchange="handleRolePresetChange(this.value)">
              <option value="SUPER_ADMIN">SUPER ADMIN — Full unrestricted system access</option>
              <option value="BOOKING_MANAGER">BOOKING MANAGER — Rides, calendar, enquiries</option>
              <option value="CONTENT_EDITOR">CONTENT EDITOR — Blogs, CMS, media, reviews, SEO</option>
              <option value="OPERATIONS_MANAGER">OPERATIONS MANAGER — Fleet, services, pricing</option>
              <option value="CUSTOM">CUSTOM — Custom module permission set</option>
            </select>
          </div>

          <div class="tt-form-group">
            <label class="tt-label" for="userPassword">
              <span id="passwordLabel">Account Password *</span>
            </label>
            <input type="password" id="userPassword" name="password" class="tt-input" placeholder="••••••••••••" autocomplete="new-password">
            <div id="passwordHint" style="font-size: 0.74rem; color: #7A7468; margin-top: 3px;">Min. 6 characters. Leave blank when editing to keep unchanged.</div>
          </div>
        </div>

        <!-- Permissions Header & Quick Actions -->
        <div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 6px; border-bottom: 1px solid #E6D8C3; margin-bottom: 10px;">
          <div>
            <span style="font-weight: 700; font-size: 0.88rem; color: #17191C;">Modular Permissions Matrix</span>
            <span style="font-size: 0.76rem; color: #7A7468; margin-left: 6px;">(Check or uncheck individual modules)</span>
          </div>
          <div style="display: flex; gap: 10px; font-size: 0.78rem;">
            <a href="javascript:void(0)" onclick="selectAllPermissions()" style="color: #C69C50; font-weight: 600; text-decoration: none;">Select All (14)</a>
            <span style="color: #cbd5e1;">|</span>
            <a href="javascript:void(0)" onclick="clearAllPermissions()" style="color: #7A7468; font-weight: 600; text-decoration: none;">Clear All</a>
          </div>
        </div>

        <!-- Permissions Checkboxes Grid -->
        <div class="tt-perm-grid" id="permGrid">
${permItems}        </div>

        <!-- Account Status Toggle -->
        <div style="margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid #E6D8C3; display: flex; align-items: center; justify-content: space-between;">
          <div>
            <div style="font-weight: 600; font-size: 0.88rem; color: #17191C;">Account Active Status</div>
            <div style="font-size: 0.76rem; color: #7A7468;">Inactive users are prevented from signing in.</div>
          </div>
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input type="checkbox" name="is_active" id="userIsActive" value="1" checked style="accent-color: #10b981; width: 18px; height: 18px;">
            <span style="font-size: 0.85rem; font-weight: 600; color: #17191C;">Active Account</span>
          </label>
        </div>
      </div>

      <div class="tt-modal-footer" style="background: #FAF8F4; border-top: 1px solid #E6D8C3; padding: 1rem 1.5rem; display: flex; justify-content: flex-end; gap: 10px;">
        <button type="button" class="tt-btn tt-btn-outline" onclick="closeUserModal()">Cancel</button>
        <button type="submit" class="tt-btn tt-btn-gold" id="saveUserBtn">
          Save Administrator Account &rarr;
        </button>
      </div>
    </form>
  </div>
</div>

<!-- ============================================================== -->
<!-- DELETE CONFIRMATION MODAL                                      -->
<!-- ============================================================== -->
<div id="deleteModal" class="tt-modal-backdrop" style="display: none;">
  <div class="tt-modal-card" style="max-width: 480px; width: 95%;">
    <div class="tt-modal-header" style="background: #17191C; border-bottom: 1px solid rgba(239, 68, 68, 0.4);">
      <div>
        <span style="font-size: 0.72rem; color: #ef4444; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">CONFIRM DELETION</span>
        <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.4rem; margin: 0; color: #FFFFFF;">
          Delete Administrator
        </h3>
      </div>
      <button type="button" class="tt-modal-close" onclick="closeDeleteModal()">&times;</button>
    </div>

    <form method="POST" action="users.php" style="margin: 0;">
      <input type="hidden" name="action" value="delete_user">
      <input type="hidden" name="csrf" value="${csrf}">
      <input type="hidden" name="user_id" id="deleteUserId" value="">

      <div class="tt-modal-body" style="padding: 1.5rem;">
        <p style="color: #374151; font-size: 0.92rem; line-height: 1.6; margin: 0 0 1rem 0;">
          Are you sure you want to permanently delete administrator <strong id="deleteUserName" style="color: #17191C;"></strong>?
        </p>
        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 10px 14px; font-size: 0.8rem; color: #991b1b;">
          <strong>Warning:</strong> This account will lose all access immediately. This action cannot be undone.
        </div>
      </div>

      <div class="tt-modal-footer" style="padding: 1rem 1.5rem; display: flex; justify-content: flex-end; gap: 10px; background: #FAF8F4; border-top: 1px solid #E6D8C3;">
        <button type="button" class="tt-btn tt-btn-outline" onclick="closeDeleteModal()">Cancel</button>
        <button type="submit" class="tt-btn" style="background: #dc2626; color: #fff; border: 1px solid #b91c1c; font-weight: 600;">
          Yes, Delete Account
        </button>
      </div>
    </form>
  </div>
</div>

<script>
// Preset Permission Mappings in JavaScript
const ROLE_PRESETS = {
  'SUPER_ADMIN': ['*'],
  'BOOKING_MANAGER': ['dashboard', 'bookings', 'enquiries'],
  'CONTENT_EDITOR': ['dashboard', 'blogs', 'cms', 'media', 'reviews', 'translations', 'seo'],
  'OPERATIONS_MANAGER': ['dashboard', 'fleet', 'services', 'pricing'],
  'CUSTOM': []
};

const ALL_PERMISSION_KEYS = ${jsonEncode(Object.keys(ADMIN_PERMISSIONS))};

function openAddUserModal() {
  document.getElementById('modalTitle').innerText = 'Create Administrator Account';
  document.getElementById('userId').value = '';
  document.getElementById('userName').value = '';
  document.getElementById('userEmail').value = '';
  document.getElementById('userPassword').value = '';
  document.getElementById('userPassword').required = true;
  document.getElementById('passwordLabel').innerText = 'Account Password *';
  document.getElementById('passwordHint').innerText = 'Min. 6 characters for new administrator.';
  document.getElementById('userRole').value = 'SUPER_ADMIN';
  document.getElementById('userIsActive').checked = true;

  handleRolePresetChange('SUPER_ADMIN');

  const modal = document.getElementById('userModal');
  modal.style.display = 'flex';
  modal.classList.add('open');
}

function openEditUserModal(user) {
  document.getElementById('modalTitle').innerText = 'Edit ' + user.name;
  document.getElementById('userId').value = user.id;
  document.getElementById('userName').value = user.name;
  document.getElementById('userEmail').value = user.email;
  document.getElementById('userPassword').value = '';
  document.getElementById('userPassword').required = false;
  document.getElementById('passwordLabel').innerText = 'Reset Password (Optional)';
  document.getElementById('passwordHint').innerText = 'Leave blank to keep existing password unchanged.';
  document.getElementById('userRole').value = user.role || 'CUSTOM';
  document.getElementById('userIsActive').checked = !!user.isActive;

  // Set permissions
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (user.role === 'SUPER_ADMIN' || perms.includes('*')) {
    selectAllPermissions(false);
  } else {
    ALL_PERMISSION_KEYS.forEach(k => {
      const chk = document.getElementById('perm_' + k);
      if (chk) {
        chk.checked = perms.includes(k);
        updatePermBoxHighlight(k, chk.checked);
      }
    });
  }

  const modal = document.getElementById('userModal');
  modal.style.display = 'flex';
  modal.classList.add('open');
}

function closeUserModal() {
  const modal = document.getElementById('userModal');
  modal.classList.remove('open');
  modal.style.display = 'none';
}

function handleRolePresetChange(role) {
  if (role === 'SUPER_ADMIN') {
    selectAllPermissions(false);
  } else if (ROLE_PRESETS[role] && role !== 'CUSTOM') {
    const list = ROLE_PRESETS[role];
    ALL_PERMISSION_KEYS.forEach(k => {
      const chk = document.getElementById('perm_' + k);
      if (chk) {
        chk.checked = list.includes(k);
        updatePermBoxHighlight(k, chk.checked);
      }
    });
  }
}

function handlePermCheckboxChange() {
  ALL_PERMISSION_KEYS.forEach(k => {
    const chk = document.getElementById('perm_' + k);
    if (chk) {
      updatePermBoxHighlight(k, chk.checked);
    }
  });

  // Check if current selection matches any preset; if not, change dropdown to CUSTOM
  const currentChecked = ALL_PERMISSION_KEYS.filter(k => document.getElementById('perm_' + k)?.checked);
  
  if (currentChecked.length === ALL_PERMISSION_KEYS.length) {
    document.getElementById('userRole').value = 'SUPER_ADMIN';
  } else {
    let matched = false;
    for (const [r, list] of Object.entries(ROLE_PRESETS)) {
      if (r === 'SUPER_ADMIN' || r === 'CUSTOM') continue;
      if (list.length === currentChecked.length && list.every(item => currentChecked.includes(item))) {
        document.getElementById('userRole').value = r;
        matched = true;
        break;
      }
    }
    if (!matched) {
      document.getElementById('userRole').value = 'CUSTOM';
    }
  }
}

function updatePermBoxHighlight(key, isChecked) {
  const box = document.getElementById('perm_item_' + key);
  if (box) {
    if (isChecked) {
      box.classList.add('checked');
    } else {
      box.classList.remove('checked');
    }
  }
}

function selectAllPermissions(setCustom = true) {
  ALL_PERMISSION_KEYS.forEach(k => {
    const chk = document.getElementById('perm_' + k);
    if (chk) {
      chk.checked = true;
      updatePermBoxHighlight(k, true);
    }
  });
  if (setCustom) {
    document.getElementById('userRole').value = 'SUPER_ADMIN';
  }
}

function clearAllPermissions() {
  ALL_PERMISSION_KEYS.forEach(k => {
    const chk = document.getElementById('perm_' + k);
    if (chk) {
      chk.checked = false;
      updatePermBoxHighlight(k, false);
    }
  });
  document.getElementById('userRole').value = 'CUSTOM';
}

function confirmDeleteUser(id, name) {
  document.getElementById('deleteUserId').value = id;
  document.getElementById('deleteUserName').innerText = name;
  const modal = document.getElementById('deleteModal');
  modal.style.display = 'flex';
  modal.classList.add('open');
}

function closeDeleteModal() {
  const modal = document.getElementById('deleteModal');
  modal.classList.remove('open');
  modal.style.display = 'none';
}

// Close modals on clicking overlay background
window.addEventListener('click', function(e) {
  const userModal = document.getElementById('userModal');
  if (e.target === userModal) closeUserModal();
  const deleteModal = document.getElementById('deleteModal');
  if (e.target === deleteModal) closeDeleteModal();
});
</script>

</body>
</html>
`;

  return html(body);
}
