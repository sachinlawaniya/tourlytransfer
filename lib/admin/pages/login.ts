// admin/login.php
import { html, redirect, str, type AdminContext } from "../context";
import { adminGetUsers, adminIsAuthenticated, adminLogout, adminSaveUsers, cmsPassword, type AdminUser } from "../auth";
import { asciiLower, e, hashEquals, passwordVerify, phpDate, phpEmpty, randomHex } from "../php";

const PERM_MAP: Record<string, string> = {
  dashboard: "dashboard.php",
  bookings: "bookings.php",
  enquiries: "enquiries.php",
  fleet: "fleet.php",
  services: "services.php",
  pricing: "pricing.php",
  blogs: "blogs.php",
  cms: "cms.php",
  media: "media.php",
  reviews: "reviews.php",
  translations: "translations.php",
  seo: "seo.php",
  users: "users.php",
  settings: "settings.php",
};

function signInAsMaster(ctx: AdminContext, email: string) {
  Object.assign(ctx.session.data, {
    cms_ok: true,
    user_id: "usr_master_admin",
    user_name: "TourlyTransfer Super Admin",
    user_email: email,
    user_role: "SUPER_ADMIN",
    user_permissions: ["*"],
    csrf: randomHex(16),
  });
}

export default async function login(ctx: AdminContext): Promise<Response> {
  let error = "";
  const emailInput = str(ctx.post, "email");

  if (ctx.get.logout !== undefined) {
    adminLogout(ctx);
    return redirect("login.php");
  }

  if (adminIsAuthenticated(ctx)) {
    return redirect("dashboard.php");
  }

  if (ctx.method === "POST") {
    const email = str(ctx.post, "email").trim();
    const pwd = str(ctx.post, "password");
    const master = cmsPassword();

    // Check 1: Master Password Fallback (if only password is entered or matches CMS_PASSWORD)
    if (phpEmpty(email) && hashEquals(master, pwd)) {
      signInAsMaster(ctx, "admin@tourlytransfer.com");
      return redirect("dashboard.php");
    }

    // Check 2: Multi-User RBAC Authentication
    let user: AdminUser | null = null;
    const allUsers = await adminGetUsers(ctx);

    if (!phpEmpty(email)) {
      for (const u of allUsers) {
        if (asciiLower(u.email ?? "") === asciiLower(email)) {
          user = u;
          break;
        }
      }
    }

    if (user) {
      if (phpEmpty(user.isActive)) {
        error = "This administrator account is disabled. Please contact your Super Administrator.";
      } else if (passwordVerify(pwd, user.password_hash ?? "") || (user.role === "SUPER_ADMIN" && hashEquals(master, pwd))) {
        Object.assign(ctx.session.data, {
          cms_ok: true,
          user_id: user.id,
          user_name: user.name,
          user_email: user.email,
          user_role: user.role ?? "SUPER_ADMIN",
          user_permissions: user.permissions ?? ["*"],
          csrf: randomHex(16),
        });

        // Update lastLogin
        for (const u of allUsers) {
          if (u.id === user.id) {
            u.lastLogin = phpDate("c");
            break;
          }
        }
        await adminSaveUsers(ctx, allUsers);

        // Determine target landing page based on user permissions
        let target = "dashboard.php";
        const perms = Object.values(user.permissions ?? []);
        if (user.role !== "SUPER_ADMIN" && !perms.includes("*")) {
          for (const [perm, page] of Object.entries(PERM_MAP)) {
            if (perms.includes(perm)) {
              target = page;
              break;
            }
          }
        }
        return redirect(target);
      } else {
        error = "Incorrect credentials. Please verify your email and password.";
      }
    } else if (!phpEmpty(email) && hashEquals(master, pwd) && asciiLower(email).includes("admin")) {
      // Master Super Admin with any admin email
      signInAsMaster(ctx, email);
      return redirect("dashboard.php");
    } else {
      error = "Invalid administrator credentials. Please check and try again.";
    }
  }

  return html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Login — TourlyTransfer Executive Portal</title>
  <link rel="icon" type="image/svg+xml" href="../assets/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/admin.css">
  <style>
    .tt-login-note {
      font-size: 0.76rem;
      color: #9ca3af;
      margin-top: 4px;
      line-height: 1.4;
    }
  </style>
</head>
<body class="tt-login-page">

  <div class="tt-login-card">
    <div class="tt-login-logo">
      Tourly<span>Transfer</span>
    </div>
    <div class="tt-login-sub">EXECUTIVE MANAGEMENT CONSOLE</div>

    ${error ? `
      <div style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.4); color: #fca5a5; padding: 12px 14px; border-radius: 8px; font-size: 0.85rem; margin-bottom: 1.5rem; text-align: left;">
        ${e(error)}
      </div>
    ` : ""}

    <form method="POST" action="login.php" style="text-align: left;">
      <div class="tt-form-group">
        <label class="tt-label" style="color: #d1d5db;" for="email">Administrator Email / Username</label>
        <input 
          type="text" 
          id="email" 
          name="email" 
          class="tt-input" 
          placeholder="admin@tourlytransfer.com" 
          value="${e(emailInput)}"
          autocomplete="username"
          style="background: #1A222D; border-color: rgba(201, 163, 91, 0.3); color: #fff;"
        >
        <div class="tt-login-note">Or leave blank and enter master password below.</div>
      </div>

      <div class="tt-form-group">
        <label class="tt-label" style="color: #d1d5db;" for="password">Password</label>
        <input 
          type="password" 
          id="password" 
          name="password" 
          class="tt-input" 
          placeholder="••••••••••••" 
          required 
          autocomplete="current-password"
          style="background: #1A222D; border-color: rgba(201, 163, 91, 0.3); color: #fff;"
        >
      </div>

      <button type="submit" class="tt-btn tt-btn-gold" style="width: 100%; margin-top: 0.75rem; height: 44px; font-size: 0.95rem; font-weight: 600;">
        Sign In to Portal &rarr;
      </button>
    </form>

    <div style="margin-top: 2rem; font-size: 0.75rem; color: #6b7280;">
      &copy; ${phpDate("Y")} TourlyTransfer Vienna. Protected Enterprise Portal.
    </div>
  </div>

</body>
</html>
`);
}
