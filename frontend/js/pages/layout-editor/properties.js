/**
 * pages/layout-editor/properties.js - extracted from monolith
 */

const propertiesText = (key) => window.AppI18n?.t(key) || key;

function injectPropertiesPanel() {
    const oldPanel = document.getElementById('block-props-panel');
    if (oldPanel) oldPanel.remove();

    const panelHTML = `
        <div id="block-props-panel">
            <div id="prop-panel-header" class="prop-panel-header">
                <span>⋮⋮</span> <span>${propertiesText('properties.title')}</span>
            </div>
            
            <label class="prop-panel-label">${propertiesText('properties.type')}</label>
            <div class="category-quick-chips">
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Text">${propertiesText('category.Text')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Title">${propertiesText('category.Title')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Section-header">${propertiesText('category.Section-header')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Quran">${propertiesText('category.Quran')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Vertical-poetry">${propertiesText('category.Vertical-poetry')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Footnote">${propertiesText('category.Footnote')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Table">${propertiesText('category.Table')}</button>
                <button type="button" class="btn-secondary cat-quick-btn" data-cat="Picture">${propertiesText('category.Picture')}</button>
            </div>
            <select id="prop-category" class="prop-select">
                ${getAllCategories().map(c => `<option value="${c}">${getCategoryNameAR(c)}</option>`).join('')}
            </select>
            
            <label class="prop-panel-label">${propertiesText('properties.order')}</label>
            <div class="prop-order-row">
                <button id="prop-move-up" class="btn-secondary prop-order-btn">▲</button>
                <input type="number" id="prop-order" min="1" class="prop-order-input">
                <button id="prop-move-down" class="btn-secondary prop-order-btn">▼</button>
            </div>

            <div id="prop-table-tools" class="prop-table-tools">
                <label class="prop-panel-label prop-table-label">${propertiesText('properties.method')}</label>
                <select id="table-extract-method" class="prop-select">
                    <option value="auto">${propertiesText('properties.auto')}</option>
                    <option value="native">${propertiesText('properties.native')}</option>
                    <option value="coordinates">${propertiesText('properties.coordinates')}</option>
                    <option value="smear">${propertiesText('properties.smear')}</option>
                </select>
                <button id="btn-auto-table" class="btn-secondary prop-auto-table-btn">${propertiesText('properties.tableLayout')}</button>
                <div class="prop-table-hint">${propertiesText('properties.tableHint')}</div>
            </div>
        </div>
    `;
    const workspace = document.getElementById('layout-workspace') || document.body;
    workspace.insertAdjacentHTML('beforeend', panelHTML);

    // --- Drag and Move logic constrained to #layout-workspace ---
    const panel = document.getElementById('block-props-panel');
    const header = document.getElementById('prop-panel-header');
    let startX = 0, startY = 0, initialLeft = 0, initialTop = 0;

    header.onmousedown = dragMouseDown;

    function dragMouseDown(e) {
        e.preventDefault();
        startX = e.clientX;
        startY = e.clientY;
        const rect = panel.getBoundingClientRect();
        const parentRect = (panel.offsetParent || document.body).getBoundingClientRect();
        initialLeft = rect.left - parentRect.left;
        initialTop = rect.top - parentRect.top;

        // Reset conflicting directional styles
        panel.style.insetInlineStart = 'auto';
        panel.style.insetInlineEnd = 'auto';
        panel.style.right = 'auto';
        panel.style.left = initialLeft + 'px';
        panel.style.top = initialTop + 'px';

        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
        header.style.cursor = 'grabbing';
    }

    function elementDrag(e) {
        e.preventDefault();
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const parentRect = (panel.offsetParent || document.body).getBoundingClientRect();

        let newTop = initialTop + dy;
        let newLeft = initialLeft + dx;

        const maxTop = Math.max(0, parentRect.height - panel.offsetHeight);
        const maxLeft = Math.max(0, parentRect.width - panel.offsetWidth);
        newTop = Math.max(0, Math.min(newTop, maxTop));
        newLeft = Math.max(0, Math.min(newLeft, maxLeft));

        panel.style.top = newTop + "px";
        panel.style.left = newLeft + "px";
    }

    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
        header.style.cursor = 'grab';
    }
    // --------------------------------

    // Event listeners
    document.querySelectorAll('.cat-quick-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            if (selectedBoxes.size === 0) return;
            const newCat = e.currentTarget.dataset.cat;
            const catSelect = document.getElementById('prop-category');
            if (catSelect) catSelect.value = newCat;
            
            saveHistoryState();
            const idx = Array.from(selectedBoxes)[0];
            const oldCat = ocrData[idx].category;
            ocrData[idx].category = newCat;
            if (isTableLike(newCat)) {
                await handleTableCategoryChangeInLayout(idx, newCat, oldCat);
            } else {
                updateSelectionUI(); drawCanvas();
                autoSaveLayoutData();
            }
        });
    });

    document.getElementById('prop-category').addEventListener('change', async (e) => {
        saveHistoryState();
        const idx = Array.from(selectedBoxes)[0];
        const oldCat = ocrData[idx].category;
        const newCat = e.target.value;
        ocrData[idx].category = newCat;
        if (isTableLike(newCat)) {
            await handleTableCategoryChangeInLayout(idx, newCat, oldCat);
        } else {
            updateSelectionUI(); drawCanvas();
            autoSaveLayoutData();
        }
    });

    document.getElementById('btn-auto-table').addEventListener('click', async () => {
        saveHistoryState();
        const idx = Array.from(selectedBoxes)[0];
        const btn = document.getElementById('btn-auto-table');
        const method = document.getElementById('table-extract-method').value;
        
        btn.textContent = propertiesText('properties.analyzing'); btn.disabled = true;
        try {
            await window.pywebview.api.update_page_ocr(currentProject.id, currentPageIndex, ocrData);
            const response = await window.pywebview.api.auto_layout_table_block(currentProject.id, currentPageIndex, idx, method);
            if (response.ok && response.table_structure) {
                ocrData[idx].table_structure = response.table_structure;
                drawCanvas(); 
            } else if (window.AestheticDialog?.alert) {
                window.AestheticDialog.alert({ message: propertiesText('properties.tableAnalyzeFailed') });
            } else if (window.AppNotify?.show) {
                window.AppNotify.show(propertiesText('properties.tableAnalyzeFailed'), 'error');
            }
        } catch (e) {
            if (window.AestheticDialog?.alert) window.AestheticDialog.alert({ message: propertiesText('properties.backendError') });
            else if (window.AppNotify?.show) window.AppNotify.show(propertiesText('properties.backendError'), 'error');
        } 
        finally { btn.textContent = propertiesText('properties.tableLayout'); btn.disabled = false; }
    });
}

async function handleTableCategoryChangeInLayout(idx, newCat, oldCat) {
    const remember = localStorage.getItem('autoTableParse_remember') === 'true';
    const savedAction = localStorage.getItem('autoTableParse_action');

    const executeAutoParse = async () => {
        try {
            if (window.pywebview?.api?.auto_layout_table_block) {
                await window.pywebview.api.update_page_ocr(currentProject.id, currentPageIndex, ocrData);
                const res = await window.pywebview.api.auto_layout_table_block(currentProject.id, currentPageIndex, idx, "smear");
                const updatedProj = await window.pywebview.api.load_project(currentProject.id);
                if (updatedProj && updatedProj.pages[currentPageIndex]) {
                    currentProject = updatedProj;
                    ocrData = JSON.parse(JSON.stringify(updatedProj.pages[currentPageIndex].ocr_data || []));
                }
            }
        } catch (err) {
            console.error("Auto table layout failed:", err);
        } finally {
            updateSelectionUI(); drawCanvas();
            autoSaveLayoutData();
        }
    };

    if (remember) {
        if (savedAction === 'yes') {
            await executeAutoParse();
        } else {
            updateSelectionUI(); drawCanvas();
            autoSaveLayoutData();
        }
        return;
    }

    const catNameAR = getCategoryNameAR(newCat);
    const i18n = (key, values) => window.AppI18n.t(key, values);
    const modalContent = `
        <div style="font-size: 14px; color: var(--color-text); line-height: 1.6; margin-bottom: 16px;">
            ${i18n('review.autoTableMessage', { category: catNameAR })}
        </div>
        <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--color-text-secondary); cursor: pointer; user-select: none;">
            <input type="checkbox" id="chk-remember-table-parse-layout" style="accent-color: var(--color-primary);">
            <span>${i18n('review.rememberChoice')}</span>
        </label>
    `;

    if (window.AestheticDialog?.show) {
        window.AestheticDialog.show(window.AppI18n.t('review.autoTableTitle'), modalContent, async (overlay) => {
            const chk = overlay.querySelector('#chk-remember-table-parse-layout');
            if (chk && chk.checked) {
                localStorage.setItem('autoTableParse_remember', 'true');
                localStorage.setItem('autoTableParse_action', 'yes');
            }
            await executeAutoParse();
        });

        setTimeout(() => {
            const overlay = document.querySelector('.aes-overlay');
            if (overlay) {
                const cancelBtn = overlay.querySelector('.aes-btn-cancel');
                if (cancelBtn) {
                    cancelBtn.onclick = () => {
                        const chk = overlay.querySelector('#chk-remember-table-parse-layout');
                        if (chk && chk.checked) {
                            localStorage.setItem('autoTableParse_remember', 'true');
                            localStorage.setItem('autoTableParse_action', 'no');
                        }
                        overlay.remove();
                        updateSelectionUI(); drawCanvas();
                        autoSaveLayoutData();
                    };
                }
            }
        }, 10);
    } else {
        updateSelectionUI(); drawCanvas();
        autoSaveLayoutData();
    }
}
