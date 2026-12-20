// admin/blogs.php
import fs from "node:fs";
import path from "node:path";
import { html, redirect, str, type AdminContext, type UploadedFile } from "../context";
import { adminCsrfToken, adminRequireAuth, adminRequirePermission, adminVerifyCsrf } from "../auth";
import { deleteBlogArticle, getBlogDetails, listAllBlogs, saveBlogArticle, syncAllBlogsToHub, type BlogDetails } from "../blog-helper";
import { adminHead, sidebar, topbar } from "../layout";
import { sitePath } from "../paths";
import { asciiLower, e, htmlspecialchars, jsonEncode, numberFormat, phpDate, phpEmpty, phpInt, phpTrim, strlen, time, urlencode } from "../php";

type MediaAsset = { name: string; url: string; size: number; mtime: number };

/** PHP's `$a ?: $b` */
const or = (value: string, fallback: string): string => (phpEmpty(value) ? fallback : value);

const ALLOWED_IMAGE_EXTS = ["jpg", "jpeg", "png", "webp", "avif", "svg"];

function jsonResponse(body: unknown): Response {
  return new Response(jsonEncode(body), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } });
}

/** pathinfo($name, PATHINFO_EXTENSION) / PATHINFO_FILENAME */
function pathinfo(name: string): { extension: string; filename: string } {
  const base = name.slice(name.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot === -1 ? { extension: "", filename: base } : { extension: base.slice(dot + 1), filename: base.slice(0, dot) };
}

/** addslashes() */
function addslashes(value: string): string {
  return value.replace(/([\\'"])/g, "\\$1").replace(/\0/g, "\\0");
}

function isDir(dir: string): boolean {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function uploadFeaturedImage(ctx: AdminContext): Response {
  if (!adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
    return jsonResponse({ success: false, error: "Security token (CSRF) verification failed." });
  }

  const upload = ctx.files.image_file;
  const file = upload && typeof (upload as UploadedFile).name === "string" ? (upload as UploadedFile) : null;
  if (!file || phpEmpty(file.name)) {
    return jsonResponse({ success: false, error: "No image file uploaded." });
  }

  const ext = asciiLower(pathinfo(file.name).extension);
  if (!ALLOWED_IMAGE_EXTS.includes(ext)) {
    return jsonResponse({ success: false, error: "Unsupported format. Allowed: JPG, PNG, WebP, AVIF, SVG." });
  }

  if (file.error !== 0) {
    return jsonResponse({ success: false, error: "Upload error code: " + file.error });
  }

  const assetsDir = sitePath("assets");
  if (!isDir(assetsDir)) {
    return jsonResponse({ success: false, error: "Assets directory not found on server." });
  }

  // Clean and sanitize filename
  const rawBase = pathinfo(file.name).filename;
  let cleanBase = asciiLower(rawBase).replace(/[^a-z0-9_-]/g, "-");
  cleanBase = phpTrim(cleanBase, "-").replace(/-+/g, "-");
  if (phpEmpty(cleanBase)) cleanBase = "blog-asset-" + time();

  let targetName = cleanBase + "." + ext;
  let targetPath = path.join(assetsDir, targetName);
  if (fs.existsSync(targetPath)) {
    targetName = cleanBase + "-" + time() + "." + ext;
    targetPath = path.join(assetsDir, targetName);
  }

  try {
    fs.writeFileSync(targetPath, file.data);
  } catch {
    return jsonResponse({ success: false, error: "Failed to save uploaded file to assets folder." });
  }
  return jsonResponse({
    success: true,
    url: "assets/" + targetName,
    filename: targetName,
    size: fs.statSync(targetPath).size,
  });
}

/** Scan Assets for Media Library Picker Modal */
function scanMediaAssets(): MediaAsset[] {
  const mediaAssets: MediaAsset[] = [];
  const assetsScanDir = sitePath("assets");
  if (isDir(assetsScanDir)) {
    const scannedFiles = fs.readdirSync(assetsScanDir).sort();
    for (const sf of scannedFiles) {
      const ext = asciiLower(pathinfo(sf).extension);
      if (ALLOWED_IMAGE_EXTS.includes(ext)) {
        const stat = fs.statSync(path.join(assetsScanDir, sf));
        mediaAssets.push({
          name: sf,
          url: "assets/" + sf,
          size: stat.size,
          mtime: Math.floor(stat.mtimeMs / 1000),
        });
      }
    }
    mediaAssets.sort((a, b) => b.mtime - a.mtime);
  }
  return mediaAssets;
}

export default async function blogs(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "blogs"));
  if (guard) return guard;

  let notice = "";
  let noticeType = "success";
  const isPost = ctx.method === "POST";
  const action = ctx.post.action;

  // Handle Delete
  if (isPost && action !== undefined && action === "delete") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const slugToDelete = str(ctx.post, "slug");
      if (!phpEmpty(slugToDelete) && (await deleteBlogArticle(ctx, slugToDelete))) {
        notice = "Article was safely deleted (a recovery backup was archived in admin/backups/).";
      } else {
        notice = "Could not delete article.";
        noticeType = "err";
      }
    }
  }

  // Handle Full Blog Hub & Sitemap Re-Sync
  if (isPost && action !== undefined && action === "sync_all_hub") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const syncRes = await syncAllBlogsToHub(ctx);
      if (syncRes.success) {
        return redirect("blogs.php?synced=" + phpInt(syncRes.count ?? 0));
      } else {
        notice = syncRes.error ?? "Failed syncing blog hub.";
        noticeType = "err";
      }
    } else {
      notice = "Security verification failed (invalid CSRF token).";
      noticeType = "err";
    }
  }

  // Handle Save / Update
  if (isPost && action !== undefined && action === "save") {
    if (adminVerifyCsrf(ctx, ctx.post.csrf ?? "")) {
      const res = await saveBlogArticle(ctx, ctx.post);
      if (res.success) {
        let target = "blogs.php?saved=" + urlencode(res.slug);
        if (!phpEmpty(res.sync_error)) {
          target += "&sync_error=1";
        }
        return redirect(target);
      } else {
        notice = res.error ?? "Failed saving article.";
        noticeType = "err";
      }
    } else {
      notice = "Security verification failed (invalid CSRF token). Please try again.";
      noticeType = "err";
    }
  }

  // Handle AJAX Featured Image Upload & Save to Media Library
  if (isPost && action !== undefined && action === "upload_featured_image") {
    return uploadFeaturedImage(ctx);
  }

  if (ctx.get.saved !== undefined) {
    if (!phpEmpty(ctx.get.sync_error)) {
      notice = 'Article "' + htmlspecialchars(str(ctx.get, "saved")) + '" was saved, but /blog could not be refreshed automatically. Please use "Sync & Rebuild Hub" and check the server error log if the issue continues.';
      noticeType = "err";
    } else {
      notice = 'Article "' + htmlspecialchars(str(ctx.get, "saved")) + '" was successfully saved and published live!';
    }
  }

  const editSlug = str(ctx.get, "edit");
  const isCreatingNew = ctx.get.new !== undefined;
  let editData: BlogDetails | null = null;

  if (!phpEmpty(editSlug)) {
    editData = await getBlogDetails(ctx, editSlug);
  }

  const mediaAssets = scanMediaAssets();

  const allBlogs = await listAllBlogs(ctx);
  const pageTitle = "Blog CMS & SEO Hub";
  const csrf = adminCsrfToken(ctx);

  const noticeHtml = notice
    ? `
        <div style="background: ${noticeType === "err" ? "#fef2f2" : "#ecfdf5"}; border: 1px solid ${noticeType === "err" ? "#fecaca" : "#a7f3d0"}; color: ${noticeType === "err" ? "#991b1b" : "#065f46"}; padding: 12px 16px; border-radius: 8px; margin-bottom: 1.5rem; display: flex; align-items: center; justify-content: space-between;">
          <span>${e(notice)}</span>
          <a href="blogs.php" style="color: inherit; text-decoration: none; font-weight: 700;">&times;</a>
        </div>
`
    : "";

  let mainHtml: string;
  if (editData || isCreatingNew) {
    // 5-STEP LUXURY BLOG EDITOR (Matching Vienna Day Trip)
    const isEdit = !!editData;
    const formTitle = isEdit ? "Edit Article: " + editData!.title : "Create New Blog Article";
    const formData: BlogDetails = editData ?? {
      file: "",
      slug: "",
      title: "",
      meta_title: "",
      meta_desc: "",
      focus_keyword: "",
      category: "Travel Guides",
      read_time: "5 min read",
      author: "TourlyTransfer Concierge",
      image: "assets/hero_bg_driver_visible.jpg",
      image_alt: "",
      date: phpDate("Y-m-d"),
      content: "",
      schema_json: "",
    };
    const sel = (cat: string) => (formData.category === cat ? "selected" : "");

    mainHtml = `
        <div class="tt-page-header">
          <div class="tt-page-title-box">
            <h1>${e(formTitle)}</h1>
            <p>5-Step Publishing Workflow • Rich Formatting & Google SERP Preview</p>
          </div>
          <a href="blogs.php" class="tt-btn tt-btn-outline">
            &larr; Back to Articles List
          </a>
        </div>

        <form method="POST" action="blogs.php" id="blogForm">
          <input type="hidden" name="action" value="save">
          <input type="hidden" name="csrf" value="${csrf}">

          <div class="tt-card">
            <!-- 5-Step Tab Navigation Bar -->
            <div class="tt-tabs-nav">
              <button type="button" class="tt-tab-btn active" data-tab="tab-basic">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
                1. Basic Information
              </button>
              <button type="button" class="tt-tab-btn" data-tab="tab-image">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                2. Featured Image
              </button>
              <button type="button" class="tt-tab-btn" data-tab="tab-content">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 6h10"/><path d="M6 10h10"/></svg>
                3. Rich Content Editor
              </button>
              <button type="button" class="tt-tab-btn" data-tab="tab-seo">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                4. SEO & Google SERP
              </button>
              <button type="button" class="tt-tab-btn" data-tab="tab-publish">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20"/><path d="m17 5-5-3-5 3"/><path d="m17 19-5 3-5-3"/></svg>
                5. Publishing Workflow
              </button>
            </div>

            <!-- TAB 1: BASIC INFORMATION -->
            <div class="tt-tab-panel active" id="tab-basic">
              <div class="tt-form-group">
                <label class="tt-label" for="blogTitle">Article Headline / Title *</label>
                <input type="text" id="blogTitle" name="title" class="tt-input" value="${e(formData.title)}" placeholder="e.g. Vienna to Budapest Day Trip: Executive Chauffeur Guide 2026" required>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                <div class="tt-form-group">
                  <label class="tt-label" for="blogSlug">URL Slug (File: blog-*.html) *</label>
                  <input type="text" id="blogSlug" name="slug" class="tt-input" value="${e(formData.slug)}" placeholder="vienna-budapest-day-trip" required>
                </div>
                <div class="tt-form-group">
                  <label class="tt-label" for="blogCategory">Category</label>
                  <select id="blogCategory" name="category" class="tt-select">
                    <option value="Travel Guides" ${sel("Travel Guides")}>Travel Guides</option>
                    <option value="Airport Transfers" ${sel("Airport Transfers")}>Airport Transfers</option>
                    <option value="Central Europe Routes" ${sel("Central Europe Routes")}>Central Europe Routes</option>
                    <option value="Executive Fleet" ${sel("Executive Fleet")}>Executive Fleet</option>
                    <option value="Tips & Advice" ${sel("Tips & Advice")}>Tips & Advice</option>
                  </select>
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                <div class="tt-form-group">
                  <label class="tt-label" for="blogAuthor">Author Byline</label>
                  <input type="text" id="blogAuthor" name="author" class="tt-input" value="${e(formData.author)}" placeholder="TourlyTransfer Concierge">
                </div>
                <div class="tt-form-group">
                  <label class="tt-label" for="blogReadTime">Reading Time</label>
                  <input type="text" id="blogReadTime" name="read_time" class="tt-input" value="${e(formData.read_time)}" placeholder="5 min read">
                </div>
              </div>

              <div class="tt-form-group">
                <label class="tt-label" for="blogDesc">Executive Summary / Excerpt *</label>
                <textarea id="blogDesc" name="meta_desc" class="tt-textarea" placeholder="Brief executive overview of the article shown in hero and search snippets..." style="min-height: 90px;">${e(formData.meta_desc)}</textarea>
                <div class="tt-char-counter" id="descCharCount">0 characters</div>
              </div>
            </div>

            <!-- TAB 2: FEATURED IMAGE (Direct Upload + Media Library) -->
            <div class="tt-tab-panel" id="tab-image">
              
              <!-- Luxury Upload Banner matching Vienna Day Trip -->
              <div class="tt-image-upload-banner" id="featuredDropZone">
                <div class="tt-image-upload-icon-circle">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                </div>
                <h4 style="margin: 0 0 0.5rem; font-size: 1.05rem; font-weight: 700; color: #17191C;">
                  Upload High-Resolution Featured Image
                </h4>
                <p style="margin: 0 0 1.25rem; color: #62666D; font-size: 0.85rem;">
                  Saved directly to <code>assets/</code> repository & Media Library. Supports JPG, PNG, WebP, AVIF, and SVG (up to 15MB).
                </p>
                <div style="display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap;">
                  <button type="button" class="tt-btn tt-btn-gold" onclick="document.getElementById('featuredImageFileInput').click()" id="uploadBtn">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                    <span>Select File From Computer</span>
                  </button>
                  <button type="button" class="tt-btn tt-btn-outline" onclick="openMediaPickerModal()">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                    <span>Choose From Media Library</span>
                  </button>
                  <input type="file" id="featuredImageFileInput" accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" style="display:none;" onchange="handleFeaturedImageUpload(this)">
                </div>
                <div id="imageUploadStatus" style="display: none; margin-top: 1rem; font-size: 0.85rem;"></div>
              </div>

              <!-- Image Preview & Metadata Grid -->
              <div style="display: grid; grid-template-columns: minmax(0, 360px) 1fr; gap: 1.75rem; align-items: start;">
                <!-- Left: Preview Frame -->
                <div>
                  <label class="tt-label" style="margin-bottom: 0.5rem;">Live Image Preview</label>
                  <div style="border-radius: 12px; overflow: hidden; border: 1px solid #E6D8C3; background: #0E1013; aspect-ratio: 16/10; display: flex; align-items: center; justify-content: center; position: relative;">
                    <img id="imagePreview" src="../${e(formData.image)}" alt="Preview" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.src='../assets/hero_bg_driver_visible.jpg'">
                    <span id="previewBadges" style="position: absolute; bottom: 8px; right: 8px; background: rgba(17, 24, 32, 0.75); color: #FAF8F4; font-size: 0.7rem; padding: 2px 8px; border-radius: 4px;">16:10 / 16:9 Aspect</span>
                  </div>
                  <div style="display: flex; gap: 0.5rem; margin-top: 0.65rem;">
                    <button type="button" class="tt-btn tt-btn-outline" style="font-size: 0.75rem; padding: 0.35rem 0.65rem; color: #E53E3E; border-color: rgba(229, 62, 62, 0.3);" onclick="removeFeaturedImage()">
                      Clear Image
                    </button>
                  </div>
                </div>

                <!-- Right: Metadata Inputs -->
                <div style="display: flex; flex-direction: column; gap: 1rem;">
                  <div class="tt-form-group">
                    <label class="tt-label" for="blogImage">Featured Image URL / Asset Path</label>
                    <input type="text" id="blogImage" name="image" class="tt-input" value="${e(formData.image)}" placeholder="assets/hero_bg_driver_visible.jpg" oninput="updateImagePreview(this.value)">
                    <span style="font-size: 0.78rem; color: #86868b; margin-top: 4px; display: block;">
                      Auto-populated on upload or from Media Library, or you can paste an external URL.
                    </span>
                  </div>

                  <div class="tt-form-group">
                    <label class="tt-label" for="blogImageAlt">Image Alt Text (SEO & Accessibility)</label>
                    <input type="text" id="blogImageAlt" name="image_alt" class="tt-input" value="${e(formData.image_alt ?? formData.title)}" placeholder="e.g. Prague Day Trip from Vienna Mercedes Chauffeur">
                    <span style="font-size: 0.78rem; color: #86868b; margin-top: 4px; display: block;">
                      Descriptive alt text for Google Image Search rankings and accessibility.
                    </span>
                  </div>

                  <div class="tt-form-group">
                    <label class="tt-label" for="blogImageTitle">Image Hover Tooltip (Title Tag)</label>
                    <input type="text" id="blogImageTitle" name="image_title" class="tt-input" value="${e(formData.title)}" placeholder="e.g. Prague Old Town and Charles Bridge Panorama">
                  </div>
                </div>
              </div>
            </div>

            <!-- TAB 3: RICH CONTENT EDITOR -->
            <div class="tt-tab-panel" id="tab-content">
              <div class="tt-editor-box">
                <!-- Top Bar: Mode switcher & Document paste hint -->
                <div class="tt-editor-top-bar">
                  <div class="tt-editor-modes">
                    <button type="button" class="tt-editor-mode-btn active" id="modeVisual">Visual Editor</button>
                    <button type="button" class="tt-editor-mode-btn" id="modeCode">HTML Code</button>
                  </div>
                  <div style="font-size: 0.75rem; color: #86868b; display: flex; align-items: center; gap: 6px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span><strong>WordPress Style:</strong> Copy & paste directly from Word / Google Docs &mdash; styles & tables auto-clean</span>
                  </div>
                </div>

                <!-- WYSIWYG Formatting Toolbar (Visible in Visual Mode) -->
                <div class="tt-wysiwyg-toolbar" id="wysiwygToolbar">
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('formatBlock', '<h2>')" title="Heading 2"><strong>H2</strong></button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('formatBlock', '<h3>')" title="Heading 3"><strong>H3</strong></button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('formatBlock', '<p>')" title="Paragraph">P</button>
                  <span style="border-right: 1px solid #d1d5db; height: 18px; margin: 0 4px;"></span>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('bold')" title="Bold (Ctrl+B)"><strong>B</strong></button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('italic')" title="Italic (Ctrl+I)"><em>I</em></button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('underline')" title="Underline"><u>U</u></button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('strikeThrough')" title="Strikethrough"><s>S</s></button>
                  <span style="border-right: 1px solid #d1d5db; height: 18px; margin: 0 4px;"></span>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('insertUnorderedList')" title="Bullet List">&bull; List</button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('insertOrderedList')" title="Numbered List">1. List</button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('formatBlock', '<blockquote>')" title="Blockquote">&ldquo; Quote</button>
                  <span style="border-right: 1px solid #d1d5db; height: 18px; margin: 0 4px;"></span>
                  <button type="button" class="tt-wysiwyg-btn" onclick="insertLinkPrompt()" title="Insert Link">&#128279; Link</button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="insertVisualTable()" title="Insert Clean Table">&#9638; Table</button>
                  <button type="button" class="tt-wysiwyg-btn" onclick="formatDoc('removeFormat')" title="Clear Formatting">&#10006; Clear</button>
                </div>

                <!-- Visual Editable Canvas -->
                <div id="visualCanvas" class="tt-editor-canvas" contenteditable="true">${formData.content}</div>

                <!-- Code Textarea (Hidden in Visual Mode) -->
                <textarea id="articleContent" name="content" class="tt-textarea" style="display: none; min-height: 420px; font-family: var(--tt-font-mono); font-size: 0.88rem; line-height: 1.6; border: none; border-radius: 0;" placeholder="<h2>1. Overview of the Journey</h2>&#10;<p>Write your detailed article paragraphs here...</p>">${e(formData.content)}</textarea>

                <!-- Bottom Stats Bar -->
                <div class="tt-editor-wordcount-bar">
                  <span id="editorWordCount">0 words</span>
                  <span id="editorReadTime">~1 min read</span>
                </div>
              </div>
            </div>

            <!-- TAB 4: SEO & GOOGLE SERP PREVIEW (Matching Vienna Day Trip) -->
            <div class="tt-tab-panel" id="tab-seo">
              
              <!-- Google Search Result Preview Card at VERY TOP -->
              <div class="tt-serp-box-wrap">
                <div class="tt-serp-header-label">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                  <span>Google Search Result Preview (SERP)</span>
                </div>
                <div class="tt-serp-card-inner">
                  <div class="tt-serp-url" id="serpUrl">
                    <span>https://tourlytransfer.com &rsaquo; blog &rsaquo; <span id="serpSlugText">${e(or(formData.slug, "article-slug").replace(/^blog-/, ""))}</span></span>
                  </div>
                  <div class="tt-serp-title" id="serpTitle" onclick="document.getElementById('metaTitle').focus()">
                    ${e(or(formData.meta_title, or(formData.title, "Article Title")))}
                  </div>
                  <div class="tt-serp-desc" id="serpDesc" onclick="document.getElementById('metaDescSeo').focus()">
                    ${e(or(formData.meta_desc, "Article executive summary snippet displayed on Google Search results..."))}
                  </div>
                </div>
              </div>

              <!-- Main SEO Inputs Grid -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin-bottom: 1.25rem;">
                <div class="tt-form-group">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <label class="tt-label" for="metaTitle" style="margin: 0;">SEO Meta Title *</label>
                    <span class="tt-char-counter" id="metaTitleCharCounter" style="margin: 0;">0 / 60 characters</span>
                  </div>
                  <input type="text" id="metaTitle" name="meta_title" class="tt-input" value="${e(or(formData.meta_title, formData.title))}" placeholder="Article Title | TourlyTransfer Vienna" oninput="updateSerpLive()">
                  <span style="font-size: 0.74rem; color: #86868b; margin-top: 3px; display: block;">Optimal length: 50–60 characters.</span>
                </div>

                <div class="tt-form-group">
                  <label class="tt-label" for="focusKeyword">Focus Keyword / Target Query</label>
                  <input type="text" id="focusKeyword" name="focus_keyword" class="tt-input" value="${e(formData.focus_keyword ?? "")}" placeholder="e.g. Prague day trip from Vienna, Vienna to Prague chauffeur">
                  <span style="font-size: 0.74rem; color: #86868b; margin-top: 3px; display: block;">Primary query this article targets for Google rankings.</span>
                </div>
              </div>

              <!-- Meta Description Row -->
              <div class="tt-form-group" style="margin-bottom: 1.25rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                  <label class="tt-label" for="metaDescSeo" style="margin: 0;">SEO Meta Description *</label>
                  <span class="tt-char-counter" id="metaDescCharCounter" style="margin: 0;">0 / 160 characters (Optimal: 140–160)</span>
                </div>
                <textarea id="metaDescSeo" name="meta_desc_seo" class="tt-textarea" style="min-height: 80px;" placeholder="Engaging 140-160 character description for Google search snippets..." oninput="updateSerpLive()">${e(formData.meta_desc)}</textarea>
              </div>

              <!-- Canonical URL & Secondary Keywords -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin-bottom: 1.5rem;">
                <div class="tt-form-group">
                  <label class="tt-label" for="additionalKeywords">Additional Keywords (Comma-separated)</label>
                  <input type="text" id="additionalKeywords" name="keywords" class="tt-input" value="${e(formData.focus_keyword ?? "")}" placeholder="Vienna Chauffeur, Prague Tour, Charles Bridge">
                </div>
                <div class="tt-form-group">
                  <label class="tt-label" for="canonicalUrl">Canonical URL</label>
                  <input type="text" id="canonicalUrl" name="canonical_url" class="tt-input" value="https://tourlytransfer.com/blog-${e(or(formData.slug, "article").replace(/^blog-/, ""))}.html" placeholder="https://tourlytransfer.com/blog/...">
                </div>
              </div>

              <!-- Social Media Sharing (Open Graph) Preview -->
              <div style="border-top: 1px solid #E6D8C3; padding-top: 1.25rem;">
                <h4 style="margin: 0 0 1rem; font-size: 0.95rem; font-weight: 700; color: #17191C;">
                  Social Media Sharing (Open Graph Preview)
                </h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                  <div class="tt-form-group">
                    <label class="tt-label" for="ogTitle">OG Title (Facebook, LinkedIn, X)</label>
                    <input type="text" id="ogTitle" name="og_title" class="tt-input" value="${e(formData.title)}">
                  </div>
                  <div class="tt-form-group">
                    <label class="tt-label" for="ogImage">OG Image URL</label>
                    <input type="text" id="ogImage" name="og_image" class="tt-input" value="${e(formData.image)}">
                  </div>
                </div>
              </div>

              <!-- Schema Markup (JSON-LD Structured Data) Section Matching Vienna Day Trip -->
              <div style="border-top: 1px solid #E6D8C3; padding-top: 1.25rem; margin-top: 1.25rem;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem; flex-wrap: wrap; gap: 10px;">
                  <div>
                    <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: #17191C; display: flex; align-items: center; gap: 8px;">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#C69C50" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                      <span>Custom JSON-LD Schema Markup (Structured Data)</span>
                    </h4>
                    <span style="font-size: 0.76rem; color: #7A7468; margin-top: 2px; display: block;">
                      Search engine rich snippets (BlogPosting, FAQPage, HowTo, TouristAttraction).
                    </span>
                  </div>

                  <!-- Schema Action Buttons -->
                  <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                    <button type="button" class="tt-btn tt-btn-outline" style="font-size: 0.75rem; padding: 4px 10px;" onclick="generateBlogPostingSchema()" title="Generate standard schema using current article inputs">
                      ⚡ Auto-Generate Schema
                    </button>
                    <button type="button" class="tt-btn tt-btn-outline" style="font-size: 0.75rem; padding: 4px 10px;" onclick="insertFaqSchema()" title="Insert FAQPage schema template">
                      + Insert FAQ Schema
                    </button>
                    <button type="button" class="tt-btn tt-btn-outline" style="font-size: 0.75rem; padding: 4px 10px;" onclick="formatSchemaJson()" title="Format and indent JSON">
                      Format JSON
                    </button>
                    <button type="button" class="tt-btn tt-btn-outline" style="font-size: 0.75rem; padding: 4px 10px; color: #991b1b; border-color: #fecaca;" onclick="clearSchemaJson()" title="Clear custom schema">
                      Clear
                    </button>
                  </div>
                </div>

                <div class="tt-form-group">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <label class="tt-label" for="schemaJson" style="margin: 0; font-weight: 600;">
                      JSON-LD Structured Data
                    </label>
                    <div id="schemaValidationBadge" style="font-size: 0.72rem; padding: 2px 8px; border-radius: 4px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; background: rgba(16, 185, 129, 0.1); color: #059669; border: 1px solid rgba(16, 185, 129, 0.3);">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                      <span id="schemaValidationText">Valid JSON-LD (or leave blank for standard BlogPosting)</span>
                    </div>
                  </div>

                  <textarea 
                    id="schemaJson" 
                    name="schema_json" 
                    class="tt-textarea" 
                    rows="9" 
                    style="font-family: var(--tt-font-mono); font-size: 0.82rem; line-height: 1.5; background: #1A222D; color: #E5E7EB; border: 1px solid rgba(201, 163, 91, 0.3); border-radius: 6px; padding: 12px;" 
                    placeholder='{ "@context": "https://schema.org", "@type": "BlogPosting", ... }'
                    oninput="validateSchemaLive()"
                  >${e(formData.schema_json ?? "")}</textarea>

                  <small style="color: #7A7468; margin-top: 5px; display: block; font-size: 0.75rem;">
                    Leave blank to automatically use standard TourlyTransfer <code>BlogPosting</code> and <code>BreadcrumbList</code> schema. You can also paste custom JSON-LD schema (e.g. FAQPage, TouristAttraction) for rich Google search result features.
                  </small>
                </div>
              </div>

            </div>

            <!-- TAB 5: PUBLISHING WORKFLOW -->
            <div class="tt-tab-panel" id="tab-publish">
              <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 1.25rem; margin-bottom: 1.5rem;">
                <div style="font-weight: 600; color: #065f46; margin-bottom: 0.25rem;">Production Publishing Ready</div>
                <p style="font-size: 0.85rem; color: #047857; margin: 0;">
                  Clicking "Publish & Save Article" generates the production static HTML page, updates Schema.org metadata, and archives an instant backup in <code>admin/backups/</code>.
                </p>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; max-width: 600px; margin-bottom: 1.5rem;">
                <div class="tt-form-group">
                  <label class="tt-label" for="publishDate">Publication Date</label>
                  <input type="date" id="publishDate" name="publish_date" class="tt-input" value="${e(formData.date ?? phpDate("Y-m-d"))}">
                  <span style="font-size: 0.75rem; color: #86868b; margin-top: 4px; display: block;">
                    Controls Schema.org publish timestamp and table sorting order.
                  </span>
                </div>
                <div class="tt-form-group">
                  <label class="tt-label" for="publishStatus">Publication Status</label>
                  <select id="publishStatus" name="status" class="tt-select">
                    <option value="PUBLISHED" selected>Published (Live Immediately)</option>
                    <option value="DRAFT">Draft Snapshot</option>
                  </select>
                  <span style="font-size: 0.75rem; color: #86868b; margin-top: 4px; display: block;">
                    Publicly accessible on tourlytransfer.com
                  </span>
                </div>
              </div>

              <div style="display: flex; gap: 1rem;">
                <button type="submit" class="tt-btn tt-btn-gold" style="font-size: 0.95rem; padding: 0.8rem 2rem;">
                  &check; Publish & Save Article Live
                </button>
                <a href="blogs.php" class="tt-btn tt-btn-outline">
                  Cancel
                </a>
              </div>
            </div>

          </div>
        </form>

        <script>
        function updateImagePreview(src) {
          const img = document.getElementById('imagePreview');
          if (img) img.src = '../' + src;
        }

        function insertLinkPrompt() {
          const url = prompt('Enter link URL (e.g. https://... or /booking.html):');
          if (url) {
            formatDoc('createLink', url);
          }
        }

        function insertTag(openTag, closeTag) {
          const ta = document.getElementById('articleContent');
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          const text = ta.value;
          const selected = text.substring(start, end) || 'Sample text';
          ta.value = text.substring(0, start) + openTag + selected + closeTag + text.substring(end);
          ta.focus();
        }

${String.raw`        function insertTableTemplate() {
          const tableHtml = '\n<div class="table-responsive" style="overflow-x:auto; margin: 1.5rem 0;">\n' +
            '  <table style="width: 100%; border-collapse: collapse; background: transparent;">\n' +
            '    <thead>\n' +
            '      <tr style="border-bottom: 2px solid #e5e5ea; background: rgba(201, 163, 91, 0.08);">\n' +
            '        <th style="padding: 10px; text-align: left;">Feature / Location</th>\n' +
            '        <th style="padding: 10px; text-align: left;">Standard Route</th>\n' +
            '        <th style="padding: 10px; text-align: left;">Executive Service</th>\n' +
            '      </tr>\n' +
            '    </thead>\n' +
            '    <tbody>\n' +
            '      <tr style="border-bottom: 1px solid #e5e5ea;">\n' +
            '        <td style="padding: 10px;">Travel Time</td>\n' +
            '        <td style="padding: 10px;">Approx 2h 30m</td>\n' +
            '        <td style="padding: 10px;">Door-to-door direct</td>\n' +
            '      </tr>\n' +
            '    </tbody>\n' +
            '  </table>\n' +
            '</div>\n';
          insertTag(tableHtml, '');
        }`}
        </script>

`;
  } else {
    // ARTICLES DIRECTORY (List View Matching Vienna Day Trip)
    const rows = !allBlogs.length
      ? `
                    <tr>
                      <td colspan="6" style="text-align: center; padding: 2.5rem; color: #86868b;">
                        No blog articles found. Click "+ Create Article" to publish your first post!
                      </td>
                    </tr>
`
      : allBlogs
          .map(
            (b) => `
                      <tr data-category="${e(b.category)}" data-status="PUBLISHED">
                        <td style="width: 80px;">
                          <div class="tt-blog-thumb-frame">
                            <img src="../${e(b.image)}" alt="" onerror="this.src='../assets/hero_bg_driver_visible.jpg'">
                          </div>
                        </td>
                        <td style="max-width: 440px;">
                          <div class="tt-blog-row-title">
                            ${e(b.title)}
                          </div>
                          <div class="tt-blog-row-slug">
                            /blog/${e(b.slug.replace(/^blog-/, ""))}/
                          </div>
${!phpEmpty(b.meta_desc)
  ? `                            <div class="tt-blog-meta-desc-box" title="SEO Meta Description (${strlen(b.meta_desc)} chars)">
                              <span class="tt-meta-badge">${strlen(b.meta_desc)} chars</span>
                              ${e(b.meta_desc)}
                            </div>
`
  : `                            <div class="tt-blog-meta-desc-missing">
                              &bull; Missing Meta Description (Add in SEO Tab)
                            </div>
`}                        </td>
                        <td>
                          <span class="tt-blog-cat-badge">${e(b.category)}</span>
                        </td>
                        <td>
                          <div style="font-size: 0.84rem; font-weight: 600; color: #17191C;">${e(b.author)}</div>
                          <div style="font-size: 0.74rem; color: #8C877E; margin-top: 2px;">${e(b.date)}</div>
                        </td>
                        <td>
                          <span class="tt-badge-published">PUBLISHED</span>
                        </td>
                        <td class="no-export" style="text-align: right;">
                          <div style="display: inline-flex; gap: 6px; justify-content: flex-end;">
                            <a href="../${e(b.file)}" target="_blank" rel="noopener noreferrer" class="tt-action-btn" title="Preview public page">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                            </a>
                            <a href="blogs.php?edit=${urlencode(b.slug)}" class="tt-action-btn" title="Edit article">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            </a>
                            <button type="button" class="tt-action-btn-danger" title="Delete article" onclick="openDoubleVerifyDeleteModal('${e(b.slug)}', '${addslashes(htmlspecialchars(b.title))}')">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                            </button>
                          </div>
                        </td>
                      </tr>
`,
          )
          .join("");

    mainHtml = `
        <div class="tt-page-header">
          <div class="tt-page-title-box">
            <h1 class="tt-page-title">Travel Journal CMS (${allBlogs.length} Articles)</h1>
            <p class="tt-page-sub">Growthora-powered luxury editorial CMS: author articles, manage persistent media, optimize SEO, and control publishing.</p>
          </div>
          <div class="tt-header-actions">
            <a href="blogs.php?new=1" class="tt-btn tt-btn-gold">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>Create Article</span>
            </a>
            <form method="POST" style="display: inline-block; margin: 0;">
              <input type="hidden" name="csrf" value="${e(csrf)}">
              <input type="hidden" name="action" value="sync_all_hub">
              <button type="submit" class="tt-btn tt-btn-outline" title="Rebuild /blog cards and sitemap from all published articles">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
                <span>Sync &amp; Rebuild Hub</span>
              </button>
            </form>
            <button type="button" class="tt-btn tt-btn-outline" onclick="location.reload();" title="Refresh articles list">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <!-- Filter and Search Bar Matching Screenshot -->
        <div class="tt-filter-card-dark">
          <div class="tt-search-form">
            <div class="tt-search-box-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="tableSearch" placeholder="Search by article title, slug, or content...">
            </div>
            <button type="button" class="tt-btn tt-btn-gold" style="border-radius: 8px; padding: 0.72rem 1.6rem; font-weight: 600;" onclick="document.getElementById('tableSearch').dispatchEvent(new Event('input'))">Search</button>
          </div>

          <div class="tt-filter-status-row">
            <input type="hidden" id="statusFilter" value="ALL">
            <div class="tt-status-pills">
              <span class="tt-status-label">STATUS:</span>
              <button type="button" class="tt-pill-btn active" data-status="ALL" onclick="setStatusFilter('ALL', this)">ALL</button>
              <button type="button" class="tt-pill-btn" data-status="PUBLISHED" onclick="setStatusFilter('PUBLISHED', this)">PUBLISHED</button>
              <button type="button" class="tt-pill-btn" data-status="DRAFT" onclick="setStatusFilter('DRAFT', this)">DRAFT</button>
            </div>

            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <select id="categoryFilter" class="tt-select" style="min-width: 180px; height: 36px; background: #0E1013; color: #EAE6DF; border-color: rgba(198, 156, 80, 0.3);">
                <option value="ALL">All Categories</option>
                <option value="Travel Guides">Travel Guides</option>
                <option value="Airport Transfers">Airport Transfers</option>
                <option value="Central Europe Routes">Central Europe Routes</option>
                <option value="Executive Fleet">Executive Fleet</option>
                <option value="Tips & Advice">Tips & Advice</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Blog Posts Table in Outer Dark Frame -->
        <div class="tt-table-outer-frame">
          <div class="tt-table-card-inner">
            <div class="tt-table-wrapper">
              <table class="tt-table" id="dataTable">
                <thead>
                  <tr>
                    <th style="width: 80px;">FEATURED IMAGE</th>
                    <th>TITLE & SLUG</th>
                    <th>CATEGORY</th>
                    <th>AUTHOR</th>
                    <th>STATUS</th>
                    <th class="no-export" style="text-align: right;">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
${rows}                </tbody>
              </table>
            </div>

            <!-- Table Pagination Bar -->
            <div class="tt-pagination-bar" id="paginationBar">
              <span class="tt-pagination-info" id="paginationInfo">Showing 1 to 15 of ${allBlogs.length} articles (Sorted: Newest First)</span>
              <div class="tt-pagination-btns">
                <button type="button" class="tt-pagination-btn" id="prevPageBtn" disabled>&larr; Previous</button>
                <span class="tt-pagination-page-pill" id="pageNumberPill">Page 1</span>
                <button type="button" class="tt-pagination-btn" id="nextPageBtn">Next &rarr;</button>
              </div>
            </div>
          </div>
        </div>

        <script>
        window.setStatusFilter = function(st, btn) {
          document.querySelectorAll('.tt-pill-btn').forEach(b => b.classList.remove('active'));
          if (btn) btn.classList.add('active');
          const sf = document.getElementById('statusFilter');
          if (sf) {
            sf.value = st;
            sf.dispatchEvent(new Event('change'));
          }
        };
        </script>

`;
  }

  const mediaItems = mediaAssets
    .map(
      (asset) => `
          <div class="media-pick-item" data-filename="${e(asciiLower(asset.name))}" onclick="selectMediaAsset('${e(asset.url)}')" style="background: #FFFFFF; border: 1px solid #E6D8C3; border-radius: 8px; overflow: hidden; cursor: pointer; transition: all 0.2s ease;">
            <div style="aspect-ratio: 16/10; background: #FAF8F4; overflow: hidden; display: flex; align-items: center; justify-content: center;">
              <img src="../${e(asset.url)}" alt="${e(asset.name)}" loading="lazy" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='../assets/favicon.svg'">
            </div>
            <div style="padding: 8px;">
              <div style="font-size: 0.75rem; font-weight: 600; color: #17191C; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${e(asset.name)}">
                ${e(asset.name)}
              </div>
              <div style="font-size: 0.68rem; color: #8C877E; margin-top: 2px;">
                ${numberFormat(asset.size / 1024, 0)} KB
              </div>
            </div>
          </div>
`,
    )
    .join("");

  const page = `${adminHead(pageTitle)}<body>

<div class="tt-admin-shell">
  <!-- Sidebar -->
  ${await sidebar(ctx)}
  <!-- Main Content Area -->
  <main class="tt-main-area">
    ${topbar(pageTitle)}
    <div class="tt-content">
      
      <!-- Notice Alert -->
${noticeHtml}${mainHtml}
    </div>
  </main>
</div>

<!-- =====================================================================
     DOUBLE VERIFICATION DELETE MODAL
     (Accidental Deletion Prevention: Requires Typing 'DELETE')
     ===================================================================== -->
<div class="tt-modal-backdrop" id="deleteConfirmModal">
  <div class="tt-modal" style="max-width: 480px;">
    <div class="tt-modal-header" style="border-bottom-color: #fee2e2; background: #fff5f5;">
      <div style="display: flex; align-items: center; gap: 0.5rem; color: #dc2626;">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <h3 class="tt-modal-title" style="color: #b91c1c; font-size: 1.15rem;">Double Verification Required</h3>
      </div>
      <button type="button" class="tt-modal-close" onclick="closeModal('deleteConfirmModal')">&times;</button>
    </div>
    
    <form method="POST" action="blogs.php" id="doubleDeleteForm">
      <input type="hidden" name="action" value="delete">
      <input type="hidden" name="slug" id="deleteFormSlug" value="">
      <input type="hidden" name="csrf" value="${csrf}">

      <div class="tt-modal-body">
        <p style="font-size: 0.9rem; color: #374151; margin-bottom: 0.75rem;">
          You are about to permanently delete this published article from the live website:
        </p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; margin-bottom: 1rem;">
          <div style="font-weight: 700; color: #0f172a; font-size: 0.95rem;" id="deleteModalArticleTitle">Article Title</div>
          <div style="font-family: var(--tt-font-mono); font-size: 0.78rem; color: #64748b; margin-top: 4px;" id="deleteModalArticleSlug">blog-slug.html</div>
        </div>

        <div class="tt-danger-box">
          <div class="tt-danger-prompt">
            To prevent accidental deletion, please type <span style="background: #fee2e2; padding: 2px 6px; border-radius: 4px; font-family: var(--tt-font-mono); color: #991b1b; font-weight: 700;">DELETE</span> below to confirm:
          </div>
          <input type="text" id="deleteVerifyInput" class="tt-input tt-delete-input" placeholder="Type DELETE to unlock" autocomplete="off">
          <div style="font-size: 0.75rem; color: #6b7280; margin-top: 6px;">
            Note: An instant recovery snapshot will still be safeguarded in <code>admin/backups/</code>.
          </div>
        </div>
      </div>

      <div class="tt-modal-footer">
        <button type="button" class="tt-btn tt-btn-outline" onclick="closeModal('deleteConfirmModal')">
          Cancel
        </button>
        <button type="submit" class="tt-btn" id="confirmDeleteBtn" disabled style="opacity: 0.4; cursor: not-allowed; background: #dc2626; border-color: #dc2626; color: #fff;">
          Permanently Delete Article
        </button>
      </div>
    </form>
  </div>
</div>

<!-- =====================================================================
     MEDIA LIBRARY ASSET PICKER MODAL
     ===================================================================== -->
<div id="mediaPickerModal" class="tt-modal-overlay" style="display: none;">
  <div class="tt-modal-card" style="max-width: 860px; width: 95%;">
    <div class="tt-modal-header">
      <div>
        <span style="font-size: 0.72rem; color: #C69C50; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Media Asset Repository</span>
        <h3 style="font-family: 'Cormorant Garamond', Georgia, serif; font-size: 1.4rem; margin: 0; color: #17191C;">
          Select Featured Image From Media Library (${mediaAssets.length} Assets)
        </h3>
      </div>
      <button type="button" class="tt-modal-close" onclick="closeMediaPickerModal()">&times;</button>
    </div>
    
    <div style="padding: 1.25rem 1.5rem; border-bottom: 1px solid #E6D8C3; background: #FAF8F4;">
      <input type="text" id="mediaPickerSearch" class="tt-input" placeholder="Search by asset filename..." oninput="filterMediaPicker()" style="background: #FFFFFF;">
    </div>

    <div style="padding: 1.5rem; max-height: 480px; overflow-y: auto;">
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 1rem;" id="mediaPickerGrid">
${mediaItems}      </div>
      <div id="mediaPickerNoResults" style="display: none; text-align: center; padding: 2rem; color: #8C877E; font-size: 0.9rem;">
        No media assets found matching the search query.
      </div>
    </div>

    <div style="padding: 1rem 1.5rem; border-top: 1px solid #E6D8C3; background: #FAF8F4; display: flex; justify-content: space-between; align-items: center;">
      <span style="font-size: 0.78rem; color: #8C877E;">Click any asset to instantly attach as Featured Image.</span>
      <button type="button" class="tt-btn tt-btn-outline" onclick="closeMediaPickerModal()">Cancel</button>
    </div>
  </div>
</div>

${String.raw`<script>
// Featured Image Direct Upload Handler (Saves to assets/ & Media Library)
function handleFeaturedImageUpload(input) {
  const file = input.files[0];
  if (!file) return;

  const statusEl = document.getElementById('imageUploadStatus');
  const uploadBtn = document.getElementById('uploadBtn');

  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.innerHTML = '<div style="background: rgba(198, 156, 80, 0.12); color: #8E6B20; border: 1px solid rgba(198, 156, 80, 0.35); border-radius: 6px; padding: 10px; font-weight: 600;">⏳ Uploading "' + file.name + '" to server assets & Media Library...</div>';
  }
  if (uploadBtn) uploadBtn.disabled = true;

  const formData = new FormData();
  formData.append('action', 'upload_featured_image');
  formData.append('csrf', '${csrf}');
  formData.append('image_file', file);

  fetch('blogs.php', {
    method: 'POST',
    body: formData
  })
  .then(res => res.json())
  .then(data => {
    if (uploadBtn) uploadBtn.disabled = false;
    if (data.success) {
      if (statusEl) {
        statusEl.innerHTML = '<div style="background: rgba(16, 185, 129, 0.1); color: #059669; border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 6px; padding: 10px; font-weight: 600;">✓ Asset "' + data.filename + '" uploaded successfully and saved to Media Library!</div>';
      }
      document.getElementById('blogImage').value = data.url;
      updateImagePreview(data.url);

      const ogImg = document.getElementById('ogImage');
      if (ogImg) ogImg.value = data.url;
    } else {
      if (statusEl) {
        statusEl.innerHTML = '<div style="background: rgba(239, 68, 68, 0.1); color: #DC2626; border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 6px; padding: 10px; font-weight: 600;">✗ Upload failed: ' + (data.error || 'Server error') + '</div>';
      }
    }
  })
  .catch(err => {
    if (uploadBtn) uploadBtn.disabled = false;
    if (statusEl) {
      statusEl.innerHTML = '<div style="background: rgba(239, 68, 68, 0.1); color: #DC2626; border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 6px; padding: 10px; font-weight: 600;">✗ Network error occurred while uploading. Please check connection.</div>';
    }
  });
}

function updateImagePreview(url) {
  const prev = document.getElementById('imagePreview');
  if (!prev) return;
  if (!url) {
    prev.src = '../assets/hero_bg_driver_visible.jpg';
    return;
  }
  const cleanUrl = url.startsWith('http') ? url : ('../' + url.replace(/^\.\.\//, ''));
  prev.src = cleanUrl;
}

function removeFeaturedImage() {
  const imgInput = document.getElementById('blogImage');
  if (imgInput) imgInput.value = '';
  updateImagePreview('');
  const statusEl = document.getElementById('imageUploadStatus');
  if (statusEl) statusEl.style.display = 'none';
}

function openMediaPickerModal() {
  document.getElementById('mediaPickerModal').style.display = 'flex';
}

function closeMediaPickerModal() {
  document.getElementById('mediaPickerModal').style.display = 'none';
}

function selectMediaAsset(url) {
  document.getElementById('blogImage').value = url;
  updateImagePreview(url);
  const ogImg = document.getElementById('ogImage');
  if (ogImg) ogImg.value = url;
  closeMediaPickerModal();
}

function filterMediaPicker() {
  const q = (document.getElementById('mediaPickerSearch').value || '').trim().toLowerCase();
  const items = document.querySelectorAll('.media-pick-item');
  let count = 0;
  items.forEach(it => {
    const fn = it.getAttribute('data-filename') || '';
    if (!q || fn.includes(q)) {
      it.style.display = 'block';
      count++;
    } else {
      it.style.display = 'none';
    }
  });
  const noRes = document.getElementById('mediaPickerNoResults');
  if (noRes) noRes.style.display = (count === 0) ? 'block' : 'none';
}

// Live SERP Preview Updater
function updateSerpLive() {
  const titleInput = document.getElementById('metaTitle');
  const descInput = document.getElementById('metaDescSeo');
  const slugInput = document.getElementById('blogSlug');

  const titleVal = titleInput ? titleInput.value : '';
  const descVal = descInput ? descInput.value : '';
  const slugVal = slugInput ? slugInput.value.replace(/^blog-/, '') : '';

  const serpTitle = document.getElementById('serpTitle');
  const serpDesc = document.getElementById('serpDesc');
  const serpSlug = document.getElementById('serpSlugText');

  if (serpTitle) serpTitle.innerText = titleVal || 'Article Headline Preview';
  if (serpDesc) serpDesc.innerText = descVal || 'Article snippet preview as it appears on Google Search results...';
  if (serpSlug) serpSlug.innerText = slugVal || 'article-slug';

  const tCount = titleVal.length;
  const dCount = descVal.length;

  const tBadge = document.getElementById('metaTitleCharCounter');
  if (tBadge) {
    tBadge.innerText = tCount + ' / 60 characters';
    tBadge.style.color = (tCount >= 45 && tCount <= 62) ? '#10B981' : (tCount > 62 ? '#EF4444' : '#8C877E');
  }

  const dBadge = document.getElementById('metaDescCharCounter');
  if (dBadge) {
    dBadge.innerText = dCount + ' / 160 characters (Optimal: 140–160)';
    dBadge.style.color = (dCount >= 135 && dCount <= 165) ? '#10B981' : (dCount > 165 ? '#EF4444' : '#8C877E');
  }
}

// Run on load
document.addEventListener('DOMContentLoaded', () => {
  updateSerpLive();
  validateSchemaLive();
});

// ==============================================================
// SCHEMA MARKUP (JSON-LD) HELPER FUNCTIONS
// ==============================================================
function validateSchemaLive() {
  const textarea = document.getElementById('schemaJson');
  const badge = document.getElementById('schemaValidationBadge');
  const badgeText = document.getElementById('schemaValidationText');
  if (!textarea || !badge || !badgeText) return true;

  const val = textarea.value.trim();
  if (!val) {
    badge.style.background = 'rgba(16, 185, 129, 0.1)';
    badge.style.color = '#059669';
    badge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    badgeText.innerText = 'Standard Auto BlogPosting (Default)';
    return true;
  }

  try {
    JSON.parse(val);
    badge.style.background = 'rgba(16, 185, 129, 0.1)';
    badge.style.color = '#059669';
    badge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    badgeText.innerText = 'Valid JSON-LD Schema';
    return true;
  } catch (err) {
    badge.style.background = 'rgba(239, 68, 68, 0.1)';
    badge.style.color = '#dc2626';
    badge.style.borderColor = 'rgba(239, 68, 68, 0.3)';
    badgeText.innerText = 'Invalid JSON: ' + err.message;
    return false;
  }
}

function generateBlogPostingSchema() {
  const title = (document.getElementById('articleTitle')?.value || document.getElementById('metaTitle')?.value || 'Article Headline').trim();
  const desc = (document.getElementById('metaDescSeo')?.value || '').trim();
  const image = (document.getElementById('blogImage')?.value || 'assets/hero_bg_driver_visible.jpg').trim();
  const date = (document.getElementById('publishDate')?.value || new Date().toISOString().split('T')[0]).trim();
  const author = (document.getElementById('blogAuthor')?.value || 'TourlyTransfer Concierge').trim();
  const slug = (document.getElementById('blogSlug')?.value || 'article').trim().replace(/^blog-/, '');
  const cleanUrl = 'https://tourlytransfer.com/blog-' + slug;

  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": cleanUrl
    },
    "headline": title,
    "description": desc,
    "image": [
      "https://tourlytransfer.com/" + image
    ],
    "datePublished": date,
    "dateModified": new Date().toISOString().split('T')[0],
    "author": {
      "@type": "Person",
      "name": author
    },
    "publisher": {
      "@type": "Organization",
      "name": "TourlyTransfer",
      "logo": {
        "@type": "ImageObject",
        "url": "https://tourlytransfer.com/assets/favicon.svg"
      }
    }
  };

  const textarea = document.getElementById('schemaJson');
  if (textarea) {
    textarea.value = JSON.stringify(schema, null, 2);
    validateSchemaLive();
  }
}

function insertFaqSchema() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "How long is the transfer from Vienna?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The transfer takes approximately 1 to 2 hours depending on your exact destination and traffic conditions."
        }
      },
      {
        "@type": "Question",
        "name": "Are child safety seats available upon request?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Yes, premium Mercedes child seats and boosters are provided complimentary upon advance reservation."
        }
      }
    ]
  };

  const textarea = document.getElementById('schemaJson');
  if (textarea) {
    const existing = textarea.value.trim();
    if (existing) {
      try {
        const parsed = JSON.parse(existing);
        if (Array.isArray(parsed)) {
          parsed.push(faqSchema);
          textarea.value = JSON.stringify(parsed, null, 2);
        } else if (parsed['@graph']) {
          parsed['@graph'].push(faqSchema);
          textarea.value = JSON.stringify(parsed, null, 2);
        } else {
          const graph = {
            "@context": "https://schema.org",
            "@graph": [parsed, faqSchema]
          };
          textarea.value = JSON.stringify(graph, null, 2);
        }
      } catch (e) {
        textarea.value = JSON.stringify(faqSchema, null, 2);
      }
    } else {
      textarea.value = JSON.stringify(faqSchema, null, 2);
    }
    validateSchemaLive();
  }
}

function formatSchemaJson() {
  const textarea = document.getElementById('schemaJson');
  if (!textarea) return;
  const val = textarea.value.trim();
  if (!val) return;
  try {
    const parsed = JSON.parse(val);
    textarea.value = JSON.stringify(parsed, null, 2);
    validateSchemaLive();
  } catch (err) {
    alert('Cannot format invalid JSON: ' + err.message);
  }
}

function clearSchemaJson() {
  const textarea = document.getElementById('schemaJson');
  if (textarea) {
    textarea.value = '';
    validateSchemaLive();
  }
}

// Hook form submit to guard against malformed JSON in schema
const bForm = document.getElementById('blogForm');
if (bForm) {
  bForm.addEventListener('submit', function(e) {
    if (!validateSchemaLive()) {
      e.preventDefault();
      alert('Custom Schema Markup is not valid JSON. Please correct it in Step 4 (SEO & Google SERP).');
      const seoTabBtn = document.querySelector('[data-tab="tab-seo"]');
      if (seoTabBtn) seoTabBtn.click();
      document.getElementById('schemaJson')?.focus();
    }
  });
}
</script>`}

<script src="assets/js/admin.js"></script>
</body>
</html>
`;

  return html(page);
}
