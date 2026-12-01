# Comprehensive UX/UI Audit — The Arabic OCR Tool

> **Audit Mode:** Read-only assessment (no application code modified)  
> **Viewport Coverage:** `1366×768` (desktop standard), `1000×700` (`min_size` configured in `main.py`), Light & Dark themes, active project data (`ee0eefaf-88dd-4009-be94-4c7fbb99345e`, 11 pages)  
> **Evidence Directory:** [`docs/screenshots/audit/`](screenshots/audit/)

---

## 1. GUI Inventory & Navigation Map

### 1.1 Primary Pages (10 HTML Views)

| # | Page / View | File Path | Purpose | How the User Reaches It |
|---|---|---|---|---|
| 1 | **Home** | [`frontend/index.html`](../frontend/index.html) | Landing hub, drag-and-drop PDF import, quick navigation cards, recent 5 projects | App startup (`main.py`), Sidebar `الرئيسية`, Breadcrumbs `الرئيسية`, Command Palette (`Ctrl+K`) |
| 2 | **Projects List** | [`frontend/projects.html`](../frontend/projects.html) | Search, filter (`الكل`/`مكتمل`/`قيد المراجعة`/`جديد`), sort, open, rename, duplicate, or delete projects | Home card/Sidebar `المشاريع`, Back buttons on Dashboard/Settings/Review/Layout Editor, Command Palette |
| 3 | **Project Dashboard** | [`frontend/project-dashboard.html`](../frontend/project-dashboard.html) | Central project hub: 5-step pipeline stepper, stats & page heatmap, grid/table switcher, batch bar, OCR launch | Clicking any project on Home or Projects List, Back from Preprocessing/Review, Save/Back in Project Settings |
| 4 | **Project Settings** | [`frontend/project-settings.html`](../frontend/project-settings.html) | Book metadata, storage modularization toggle, Arabic text normalization rules + live sandbox, category formatting, LAN settings | Auto-redirect after New Project creation (`project-creator.js`), Dashboard `إعدادات` button, Command Palette (with `?id=`) |
| 5 | **Preprocessing Studio** | [`frontend/preprocessing.html`](../frontend/preprocessing.html) | ScanTailor-style 6-stage interactive image pipeline (Orientation, Split, Deskew, Content, Margins, Binarization) | Dashboard header `معالجة أولية`, Stepper Step 1, Grid/Table/Context/Batch actions, Command Palette |
| 6 | **Layout Editor** | [`frontend/layout-editor.html`](../frontend/layout-editor.html) | Interactive bounding-box drawing, merging, reading-order sequencing, flowlines, table cell grid editing | Dashboard Stepper Step 3, Grid/Table/Context/Batch actions, Review block context menu (table layout) |
| 7 | **Review Studio** | [`frontend/review.html`](../frontend/review.html) | Split-pane cropped image + editable RTL/LTR block cards, rich formatting, tables, Quran search, integrity audit, search & replace | Dashboard `تدقيق`, Stepper Step 4, Stats map page click, `lan.js` join redirect, Command Palette |
| 8 | **Export Studio** | [`frontend/export.html`](../frontend/export.html) | Export page scope selection and multi-format synthesis (`DOCX`, `TXT`, `JSON`, `HTML`, `PDF`, `EPUB3`) + history | Dashboard `تصدير` / Stepper Step 5 / Batch Export, Projects context menu, Review shortcuts (`Ctrl+E`), Command Palette |
| 9 | **Global Settings** | [`frontend/settings.html`](../frontend/settings.html) | 7-tab app settings: Appearance/Themes/Palettes, Storage/Delete defaults, Review behavior, Custom categories, AI/OCR API keys & prompts, Shortcuts, About | Home card/Sidebar `الإعدادات`, Command Palette (`Ctrl+,`) |
| 10 | **LAN Discovery** *(Orphaned)* | [`frontend/lan.html`](../frontend/lan.html) | Scan local network for shared collaborative projects and join via password | **Unreachable in GUI** — zero incoming `href`, JS navigation, or Command Palette links point to `lan.html` |

---

### 1.2 Shared Shells, Dialogs, Overlays & Popovers

| Component / Dialog | Location | Purpose | Trigger | Reachable / Notes |
|---|---|---|---|---|
| **Collapsible App Sidebar** | [`frontend/js/components/sidebar.js`](../frontend/js/components/sidebar.js) | Global persistent navigation, New Project, Theme toggle, Exit app, active project footer (Review only) | Auto-injected on all pages | Active everywhere |
| **Command Palette** | [`frontend/js/components/command-palette.js`](../frontend/js/components/command-palette.js) | Quick search across views, theme toggle, digital OCR, integrity audit | `Ctrl+K` / `Ctrl+P` | Global keyboard shortcut (low visual discoverability) |
| **New Project Modal + PDF Progress** | [`frontend/js/pages/project-creator.js`](../frontend/js/pages/project-creator.js) | Project title + PDF picker (`#new-proj-modal`) + import progress bar (`#pdf-progress-modal`) | Any `.trigger-new-project` button / dropzone, `Ctrl+N` in palette | Auto-injected globally |
| **Legacy Home Settings Modal** *(Dead)* | [`frontend/index.html#L51`](../frontend/index.html#L51) | Empty `#settings-modal` placeholder (`<!-- shared settings component injected by JS -->`) | `#home-settings-btn` in `home.js` | **Dead code** — `#home-settings-btn` no longer exists in `index.html` |
| **Projects Card Context Menu** | [`frontend/projects.html#L86`](../frontend/projects.html#L86) | Open, Rename, Duplicate, Export, Delete | `⋮` button on project row | Note: Rename uses native `prompt()` |
| **Dashboard OCR Launch + Progress** | [`frontend/project-dashboard.html#L152`](../frontend/project-dashboard.html#L152) | Choose Digital/PaddleOCR/Locro/Google Lens/LLM + range (`#paddle-ocr-modal`) + `#ocr-progress-modal` | Header `OCR`, Stepper Step 2, Batch OCR, Row OCR | Active |
| **Dashboard Page Context Menu + Floating Bar** | [`frontend/project-dashboard.html#L125`](../frontend/project-dashboard.html#L125) | Per-page actions (`#page-context-menu`) and multi-select batch bar (`#floating-batch-bar`) | Right-click page card / check ≥1 page | Batch delete uses native `confirm()` |
| **Preprocessing Batch Modal** | [`frontend/preprocessing.html#L302`](../frontend/preprocessing.html#L302) | Select page range & stages to run batch image preprocessing + cancelable progress | `معالجة مجمعة لكل الصفحات` button | Active |
| **Layout Floating Properties + History + Legend + Minimap** | [`properties.js`](../frontend/js/pages/layout-editor/properties.js), [`layout-editor.html#L84`](../frontend/layout-editor.html#L84) | Category/order/table extractor panel (`#block-props-panel`), `#layout-history-panel`, `#layout-color-legend`, `#layout-minimap-panel` | Selecting a block / clicking `السجل` / always pinned | `#layout-color-legend` & `#block-props-panel` overlap `#sidebar` |
| **Review Modals & Overlays (11+)** | [`frontend/review.html`](../frontend/review.html), [`block-context-menu.js`](../frontend/js/pages/review/block-context-menu.js) | Fullpage bbox lightbox (`#fullpage-overlay`), Full-text editor (`#text-preview-overlay`), Project Progress (`#dashboard-overlay`), Quran Ayah search (`#quran-modal`), Integrity Audit (`#integrity-audit-modal`), Shortcuts (`#shortcuts-cheat-modal`), Version History (`#version-history-modal`), Search & Replace drawer (`#project-search-bar`), Block Split modal (`#split-block-modal`), Category picker, Track menu, Custom right-click menus | Review toolbar buttons, right-click block, `Ctrl+F`, `?`, context menu | `#quran-modal` also referenced cleanly; multiple alerts still native `alert()` |
| **LAN Join Password Modal** | [`frontend/lan.html#L22`](../frontend/lan.html#L22) | Password prompt (`#lan-join-modal`) before joining remote project | Clicking password-protected LAN project card | Unreachable while `lan.html` is orphaned |
| **Toast Notifications & AestheticDialog** | [`notifications.js`](../frontend/js/components/notifications.js), [`ui-shared.js`](../frontend/js/pages/ui-shared.js), [`modal.js`](../frontend/js/components/modal.js) | Floating toasts + themed confirm/alert/delete dialogs | Partial adoption — bypassed by 50+ native `alert`/`confirm`/`prompt` calls | Inconsistent adoption |

---

### 1.3 Navigation Map

```mermaid
flowchart TD
    Home["index.html (Home)"] -->|".trigger-new-project"| NewProj["#new-proj-modal -> project-settings.html?id="]
    Home -->|"المشاريع / Sidebar"| Projects["projects.html (Projects List)"]
    Home -->|"Recent Card"| Dashboard["project-dashboard.html?id="]
    Home -->|"الإعدادات / Sidebar"| Settings["settings.html (Global Settings)"]

    Projects -->|"Open / Row Click"| Dashboard
    Projects -->|"Context Menu: Export"| Export["export.html?id="]

    Dashboard -->|"إعدادات"| ProjSettings["project-settings.html?id="]
    Dashboard -->|"معالجة أولية / Step 1"| Preprocess["preprocessing.html?id="]
    Dashboard -->|"محرر التخطيط / Step 3"| LayoutEd["layout-editor.html?id="]
    Dashboard -->|"تدقيق / Step 4 / Stats"| Review["review.html?id="]
    Dashboard -->|"تصدير / Step 5"| Export
    Dashboard -->|"OCR / Step 2"| OCRModal["#paddle-ocr-modal"]

    ProjSettings -->|"Save / Back"| Dashboard
    Preprocess -->|"رجوع / Finish Step 6"| Dashboard
    LayoutEd -->|"رجوع"| Review
    Review -->|"Ctrl+E / Shortcuts"| Export
    Review -->|"Project Dashboard link"| Dashboard
    Review -->|"Shortcuts modal link"| ProjSettings
    Export -->|"العودة (history.back)"| Dashboard

    CmdPalette["Command Palette (Ctrl+K)"] -.->|"Quick Jump (except lan.html)"| Home
    CmdPalette -.-> Dashboard
    CmdPalette -.-> Review
    CmdPalette -.-> Settings

    LAN["lan.html (Orphaned Screen)"] -->|"Join OK"| Review
    DeadModal["index.html #settings-modal (Dead DOM)"]

    style LAN fill:#fee2e2,stroke:#dc2626
    style DeadModal fill:#fef3c7,stroke:#d97706
```

---

## 2. Visual Review (Page-by-Page & Viewport Audits)

### 2.1 Home (`index.html`)
*Captures:* [`01_home_1366.png`](screenshots/audit/01_home_1366.png), [`11_dialog_new_project.png`](screenshots/audit/11_dialog_new_project.png), [`12_dialog_new_project_dark.png`](screenshots/audit/12_dialog_new_project_dark.png)

- **Observed:** `1366×768` light layout fills the workspace symmetrically beside the `240px` sidebar (`scrollW=1366`, `clipped=0`). Cards, dropzone, and recent project tiles (`36% منجز`, `50% منجز` with real page thumbnails) align cleanly.
- **Issues:**
  - **[Medium]** The `v2.5` version badge sits isolated at the far-left edge while the `h1` sits on the right, disconnecting it visually from the product title. Also `v2.5` is caught as an untranslated token by raw-key scanners because it lacks semantic grouping.
  - **[High]** Opening `#new-proj-modal` in Dark Mode ([`12_dialog_new_project_dark.png`](screenshots/audit/12_dialog_new_project_dark.png)) reveals severe dark-theme breakage: bright light-gray close button (`#f1f5f9`), bright white-blue dashed upload button (`#eff6ff` / `#2563eb`), and low-contrast dark-slate heading (`#2c3e50` on `#161b22` background) caused by inline hardcoded hex colors in `project-creator.js`.

### 2.2 Projects List (`projects.html`)
*Captures:* [`02_projects_1366.png`](screenshots/audit/02_projects_1366.png), [`02_projects_1000.png`](screenshots/audit/02_projects_1000.png)

- **Observed:** Clean tabular layout, filter pills (`الكل ( 2 )`, `مكتمل ( 0 )`, `قيد المراجعة ( 2 )`, `جديد ( 0 )`), and action buttons resize without clipping at both `1366px` and `1000px`.
- **Issues:**
  - **[High]** **BiDi date corruption in table:** Column `"تاريخ الإنشاء"` renders `2026/11/26` visibly mangled as **`262026/11/`** inside the RTL cell because `.toLocaleDateString()` outputs slash-separated numbers without `dir="ltr"` / `unicode-bidi: isolate`.
  - **[Medium]** **Collapsed progress bar:** Inside the `"التقدم"` column, `.progress-cell` has a `flex: 1` `.progress-bar` with no `min-width`, collapsing to a ~3px green sliver next to `36%` / `50%`.
  - **[Low]** **Double dropdown arrow:** `#projects-sort-select` option text includes a literal `▾` (`الأحدث نشاطاً ▾`) right next to the native `<select>` downward caret.

### 2.3 Project Dashboard (`project-dashboard.html`)
*Captures:* [`03_dashboard_1366.png`](screenshots/audit/03_dashboard_1366.png), [`03_dashboard_1000.png`](screenshots/audit/03_dashboard_1000.png), [`15_dialog_ocr_modal.png`](screenshots/audit/15_dialog_ocr_modal.png)

- **Observed:** At `1366×768`, breadcrumbs, stats bar chart, `73%` progress card, interactive `خريطة الصفحات` chips, and page thumbnail grid render richly with `0` clipped elements.
- **Issues:**
  - **[High]** **Minimum-window clipping (`1000×700`):** At the app's enforced `min_size=(1000,700)` ([`03_dashboard_1000.png`](screenshots/audit/03_dashboard_1000.png)), Step 5 (`التصدير النهائي`) in `.pipeline-stepper` clips off the left edge (`left: -96px`).
  - **[Medium]** **LAN panel alignment & confusing icon:** In `#dashboard-coop-panel.collapsed`, `.coop-status-text` floats toward the center-left instead of `flex-start` (because `justify-content: space-between` / child sizing leaves `.coop-members-list` hidden without pushing start alignment cleanly, wait: look at `dashboard.css` + screenshot — the label starts ~35% from the left instead of right-aligned!), and `data-icon="lan"` / `network` renders a downward tray shape nearly indistinguishable from `export`.
  - **[Medium]** **Competing primary CTAs & thumbnail visual clutter:** Both `OCR` and `تدقيق` use solid `.btn-primary` in `.dashboard-actions-group`, and page cards stack 4 overlay elements (`page-num-pill`, checkbox, floating top `تمت المراجعة` pill, and bottom `status-strip`) atop the scan thumbnail while repeating status badges again in `.page-card-footer`.
  - **[Medium]** **Lazy-load timing & OCR modal scrolling:** On initial load before IntersectionObserver settles, lazy thumbnails briefly trigger broken states; in `#paddle-ocr-modal` ([`15_dialog_ocr_modal.png`](screenshots/audit/15_dialog_ocr_modal.png)), the modal content clips near the bottom (`max-height: 70vh`) without clear scroll indicator and displays raw `⚡` emoji on the Digital option.

### 2.4 Project Settings (`project-settings.html`)
*Capture:* [`04_project_settings_1366.png`](screenshots/audit/04_project_settings_1366.png)

- **Observed:** Form grid inputs look clean (`height: 40px`), and metadata fields populate accurately.
- **Issues:**
  - **[High]** **Tab bar overflow & clipping even at `1366×768`:** `.settings-nav-tabs` uses `overflow-x: auto` without `flex-wrap: wrap` (unlike `settings.html`), clipping `"المشاركة والعمل التـ..."` (`left: -112px`) at standard desktop width.
  - **[Medium]** **Button hierarchy inconsistency:** `"إلغاء"` uses unbordered `.btn-plain` (floating text), whereas `settings.html` uses `.btn-secondary` with identical border/height to `"عودة"`.
  - **[Medium]** **Misaligned header wrapping & fallback icons:** Long book titles wrap the Save/Back/Cancel button group onto a second line right-adjacent to the left edge; `"المعالجة البعدية"` uses `data-icon="tools"` (undefined in `icons.js`), falling back to an `(i)` info icon.

### 2.5 Preprocessing Studio (`preprocessing.html`)
*Captures:* [`05_preprocessing_1366.png`](screenshots/audit/05_preprocessing_1366.png), [`05_preprocessing_1000.png`](screenshots/audit/05_preprocessing_1000.png)

- **Observed:** Top bar, left parameters sidebar, and bottom filmstrip of 11 thumbnails load nicely at `1366×768`.
- **Issues:**
  - **[High]** **300×150 blank white rectangle in canvas before backend image loads:** Because `#preview-image` initializes with `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E` (intrinsic `300×150` in Chromium) inside `.canvas-stage-wrapper`, and `preprocessing/index.js` only loads scans via `preview_preprocessing_stage()` API rather than showing the cached scan or an SVG empty state, any delay/failure leaves an off-center `300×150` white box at `(top: 0, left: 0)` of the dotted canvas grid ([`05_preprocessing_1366.png`](screenshots/audit/05_preprocessing_1366.png)).
  - **[High]** **Minimum-window clipping & header wrapping (`1000×700`):** In [`05_preprocessing_1000.png`](screenshots/audit/05_preprocessing_1000.png), `.stage-tab` items `5. الهوامش والتخطيط` (`left: -50px`) and `6. الترميز والمعالجة النهائية` (`left: -260px`) clip off-screen, and `.btn-primary` (`معالجة مجمعة لكل الصفحات`) wraps onto 2 lines (`height: 54px`).
  - **[Medium]** **`tطبيق كل المراحل` missing icon:** `data-icon="play"` does not exist in `icons.js`, rendering an `(i)` info icon instead of a play icon. Also `#btn-next-stage-floating` uses a hardcoded right-pointing arrow `➔` (`RTL` backwards!).

### 2.6 Layout Editor (`layout-editor.html`)
*Captures:* [`06_layout_editor_1366.png`](screenshots/audit/06_layout_editor_1366.png), [`06_layout_editor_1000.png`](screenshots/audit/06_layout_editor_1000.png)

- **Observed:** Dual-band toolbar keeps all tool buttons (`تحديد`, `تحريك`, `رسم`, `ترتيب`, `مسار القراءة`, `دمج`, `حذف`, `السجل`, `حفظ التخطيط`) completely unclipped at both `1366px` and `1000px`. Reading-order badges and boxes paint crisply.
- **Issues:**
  - **[High]** **Legend & Block Properties Panel hidden underneath Sidebar in RTL:**
    - `#layout-color-legend` uses `position: fixed; bottom: 18px; inset-inline-start: 20px;` (`left: 1037px`, `right: 1346px`), placing 4 of its 6 categories (`عنوان`, `نص`, `جدول`, `حاشية`) completely **underneath `#sidebar` (`left: 1126px..1366px`)** — only `صورة ■ شعر ■` is visible ([`06_layout_editor_1366.png`](screenshots/audit/06_layout_editor_1366.png))!
    - `#block-props-panel` (`properties.js` line 12) ALSO uses `position: fixed; top: 90px; inset-inline-start: 30px; width: 230px;` (`left: 1106px`, `right: 1336px`), placing **210px of the 230px panel behind `#sidebar`** whenever a block is selected!
  - **[Medium]** **Minimap occludes canvas text:** `#layout-minimap-panel` (`bottom: 18px; inset-inline-end: 20px`) overlaps actual page bounding boxes (`Block 5` text in `06_layout_editor_1366.png` & `06_layout_editor_1000.png`).
  - **[Medium]** **Backwards RTL navigation icons & Save button style:** `#prev-page` (`data-icon="prev"`) points LEFT `<` while `#next-page` (`data-icon="next"`) points RIGHT `>` — reversed for RTL; `#btn-save` uses `.btn-success` (green) while Settings pages use `.btn-primary` (teal). Also at `1000px`, `مسار القراءة` wraps onto 2 lines inside the toolbar.

### 2.7 Review Studio (`review.html`)
*Captures:* [`07_review_1366.png`](screenshots/audit/07_review_1366.png), [`07_review_1000.png`](screenshots/audit/07_review_1000.png), [`13_review_dark.png`](screenshots/audit/13_review_dark.png), [`14_command_palette_dark.png`](screenshots/audit/14_command_palette_dark.png)

- **Observed:** Dual-band studio toolbar, save-status pill (`● تم الحفظ`), filmstrip thumbnails, and dark mode colors render cleanly with zero horizontal page overflow at both `1366px` and `1000px`.
- **Issues:**
  - **[High]** **Crop image stretched ~2.8× horizontally & `#crop-controls` clipped off bottom!**
    - Confirmed via DOM diagnostics: `cropImg.dataset.naturalW = '300'`, `naturalH = '150'` (`1540.44px × 770.221px`), because `#fullpage-image` and `#thumb-image` initialize with `src="data:image/svg+xml..."` (empty SVG = `300×150` `naturalWidth` in Chromium!). `crop.js` sees `naturalWidth > 0` before the real JPEG finishes loading, computing a `2:1` landscape ratio on a `1191×1684` portrait scan and stretching the crop horizontally by ~2.83× ([`07_review_1366.png`](screenshots/audit/07_review_1366.png))!
    - `#crop-controls` (`top: 668px, bottom: 691px`) extends **18px below `#crop-section` (`bottom: 673px`)**, colliding directly with `#review-filmstrip` so the zoom `-`, `⤾`, `+` buttons are cut off ([`07_review_1366.png`](screenshots/audit/07_review_1366.png)).
  - **[High]** **Light-mode black bar at bottom of white sidebar:** `.sidebar-project-info` (`layout.css:247`) hardcodes `background: #090d14; color: #cbd5e1;` even in Light Mode ([`07_review_1366.png`](screenshots/audit/07_review_1366.png) bottom-right corner), creating a harsh black rectangle glued beneath a white sidebar.
  - **[Medium]** **English/LTR blocks forced into RTL direction & BiDi reversal:** English blocks (`",Economic Translation, Text 1"` and `"Algeria's economic growth falls to 2.2 pct in ,2017"` in `07_review_1000.png`) render right-aligned in RTL, flipping leading/trailing punctuation (`2017.` -> `,2017`), and `"٧١٠٢"` in Block 3 indicates stored/rendered digit reversal in multilingual content.
  - **[Medium]** **Overloaded formatting toolbar & `1000px` wrapping + missing icon:** At `1366px` the 3-tab formatting toolbar already wraps into two rows; at `1000px` ([`07_review_1000.png`](screenshots/audit/07_review_1000.png)) `.toolbar-action-band` wraps awkwardly leaving `؟ الاختصارات` stranded alone under `بحث واستبدال` and `المصغرات` dropped to a third sub-row. `سلامة النص` uses `data-icon="verify"` (missing -> `(i)` icon).
  - **[Medium]** **Command Palette RTL shortcut flip:** [`14_command_palette_dark.png`](screenshots/audit/14_command_palette_dark.png) renders `Ctrl+,` as **`,+Ctrl`** inside `.command-palette-shortcut`.

### 2.8 Export Studio (`export.html`)
*Capture:* [`08_export_1366.png`](screenshots/audit/08_export_1366.png)

- **Observed:** Full-width 3×2 responsive grid shows all 6 export cards (DOCX, TXT, JSON, HTML, PDF, EPUB) cleanly with checkboxes, bullet highlights, and options card below.
- **Issues:**
  - **[High]** **BiDi estimate reversal across all 6 cards:** Every `.format-size-estimate` string (`"الحجم التقديري: ~0.3 11 · MB ص"`, `"~31 11 · KB ص"`, `"~0.6 11 · MB ص"`, etc.) reverses unit/page-count tokens because `export.html:332` mixes Arabic, Latin units (`MB`/`KB`), and numbers without `<bdi>` / `dir="ltr"` isolation.
  - **[Medium]** **Missing/wrong format card icons:** `ملف PDF` uses `data-icon="pdf"` (not in `icons.js` -> renders as `(i)` info icon); `صفحة ويب (.html)` uses `data-icon="lan"` (tray icon) even though `icons.js:133` already defines a dedicated `html` code icon!
  - **[Low]** `.export-card h3` puts `border-bottom` directly above `.options-heading`/subtitles, and `execute-export-btn` uses `.btn-success` rather than `.btn-primary`.

### 2.9 Global Settings (`settings.html`)
*Captures:* [`09_settings_1366.png`](screenshots/audit/09_settings_1366.png), [`09_settings_1000.png`](screenshots/audit/09_settings_1000.png)

- **Observed:** Wrapped 7-tab ribbon fits cleanly at both `1366px` and `1000px` (`clipped=0`); the 6 color palette cards are symmetrically balanced.
- **Issues:**
  - **[Medium]** **Visual weight & inline spacing:** In [`09_settings_1366.png`](screenshots/audit/09_settings_1366.png), `<select id="interface-language">` sits ~700px away from its label on the far left, and the `"تلقائي (حسب النظام)"` theme preview uses a stark diagonal white/black block (`#ffffff` / `#0e1117`).
  - **[Medium]** Notice in [`settings.html`](../frontend/settings.html#L653-L657) and `#about`, several headings and descriptions (e.g., AI API Keys card title/desc and About card title) are hardcoded in Arabic without `data-i18n` attributes, breaking EN/DE localization.

### 2.10 LAN Discovery (`lan.html`)
*Capture:* [`10_lan_1366.png`](screenshots/audit/10_lan_1366.png)

- **Observed:** Minimal empty-state text (`لم يتم العثور على أي مشاريع مشتركة على الشبكة.`) with a single `إعادة البحث` button.
- **Issues:**
  - **[High]** **Orphaned screen with no navigation or back button:** Reachable only by editing the URL directly; lacks breadcrumbs, a Back button, and any link from Sidebar, Home, Dashboard LAN panel, or Command Palette.

---

## 3. Consistency Analysis Across Pages

| Dimension | Observed Variance Across Screens | Severity |
|---|---|---|
| **Colors & Dark Mode** | Tokens exist in `tokens.css`, yet `project-creator.js` hardcodes light hex (`#2c3e50`, `#eff6ff`, `#2563eb`, `#f1f5f9`), `layout.css:247` hardcodes `.sidebar-project-info` `#090d14` (black box on white Light sidebar), `icons.css:47-48` hardcodes `#dcfce7`/`#fee2e2`, `settings.html:501-509` hardcodes `#ffffff`/`#0e1117`, `review.css:535` hardcodes `#090d14`, and `dashboard.css:278-294` hardcodes `rgba(...)` white badges. | **High** |
| **Typography & Headings (`h1`)** | Two different `h1` scales for identical page-header roles: `index.html`, `settings.html`, `project-settings.html` render `26px` (`--text-2xl`), while `projects.html`, `project-dashboard.html`, `export.html`, `lan.html` render `22px` (`--text-xl` or hardcoded `font-size: 22px`). Studios (`preprocessing.html`, `layout-editor.html`, `review.html`) have no `<h1>` at all. | **Medium** |
| **Font Hierarchy (UI vs Doc)** | Arabic UI renders cleanly in `'IBM Plex Sans Arabic'` at `14.5px`, while `.block-content` uses `'Amiri'` (`--font-doc`), which renders Latin text (`Economic Translation`) in a visibly cramped serif with thin strokes in dark mode (`13_review_dark.png`). | **Medium** |
| **Border Radii & Inputs** | Primary form inputs in `project-settings.html` have `height: 40px, radius: 8px, padding: 9px 12px`; `settings.html` has `<select>` `height: 37px, radius: 8px`; `projects.html` sort `<select>` `height: 33px, radius: 8px`; `#page-num-input` in `preprocessing.html` has `radius: 4px, padding: 2px 4px`; `#exp-from` in `export.html` has `radius: 4px`; `#np-title` in `project-creator.js` has `radius: 6px`. | **Low** |
| **Button Styles & Primary Placement** | `"Save"`/`"Execute"` actions flip unpredictably between `.btn-primary` (teal `#0f766e` in `settings.html` & `project-settings.html`) and `.btn-success` (green `#16a34a` in `layout-editor.html`, `review.html`, `export.html`, `project-creator.js`, `lan.html`). Dashboard has **two** `.btn-primary` buttons in one row (`OCR` + `تدقيق`). `"Cancel"` is `.btn-secondary` in `settings.html` vs `.btn-plain` in `project-settings.html`. `"Back"` is on the right side in `projects.html` / `preprocessing.html` / `layout-editor.html` / `project-settings.html` vs far left in `export.html`. | **Medium** |
| **Form Layouts & Validation / Error Display** | Settings tabs use 2-column grids (`settings.html` & `project-settings.html`); `export.html` mixes horizontal radio rows + dashed boxes; `review.html` uses `<table class="dashboard-table">` inside modals. Error/confirm feedback is split between modern `AppNotify` toasts/`AestheticDialog` and **60+ raw browser `alert()`/`confirm()`/`prompt()` calls** (20 in `project-settings.js`, 14 in `table-toolbar.js`, 8 in `project-dashboard/index.js`, 7 in `preprocessing/index.js`, 5 in `table.js`, 4 in `projects.js`). | **High** |
| **Icons** | 5 declared icon keys (`pdf`, `play`, `sort`, `tools`, `verify`) are absent from `icons.js` and silently degrade to the `(i)` info icon. `lan` / `network` draw a tray shape mistaken for `download`/`export`. Mixed raw Unicode arrows/emojis (`‹`, `›`, `➔`, `⚡`, `⌨️`, `🟢`, `🟡`) appear alongside SVGs despite comments claiming "Zero Emojis". | **Medium** |
| **Empty & Loading States** | `projects.html` and `home.js` have polished icon + CTA empty states and `.skeleton-shimmer` loaders; `project-dashboard/table.js` still outputs a plain text `<div style="padding:40px">`; `lan.html` shows plain status text; `preprocessing.html` shows a broken-looking `300×150` blank white box until backend renders. | **Medium** |
| **RTL / Arabic Handling & Chevrons** | Bidirectional numbers/units fail across `projects.html` (`262026/11/`), `export.html` (`~0.3 11 · MB ص`), `command-palette.js` (`,+Ctrl`), and `review.html` (English block forced RTL: `,Economic Translation`). Page stepper arrows point in conflicting directions between `preprocessing.html`, `layout-editor.html` (reversed!), and `review.html` (reversed!). | **High** |

---

## 4. Usability Analysis

- **[High] Occluded Controls in Layout Editor (RTL `position: fixed` Bug):** `#layout-color-legend` (`left: 1037px..1346px`) and `#block-props-panel` (`left: 1106px..1336px`) collide directly behind the open `240px` `#sidebar` (`1126px..1366px`), hiding 4/6 legend swatches and ~90% of the block properties inspector whenever the sidebar is open.
- **[High] Broken Review Crop Scaling & Clipped Zoom Controls:** `crop.js` treats the `300×150` SVG placeholder as a valid image (`naturalWidth > 0`), warping portrait crops horizontally by ~2.8×, while `#crop-controls` overflows 18px below `#crop-section` and disappears behind `#review-filmstrip`.
- **[High] Minimum-Window (`1000×700`) Truncation:** Both Project Dashboard Step 5 (`left: -96px`) and Preprocessing Stages 5–6 (`left: -50px`, `-260px`) clip off-screen at the app's configured `min_size=(1000,700)` (`main.py:256`).
- **[High] Orphaned & Redundant Flows:** `lan.html` has zero entry points anywhere in the GUI despite `project-settings.html` and Dashboard exposing LAN broadcasting; `index.html` retains dead `#settings-modal` DOM alongside `home.js` handlers for a removed button.
- **[High] Native `alert()`/`confirm()`/`prompt()` Abuse:** 60+ blocking native WebView alerts interrupt multi-step workflows (notably 20 calls in `project-settings.js`, `prompt()` for renaming in `projects.js`, `confirm()` for batch delete in `table.js`), breaking visual cohesion, theming, and RTL button ordering.
- **[Medium] Navigation Depth & Scattered Project Actions:** Reaching Export or Project Settings from Review Studio requires hunting inside `?` Shortcuts or returning via Breadcrumbs/Dashboard, because the sidebar only links to global routes (not active project sub-pages like Dashboard, Preprocessing, Layout, Review, Export, Settings).
- **[Medium] Discoverability of Power Features:** `Ctrl+K` Command Palette, `Shift`-click range selection on Dashboard thumbnails, and canvas minimap click-to-pan have no visible cues in the UI.
- **[Medium] Contrast Gaps:** Hardcoded `#2c3e50` / `#475569` on dark `#161b22` inside `#new-proj-modal` fails WCAG AA contrast; bright `#ffffff` `#np-pick-pdf` button glares in Dark Mode; `.sidebar-project-info` (`#090d14`) clashes on white Light sidebar; faint thin `Amiri` Latin/Arabic glyphs in `review.html` dark mode drop readability.
- **[Medium] Keyboard Accessibility:** `base.css:58` sets `:focus { outline: none; }` globally and several custom `<button>`/`.form-control` styles re-declare `outline: none;` without guaranteeing high-contrast `:focus-visible` states on clickable `<div>` cards (`.format-select-card`, `.recent-card`, `.filmstrip-item`, `.stage-tab`), making many custom cards unreachable via `Tab`.

---

## 5. Code-Level Findings

### 5.1 Duplicated Stylesheets & Inline `<style>` Blocks (`High`)
1. **Copy-pasted `<style>` between `settings.html` and `project-settings.html`:**
   - `settings.html` embeds **400 lines** of inline `<style>` and `project-settings.html` embeds **284 lines** of nearly identical `<style>`.
   - Automated selector intersection confirms **27 identical classes** duplicated verbatim (`.settings-layout-wrapper`, `.settings-hero-header`, `.settings-nav-tabs`, `.settings-tab-btn`, `.settings-panel`, `.settings-card*`, `.setting-item-*`, `.switch`, `.slider`). Moreover, `settings.html` was patched to add `flex-wrap: wrap` on `.settings-nav-tabs`, while `project-settings.html` retained the stale `overflow-x: auto` copy — causing the exact bug caught in `04_project_settings_1366.png`!
2. **Inline `<style>` in `layout-editor.html` (36 lines):** Should be extracted to `frontend/css/layout-editor.css`, matching `dashboard.css`, `export.css`, `preprocessing.css`, `review.css`.
3. **Duplicated selectors across shared CSS files (26 overlapping selector blocks):**
   - `.pipeline-stepper`, `.pipeline-step*`, `.pipeline-arrow`, `.page-card*` are defined in **both** `components.css` (`lines 513–640`) and `dashboard.css` (`lines 44–130`, `213–246`).
   - `.toolbar`, `.page-nav`, `.page-indicator*`, `.nav-btn*`, `#main-content` are defined in **both** `layout.css` and `review.css`.
   - `.table-wrapper` is defined in **both** `home.css` and `style.css`.
   - `@keyframes shimmer` / `0%` / `100%` is duplicated across `components.css` (`shimmer`), `dashboard.css` (`shimmer` in reverse direction!), `base.css`, and `review.css`.

### 5.2 Pervasive Inline `style="..."` Attributes & JS DOM Strings (`High`)
- **489 inline `style=` attributes** remain across the 10 HTML files alone:
  - `review.html`: **107** · `project-dashboard.html`: **83** · `preprocessing.html`: **77** · `export.html`: **60** · `project-settings.html`: **55** · `settings.html`: **42** · `layout-editor.html`: **30** · `projects.html`: **30** · `index.html`: **4** · `lan.html`: **1**.
- **26+ hardcoded hex/rgba rules** live in HTML `style=` and CSS outside `tokens.css` (plus **~76 inline style injections** in `text-formatting.js`, **54** in `block-context-menu.js`, **51** in `review/editor.js`, **41** in `properties.js`, **40** in `stats.js`, **29** in `project-creator.js`). Notably `project-creator.js` (`lines 10–49, 80`) hardcodes an entire `#eff6ff` / `#2c3e50` / `#f1f5f9` modal theme, breaking Dark Mode completely.

### 5.3 Copy-Pasted Markup & Legacy Component Drift (`Medium`)
- **Global `<script>` dependency footer** (9 core/i18n/theme/sidebar/icon scripts) is copy-pasted across all 10 HTML files; note `lan.html` omits `ui-shared.js`, and only some pages load `apply-icons.js` after custom scripts.
- **Unify `modal.js` vs `ui-shared.js` (`AestheticDialog`):** Both [`modal.js#L29`](../frontend/js/components/modal.js#L29) and [`ui-shared.js#L84`](../frontend/js/pages/ui-shared.js#L84) define `window.AestheticDialog` with different HTML wrappers and CSS classes (`.modal-box .form-actions` vs `.aes-dialog .aes-actions`).
- **Missing `data-i18n` markers:** Several new strings added during prior UI iterations (`layout-editor.html` legend labels/minimap title/history title, `export.html` card bullet features/progress/history headers, `review.html` shortcut cheat-sheet & crop header strings, `settings.html` AI Keys & About cards) are hardcoded Arabic strings without `ar.js`/`en.js`/`de.js` i18n keys.

---

## 6. Consolidated Findings & Impact vs. Effort Ranking

| Rank | ID | Finding Summary | Screen(s) / File(s) | Severity | Impact | Effort |
|---|---|---|---|---|---|---|
| **1** | **F-01** | **Fix `crop.js` SVG placeholder aspect distortion & `#crop-controls` clipping:** Guard `naturalWidth` against SVG placeholder (`naturalWidth === 0` or ignore `data:image/svg+xml` in `crop.js:10-18`), and fix `#crop-section` flex height so `#crop-controls` stays inside the viewport above the filmstrip (`review.css:519-573`). | Review Studio ([`crop.js`](../frontend/js/pages/review/crop.js), [`review.css`](../frontend/css/review.css)) | **High** | **High** | **Low** |
| **2** | **F-02** | **Fix Layout Editor RTL `position: fixed` overlap under Sidebar:** Move `#layout-color-legend` and `#layout-minimap-panel` inside `#canvas-container` (or use `position: sticky`/container bounds) and shift `#block-props-panel` (`properties.js:12`) to the left or anchor within `#layout-main` so none sit underneath `#sidebar`. | Layout Editor ([`layout-editor.html`](../frontend/layout-editor.html), [`properties.js`](../frontend/js/pages/layout-editor/properties.js)) | **High** | **High** | **Low** |
| **3** | **F-03** | **Isolate BiDi strings & dates (`<bdi>` / `dir="ltr"`):** Wrap table dates (`projects.js:120`), export size estimates (`export.html:332`), command shortcuts (`command-palette.js:196`), and auto-detect `dir="auto"` per block in `review.html` so English blocks and numeric units stop reversing. | Projects, Export, Review, Palette | **High** | **High** | **Low** |
| **4** | **F-04** | **Fix `project-settings.html` tab clipping & merge duplicated Settings CSS:** Extract the 27 shared rules from `settings.html` and `project-settings.html` into a shared `frontend/css/settings.css` with `flex-wrap: wrap` on `.settings-nav-tabs`. | Settings & Project Settings | **High** | **High** | **Low–Med** |
| **5** | **F-05** | **Tokenize `project-creator.js` & `.sidebar-project-info` for Dark/Light contrast:** Replace `#2c3e50`/`#eff6ff`/`#f1f5f9` in `project-creator.js` with CSS variables (matching `.modal-box`), and replace hardcoded `#090d14` in `layout.css:247` with `var(--color-bg-alt)` + `var(--color-text)`. | Global Modals & Sidebar ([`project-creator.js`](../frontend/js/pages/project-creator.js), [`layout.css`](../frontend/css/layout.css)) | **High** | **High** | **Low** |
| **6** | **F-06** | **Register missing icons & fix RTL chevron directions:** Add `pdf`, `play`, `sort`, `tools`, `verify` to `icons.js`; redraw `lan`/`network` distinctly from `export`; fix `export.html` (`html` instead of `lan`) and RTL prev/next chevron orientation consistently across Review, Preprocessing, and Layout Editor. | `icons.js`, Export, Preprocessing, Layout Editor, Review | **Medium** | **High** | **Low** |
| **7** | **F-07** | **Fix Preprocessing `300×150` blank canvas placeholder:** Do not size `.canvas-stage-wrapper` around the empty SVG placeholder; show a centered loading/empty overlay until the real page image renders (`preprocessing.html`, `canvas.js`). | Preprocessing Studio | **High** | **Medium** | **Low** |
| **8** | **F-08** | **Enforce `1000×700` minimum-window responsiveness:** Allow `.pipeline-stepper` (`dashboard.css`) and `.stages-nav` (`preprocessing.css`) to wrap cleanly (`flex-wrap: wrap`) instead of clipping Step 5 / Stages 5–6 off-screen; tighten `.toolbar-action-band` at `1000px`. | Dashboard, Preprocessing, Review | **High** | **Medium** | **Low** |
| **9** | **F-09** | **Restore/wire `lan.html` + clean dead `#settings-modal`:** Add a link to `lan.html` from Sidebar / Dashboard LAN panel (`تصفح مشاريع الشبكة`) and add a Back button + breadcrumbs to `lan.html`; remove dead `#settings-modal` in `index.html`. | Home, Sidebar, Dashboard, LAN | **High** | **Medium** | **Low** |
| **10** | **F-10** | **Eliminate conflicting duplicate CSS & standardize button hierarchy:** Deduplicate `.pipeline-*`/`.page-card*` (`components.css` vs `dashboard.css`) and `.toolbar`/`.nav-btn` (`layout.css` vs `review.css`); enforce 1 `.btn-primary` CTA per header (`OCR` vs `تدقيق`, `Save` consistency) and fix `.progress-bar` `min-width: 60px` in `projects.html`. | Global CSS & Projects/Dashboard | **Medium** | **Medium** | **Medium** |
| **11** | **F-11** | **Replace 60+ native `alert`/`confirm`/`prompt` calls:** Consolidate duplicate `AestheticDialog` definitions (`modal.js` vs `ui-shared.js`), add an `AestheticDialog.prompt()` helper, and migrate `project-settings.js`, `table-toolbar.js`, `projects.js`, and `table.js` away from browser popups. | Shared JS / All Screens | **High** | **High** | **Medium–High** |
| **12** | **F-12** | **Sidebar Project Sub-Navigation & Keyboard Focusability:** Add contextual project sub-links (`Dashboard`, `Preprocess`, `Layout`, `Review`, `Export`, `Settings`) into `#sidebar` whenever `?id=` is active; make clickable cards (`div.format-select-card`, `stage-tab`, etc.) keyboard-focusable with visible `:focus-visible` rings; add missing `data-i18n` keys. | Global Navigation, A11y & i18n | **Medium** | **High** | **Medium** |
| **13** | **F-13** | **Strip remaining 489 inline `style=` attributes & `layout-editor.html` `<style>`:** Gradually migrate `review.html` (107), `project-dashboard.html` (83), `preprocessing.html` (77), `export.html` (60) inline attributes into external stylesheets. | All HTML Templates | **Medium** | **Medium** | **High** |
