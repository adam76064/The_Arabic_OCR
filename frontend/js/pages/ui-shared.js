// js/ui-shared.js
// ══════════════════════════════════════════════════════════════════════
// SHARED UI PRIMITIVES & EDITABLE FOCUS TRACKING
// Note: Canonical AestheticDialog & .aes-* / .toolbar-tabs-* styles live in
// components/modal.js and css/components.css so every page shares one definition.
// ══════════════════════════════════════════════════════════════════════

window.lastFocusedEditable = null;

document.addEventListener('focusin', (e) => {
    const ed = e.target.closest && e.target.closest('.block-content, #text-preview-body, td[contenteditable="true"], div[contenteditable="true"]');
    if (ed) {
        window.lastFocusedEditable = ed;
    }
});

document.addEventListener('mousedown', (e) => {
    const ed = e.target.closest && e.target.closest('.block-content, #text-preview-body, td[contenteditable="true"], div[contenteditable="true"]');
    if (ed) {
        window.lastFocusedEditable = ed;
    }
});
