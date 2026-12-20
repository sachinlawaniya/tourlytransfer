// admin/translations.php
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { html, str, type AdminContext } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { adminDb, named } from "../db";
import { adminHead, sidebar, topbar } from "../layout";
import { ADMIN_DATA_DIR, ensureDir, readJsonFile, writeFileSafe } from "../paths";
import { SITE_DIR } from "../../site";
import { e, jsonEncode, numberFormat, phpDate, phpTrim } from "../php";
import { ADMIN_FOOTER } from "../catalog-helper";

type LangInfo = { code: string; name: string; flag: string; dir: string; pages: number; completeness: number; status: string };
type Dict = Record<string, Record<string, string>>;

const LANGUAGES: Record<string, LangInfo> = {
  de: { code: "de", name: "German (Deutsch)", flag: "🇦🇹", dir: "ltr", pages: 4, completeness: 100, status: "LIVE" },
  fr: { code: "fr", name: "French (Français)", flag: "🇫🇷", dir: "ltr", pages: 3, completeness: 95, status: "LIVE" },
  it: { code: "it", name: "Italian (Italiano)", flag: "🇮🇹", dir: "ltr", pages: 3, completeness: 95, status: "LIVE" },
  es: { code: "es", name: "Spanish (Español)", flag: "🇪🇸", dir: "ltr", pages: 3, completeness: 95, status: "LIVE" },
  ar: { code: "ar", name: "Arabic (العربية)", flag: "🇦🇪", dir: "rtl", pages: 3, completeness: 100, status: "LIVE" },
  zh: { code: "zh", name: "Chinese (简体中文)", flag: "🇨🇳", dir: "ltr", pages: 3, completeness: 92, status: "LIVE" },
};

const DEFAULT_DICT: Dict = {
  de: {
    hero_title: "Erstklassiger Chauffeurservice in Wien",
    hero_subtitle: "Erleben Sie maßgeschneiderte Flughafentransfers und private Tagesausflüge auf höchstem Niveau in luxuriösen Mercedes-Benz Fahrzeugen.",
    cta_book: "JETZT FAHRT BUCHEN",
    cta_fleet: "FLOTTE ANSEHEN",
    badge_service: "LIZENZIERTER CHAUFFEURSERVICE WIEN",
    meta_title: "Chauffeurservice Wien | Exklusive Flughafentransfers & Tagesausflüge",
  },
  fr: {
    hero_title: "Service de Chauffeur Privé Haut de Gamme à Vienne",
    hero_subtitle: "Profitez de transferts aéroport sans stress et de circuits privés sur mesure en véhicules Mercedes-Benz avec chauffeurs professionnels.",
    cta_book: "RÉSERVER VOTRE CHAUFFEUR",
    cta_fleet: "DÉCOUVRIR LA FLOTTE",
    badge_service: "SERVICE CHAUFFEUR OFFICIEL DE VIENNE",
    meta_title: "Chauffeur Privé Vienne | Transferts Aéroport & Excursions de Luxe",
  },
  it: {
    hero_title: "Servizio Chauffeur Esclusivo a Vienna",
    hero_subtitle: "Trasferimenti aeroportuali privati e tour giornalieri esclusivi in Austria a bordo di berline di lusso Mercedes-Benz.",
    cta_book: "PRENOTA ORA",
    cta_fleet: "ESPLORA LA FLOTTA",
    badge_service: "CHAUFFEUR PRIVATO UFFICIALE A VIENNA",
    meta_title: "Autista Privato Vienna | Transfer Aeroporto e Tour in Mercedes",
  },
  es: {
    hero_title: "Servicio de Chófer Privado de Lujo en Viena",
    hero_subtitle: "Traslados ejecutivos al aeropuerto y excursiones privadas a Hallstatt y Salzburgo con chóferes profesionales en Mercedes-Benz.",
    cta_book: "RESERVAR TRASLADO",
    cta_fleet: "VER FLOTA",
    badge_service: "SERVICIO DE CHÓFER OFICIAL EN VIENA",
    meta_title: "Chófer Privado en Viena | Traslados de Aeropuerto y Tours",
  },
  ar: {
    hero_title: "خدمة سائق خاص فاخر في فيينا",
    hero_subtitle: "استمتع بأرقى خدمات التوصيل من مطار فيينا والرحلات اليومية الخاصة بسيارات مرسيدس بنز الفاخرة وسائقين محترفين.",
    cta_book: "احجز رحلتك الآن",
    cta_fleet: "استكشف أسطول السيارات",
    badge_service: "خدمة السائق الخاص المعتمدة في فيينا",
    meta_title: "سائق خاص في فيينا | توصيل مطار فيينا وجولات خاصة",
  },
  zh: {
    hero_title: "维也纳顶级私人专车与司导服务",
    hero_subtitle: "维也纳国际机场接送机、哈尔施塔特及萨尔茨堡专属一日游，尽享梅赛德斯-奔驰尊贵座驾与专业服务。",
    cta_book: "立即预订专车",
    cta_fleet: "查看豪华车队",
    badge_service: "维也纳官方认证行政专车服务",
    meta_title: "维也纳私人专车司机 | 机场接送机与定制一日游",
  },
};

function asDict(value: unknown): Dict | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Dict = {};
  for (const [lang, entries] of Object.entries(value as Record<string, unknown>)) {
    if (!entries || typeof entries !== "object") continue;
    out[lang] = {};
    for (const [key, val] of Object.entries(entries as Record<string, unknown>)) out[lang][key] = String(val ?? "");
  }
  return out;
}

async function getTranslationsData(ctx: AdminContext, dataPath: string): Promise<Dict> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT `lang_code`, `trans_key`, `trans_val` FROM `translations`");
      if (rows.length) {
        const dict: Dict = {};
        for (const r of rows) {
          (dict[r.lang_code] ??= {})[r.trans_key] = r.trans_val;
        }
        return dict;
      }
    } catch (error) {
      console.error(`[Translations] DB query error: ${(error as Error).message}`);
    }
  }

  if (fs.existsSync(dataPath)) {
    const data = asDict(readJsonFile<unknown>(dataPath));
    if (data) return data;
  }

  writeFileSafe(dataPath, jsonEncode(DEFAULT_DICT, { pretty: true, unescapedUnicode: true }));
  return structuredClone(DEFAULT_DICT);
}

export default async function translations(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "translations"));
  if (guard) return guard;

  let notice = "";
  const noticeType: string = "success";
  const dataPath = path.join(ADMIN_DATA_DIR, "translations.json");

  if (!fs.existsSync(ADMIN_DATA_DIR)) {
    try {
      ensureDir(ADMIN_DATA_DIR);
    } catch {
      // @mkdir
    }
  }

  const dict = await getTranslationsData(ctx, dataPath);
  let selectedLang = str(ctx.get, "lang", "de");
  if (!Object.hasOwn(LANGUAGES, selectedLang)) selectedLang = "de";

  // Handle Save Strings
  if (ctx.method === "POST" && ctx.post.action !== undefined && ctx.post.action === "save_dict") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const langCode = str(ctx.post, "lang", "de");
      if (Object.hasOwn(LANGUAGES, langCode)) {
        const entry = (dict[langCode] ??= {});
        entry.hero_title = phpTrim(str(ctx.post, "hero_title"));
        entry.hero_subtitle = phpTrim(str(ctx.post, "hero_subtitle"));
        entry.cta_book = phpTrim(str(ctx.post, "cta_book"));
        entry.cta_fleet = phpTrim(str(ctx.post, "cta_fleet"));
        entry.badge_service = phpTrim(str(ctx.post, "badge_service"));
        entry.meta_title = phpTrim(str(ctx.post, "meta_title"));

        const pdo = await adminDb(ctx);
        if (pdo) {
          try {
            const sql = `
                        INSERT INTO \`translations\` (\`lang_code\`, \`trans_key\`, \`trans_val\`, \`updated_at\`)
                        VALUES (:lang, :k, :v, NOW())
                        ON DUPLICATE KEY UPDATE \`trans_val\` = VALUES(\`trans_val\`), \`updated_at\` = NOW()
                    `;
            for (const [k, v] of Object.entries(dict[langCode])) {
              await pdo.execute(sql, named({ ":lang": langCode, ":k": k, ":v": v }));
            }
          } catch (error) {
            console.error(`[Translations] DB save error: ${(error as Error).message}`);
          }
        }

        writeFileSafe(dataPath, jsonEncode(dict, { pretty: true, unescapedUnicode: true }));
        notice = `Translations for ${LANGUAGES[langCode].name} saved successfully in database.`;
      }
    }
  }

  // scandir() lists alphabetically and skips directories.
  const langDir = path.join(SITE_DIR, selectedLang);
  const langFiles: { name: string; rel: string; size: number; mtime: number }[] = [];
  if (fs.existsSync(langDir) && fs.statSync(langDir).isDirectory()) {
    for (const name of fs.readdirSync(langDir).sort()) {
      if (name === "." || name === "..") continue;
      const file = path.join(langDir, name);
      const stat = fs.statSync(file);
      if (!stat.isFile()) continue;
      langFiles.push({ name, rel: `${selectedLang}/${name}`, size: stat.size, mtime: Math.floor(stat.mtimeMs / 1000) });
    }
  }

  const current = dict[selectedLang] ?? {};
  const pageTitle = "Multilingual Translations (6 Languages)";
  const info = LANGUAGES[selectedLang];

  const cards = Object.entries(LANGUAGES)
    .map(([code, lang]) => {
      const on = selectedLang === code;
      return `          <a href="translations.php?lang=${e(code)}" style="text-decoration: none; color: inherit;">
            <div style="background: ${on ? "#17191C" : "#FAF8F4"}; border: 1px solid ${on ? "#C69C50" : "#E6D8C3"}; border-radius: 8px; padding: 1rem; transition: all 0.2s ease; box-shadow: ${on ? "0 4px 15px rgba(198, 156, 80, 0.2)" : "none"};">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                <span style="font-size: 1.5rem;">${lang.flag}</span>
                <span style="font-size: 0.68rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: rgba(16, 185, 129, 0.15); color: #10B981;">
                  ${lang.completeness}%
                </span>
              </div>
              <div style="font-weight: 600; font-size: 0.88rem; color: ${on ? "#C69C50" : "#17191C"};">
                ${e(lang.name)}
              </div>
              <div style="font-size: 0.72rem; color: #8C877E; margin-top: 2px;">
                Directory: /${e(code)}/ • ${lang.pages} Files
              </div>
            </div>
          </a>
`;
    })
    .join("");

  const files = langFiles
    .map(
      (lf) => `                <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #FAF8F4; border: 1px solid #E6D8C3; border-radius: 6px;">
                  <div>
                    <div style="font-weight: 600; color: #17191C; font-size: 0.88rem;">/${e(lf.rel)}</div>
                    <div style="font-size: 0.72rem; color: #8C877E;">
                      ${numberFormat(lf.size / 1024, 1)} KB • Modified ${phpDate("M d, Y H:i", lf.mtime)}
                    </div>
                  </div>
                  <div style="display: flex; gap: 6px;">
                    <a href="../${e(lf.rel)}" target="_blank" rel="noopener noreferrer" class="tt-action-btn" title="View Localized Page in Browser">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
                    </a>
                  </div>
                </div>
`,
    )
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
          <h1 class="tt-page-title">Multilingual Translations (6 Languages)</h1>
          <p class="tt-page-subtitle">Manage internationalized sub-directories, localized booking engines, and editorial hero translations.</p>
        </div>
        <div class="tt-header-actions">
          <a href="../${e(selectedLang)}/" target="_blank" rel="noopener noreferrer" class="tt-btn-gold">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
            <span>Preview ${e(info.name)}</span>
          </a>
          <a href="translations.php?lang=${e(selectedLang)}" class="tt-btn-dark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
            <span>Refresh</span>
          </a>
        </div>
      </div>

      <!-- Language Selector Grid Matching Vienna Day Trip -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 1rem; margin-bottom: 1.5rem;">
${cards}
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem;">
        
        <!-- Left: Localized Key Strings Editor -->
        <div class="tt-table-outer-frame">
          <div style="padding: 1.5rem; background: #FFFFFF; border-radius: 9px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; border-bottom: 1px solid #E6D8C3; padding-bottom: 0.75rem;">
              <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;">
                ${info.flag} Core Lexicon (${e(info.name)})
              </h3>
              <span style="font-size: 0.75rem; color: #C69C50; font-weight: 600;">Direc: ${info.dir.toUpperCase()}</span>
            </div>

            <form method="POST">
              <input type="hidden" name="action" value="save_dict">
              <input type="hidden" name="csrf" value="${e(adminCsrfToken(ctx))}">
              <input type="hidden" name="lang" value="${e(selectedLang)}">

              <div class="tt-form-group" style="margin-bottom: 12px;">
                <label class="tt-form-label">SEO Meta Title (Title Tag)</label>
                <input type="text" name="meta_title" class="tt-form-control" value="${e(current.meta_title ?? "")}">
              </div>

              <div class="tt-form-group" style="margin-bottom: 12px;">
                <label class="tt-form-label">Hero Badge / Service Tag</label>
                <input type="text" name="badge_service" class="tt-form-control" value="${e(current.badge_service ?? "")}">
              </div>

              <div class="tt-form-group" style="margin-bottom: 12px;">
                <label class="tt-form-label">Hero Headline (H1)</label>
                <input type="text" name="hero_title" class="tt-form-control" value="${e(current.hero_title ?? "")}">
              </div>

              <div class="tt-form-group" style="margin-bottom: 12px;">
                <label class="tt-form-label">Hero Subtitle</label>
                <textarea name="hero_subtitle" class="tt-form-control" rows="3">${e(current.hero_subtitle ?? "")}</textarea>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 1.25rem;">
                <div class="tt-form-group">
                  <label class="tt-form-label">Primary CTA Button</label>
                  <input type="text" name="cta_book" class="tt-form-control" value="${e(current.cta_book ?? "")}">
                </div>
                <div class="tt-form-group">
                  <label class="tt-form-label">Secondary CTA Button</label>
                  <input type="text" name="cta_fleet" class="tt-form-control" value="${e(current.cta_fleet ?? "")}">
                </div>
              </div>

              <button type="submit" class="tt-btn-gold" style="width: 100%;">
                Save ${e(info.name)} Lexicon
              </button>
            </form>
          </div>
        </div>

        <!-- Right: Localized Pages Repository -->
        <div class="tt-table-outer-frame">
          <div style="padding: 1.5rem; background: #FFFFFF; border-radius: 9px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; border-bottom: 1px solid #E6D8C3; padding-bottom: 0.75rem;">
              <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.35rem; margin: 0; color: #17191C;">
                Localized Directory Pages (/${e(selectedLang)}/)
              </h3>
              <span style="font-size: 0.75rem; color: #8C877E;">${langFiles.length} HTML Files</span>
            </div>

            <div style="display: flex; flex-direction: column; gap: 10px;">
${files}
            </div>

            <div style="margin-top: 1.5rem; padding: 1rem; background: rgba(198, 156, 80, 0.08); border-radius: 6px; border: 1px solid rgba(198, 156, 80, 0.25); font-size: 0.8rem; color: #8E6B20; line-height: 1.45;">
              <strong style="display: block; margin-bottom: 4px;">🌍 Multi-Language Architecture:</strong>
              Each language operates in an isolated subdirectory with full Schema.org hreflang cross-linking, canonical tags, and localized booking engines.
            </div>
          </div>
        </div>

      </div>

    </div><!-- /.tt-content -->
  </main>
</div>

${ADMIN_FOOTER}`);
}
