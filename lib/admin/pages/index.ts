import type { AdminHandler } from "../dispatch";
import indexPhp from "./index-php";
import login from "./login";
import logout from "./logout";
import dashboard from "./dashboard";
import cms from "./cms";
import settings from "./settings";
import blogs from "./blogs";
import fleet from "./fleet";
import services from "./services";
import enquiries from "./enquiries";
import bookings from "./bookings";
import pricing from "./pricing";
import users from "./users";
import media from "./media";
import reviews from "./reviews";
import seo from "./seo";
import translations from "./translations";

/** admin/*.php scripts reachable over HTTP. */
export const ADMIN_SCRIPTS: Record<string, AdminHandler> = {
  "index.php": indexPhp,
  "login.php": login,
  "logout.php": logout,
  "dashboard.php": dashboard,
  "cms.php": cms,
  "settings.php": settings,
  "blogs.php": blogs,
  "fleet.php": fleet,
  "services.php": services,
  "enquiries.php": enquiries,
  "bookings.php": bookings,
  "pricing.php": pricing,
  "users.php": users,
  "media.php": media,
  "reviews.php": reviews,
  "seo.php": seo,
  "translations.php": translations,
};
