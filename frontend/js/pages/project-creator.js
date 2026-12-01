// js/project-creator.js
// ══════════════════════════════════════════════════════════════════════
// UNIVERSAL PROJECT CREATOR (100% Tokenized Light/Dark + AestheticDialog)
// Injects the aesthetic popup and handles PDF processing anywhere in the app.
// ══════════════════════════════════════════════════════════════════════

const PROJECT_CREATOR_HTML = `
    <div id="new-proj-modal" class="modal np-modal hidden">
        <div class="modal-overlay" id="new-proj-overlay"></div>
        <div class="modal-box np-modal-box">
            <div class="modal-header np-modal-header">
                <h3 class="np-modal-title"><span data-i18n="project.create.title">إنشاء مشروع جديد</span></h3>
                <button type="button" class="modal-close np-modal-close" id="new-proj-close">✕</button>
            </div>
            <div class="modal-body np-modal-body">
                <div class="form-group np-form-group">
                    <label class="np-form-label"><span data-i18n="project.create.name">اسم المشروع</span> <span class="np-required-mark">*</span></label>
                    <input type="text" id="np-title" class="np-text-input" data-i18n-placeholder="project.create.namePlaceholder" placeholder="أدخل اسم الكتاب أو المشروع..." required>
                </div>
                <div class="form-group np-form-group">
                    <label class="np-form-label"><span data-i18n="project.create.file">ملف الكتاب (PDF)</span> <span class="np-required-mark">*</span></label>
                    <button type="button" id="np-pick-pdf" class="btn-secondary np-pick-pdf-btn">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                        <span data-i18n="project.create.chooseFile">اختر ملف PDF...</span>
                    </button>
                    <div id="np-pdf-path" class="np-pdf-path"><span data-i18n="project.create.noFile">لم يُختر ملف</span></div>
                </div>
                <div class="form-actions np-form-actions">
                    <button type="button" id="np-submit" class="btn-primary np-submit-btn"><span data-i18n="project.create.submit">إنشاء وبدء المعالجة</span></button>
                </div>
            </div>
        </div>
    </div>

    <div id="pdf-progress-modal" class="modal np-progress-modal hidden">
        <div class="modal-overlay"></div>
        <div class="modal-box np-progress-box">
            <h3 class="np-progress-title"><span data-i18n="project.create.progressTitle">جارٍ إنشاء المشروع</span></h3>
            <p id="pdf-progress-message" class="np-progress-msg"><span data-i18n="project.create.checking">جارٍ التحقق من ملف PDF...</span></p>
            <div class="progress-bar np-progress-track">
                <div id="pdf-progress-fill" class="np-progress-fill"></div>
            </div>
            <div class="np-progress-meta">
                <span id="pdf-progress-count"></span>
                <span id="pdf-progress-pct">0%</span>
            </div>
            <p class="np-progress-wait"><span data-i18n="project.create.wait">قد تستغرق الملفات الكبيرة عدة دقائق. الرجاء عدم إغلاق التطبيق.</span></p>
        </div>
    </div>
`;

document.body.insertAdjacentHTML('beforeend', PROJECT_CREATOR_HTML);

let selectedPdfPath = null;

function openNewProjectModal() {
    const projModal = document.getElementById('new-proj-modal');
    if (!projModal) return;
    const titleEl = document.getElementById('np-title');
    const pathEl = document.getElementById('np-pdf-path');
    if (titleEl) titleEl.value = '';
    selectedPdfPath = null;
    if (pathEl) {
        pathEl.textContent = window.AppI18n.t('project.create.noFile');
        pathEl.classList.remove('has-file');
    }
    projModal.classList.remove('hidden');
    if (titleEl) setTimeout(() => titleEl.focus(), 20);
}

window.ProjectCreatorModal = { open: openNewProjectModal };

function showCreatorError(msg) {
    if (window.AestheticDialog?.alert) {
        window.AestheticDialog.alert({ message: msg });
    } else if (window.AppNotify?.show) {
        window.AppNotify.show(msg, 'warning');
    }
}

function initProjectCreator() {
    const projModal = document.getElementById('new-proj-modal');
    const progModal = document.getElementById('pdf-progress-modal');
    if (!projModal) return;

    // Bind all buttons with the class 'trigger-new-project'
    document.querySelectorAll('.trigger-new-project').forEach(btn => {
        if (btn._creatorBound) return;
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            openNewProjectModal();
        });
        btn._creatorBound = true;
    });

    document.getElementById('new-proj-close')?.addEventListener('click', () => projModal.classList.add('hidden'));
    document.getElementById('new-proj-overlay')?.addEventListener('click', () => projModal.classList.add('hidden'));

    document.getElementById('np-pick-pdf')?.addEventListener('click', async () => {
        const path = await window.pywebview.api.select_pdf();
        if (path) {
            selectedPdfPath = path;
            const pathEl = document.getElementById('np-pdf-path');
            if (pathEl) {
                pathEl.textContent = path;
                pathEl.classList.add('has-file');
            }
        }
    });

    document.getElementById('np-submit')?.addEventListener('click', async () => {
        const title = document.getElementById('np-title').value.trim();
        if (!title) { showCreatorError(window.AppI18n.t('project.create.requiredName')); return; }
        if (!selectedPdfPath) { showCreatorError(window.AppI18n.t('project.create.requiredFile')); return; }

        projModal.classList.add('hidden');
        progModal.classList.remove('hidden');
        setPdfProgress('hashing', 0, 0);

        // DEFAULT METADATA (Will be editable later in the new Project Settings page)
        const metadata = {
            title: title, author: "", publisher: "", logical_start: 1, lan_enabled: false, lan_password: null,
            text_features: {
                remove_kasheeda: true, clean_extra_lines: false, clean_double_spaces: false,
                fix_punctuation: false, fix_waw: false, superscript_footnotes: false, normalize_hamza: false,
                tashkeel_option: "none", tanween_option: "none", remove_all_tashkeel: false, remove_tashkeel_keep_tanween: false
            }
        };

        try {
            const project = await window.pywebview.api.create_project(metadata, selectedPdfPath);
            setPdfProgress('done', project.pages ? project.pages.length : 0, project.pages ? project.pages.length : 0);

            window.location.href = `project-settings.html?id=${project.id}`;
        } catch (err) {
            console.error(err);
            progModal.classList.add('hidden');
            showCreatorError(window.AppI18n.t('project.create.error'));
        }
    });
}

function setPdfProgress(stage, current, total) {
    const msgEl = document.getElementById('pdf-progress-message');
    const fillEl = document.getElementById('pdf-progress-fill');
    const countEl = document.getElementById('pdf-progress-count');
    const pctEl = document.getElementById('pdf-progress-pct');
    if (!msgEl) return;

    if (stage === 'hashing') {
        msgEl.textContent = window.AppI18n.t('project.create.checking'); fillEl.style.width = '0%'; countEl.textContent = ''; pctEl.textContent = '';
    } else if (stage === 'rendering') {
        const pct = total > 0 ? Math.round((current / total) * 100) : 0;
        msgEl.textContent = window.AppI18n.t('project.create.rendering'); fillEl.style.width = pct + '%';
        countEl.textContent = window.AppI18n.t('project.create.pageCount', { current, total }); pctEl.textContent = pct + '%';
    } else if (stage === 'done') {
        msgEl.textContent = window.AppI18n.t('project.create.done'); fillEl.style.width = '100%'; pctEl.textContent = '100%';
    }
}
window.onPdfProgress = (payload) => setPdfProgress(payload.stage, payload.current, payload.total);

document.addEventListener('DOMContentLoaded', () => {
    if (window.pywebview) initProjectCreator();
    else window.addEventListener('pywebviewready', initProjectCreator);
});
