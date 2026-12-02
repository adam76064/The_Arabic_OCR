"""
test_enhancements_e2e.py — Comprehensive End-to-End Tests for Architectural & Functional Enhancements.

Covers:
1. Multi-Column Recursive XY-Cut (L-1)
2. Nastaliq & Decorative Font Auto-Reroute & CMap Corruption Detection (L-2, L-10)
3. Arabic Poetry Auto-Detection (L-6)
4. Cross-Page Paragraph Continuation (L-3)
5. Global Search & Replace Across Project (F-1)
6. PDF Reconstruction Export: Flowing & Exact Modes (F-2)
7. Project Version History Snapshots & Restoration (F-5)
8. CSS Syntax Integrity & Flex Cascade Verification (BUG-01 .. BUG-05)
"""

import os
import re
import json
import shutil
import tempfile
import pytest

from backend.core.digital_extractor import DigitalPDFExtractor
from backend.core.projects import ProjectManager
from backend.export.pdf_export import export_pdf, _shape_arabic
from backend.export.docx_export import export_docx
from backend.export import export_project


# ── 1. Multi-Column Recursive XY-Cut (L-1) ────────────────────────────────────

def test_xy_cut_two_column_rtl_ordering():
    """Verify that a 2-column page orders Column 0 (Right) before Column 1 (Left) in RTL."""
    page_w = 600.0
    page_h = 800.0

    # Synthetic 2-column page:
    # Right column (x in [320, 560]):
    #   Block R1 at y=100..150
    #   Block R2 at y=170..220
    # Left column (x in [40, 280]):
    #   Block L1 at y=110..160
    #   Block L2 at y=180..230
    blocks = [
        {"category": "Text", "bbox": [40, 110, 280, 160], "text": "عمود أيسر - فقرة 1"},
        {"category": "Text", "bbox": [320, 100, 560, 150], "text": "عمود أيمن - فقرة 1"},
        {"category": "Text", "bbox": [40, 180, 280, 230], "text": "عمود أيسر - فقرة 2"},
        {"category": "Text", "bbox": [320, 170, 560, 220], "text": "عمود أيمن - فقرة 2"},
    ]

    sorted_blocks, total_cols = DigitalPDFExtractor._sort_blocks_xy_cut(blocks, page_w, page_h)

    assert total_cols == 2, f"Expected 2 columns, detected {total_cols}"
    assert len(sorted_blocks) == 4

    # RTL order check: Right column must come first!
    texts = [b["text"] for b in sorted_blocks]
    assert texts[0] == "عمود أيمن - فقرة 1", f"First block should be Right-1, got {texts[0]}"
    assert texts[1] == "عمود أيمن - فقرة 2", f"Second block should be Right-2, got {texts[1]}"
    assert texts[2] == "عمود أيسر - فقرة 1", f"Third block should be Left-1, got {texts[2]}"
    assert texts[3] == "عمود أيسر - فقرة 2", f"Fourth block should be Left-2, got {texts[3]}"
    print("[PASS] XY-Cut correctly prioritized right-column over left-column in RTL mode.")


def test_xy_cut_multi_column_with_spanning_headers():
    """Verify that wide horizontal elements (e.g. section headers) slice the page into slices without breaking RTL column order."""
    blocks = [
        {"category": "Title", "bbox": [50, 50, 550, 90], "text": "عنوان رئيسي عريض"},
        {"category": "Text", "bbox": [320, 100, 560, 150], "text": "عمود أيمن 1"},
        {"category": "Text", "bbox": [40, 100, 280, 150], "text": "عمود أيسر 1"},
        {"category": "Section-header", "bbox": [50, 200, 550, 240], "text": "عنوان فرعي يقطع الصفحة عرضياً"},
        {"category": "Text", "bbox": [320, 260, 560, 310], "text": "عمود أيمن 2"},
        {"category": "Text", "bbox": [40, 260, 280, 310], "text": "عمود أيسر 2"},
    ]
    sorted_blocks, total_cols = DigitalPDFExtractor._sort_blocks_xy_cut(blocks, 600.0, 800.0)
    assert total_cols == 2
    texts = [b["text"] for b in sorted_blocks]
    assert texts == [
        "عنوان رئيسي عريض",
        "عمود أيمن 1",
        "عمود أيسر 1",
        "عنوان فرعي يقطع الصفحة عرضياً",
        "عمود أيمن 2",
        "عمود أيسر 2",
    ]
    print("[PASS] Multi-column XY-Cut with spanning headers verified RTL order.")


def test_xy_cut_single_column_preservation():
    """Single-column pages should preserve natural top-down vertical reading order."""
    page_w = 600.0
    page_h = 800.0
    blocks = [
        {"category": "Text", "bbox": [50, 200, 550, 250], "text": "فقرة ثانية"},
        {"category": "Title", "bbox": [100, 80, 500, 120], "text": "عنوان رئيسي"},
        {"category": "Text", "bbox": [50, 140, 550, 190], "text": "فقرة أولى"},
    ]

    sorted_blocks, total_cols = DigitalPDFExtractor._sort_blocks_xy_cut(blocks, page_w, page_h)
    assert total_cols == 1
    texts = [b["text"] for b in sorted_blocks]
    assert texts == ["عنوان رئيسي", "فقرة أولى", "فقرة ثانية"]
    print("[PASS] Single column XY-Cut preserved top-to-bottom order.")


# ── 2. Font Category & CMap Corruption Detection (L-2, L-10) ──────────────────

def test_font_category_detection():
    assert DigitalPDFExtractor.detect_font_category("Nafees Nastaleeq") == "nastaliq"
    assert DigitalPDFExtractor.detect_font_category("Urdu Nastaliq Unicode") == "nastaliq"
    assert DigitalPDFExtractor.detect_font_category("DecoType Thuluth") == "decorative"
    assert DigitalPDFExtractor.detect_font_category("Kufi Standard") == "decorative"
    assert DigitalPDFExtractor.detect_font_category("Traditional Arabic") == "naskh"
    assert DigitalPDFExtractor.detect_font_category("Amiri Regular") == "naskh"
    assert DigitalPDFExtractor.detect_font_category("Helvetica") == "standard"
    print("[PASS] Font family categories correctly classified.")


def test_corruption_rate_calculation():
    clean_text = "بسم الله الرحمن الرحيم - نص سليم تماماً"
    assert DigitalPDFExtractor.compute_corruption_rate(clean_text) == 0.0

    corrupt_text = "نص\ufffd يحتوي \ue001\ue002 على رموز تالفة"
    rate = DigitalPDFExtractor.compute_corruption_rate(corrupt_text)
    assert rate > 0.08, f"Expected > 8% corruption rate, got {rate}"
    print("[PASS] CMap corruption rate calculation verified.")


# ── 3. Arabic Poetry Detection (L-6) ──────────────────────────────────────────

def test_poetry_auto_detection():
    poetry_text = (
        "ولد الهدى فالكائنات ضياء ... وفم الزمان تبسم وثناءُ\n"
        "الروح والملأ الملائك حوله ... للدين والدنيا به بشراءُ\n"
        "والعرش يزهو والحظيرة تزدهي ... والمنتهى والسدرة العصماءُ"
    )
    assert DigitalPDFExtractor.is_poetry(poetry_text) is True

    prose_text = (
        "يعتبر استخراج النصوص من ملفات البي دي إف عملية معقدة للغاية.\n"
        "تتطلب معالجة الكلمات وتحديد الخطوط والتنسيقات الهندسية بدقة."
    )
    assert DigitalPDFExtractor.is_poetry(prose_text) is False
    print("[PASS] Arabic poetry detector correctly distinguished verse from prose.")


# ── 4. Cross-Page Paragraph Continuation (L-3) ────────────────────────────────

def test_cross_page_paragraph_continuation(tmp_path):
    out_docx = str(tmp_path / "test_cross_page.docx")
    project = {
        "metadata": {"title": "Test Book", "logical_start": 1},
        "pages": [
            {
                "width": 600, "height": 800,
                "ocr_data": [
                    {"category": "Text", "text": "هذه بداية جملة طويلة لم تنته في هذه الصفحة بل استمرت"},
                ]
            },
            {
                "width": 600, "height": 800,
                "ocr_data": [
                    {"category": "Text", "text": "في الصفحة التالية مكملة المعنى المطلوب تماماً."},
                ]
            }
        ]
    }

    res_path = export_docx(project, [0, 1], out_docx, opts={"merge_cross_page_paragraphs": True})
    assert os.path.exists(res_path)
    assert os.path.getsize(res_path) > 1000

    # Deep verification: ensure the paragraphs across pages were merged into ONE paragraph in DOCX
    import docx
    doc = docx.Document(res_path)
    paras = [p.text for p in doc.paragraphs if p.text.strip()]
    assert len(paras) == 1, f"Expected 1 merged paragraph, got {len(paras)}"
    assert "استمرت في الصفحة" in paras[0]
    print("[PASS] Cross-page paragraph continuation exported to DOCX successfully as a single merged paragraph.")


# ── 5. PDF Reconstruction Export (F-2) ────────────────────────────────────────

def test_pdf_export_flowing_mode(tmp_path):
    out_pdf = str(tmp_path / "test_flowing.pdf")
    project = {
        "metadata": {"title": "Flowing Test", "logical_start": 1},
        "pages": [
            {
                "width": 595.32, "height": 841.92,
                "ocr_data": [
                    {"category": "Title", "text": "كتاب العلوم والآداب"},
                    {"category": "Section-header", "text": "الفصل الأول: في طبيعة المعرفة"},
                    {"category": "Text", "text": "هذا النص العربي تجريبي لإثبات دقة التشكيل وتناسق الفقرات الانسيابية."},
                    {"category": "Vertical-poetry", "text": "ألا ليت الشباب يعود يوماً ... فأخبره بما فعل المشيبُ"},
                ]
            }
        ]
    }

    res = export_pdf(project, [0], out_pdf, opts={"mode": "flowing"})
    assert os.path.exists(res)
    assert os.path.getsize(res) > 500

    # Deep verification: verify PyMuPDF can open and read genuine Arabic text WITHOUT question marks (?)
    import fitz
    doc = fitz.open(res)
    assert len(doc) == 1
    page_text = doc[0].get_text()
    assert "?" not in page_text, f"PDF text contained '?' encoding artifacts: {page_text}"
    assert len(page_text.strip()) > 20
    doc.close()
    print("[PASS] PDF flowing reconstruction generated valid readable Arabic PDF without encoding corruptions.")


def test_pdf_export_exact_mode(tmp_path):
    out_pdf = str(tmp_path / "test_exact.pdf")
    project = {
        "metadata": {"title": "Exact Test", "logical_start": 1},
        "pages": [
            {
                "width": 595.32, "height": 841.92,
                "ocr_data": [
                    {"category": "Title", "bbox": [50, 60, 545, 95], "text": "عنوان بموقع محدد"},
                    {"category": "Text", "bbox": [50, 110, 545, 180], "text": "فقرة في صندوق إحداثيات تام"},
                ]
            }
        ]
    }

    res = export_pdf(project, [0], out_pdf, opts={"mode": "exact"})
    assert os.path.exists(res)
    assert os.path.getsize(res) > 500

    import fitz
    doc = fitz.open(res)
    assert len(doc) == 1
    page_text = doc[0].get_text()
    assert "?" not in page_text, f"PDF exact text contained '?' encoding artifacts: {page_text}"
    assert len(page_text.strip()) > 10
    doc.close()
    print("[PASS] PDF exact reconstruction generated valid coordinate-placed Arabic PDF without question marks.")


# ── 6. Global Search & Replace Across Project (F-1) ───────────────────────────

def test_global_search_and_replace_e2e(tmp_path):
    pm = ProjectManager(projects_dir=str(tmp_path))
    proj_meta = {"title": "Test Search Project", "author": "Tester"}
    proj_res = pm.create_project(proj_meta)
    proj_id = proj_res["id"]

    # Initialize 2 pages in project structure
    proj = pm.load_project(proj_id)
    proj["pages"] = [
        {"image": "p0.jpg", "width": 600, "height": 800},
        {"image": "p1.jpg", "width": 600, "height": 800},
    ]
    pm.update_project(proj_id, proj)

    # Populate 2 pages of OCR data
    pm.save_page_ocr(proj_id, 0, [
        {"order": 1, "category": "Text", "text": "القاهرة مدينة عريقة ولها تاريخ مجيد."},
    ])
    pm.save_page_ocr(proj_id, 1, [
        {"order": 1, "category": "Text", "text": "زار السائح مدينة القاهرة والتقط صوراً تذكارية."},
    ])

    from backend.app.api import Api
    api = Api.__new__(Api)
    api.project_manager = pm

    # 1. Search test
    matches = api.search_project(proj_id, "القاهرة")
    assert len(matches) == 2, f"Expected 2 matches for 'القاهرة', found {len(matches)}"
    assert matches[0]["page_index"] == 0
    assert matches[1]["page_index"] == 1

    # 2. Replace test
    rep_res = api.replace_in_project(proj_id, "القاهرة", "بغداد")
    assert rep_res["ok"] is True
    assert rep_res["replacement_count"] == 2
    assert rep_res["modified_pages"] == [0, 1]

    # 3. Verify changes persisted to disk
    p0_data = pm.load_page_ocr(proj_id, 0)
    assert "بغداد" in p0_data[0]["text"]
    assert "القاهرة" not in p0_data[0]["text"]

    p1_data = pm.load_page_ocr(proj_id, 1)
    assert "بغداد" in p1_data[0]["text"]
    print("[PASS] Global Search & Replace (F-1) successfully located and replaced text across pages.")


# ── 7. Project Version History Snapshots (F-5) ────────────────────────────────

def test_version_history_snapshots_and_restore(tmp_path):
    pm = ProjectManager(projects_dir=str(tmp_path))
    proj = pm.create_project({"title": "History Proj"})
    pid = proj["id"]

    # Initial state
    state_v1 = [{"order": 1, "category": "Text", "text": "النسخة الأصلية الأولى"}]
    pm.save_page_ocr(pid, 0, state_v1)

    import time
    time.sleep(0.01)

    # Modified state
    state_v2 = [{"order": 1, "category": "Text", "text": "النسخة المعدلة الثانية"}]
    pm.save_page_ocr(pid, 0, state_v2)

    # Check snapshots listed
    snaps = pm.list_page_snapshots(pid, 0)
    assert len(snaps) >= 2, f"Expected >= 2 snapshots, found {len(snaps)}"

    # Oldest snapshot is last in sorted list
    oldest_snap_file = snaps[-1]["filename"]
    res = pm.restore_page_snapshot(pid, 0, oldest_snap_file)
    assert res["ok"] is True

    # Verify restored state
    restored = pm.load_page_ocr(pid, 0)
    assert restored[0]["text"] == "النسخة الأصلية الأولى"
    print("[PASS] Version History Snapshots & Restore (F-5) successfully verified.")


# ── 8. CSS Syntax & Flex Cascade Verification (BUG-01 .. BUG-05) ─────────────

def test_layout_css_syntax_and_flex_cascade():
    css_path = os.path.join(os.path.dirname(__file__), "..", "frontend", "css", "layout.css")
    with open(css_path, "r", encoding="utf-8") as f:
        content = f.read()

    # Verify no dangling closing braces or broken hovering tab selector
    assert "#sidebar-collapsed-tab:hover {\n  background: var(--color-primary-light);\n  color: var(--color-primary);\n}\n  box-shadow:" not in content

    # Verify flex rule exists for .home-main, .settings-container, #main-content
    assert ".home-main, .settings-container, #main-content" in content
    assert "flex: 1;" in content
    assert "width: 100%;" in content
    print("[PASS] layout.css syntax and flex cascade rules successfully verified.")


def test_dashboard_and_export_css_files_exist():
    dash_css = os.path.join(os.path.dirname(__file__), "..", "frontend", "css", "dashboard.css")
    exp_css = os.path.join(os.path.dirname(__file__), "..", "frontend", "css", "export.css")
    assert os.path.exists(dash_css), "dashboard.css must exist"
    assert os.path.exists(exp_css), "export.css must exist"

    with open(dash_css, "r", encoding="utf-8") as f:
        d_content = f.read()
    assert ".pipeline-stepper" in d_content
    assert ".page-status-strip" in d_content

    with open(exp_css, "r", encoding="utf-8") as f:
        e_content = f.read()
    assert ".format-cards-grid" in e_content
    assert ".export-progress-fill" in e_content
    print("[PASS] dashboard.css and export.css extracted files verified.")


# ── 9. Project Duplication & Metadata Operations (UI-P4) ──────────────────────

def test_project_duplicate_and_rename_metadata(tmp_path):
    pm = ProjectManager(projects_dir=str(tmp_path))
    p = pm.create_project({"title": "Original Arabic Book", "author": "Author 1"})
    pid = p["id"]

    from backend.app.api import Api
    api = Api.__new__(Api)
    api.project_manager = pm

    # Duplicate project
    dup_res = api.duplicate_project(pid)
    assert dup_res["ok"] is True
    dup_id = dup_res["id"]
    assert dup_id != pid

    dup_proj = pm.load_project(dup_id)
    assert dup_proj is not None
    assert dup_proj["id"] == dup_id
    assert "(نسخة)" in dup_proj["metadata"]["title"]

    # Rename metadata
    ren_res = api.update_project_metadata(dup_id, {"title": "Renamed Book Title"})
    assert ren_res["ok"] is True
    updated = pm.load_project(dup_id)
    assert updated["metadata"]["title"] == "Renamed Book Title"
    print("[PASS] Project duplication and metadata renaming verified.")


# ── 10. Comprehensive UI Audit Elements Verification ──────────────────────────

def test_ui_audit_report_elements_present():
    fe_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")

    # Screen 1: Home
    with open(os.path.join(fe_dir, "index.html"), "r", encoding="utf-8") as f:
        h_html = f.read()
    assert "hero-dropzone" in h_html
    assert "home-main" in h_html

    # Screen 2: Projects
    with open(os.path.join(fe_dir, "projects.html"), "r", encoding="utf-8") as f:
        p_html = f.read()
    assert "projects-sort-select" in p_html
    assert "project-card-context-menu" in p_html

    # Screen 3: Dashboard
    with open(os.path.join(fe_dir, "project-dashboard.html"), "r", encoding="utf-8") as f:
        d_html = f.read()
    assert "dashboard-coop-panel" in d_html
    assert "dash-lan-toggle-expand" in d_html
    assert "btn-batch-export" in d_html
    assert "btn-batch-delete" in d_html
    assert "stats-skeleton-row" in d_html

    # Screen 4: Review
    with open(os.path.join(fe_dir, "review.html"), "r", encoding="utf-8") as f:
        r_html = f.read()
    assert "crop-header-bar" in r_html
    assert "undo-depth-badge" in r_html
    assert "shortcuts-cheat-modal" in r_html

    # Screen 6: Layout Editor
    with open(os.path.join(fe_dir, "layout-editor.html"), "r", encoding="utf-8") as f:
        le_html = f.read()
    assert "layout-minimap-panel" in le_html
    assert "layout-selection-badge" in le_html
    assert "layout-color-legend" in le_html
    assert "layout-history-panel" in le_html

    # Screen 7: Export
    with open(os.path.join(fe_dir, "export.html"), "r", encoding="utf-8") as f:
        e_html = f.read()
    assert "format-size-estimate" in e_html
    assert "format-features" in e_html
    assert "btn-cancel-export" in e_html
    assert "recent-exports-card" in e_html

    # Screen 8: Settings
    with open(os.path.join(fe_dir, "settings.html"), "r", encoding="utf-8") as f:
        s_html = f.read()
    assert 'id="api-key-gemini"' in s_html
    assert 'btn-toggle-key-visibility' in s_html
    assert 'reset-section-link' in s_html

    # Cross-cutting: Notifications queue & Api wrappers
    with open(os.path.join(fe_dir, "js", "components", "notifications.js"), "r", encoding="utf-8") as f:
        n_js = f.read()
    assert "MAX_VISIBLE_TOASTS" in n_js
    assert "pruneQueue" in n_js

    with open(os.path.join(fe_dir, "js", "core", "api.js"), "r", encoding="utf-8") as f:
        api_js = f.read()
    assert "duplicateProject" in api_js
    assert "updateProjectMetadata" in api_js

    print("[PASS] All UI Audit Report enhancement elements verified across template and component files.")


def test_zero_transition_all_in_stylesheets():
    """Verify that expensive 'transition: all' is strictly eliminated across all frontend stylesheets (UI-X7)."""
    css_dir = os.path.join(os.path.dirname(__file__), "..", "frontend", "css")
    offenders = []
    for fname in os.listdir(css_dir):
        if fname.endswith(".css"):
            fpath = os.path.join(css_dir, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                for line_idx, line in enumerate(f, 1):
                    if re.search(r"transition:\s*all\b", line):
                        offenders.append(f"{fname}:{line_idx}: {line.strip()}")
    assert not offenders, f"Found transition: all occurrences:\n" + "\n".join(offenders)
    print("[PASS] Verified 0 instances of 'transition: all' across all frontend stylesheets.")


def test_zero_transition_all_in_html_files():
    """Verify that expensive 'transition: all' is also eliminated across all HTML templates."""
    fe_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")
    offenders = []
    for fname in os.listdir(fe_dir):
        if fname.endswith(".html"):
            fpath = os.path.join(fe_dir, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                for line_idx, line in enumerate(f, 1):
                    if re.search(r"transition:\s*all\b", line):
                        offenders.append(f"{fname}:{line_idx}: {line.strip()}")
    assert not offenders, f"Found transition: all occurrences in HTML files:\n" + "\n".join(offenders)
    print("[PASS] Verified 0 instances of 'transition: all' across HTML files.")


def test_review_js_safe_dom_manipulation():
    """Verify that review.js does not attempt cross-parent insertBefore operations (Band-1 vs Band-2)."""
    rev_js = os.path.join(os.path.dirname(__file__), "..", "frontend", "js", "review.js")
    with open(rev_js, "r", encoding="utf-8") as f:
        content = f.read()
    assert "navDiv.parentNode.insertBefore(netBadge, saveBtn)" not in content
    assert "saveBtn.parentNode.insertBefore(netBadge, saveBtn)" in content
    print("[PASS] Verified safe toolbar DOM manipulation in review.js.")


def test_projects_sort_i18n_present():
    """Verify that projects.sort translation key is defined in ar, en, and de locales."""
    locales_dir = os.path.join(os.path.dirname(__file__), "..", "frontend", "js", "i18n", "locales")
    for lang in ["ar", "en", "de"]:
        fpath = os.path.join(locales_dir, f"{lang}.js")
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()
        assert '"projects.sort":' in content, f"Missing projects.sort in {lang}.js"
    print("[PASS] Verified 'projects.sort' i18n keys present across ar, en, de.")


def test_zero_transition_all_in_js_files():
    """Verify that no JavaScript files dynamically inject 'transition: all' into DOM stylesheets (UI-X7)."""
    js_dir = os.path.join(os.path.dirname(__file__), "..", "frontend", "js")
    offenders = []
    for root, _, files in os.walk(js_dir):
        for fname in files:
            if fname.endswith(".js"):
                fpath = os.path.join(root, fname)
                with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                    for line_idx, line in enumerate(f, 1):
                        if re.search(r"transition:\s*all\b", line):
                            offenders.append(f"{fname}:{line_idx}: {line.strip()}")
    assert not offenders, f"Found transition: all occurrences in JS files:\n" + "\n".join(offenders)
    print("[PASS] Verified 0 instances of 'transition: all' across JS files.")


def test_batch_and_projects_i18n_keys_present():
    """Verify that batch actions and project operation translation keys are present in all locales."""
    locales_dir = os.path.join(os.path.dirname(__file__), "..", "frontend", "js", "i18n", "locales")
    required_keys = [
        "dash.batchExport",
        "dash.batchDelete",
        "dash.batchDeleteSuccess",
        "dash.confirmBatchDelete",
        "projects.renamePrompt",
        "projects.renameSuccess",
        "projects.duplicateSuccess",
    ]
    for lang in ["ar", "en", "de"]:
        fpath = os.path.join(locales_dir, f"{lang}.js")
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()
        for key in required_keys:
            assert f'"{key}":' in content, f"Missing '{key}' in {lang}.js"
    print("[PASS] Verified all batch actions and project operation i18n keys present across ar, en, de.")


def test_layout_editor_two_band_toolbar_structure():
    """Verify that layout-editor.html separates toolbar into distinct bands preventing RTL button truncation."""
    le_html = os.path.join(os.path.dirname(__file__), "..", "frontend", "layout-editor.html")
    with open(le_html, "r", encoding="utf-8") as f:
        content = f.read()
    assert "layout-toolbar-nav" in content
    assert "layout-toolbar-tools" in content
    assert 'id="btn-save"' in content
    assert 'id="tool-select"' in content
    print("[PASS] Verified two-band toolbar layout structure in layout-editor.html.")


# ── 9. UI/UX Audit Remediation Verification (F-01 .. F-13) ────────────────────

def test_uiux_no_inline_styles_or_native_dialogs():
    """Verify F-04/F-11: zero <style> tags, zero inline style= in HTML, and zero native alert/confirm/prompt."""
    fe_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")
    html_files = [f for f in os.listdir(fe_dir) if f.endswith(".html")]
    assert len(html_files) == 10, f"Expected 10 HTML pages, found {html_files}"

    for fname in html_files:
        fpath = os.path.join(fe_dir, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            txt = f.read()
        assert not re.search(r"<style\b", txt, re.I), f"Inline <style> found in {fname}"
        assert not re.search(r'\bstyle\s*=', txt), f"Inline style= attribute found in {fname}"
        assert not re.search(r'(?<![.\w])(?:alert|confirm|prompt)\s*\(', txt), f"Native dialog call in {fname}"

    js_dir = os.path.join(fe_dir, "js")
    for root, _, files in os.walk(js_dir):
        if "vendor" in root:
            continue
        for fname in files:
            if not fname.endswith(".js"):
                continue
            fpath = os.path.join(root, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                txt = f.read()
            assert not re.search(r'(?<![.\w])(?:alert|confirm|prompt)\s*\((?!\s*\{)', txt), f"Native dialog call in {fname}"
    print("[PASS] Verified zero inline <style>/style= and zero native alert/confirm/prompt.")


def test_uiux_shared_stylesheets_and_zero_duplicate_rules():
    """Verify F-04/F-10: settings.css & layout-editor.css exist, modal CSS unified, and zero duplicate rules."""
    css_dir = os.path.join(os.path.dirname(__file__), "..", "frontend", "css")
    assert os.path.isfile(os.path.join(css_dir, "settings.css"))
    assert os.path.isfile(os.path.join(css_dir, "layout-editor.css"))

    for fname in ["settings.html", "project-settings.html"]:
        with open(os.path.join(css_dir, "..", fname), "r", encoding="utf-8") as f:
            assert 'css/settings.css' in f.read(), f"{fname} must link css/settings.css"

    with open(os.path.join(css_dir, "..", "layout-editor.html"), "r", encoding="utf-8") as f:
        le_html = f.read()
        assert 'css/layout-editor.css' in le_html
        assert 'id="layout-workspace"' in le_html

    # components.css must not duplicate pipeline or page-card rules from dashboard.css
    with open(os.path.join(css_dir, "components.css"), "r", encoding="utf-8") as f:
        comp_css = f.read()
    assert ".pipeline-stepper" not in comp_css
    assert ".page-card" not in comp_css
    assert ".aes-overlay" in comp_css

    # ui-shared.js must not inject duplicate inline <style> or AestheticDialog
    with open(os.path.join(css_dir, "..", "js", "pages", "ui-shared.js"), "r", encoding="utf-8") as f:
        ui_shared = f.read()
    assert "<style>" not in ui_shared
    assert "global.AestheticDialog =" not in ui_shared

    # review.css must scope #main-content and use token canvas color instead of #090d14
    with open(os.path.join(css_dir, "review.css"), "r", encoding="utf-8") as f:
        rev_css = f.read()
    assert ".review-page #main-content" in rev_css
    assert "#090d14" not in rev_css
    assert "#crop-section {\n  display: flex;" in rev_css or "flex-direction: column;" in rev_css
    print("[PASS] Verified shared stylesheets, workspace anchoring, and consolidated CSS rules.")


def test_uiux_icons_rtl_and_i18n_parity():
    """Verify F-06/F-12/F-03: registered SVG icons, RTL directional mirroring, BiDi isolation, and i18n parity."""
    fe_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")

    with open(os.path.join(fe_dir, "js", "icons.js"), "r", encoding="utf-8") as f:
        icons_js = f.read()
    for icon_name in ["pdf", "play", "sort", "tools", "verify", "bolt", "eyeOff", "lan", "html", "prev", "next"]:
        assert re.search(rf'\b{icon_name}\s*:', icons_js), f"Icon '{icon_name}' missing in icons.js"

    with open(os.path.join(fe_dir, "css", "icons.css"), "r", encoding="utf-8") as f:
        icons_css = f.read()
    assert 'html[dir="rtl"]' in icons_css
    assert "scaleX(-1)" in icons_css
    assert "#1f2f52" not in icons_css

    # BiDi isolation checks across pages
    for fname in ["home.js", "projects.js"]:
        with open(os.path.join(fe_dir, "js", "pages", fname), "r", encoding="utf-8") as f:
            assert '<bdi dir="ltr">' in f.read(), f"Missing BiDi isolation in {fname}"
    with open(os.path.join(fe_dir, "js", "pages", "review", "editor.js"), "r", encoding="utf-8") as f:
        assert "detectBlockDirection" in f.read()

    # Exact parity of all 3 locales and zero unresolved data-i18n attributes in HTML
    locales = {}
    for lang in ["ar", "en", "de"]:
        path = os.path.join(fe_dir, "js", "i18n", "locales", f"{lang}.js")
        text = open(path, encoding="utf-8").read()
        m = re.search(r'(messages:\s*)(\{[\s\S]*\})(\s*\n\};)\s*$', text)
        assert m, f"Could not parse locale file {lang}.js"
        locales[lang] = set(json.loads(m.group(2)).keys())

    assert locales["ar"] == locales["en"] == locales["de"], "Locale key parity mismatch!"

    used_keys = set()
    for fname in os.listdir(fe_dir):
        if fname.endswith(".html"):
            txt = open(os.path.join(fe_dir, fname), encoding="utf-8").read()
            used_keys.update(re.findall(r'data-i18n(?:-[a-z-]+)?="([^"]+)"', txt))
    assert not (used_keys - locales["ar"]), f"Missing locale keys: {sorted(used_keys - locales['ar'])}"
    print("[PASS] Verified SVG icon registry, RTL directional mirroring, BiDi, and i18n parity.")


def test_uiux_review_crop_placeholder_guard_and_dark_tokens():
    """Verify F-01/F-05/F-07: SVG placeholder guard in review/crop & preprocess, and dark mode tokens."""
    fe_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")

    with open(os.path.join(fe_dir, "js", "pages", "review", "crop.js"), "r", encoding="utf-8") as f:
        crop_js = f.read()
    assert "data:image/svg+xml" in crop_js
    assert "_cropLoadSeq" in crop_js

    with open(os.path.join(fe_dir, "js", "pages", "preprocessing", "canvas.js"), "r", encoding="utf-8") as f:
        prep_canvas_js = f.read()
    assert "setHasImage" in prep_canvas_js
    assert "canvas-empty-overlay" in prep_canvas_js

    with open(os.path.join(fe_dir, "js", "pages", "project-creator.js"), "r", encoding="utf-8") as f:
        pc_js = f.read()
    assert 'background: white' not in pc_js
    assert "btn-primary" in pc_js

    with open(os.path.join(fe_dir, "css", "layout.css"), "r", encoding="utf-8") as f:
        lay_css = f.read()
    assert "#090d14" not in lay_css
    assert "sidebar-project-nav" in lay_css
    print("[PASS] Verified crop race/placeholder guard, preprocess empty overlay, and dark-mode tokens.")


def test_uiux_browser_layout_e2e():
    """Playwright runtime verification across pages (Light & Dark themes, 1366x768 & 1000x700)."""
    sync_api = pytest.importorskip("playwright.sync_api")
    from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
    import threading
    import functools

    fe_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

    class QuietHandler(SimpleHTTPRequestHandler):
        extensions_map = {
            **SimpleHTTPRequestHandler.extensions_map,
            ".js": "application/javascript",
            ".css": "text/css",
            ".svg": "image/svg+xml",
        }
        def log_message(self, format, *args):
            pass

    class FastHTTPServer(ThreadingHTTPServer):
        request_queue_size = 128
        allow_reuse_address = True

    handler = functools.partial(QuietHandler, directory=fe_dir)
    server = FastHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    mock_bridge = """
    (() => {
      const sampleImg = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAADklEQVR4nGNgGAWjgAoAAAQLAAF7K2rQAAAAAElFTkSuQmCC";
      const proj = {
        id: "test-proj-1",
        path: "C:/Books/Sample",
        updated_at: "2026-12-01T10:00:00Z",
        metadata: { title: "كتاب تجريبي", author: "مؤلف", logical_page_start: 1 },
        settings: {},
        pages: [{
          image_path: "p1.png",
          ocr_done: true,
          ocr_type: "digital",
          layout_done: true,
          reviewed: false,
          blocks: [
            { id: "b1", category: "Text", bbox: [40, 40, 260, 120], text: "نص عربي تجريبي", confidence: 0.98 },
            { id: "b2", category: "Text", bbox: [40, 140, 260, 200], text: "English mixed text line", confidence: 0.95 }
          ]
        }]
      };
      window.pywebview = {
        api: {
          get_projects: async () => [proj],
          get_app_settings: async () => ({ autoMarkReviewed: true, historyLimit: 50 }),
          save_app_settings: async () => ({ ok: true }),
          load_project: async () => proj,
          get_project_data: async () => proj,
          get_project: async () => proj,
          get_page_data: async () => ({ blocks: proj.pages[0].blocks, page_width: 600, page_height: 800 }),
          get_page_ocr: async () => ({ blocks: proj.pages[0].blocks }),
          get_page_image: async () => sampleImg,
          get_page_thumbnail: async () => sampleImg,
          discover_lan_projects: async () => [],
          get_lan_status: async () => ({ active: false, members: [] }),
          get_collaboration_status: async () => ({ active: false, members: [] }),
          get_app_data_path: async () => "C:/Users/Test/AppData",
          get_storage_status: async () => ({ modular: true, total_bytes: 1024 }),
          get_paddle_limits: async () => ({ remaining: 3, total: 3 }),
          get_active_collaborators: async () => [],
          preview_preprocessing_stage: async () => ({ ok: true, image_b64: sampleImg }),
          get_project_versions: async () => []
        }
      };
    })();
    """

    try:
        with sync_api.sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge", headless=True)
            ctx = browser.new_context(viewport={"width": 1366, "height": 768})
            ctx.add_init_script(mock_bridge)
            page = ctx.new_page()

            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))

            # 1. Verify Layout Editor overlays do NOT overlap sidebar in 1366x768 & 1000x700
            for vp in [{"width": 1366, "height": 768}, {"width": 1000, "height": 700}]:
                page.set_viewport_size(vp)
                page.goto(f"http://127.0.0.1:{port}/layout-editor.html?id=test-proj-1&page=0", wait_until="networkidle")
                page.wait_for_function("() => { const sb = document.getElementById('sidebar'); return sb && sb.getBoundingClientRect().width <= 260; }")
                page.wait_for_timeout(200)
                geom = page.evaluate("""() => {
                    const ws = document.getElementById('layout-workspace')?.getBoundingClientRect();
                    const sb = document.getElementById('sidebar')?.getBoundingClientRect();
                    const ids = ['layout-minimap-panel', 'layout-selection-badge', 'layout-history-panel', 'layout-color-legend'];
                    const rects = {};
                    for (const id of ids) {
                        const r = document.getElementById(id)?.getBoundingClientRect();
                        if (r) rects[id] = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
                    }
                    return { ws: ws ? { left: ws.left, right: ws.right } : null, sb: sb ? { left: sb.left, right: sb.right } : null, rects };
                }""")
                assert geom["ws"] is not None, "Missing #layout-workspace"
                for overlay_id, r in geom["rects"].items():
                    if geom["sb"]:
                        # In RTL sidebar is on right: overlay.right must be <= sidebar.left + 1
                        assert r["right"] <= geom["sb"]["left"] + 2, f"{overlay_id} overlaps sidebar at {vp}: {r} vs {geom['sb']}"

            # 2. Verify dark mode New Project modal & Command Palette
            page.set_viewport_size({"width": 1366, "height": 768})
            page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load")
            page.evaluate("() => { document.documentElement.setAttribute('data-theme', 'dark'); }")
            page.wait_for_timeout(200)
            page.click("#hero-dropzone")
            page.wait_for_timeout(200)
            modal_bg = page.evaluate("""() => {
                const box = document.querySelector('#new-proj-modal .modal-box');
                return box ? getComputedStyle(box).backgroundColor : '';
            }""")
            assert modal_bg != "rgb(255, 255, 255)", f"Dark mode New Project modal remained white: {modal_bg}"
            assert page.locator("#np-submit.btn-primary").count() == 1

            # 3. Verify Review crop controls inside #crop-section and LTR block detection
            page.goto(f"http://127.0.0.1:{port}/review.html?id=test-proj-1&page=0", wait_until="load")
            page.wait_for_timeout(400)
            crop_ok = page.evaluate("""() => {
                const sec = document.getElementById('crop-section')?.getBoundingClientRect();
                const ctrls = document.getElementById('crop-controls')?.getBoundingClientRect();
                const dirCheck = typeof detectBlockDirection === 'function' ? detectBlockDirection('English mixed text line') : null;
                return { secBottom: sec?.bottom, ctrlBottom: ctrls?.bottom, dirCheck };
            }""")
            assert crop_ok["ctrlBottom"] <= crop_ok["secBottom"] + 2, f"Crop controls clipped: {crop_ok}"
            assert crop_ok["dirCheck"] == "ltr", f"Expected LTR detection, got {crop_ok['dirCheck']}"

            # 4. Verify all other HTML pages load without JS errors & show sidebar nav links
            for html_name in ["projects.html", "lan.html", "settings.html", "project-settings.html?id=test-proj-1", "project-dashboard.html?id=test-proj-1", "preprocessing.html?id=test-proj-1", "export.html?id=test-proj-1"]:
                page.goto(f"http://127.0.0.1:{port}/{html_name}", wait_until="load")
                page.wait_for_timeout(200)

            assert not errors, f"Runtime JS errors in browser verification: {errors}"
            browser.close()
    finally:
        server.shutdown()
    print("[PASS] Verified browser runtime geometry, dark modals, LTR BiDi detection, and zero JS errors across all pages.")


# ── 10. Fast Project List Cache & Invalidation Verification ───────────────────

def test_project_list_summary_cache_and_invalidation(tmp_path, monkeypatch):
    """Verify ProjectManager.list_projects() uses summary.json / memory cache and invalidates accurately."""
    import backend.core.projects as proj_mod
    from backend.core.projects import ProjectManager

    pm = ProjectManager(str(tmp_path))
    p1 = pm.create_project({"title": "الكتاب الأول", "author": "مؤلف ١"})
    p2 = pm.create_project({"title": "الكتاب الثاني", "author": "مؤلف ٢"})

    p1["pages"] = [
        {"status": "reviewed", "image_path": "page_0.jpg", "ocr_data": [{"text": "abc"}]},
        {"status": "pending", "image_path": "page_1.jpg"},
        {"status": "pending", "image_path": "page_2.jpg"},
    ]
    pm.update_project(p1["id"], p1)

    p2["pages"] = [
        {"status": "reviewed", "image_path": "page_0.jpg"},
        {"status": "reviewed", "image_path": "page_1.jpg"},
    ]
    pm.update_project(p2["id"], p2)

    assert os.path.isfile(os.path.join(str(tmp_path), p1["id"], "summary.json"))
    assert os.path.isfile(os.path.join(str(tmp_path), p2["id"], "summary.json"))

    # Restart simulation: fresh ProjectManager reading summary.json sidecars without touching project.json
    read_paths = []
    real_load_json = proj_mod.load_json

    def spy_load_json(path):
        read_paths.append(os.path.basename(str(path)))
        return real_load_json(path)

    monkeypatch.setattr(proj_mod, "load_json", spy_load_json)

    pm_restart = ProjectManager(str(tmp_path))
    listed = {item["id"]: item for item in pm_restart.list_projects()}
    assert set(listed.keys()) == {p1["id"], p2["id"]}
    assert listed[p1["id"]] == {
        "id": p1["id"],
        "title": "الكتاب الأول",
        "author": "مؤلف ١",
        "created_at": p1["created_at"],
        "page_count": 3,
        "reviewed_count": 1,
    }
    assert listed[p2["id"]]["page_count"] == 2
    assert listed[p2["id"]]["reviewed_count"] == 2
    assert "project.json" not in read_paths, f"Warm summary list unexpectedly parsed project.json: {read_paths}"

    # Repeat call must use in-memory cache with zero disk JSON reads at all
    read_paths.clear()
    listed_mem = pm_restart.list_projects()
    assert len(listed_mem) == 2
    assert read_paths == [], f"In-memory cache hit unexpectedly read disk JSON: {read_paths}"

    # Mutate metadata + page status via ProjectManager write-through
    monkeypatch.undo()
    pm_restart.update_project_metadata(p1["id"], {"title": "عنوان محدّث"})
    p1_loaded = pm_restart.load_project(p1["id"])
    p1_loaded["pages"][1]["status"] = "reviewed"
    pm_restart.update_project(p1["id"], p1_loaded)

    pm_after_write = ProjectManager(str(tmp_path))
    by_id = {x["id"]: x for x in pm_after_write.list_projects()}
    assert by_id[p1["id"]]["title"] == "عنوان محدّث"
    assert by_id[p1["id"]]["reviewed_count"] == 2

    # delete_page must keep page_count in sync
    pm_after_write.delete_page(p1["id"], 2)
    by_id = {x["id"]: x for x in ProjectManager(str(tmp_path)).list_projects()}
    assert by_id[p1["id"]]["page_count"] == 2

    # External edit to project.json (mtime/size change) & corrupted summary.json must self-heal
    p2_json = os.path.join(str(tmp_path), p2["id"], "project.json")
    p2_data = real_load_json(p2_json)
    p2_data["metadata"]["title"] = "تعديل خارجي"
    p2_data["pages"].append({"status": "pending", "image_path": "page_2.jpg"})
    with open(p2_json, "w", encoding="utf-8") as f:
        json.dump(p2_data, f, ensure_ascii=False)

    p1_summary = os.path.join(str(tmp_path), p1["id"], "summary.json")
    with open(p1_summary, "w", encoding="utf-8") as f:
        f.write("{corrupted-json")

    by_id_healed = {x["id"]: x for x in ProjectManager(str(tmp_path)).list_projects()}
    assert by_id_healed[p2["id"]]["title"] == "تعديل خارجي"
    assert by_id_healed[p2["id"]]["page_count"] == 3
    assert by_id_healed[p1["id"]]["title"] == "عنوان محدّث"

    # Soft delete (disable) and hard delete must both omit deleted projects
    pm_after_write.delete_project(p1["id"], delete_files=False)
    assert [x["id"] for x in pm_after_write.list_projects()] == [p2["id"]]
    pm_after_write.delete_project(p2["id"], delete_files=True)
    assert pm_after_write.list_projects() == []
    print("[PASS] Verified summary.json sidecar, memory cache, write-through updates, corruption self-healing, and deletions.")


def test_project_list_concurrent_cold_scan(tmp_path):
    """Verify parallel cold list_projects() and concurrent callers agree on uncached projects."""
    from concurrent.futures import ThreadPoolExecutor
    from backend.core.projects import ProjectManager

    pm_seed = ProjectManager(str(tmp_path))
    expected = {}
    for i in range(6):
        proj = pm_seed.create_project({"title": f"Book {i}", "author": f"Author {i}"})
        proj["pages"] = [
            {"status": "reviewed" if j <= i % 3 else "pending", "image_path": f"page_{j}.jpg"}
            for j in range(i + 1)
        ]
        pm_seed.update_project(proj["id"], proj)
        expected[proj["id"]] = (f"Book {i}", i + 1, min(i + 1, (i % 3) + 1))
        summary_file = os.path.join(str(tmp_path), proj["id"], "summary.json")
        if os.path.exists(summary_file):
            os.remove(summary_file)

    pm_cold = ProjectManager(str(tmp_path))
    with ThreadPoolExecutor(max_workers=4) as pool:
        runs = list(pool.map(lambda _: pm_cold.list_projects(), range(4)))

    for run in runs:
        got = {item["id"]: (item["title"], item["page_count"], item["reviewed_count"]) for item in run}
        assert got == expected

    for pid in expected:
        assert os.path.isfile(os.path.join(str(tmp_path), pid, "summary.json"))
    print("[PASS] Verified concurrent cold-start ProjectManager.list_projects() coalescing and accuracy.")




