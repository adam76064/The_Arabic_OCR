let pendingJoinTarget = null;

async function scan() {
    const status = document.getElementById('lan-status');
    const results = document.getElementById('lan-results');
    if (!status || !results) return;

    status.textContent = window.AppI18n.t('lan.searching');
    results.innerHTML = '';

    let projects = [];
    try {
        projects = (await window.pywebview.api.scan_lan_projects()) || [];
    } catch (err) {
        console.error('LAN scan failed:', err);
    }

    if (!projects.length) {
        status.textContent = window.AppI18n.t('lan.none');
        results.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; background: var(--color-surface); border-radius: var(--radius-lg); border: 1px dashed var(--color-border-strong);">
                <div style="color: var(--color-primary); margin-bottom: 10px;">${window.AppIcons ? window.AppIcons.get('lan', 'width:32px;height:32px;') : ''}</div>
                <p style="color: var(--color-text-muted); font-size: 14px; margin: 0;">${window.AppI18n.t('lan.none')}</p>
            </div>
        `;
        return;
    }

    status.textContent = window.AppI18n.t('lan.found', { count: projects.length });

    projects.forEach(proj => {
        const card = document.createElement('div');
        card.className = 'home-card card-primary';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        const icon = window.AppIcons ? window.AppIcons.get(proj.requires_password ? 'lock' : 'globe') : '';
        const safeName = window.AppUtils ? window.AppUtils.escapeHtml(proj.name) : proj.name;
        card.innerHTML = `
            <div class="card-icon" data-icon-applied="1">${icon}</div>
            <div class="card-title">${safeName}</div>
            <div class="card-desc">${window.AppI18n.t('lan.owner', { owner: proj.owner, count: proj.page_count })}</div>
        `;
        card.addEventListener('click', () => joinProject(proj));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                joinProject(proj);
            }
        });
        results.appendChild(card);
    });
}

function joinProject(proj) {
    if (proj.requires_password) {
        pendingJoinTarget = proj;
        document.getElementById('lan-join-modal')?.classList.remove('hidden');
        document.getElementById('lan-join-password')?.focus();
    } else {
        doJoin(proj, null);
    }
}

async function doJoin(proj, password) {
    const result = await window.pywebview.api.join_lan_project(proj.host, proj.port, proj.project_id, password);
    if (result && result.ok) {
        window.location.href = `review.html?id=${encodeURIComponent(proj.project_id)}`;
    } else {
        const errMsg = window.AppI18n.t('lan.joinError', { error: result?.error || window.AppI18n.t('lan.unknownError') });
        if (window.AestheticDialog?.alert) {
            window.AestheticDialog.alert({ message: errMsg });
        } else if (window.AppNotify?.show) {
            window.AppNotify.show(errMsg, 'error');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('back-btn')?.addEventListener('click', () => {
        if (window.history.length > 1 && document.referrer && document.referrer.includes(window.location.host)) {
            window.history.back();
        } else {
            window.location.href = 'index.html';
        }
    });
    document.getElementById('rescan-btn')?.addEventListener('click', scan);
    document.getElementById('lan-join-close')?.addEventListener('click', () => {
        document.getElementById('lan-join-modal')?.classList.add('hidden');
    });
    document.getElementById('lan-join-confirm')?.addEventListener('click', () => {
        const pw = document.getElementById('lan-join-password')?.value || '';
        document.getElementById('lan-join-modal')?.classList.add('hidden');
        if (pendingJoinTarget) doJoin(pendingJoinTarget, pw);
    });

    if (window.AppApi && typeof window.AppApi.ready === 'function') {
        window.AppApi.ready().then(scan);
    } else if (window.pywebview && window.pywebview.api) {
        scan();
    } else {
        window.addEventListener('pywebviewready', scan);
    }
});
