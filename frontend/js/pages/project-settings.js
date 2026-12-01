// js/project-settings.js

let currentProject = null;
const urlParams = new URLSearchParams(window.location.search);
const projectId = urlParams.get('id');

function notifyOrAlert(msg, type = 'error') {
    if (type === 'success' || type === 'info') {
        if (window.AppNotify?.show) { window.AppNotify.show(msg, type); return; }
        if (window.AppNotifications?.show) { window.AppNotifications.show(msg, type); return; }
    }
    if (window.AestheticDialog?.alert) {
        window.AestheticDialog.alert({ message: msg });
    } else if (window.AppNotify?.show) {
        window.AppNotify.show(msg, type);
    }
}

async function initSettings() {
    if (!projectId) { window.location.href = 'projects.html'; return; }

    bindTabNavigation();

    // Load project data
    currentProject = await window.pywebview.api.load_project(projectId);
    if (!currentProject) { notifyOrAlert(window.AppI18n.t('projectSettings.loadFailed')); return; }

    const meta = currentProject.metadata || {};

    const textOpts = meta.text_features || {};

    // 1. Book Metadata
    document.getElementById('page-title-display').textContent = window.AppI18n.t('projectSettings.title', { title: meta.title });
    document.getElementById('ps-title').value = meta.title || '';
    document.getElementById('ps-author').value = meta.author || '';
    document.getElementById('ps-publisher').value = meta.publisher || '';
    document.getElementById('ps-logical-start').value = meta.logical_start || 1;
    if (document.getElementById('ps-city')) document.getElementById('ps-city').value = meta.city || '';
    if (document.getElementById('ps-edition')) document.getElementById('ps-edition').value = meta.edition || '';
    if (document.getElementById('ps-volume')) document.getElementById('ps-volume').value = meta.volume || '';
    if (document.getElementById('ps-year')) document.getElementById('ps-year').value = meta.year || '';
    if (document.getElementById('ps-editor')) document.getElementById('ps-editor').value = meta.editor || '';
    if (document.getElementById('ps-isbn')) document.getElementById('ps-isbn').value = meta.isbn || '';

    // 2. Text Processing Rules
    document.getElementById('ps-remove-kasheeda').checked = textOpts.remove_kasheeda ?? true;
    document.getElementById('ps-clean-lines').checked = textOpts.clean_extra_lines ?? false;
    document.getElementById('ps-clean-spaces').checked = textOpts.clean_double_spaces ?? false;
    document.getElementById('ps-fix-punct').checked = textOpts.fix_punctuation ?? false;
    document.getElementById('ps-fix-waw').checked = textOpts.fix_waw ?? false;
    document.getElementById('ps-super-footnotes').checked = textOpts.superscript_footnotes ?? false;
    document.getElementById('ps-norm-hamza').checked = textOpts.normalize_hamza ?? false;

    const tashkeel = textOpts.tashkeel_option || 'none';
    const tashkeelRadio = document.querySelector(`input[name="ps_tashkeel"][value="${tashkeel}"]`);
    if (tashkeelRadio) tashkeelRadio.checked = true;
    
    const tanween = textOpts.tanween_option || 'none';
    const tanweenRadio = document.querySelector(`input[name="ps_tanween"][value="${tanween}"]`);
    if (tanweenRadio) tanweenRadio.checked = true;

    const numbers = textOpts.numbers_option || 'none';
    const numbersRadio = document.querySelector(`input[name="ps_numbers"][value="${numbers}"]`);
    if (numbersRadio) numbersRadio.checked = true;

    // Live Sandbox updating
    const updateLiveSandbox = () => {
        const input = document.getElementById('sandbox-input')?.value || '';
        const outputEl = document.getElementById('sandbox-output');
        if (!outputEl) return;

        let res = input;
        if (document.getElementById('ps-remove-kasheeda')?.checked) res = res.replace(/\u0640+/g, '');
        if (document.getElementById('ps-clean-spaces')?.checked) res = res.replace(/[ \t]+/g, ' ');
        if (document.getElementById('ps-fix-punct')?.checked) res = res.replace(/\s+([،؛.؟!])/g, '$1 ');
        if (document.getElementById('ps-fix-waw')?.checked) res = res.replace(/(^|\s)و\s+/g, '$1و');

        const curTashkeel = document.querySelector('input[name="ps_tashkeel"]:checked')?.value || 'none';
        if (curTashkeel === 'remove_all') res = res.replace(/[\u064B-\u0652\u0670]/g, '');
        else if (curTashkeel === 'keep_tanween') res = res.replace(/[\u064E\u064F\u0650\u0652\u0670]/g, '');

        const curTanween = document.querySelector('input[name="ps_tanween"]:checked')?.value || 'none';
        if (curTanween === 'before_alf') res = res.replace(/اً/g, 'ًا');
        else if (curTanween === 'on_alf') res = res.replace(/ًا/g, 'اً');

        const curNums = document.querySelector('input[name="ps_numbers"]:checked')?.value || 'none';
        if (curNums === 'to_arabic') {
            const hindiDigits = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
            hindiDigits.forEach((d, i) => { res = res.replaceAll(d, String(i)); });
        } else if (curNums === 'to_hindu') {
            const hindiDigits = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
            for (let i = 0; i <= 9; i++) { res = res.replaceAll(String(i), hindiDigits[i]); }
        }

        outputEl.textContent = res;
    };

    document.querySelectorAll('#project-settings-form input, #sandbox-input').forEach(el => {
        el.addEventListener('input', updateLiveSandbox);
        el.addEventListener('change', updateLiveSandbox);
    });
    updateLiveSandbox();

    // 3. Networking & Cooperative Settings
    const lanBroadcast = document.getElementById('ps-lan-broadcast');
    const lanBadge = document.getElementById('lan-status-badge');
    const lanPwdInput = document.getElementById('ps-lan-password');
    const autoSaveSelect = document.getElementById('ps-autosave-interval');

    if (lanBroadcast) lanBroadcast.checked = meta.lan_broadcasting ?? false;
    if (lanPwdInput) lanPwdInput.value = meta.lan_password || '';
    if (autoSaveSelect) autoSaveSelect.value = meta.autosave_interval ?? 5;

    const updateBadges = () => {
        if (lanBadge && lanBroadcast) {
            lanBadge.textContent = lanBroadcast.checked ? window.AppI18n.t('projectSettings.enabled') : window.AppI18n.t('projectSettings.stopped');
            lanBadge.style.background = lanBroadcast.checked ? 'var(--color-success-light)' : 'var(--color-danger-light)';
            lanBadge.style.color = lanBroadcast.checked ? 'var(--color-success)' : 'var(--color-danger)';
        }
    };
    updateBadges();

    if (lanBroadcast) {
        lanBroadcast.addEventListener('change', async () => {
            updateBadges();
            await window.pywebview.api.toggle_broadcasting(currentProject.id, 'lan', lanBroadcast.checked);
        });
    }

    // LAN Tabs Switching Logic
    const lanTabHostBtn = document.getElementById('lan-tab-host-btn');
    const lanTabMemberBtn = document.getElementById('lan-tab-member-btn');
    const lanTabHostSec = document.getElementById('lan-tab-host-sec');
    const lanTabMemberSec = document.getElementById('lan-tab-member-sec');
    const memberLanPwdInput = document.getElementById('member-lan-password');

    if (memberLanPwdInput) memberLanPwdInput.value = meta.lan_password || '';

    if (lanTabHostBtn && lanTabMemberBtn) {
        lanTabHostBtn.addEventListener('click', () => {
            lanTabHostSec.classList.remove('hidden');
            lanTabMemberSec.classList.add('hidden');
            lanTabHostBtn.classList.add('active');
            lanTabMemberBtn.classList.remove('active');
        });

        lanTabMemberBtn.addEventListener('click', () => {
            lanTabMemberSec.classList.remove('hidden');
            lanTabHostSec.classList.add('hidden');
            lanTabMemberBtn.classList.add('active');
            lanTabHostBtn.classList.remove('active');
        });
    }

    const btnLinkLan = document.getElementById('btn-link-lan');
    if (btnLinkLan) {
        btnLinkLan.addEventListener('click', async () => {
            const pw = memberLanPwdInput.value;
            if (!pw) { notifyOrAlert(window.AppI18n.t('projectSettings.ownerPasswordRequired'), 'warning'); return; }
            
            currentProject.metadata.lan_password = pw;
            currentProject.metadata.lan_broadcasting = true;
            if (lanBroadcast) lanBroadcast.checked = true;
            updateBadges();

            await window.pywebview.api.update_project_metadata(currentProject.id, currentProject.metadata);
            await window.pywebview.api.toggle_broadcasting(currentProject.id, 'lan', true);
            notifyOrAlert(window.AppI18n.t('projectSettings.lanSaved'), 'success');
        });
    }

    // Password strength check helper
    const validatePwd = async (pwd, feedbackElId) => {
        const feedbackEl = document.getElementById(feedbackElId);
        if (!pwd) { if (feedbackEl) feedbackEl.textContent = ''; return true; }
        const res = await window.pywebview.api.validate_password_strength(pwd);
        if (!res.valid) {
            if (feedbackEl) feedbackEl.innerHTML = res.errors.join(' | ');
            return false;
        }
        if (feedbackEl) feedbackEl.innerHTML = `<span style="color:var(--color-success);">${window.AppI18n.t('projectSettings.strongPassword')}</span>`;
        return true;
    };

    if (lanPwdInput) {
        lanPwdInput.addEventListener('input', () => validatePwd(lanPwdInput.value, 'lan-pwd-feedback'));
    }

    // 4. Notifications
    const notifJoin = document.getElementById('ps-notif-join');
    const notifPage = document.getElementById('ps-notif-page');
    const notifEdit = document.getElementById('ps-notif-edit');
    if (notifJoin) notifJoin.checked = meta.notif_join ?? true;
    if (notifPage) notifPage.checked = meta.notif_page ?? true;
    if (notifEdit) notifEdit.checked = meta.notif_edit ?? false;

    // 5. Category Formatting Rules
    initCategoryFormatting(meta.category_formatting || {});

    // 6. Post-Processing Settings
    initPostProcessingSettings(meta.post_processing || {});

    // 7. Storage Migration Handler
    document.getElementById('btn-migrate-storage')?.addEventListener('click', async () => {
        const btn = document.getElementById('btn-migrate-storage');
        const infoEl = document.getElementById('storage-status-info');
        const pid = projectId || currentProject?.id || (typeof currentProjectId !== 'undefined' ? currentProjectId : null);
        if (!btn || !pid) return;

        btn.disabled = true;
        btn.textContent = window.AppI18n ? window.AppI18n.t('projectSettings.saving') : 'جاري الضغط والتجزئة...';

        try {
            const res = await window.pywebview.api.migrate_project_ocr_to_pages(pid);
            if (res && res.ok) {
                const origKb = Math.round((res.orig_size_bytes || 0) / 1024);
                const newKb = Math.round((res.new_size_bytes || 0) / 1024);
                const msg = `${res.message} (${origKb} KB → ${newKb} KB)`;
                if (infoEl) infoEl.innerHTML = `<span style="color: var(--color-success); font-weight: 600;">${msg}</span>`;
                notifyOrAlert(msg, 'success');
            } else {
                notifyOrAlert('فشل الضغط: ' + (res?.error || 'خطأ غير معروف'));
            }
        } catch (err) {
            console.error('Migration failed', err);
            notifyOrAlert('خطأ أثناء تجزئة البيانات: ' + err);
        } finally {
            btn.disabled = false;
            btn.innerHTML = window.AppI18n ? window.AppI18n.t('ps.btnMigrateStorage') : 'ضغط وتجزئة ملف المشروع الآن';
        }
    });
}

function bindTabNavigation() {
    document.querySelectorAll('.settings-nav-tabs .settings-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.settings-nav-tabs .settings-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const targetTab = btn.dataset.tab;
            document.querySelectorAll('.settings-panel').forEach(panel => {
                panel.classList.toggle('hidden', panel.id !== `panel-${targetTab}`);
            });
        });
    });
}

// ─── CATEGORY FORMATTING MANAGER ───
const BASE_CATEGORIES = {
    'Caption':'#f39c12','Footnote':'#8e44ad','Formula':'#e74c3c',
    'List-item':'#3498db','Page-footer':'#95a5a6','Page-header':'#7f8c8d',
    'Page-number':'#0984e3','Picture':'#2c3e50','Section-header':'#1abc9c',
    'Table':'#d35400','Text':'#2ecc71','Title':'#c0392b',
    'Vertical-poetry':'#e84393', 'Staggered-poetry':'#00cec9'
};

function getDynamicCategories() {
    const custom = window.__appSettings?.customCategories || {};
    return Object.keys({ ...BASE_CATEGORIES, ...custom });
}

function getCategoryLabelAR(catName) {
    return window.AppI18n?.categoryLabel(catName) || catName;
}

let categoryFormatting = {};
let activeCategory = 'Text';

async function initCategoryFormatting(savedFormatting) {
    categoryFormatting = JSON.parse(JSON.stringify(savedFormatting || {}));

    const catSelect = document.getElementById('cat-fmt-select');
    if (!catSelect) return;

    // Dynamically populate categories (standard + user custom categories)
    const allCats = getDynamicCategories();
    catSelect.innerHTML = allCats.map(cat => {
        const ar = getCategoryLabelAR(cat);
        const label = ar === cat ? cat : `${ar} (${cat})`;
        return `<option value="${cat}">${label}</option>`;
    }).join('');

    // Dynamically load installed system fonts into font family dropdown
    await populateSystemFontsForCategoryFormatting();

    activeCategory = catSelect.value || 'Text';
    loadCategoryFormattingUI(activeCategory);

    catSelect.addEventListener('change', (e) => {
        saveCurrentCategoryFormattingUI(activeCategory);
        activeCategory = e.target.value;
        loadCategoryFormattingUI(activeCategory);
    });

    // Color pickers sync
    const colorPicker = document.getElementById('cf-color-picker');
    const colorText = document.getElementById('cf-color');
    colorPicker?.addEventListener('input', (e) => { colorText.value = e.target.value; });
    colorText?.addEventListener('change', (e) => { if (e.target.value) colorPicker.value = e.target.value; });

    const bgPicker = document.getElementById('cf-bg-picker');
    const bgText = document.getElementById('cf-bg-color');
    bgPicker?.addEventListener('input', (e) => { bgText.value = e.target.value; });
    bgText?.addEventListener('change', (e) => { if (e.target.value) bgPicker.value = e.target.value; });
}

async function populateSystemFontsForCategoryFormatting() {
    const fontDropdown = document.getElementById('cf-font-family');
    if (!fontDropdown) return;
    try {
        if (window.pywebview?.api?.get_system_fonts) {
            const res = await window.pywebview.api.get_system_fonts();
            if (res && res.ok && res.fonts && res.fonts.length > 0) {
                let optionsHtml = `<option value="">${window.AppI18n.t('ps.default')}</option>`;
                res.fonts.forEach(font => {
                    const fontValue = font.includes(' ') ? "'" + font + "'" : font;
                    const displayName = font.length > 28 ? font.substring(0, 28) + '...' : font;
                    optionsHtml += `<option value="${fontValue}" title="${font}">${displayName}</option>`;
                });
                fontDropdown.innerHTML = optionsHtml;
            }
        }
    } catch (err) {
        console.error("Could not load system fonts for category formatting:", err);
    }
}

function loadCategoryFormattingUI(category) {
    const fmt = categoryFormatting[category] || {};
    document.getElementById('cf-bold').checked = !!fmt.bold;
    document.getElementById('cf-italic').checked = !!fmt.italic;
    document.getElementById('cf-underline').checked = !!fmt.underline;
    document.getElementById('cf-font-family').value = fmt.fontFamily || '';
    document.getElementById('cf-font-size').value = fmt.fontSize || '';
    document.getElementById('cf-direction').value = fmt.dir || 'rtl';
    document.getElementById('cf-align').value = fmt.align || (category === 'Title' || category === 'Section-header' ? 'center' : 'right');
    document.getElementById('cf-line-spacing').value = fmt.lineSpacing || '';
    document.getElementById('cf-space-before').value = fmt.spaceBefore || '';
    document.getElementById('cf-space-after').value = fmt.spaceAfter || '';
    document.getElementById('cf-color').value = fmt.color || '#000000';
    document.getElementById('cf-color-picker').value = fmt.color || '#000000';
    document.getElementById('cf-bg-color').value = fmt.bgColor || '';
    document.getElementById('cf-bg-picker').value = fmt.bgColor || '#ffffff';
}

function saveCurrentCategoryFormattingUI(category) {
    if (!category) return;
    categoryFormatting[category] = {
        bold: document.getElementById('cf-bold').checked,
        italic: document.getElementById('cf-italic').checked,
        underline: document.getElementById('cf-underline').checked,
        fontFamily: document.getElementById('cf-font-family').value,
        fontSize: document.getElementById('cf-font-size').value,
        dir: document.getElementById('cf-direction').value,
        align: document.getElementById('cf-align').value,
        lineSpacing: document.getElementById('cf-line-spacing').value,
        spaceBefore: document.getElementById('cf-space-before').value,
        spaceAfter: document.getElementById('cf-space-after').value,
        color: document.getElementById('cf-color').value.trim(),
        bgColor: document.getElementById('cf-bg-color').value.trim()
    };
}

document.getElementById('project-settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const lanPwd = document.getElementById('ps-lan-password')?.value;

    if (lanPwd) {
        const vLan = await window.pywebview.api.validate_password_strength(lanPwd);
        if (!vLan.valid) {
            notifyOrAlert(window.AppI18n.t('projectSettings.passwordWeak', { errors: vLan.errors.join(', ') }));
            return;
        }
    }

    saveCurrentCategoryFormattingUI(activeCategory);
    const btn = document.getElementById('btn-save');
    if (btn) { btn.disabled = true; btn.textContent = window.AppI18n.t('projectSettings.saving'); }

    const tashkeelVal = document.querySelector('input[name="ps_tashkeel"]:checked')?.value || 'none';

    const newMetadata = {
        title: document.getElementById('ps-title').value.trim(),
        author: document.getElementById('ps-author').value.trim(),
        publisher: document.getElementById('ps-publisher').value.trim(),
        city: document.getElementById('ps-city')?.value.trim() || '',
        edition: document.getElementById('ps-edition')?.value.trim() || '',
        volume: document.getElementById('ps-volume')?.value.trim() || '',
        year: document.getElementById('ps-year')?.value.trim() || '',
        editor: document.getElementById('ps-editor')?.value.trim() || '',
        isbn: document.getElementById('ps-isbn')?.value.trim() || '',
        logical_start: parseInt(document.getElementById('ps-logical-start').value) || 1,
        lan_broadcasting: document.getElementById('ps-lan-broadcast')?.checked ?? false,
        lan_password: lanPwd || null,
        autosave_interval: parseInt(document.getElementById('ps-autosave-interval')?.value) || 5,
        notif_join: document.getElementById('ps-notif-join')?.checked ?? true,
        notif_page: document.getElementById('ps-notif-page')?.checked ?? true,
        notif_edit: document.getElementById('ps-notif-edit')?.checked ?? false,
        category_formatting: categoryFormatting,
        text_features: {
            remove_kasheeda: document.getElementById('ps-remove-kasheeda')?.checked ?? true,
            clean_extra_lines: document.getElementById('ps-clean-lines')?.checked ?? false,
            clean_double_spaces: document.getElementById('ps-clean-spaces')?.checked ?? false,
            fix_punctuation: document.getElementById('ps-fix-punct')?.checked ?? false,
            fix_waw: document.getElementById('ps-fix-waw')?.checked ?? false,
            superscript_footnotes: document.getElementById('ps-super-footnotes')?.checked ?? false,
            normalize_hamza: document.getElementById('ps-norm-hamza')?.checked ?? false,
            tashkeel_option: tashkeelVal,
            tanween_option: document.querySelector('input[name="ps_tanween"]:checked')?.value || 'none',
            numbers_option: document.querySelector('input[name="ps_numbers"]:checked')?.value || 'none',
            remove_all_tashkeel: tashkeelVal === 'remove_all',
            remove_tashkeel_keep_tanween: tashkeelVal === 'keep_tanween'
        },
        post_processing: {
            auto_sort_reading_order: document.getElementById('ps-sort-reading-order')?.checked ?? false,
            detect_pagination: document.getElementById('ps-detect-pagination')?.checked ?? false,
        }
    };

    try {
        currentProject.metadata = { ...currentProject.metadata, ...newMetadata };
        
        // إرسال الإعدادات الجديدة مباشرة إلى بايثون لحفظها في القرص الصلب
        const response = await window.pywebview.api.update_project_metadata(currentProject.id, newMetadata);
        
        if (response && response.ok !== false) {
            const ocredPagesCount = (currentProject.pages || []).filter(p => p.ocr_data && p.ocr_data.length > 0).length;
            
            const finishAndRedirect = () => {
                window.location.href = `project-dashboard.html?id=${currentProject.id}`;
            };

            if (ocredPagesCount > 0 && window.AestheticDialog?.confirm) {
                window.__selectedApplyScope = 'unreviewed';
                const messageHtml = `
                    <p style="margin-bottom: 12px; font-size: 14px; color: var(--color-text);">
                        ${window.AppI18n.t('projectSettings.savedSummary')}<br>
                        ${window.AppI18n.t('projectSettings.processedPages', { count: ocredPagesCount })}<br>
                        ${window.AppI18n.t('projectSettings.applyQuestion')}
                    </p>
                    <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 16px; background: var(--color-bg); padding: 12px; border-radius: 8px; border: 1px solid var(--color-border);">
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                            <input type="radio" name="apply_scope" value="all" onchange="window.__selectedApplyScope=this.value" style="width: 16px; height: 16px;">
                            <span style="font-size: 14px; font-weight: 500; color: var(--color-text);">${window.AppI18n.t('projectSettings.applyAll')}</span>
                        </label>
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                            <input type="radio" name="apply_scope" value="unreviewed" checked onchange="window.__selectedApplyScope=this.value" style="width: 16px; height: 16px;">
                            <span style="font-size: 14px; font-weight: 500; color: var(--color-text);">${window.AppI18n.t('projectSettings.applyUnreviewed')}</span>
                        </label>
                        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                            <input type="radio" name="apply_scope" value="none" onchange="window.__selectedApplyScope=this.value" style="width: 16px; height: 16px;">
                            <span style="font-size: 14px; font-weight: 500; color: var(--color-text);">${window.AppI18n.t('projectSettings.applyLater')}</span>
                        </label>
                    </div>
                `;

                window.AestheticDialog.confirm({
                    title: window.AppI18n.t('projectSettings.applyTitle'),
                    message: messageHtml,
                    confirmText: window.AppI18n.t('projectSettings.apply'),
                    cancelText: window.AppI18n.t('dialog.cancel'),
                    onConfirm: async () => {
                        const selectedScope = window.__selectedApplyScope || 'unreviewed';
                        if (selectedScope === 'none') {
                            finishAndRedirect();
                            return;
                        }
                        
                        if (btn) btn.textContent = window.AppI18n.t('projectSettings.applying');
                        try {
                            const res = await window.pywebview.api.apply_project_settings_changes(currentProject.id, selectedScope);
                            if (res && res.ok) {
                                window.AestheticDialog.alert({
                                    title: window.AppI18n.t('projectSettings.successTitle'),
                                    message: window.AppI18n.t('projectSettings.applySuccess'),
                                    onOk: finishAndRedirect
                                });
                            } else {
                                window.AestheticDialog.alert({
                                    title: window.AppI18n.t('dialog.alert'),
                                    message: window.AppI18n.t('projectSettings.applyError', { error: res?.error || window.AppI18n.t('projectSettings.unknownError') }),
                                    onOk: finishAndRedirect
                                });
                            }
                        } catch (err) {
                            console.error('Settings apply failed:', err);
                            finishAndRedirect();
                        }
                    },
                    onCancel: finishAndRedirect
                });
            } else {
                finishAndRedirect();
            }
        } else {
            throw new Error(response?.error || 'Unknown error saving to disk');
        }
    } catch (err) {
        console.error(err);
        notifyOrAlert(window.AppI18n.t('projectSettings.saveError'));
        if (btn) { btn.disabled = false; btn.textContent = window.AppI18n.t('projectSettings.save'); }
    }
});

// Navigation buttons
const navigateToDashboard = () => { window.location.href = `project-dashboard.html?id=${projectId}`; };
document.getElementById('btn-cancel')?.addEventListener('click', navigateToDashboard);
document.getElementById('btn-back')?.addEventListener('click', navigateToDashboard);

// Remove legacy back to review button
const backToReviewBtn = document.getElementById('back-to-review');
if (backToReviewBtn) backToReviewBtn.remove();

document.addEventListener('DOMContentLoaded', () => {
    if (window.AppApi && typeof window.AppApi.ready === 'function') {
        window.AppApi.ready().then(initSettings);
    } else if (window.pywebview && window.pywebview.api) {
        initSettings();
    } else {
        window.addEventListener('pywebviewready', initSettings);
    }
});

// ─── POST-PROCESSING SETTINGS ───────────────────────────────────────────────

function initPostProcessingSettings(ppOpts) {
    const sortToggle = document.getElementById('ps-sort-reading-order');
    const runBtn = document.getElementById('btn-run-reading-order-sort');
    const pagToggle = document.getElementById('ps-detect-pagination');
    const pagBtn = document.getElementById('btn-run-pagination-detect');

    if (sortToggle) sortToggle.checked = ppOpts.auto_sort_reading_order ?? false;
    if (pagToggle) pagToggle.checked = ppOpts.detect_pagination ?? false;

    if (runBtn) {
        runBtn.addEventListener('click', async () => {
            if (!currentProject) return;
            runBtn.disabled = true;
            runBtn.textContent = window.AppI18n.t('projectSettings.sorting');
            try {
                const res = await window.pywebview.api.apply_reading_order_sorting(
                    currentProject.id, null, true
                );
                if (res?.ok) {
                    if (window.AestheticDialog?.alert) {
                        window.AestheticDialog.alert({
                            title: window.AppI18n.t('projectSettings.successTitle'),
                            message: window.AppI18n.t('projectSettings.sortSuccess', { count: res.count })
                        });
                    } else {
                        notifyOrAlert(window.AppI18n.t('projectSettings.sortSuccessShort', { count: res.count }), 'success');
                    }
                } else {
                    notifyOrAlert(window.AppI18n.t('projectSettings.actionError', { error: res?.error || window.AppI18n.t('projectSettings.unknownError') }));
                }
            } catch (err) {
                console.error('Reading order sorting error:', err);
                notifyOrAlert(window.AppI18n.t('projectSettings.sortError'));
            } finally {
                runBtn.disabled = false;
                runBtn.textContent = window.AppI18n.t('ps.runReadingOrder');
            }
        });
    }

    if (pagBtn) {
        pagBtn.addEventListener('click', async () => {
            if (!currentProject) return;
            pagBtn.disabled = true;
            pagBtn.textContent = window.AppI18n.t('projectSettings.detecting');
            try {
                const res = await window.pywebview.api.apply_pagination_detection(
                    currentProject.id, null, true
                );
                if (res?.ok) {
                    if (window.AestheticDialog?.alert) {
                        window.AestheticDialog.alert({
                            title: window.AppI18n.t('projectSettings.successTitle'),
                            message: window.AppI18n.t('projectSettings.paginationSuccess', { count: res.count })
                        });
                    } else {
                        notifyOrAlert(window.AppI18n.t('projectSettings.paginationSuccess', { count: res.count }), 'success');
                    }
                } else {
                    notifyOrAlert(window.AppI18n.t('projectSettings.actionError', { error: res?.error || window.AppI18n.t('projectSettings.unknownError') }));
                }
            } catch (err) {
                console.error('Pagination detection error:', err);
                notifyOrAlert(window.AppI18n.t('projectSettings.paginationError'));
            } finally {
                pagBtn.disabled = false;
                pagBtn.textContent = window.AppI18n.t('ps.runPagination');
            }
        });
    }
}
