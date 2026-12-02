/**
 * pages/home.js - Modern, Fast & Calm Home Screen Controller
 */
let cachedHomeProjects = null;

function renderHomeProjects(projects) {
  const badge = document.getElementById('projects-count');
  if (badge) badge.textContent = projects.length;

  const recent = document.getElementById('recent-projects');
  if (!recent) return;

  recent.innerHTML = '';
  const sorted = [...projects]
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, 5);

  if (sorted.length === 0) {
    recent.innerHTML = `
      <div style="text-align: center; padding: 36px 16px; background: var(--color-surface); border-radius: var(--radius-lg); border: 1px dashed var(--color-border);">
        <div style="color: var(--color-primary); margin-bottom: 8px;">${window.AppIcons ? window.AppIcons.get('projects', 'width:32px;height:32px;') : ''}</div>
        <p style="color: var(--color-text-muted); font-size: 14px; margin: 0;">${window.AppI18n ? window.AppI18n.t('home.noProjects') : 'لا توجد مشاريع سابقة حالياً. ابدأ بإنشاء مشروع جديد!'}</p>
      </div>`;
    return;
  }

  const isRtl = document.documentElement.dir === 'rtl' || !document.documentElement.dir;
  const chevronName = isRtl ? 'chevronLeft' : 'chevronRight';
  const frag = document.createDocumentFragment();

  sorted.forEach((p) => {
    const total = p.page_count || 0;
    const reviewed = p.reviewed_count || 0;
    const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;
    const card = document.createElement('a');
    card.className = 'recent-card';
    card.href = `project-dashboard.html?id=${encodeURIComponent(p.id)}`;
    card.style.display = 'flex';
    card.style.alignItems = 'center';
    card.style.justifyContent = 'space-between';
    card.style.flexWrap = 'wrap';
    card.style.gap = '12px';
    card.style.textDecoration = 'none';
    card.style.color = 'inherit';

    const safeTitle = window.AppUtils ? window.AppUtils.escapeHtml(p.title || '') : (p.title || '');
    const safeAuthor = p.author ? (window.AppUtils ? window.AppUtils.escapeHtml(p.author) : p.author) : '';
    const dt = p.created_at ? new Date(p.created_at) : null;
    const dateStr = (dt && !isNaN(dt.getTime()))
      ? `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`
      : '';

    const thumbUrl = window.__appDataPath
      ? `file:///${window.__appDataPath}/projects/${p.id}/thumbs/page_0.jpg`
      : `projects/${p.id}/thumbs/page_0.jpg`;

    card.innerHTML = `
      <div style="display: flex; align-items: center; gap: 14px; flex: 1; min-width: 240px;">
        <div style="width: 48px; height: 64px; border-radius: var(--radius-sm); background: var(--color-bg-muted); overflow: hidden; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid var(--color-border); position: relative;">
          <img src="${thumbUrl}" alt="" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div style="display: none; width: 100%; height: 100%; align-items: center; justify-content: center; background: var(--color-primary-light); color: var(--color-primary);">
            ${window.AppIcons ? window.AppIcons.get('book', 'width:20px;height:20px;') : ''}
          </div>
        </div>
        <div>
          <span class="recent-card-title" style="color: var(--color-text); font-weight: 700; display: block;">${safeTitle}</span>
          <div class="recent-card-meta" style="color: var(--color-text-muted); font-size: 12px; margin-top: 3px;">
            ${safeAuthor ? `${safeAuthor} · ` : ''}
            ${total} ${window.AppI18n ? (total === 1 ? window.AppI18n.t('dash.page') : window.AppI18n.t('dash.pagesCount')) : (total === 1 ? 'صفحة' : 'صفحات')}${dateStr ? ` · <bdi dir="ltr">${dateStr}</bdi>` : ''}
          </div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 14px;">
        <div style="text-align: end; min-width: 80px;">
          <span class="status-badge ${pct === 100 ? 'completed' : (pct > 0 ? 'reviewed' : 'pending')}">
            ${pct === 100 ? (window.AppI18n ? window.AppI18n.t('filter.completed') : 'مكتمل') : (pct > 0 ? (window.AppI18n ? `${pct}% ` + window.AppI18n.t('stats.completed') : `${pct}% منجز`) : (window.AppI18n ? window.AppI18n.t('filter.new') : 'جديد'))}
          </span>
        </div>
        <div class="recent-progress" style="width: 120px;"><div class="recent-progress-fill" style="width:${pct}%"></div></div>
        <span class="table-btn table-btn-open" style="display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 600;">
          <span>${window.AppI18n ? window.AppI18n.t('projects.open') : 'فتح'}</span>
          ${window.AppIcons ? window.AppIcons.get(chevronName, 'width:14px;height:14px;') : '→'}
        </span>
      </div>
    `;
    frag.appendChild(card);
  });

  recent.appendChild(frag);
}

function bindHomeDropzone() {
  const dropzone = document.getElementById('hero-dropzone');
  if (!dropzone || dropzone._homeDropBound) return;

  ['dragenter', 'dragover'].forEach(evt => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('dragover');
    });
  });
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      dropzone.click();
    }
  });
  dropzone._homeDropBound = true;
}

async function initHome() {
  bindHomeDropzone();

  const recent = document.getElementById('recent-projects');
  if (recent && cachedHomeProjects === null) {
    // Show skeleton shimmer while loading
    recent.innerHTML = `
      <div class="skeleton-shimmer" style="height: 60px; margin-bottom: 10px; border-radius: var(--radius-lg);"></div>
      <div class="skeleton-shimmer" style="height: 60px; margin-bottom: 10px; border-radius: var(--radius-lg);"></div>
    `;
  }

  const api = window.AppApi || { call: (m, ...a) => window.pywebview.api[m](...a), getProjects: () => window.pywebview.api.get_projects() };

  const fetchAppDataPath = async () => {
    if (window.__appDataPath) return window.__appDataPath;
    try {
      if (window.pywebview?.api?.get_app_data_path) {
        return ((await window.pywebview.api.get_app_data_path()) || '').replace(/\\/g, '/');
      }
      if (api.call) {
        return ((await api.call('get_app_data_path')) || '').replace(/\\/g, '/');
      }
    } catch (e) {
      return '';
    }
    return '';
  };

  const fetchProjects = async () => {
    try {
      return (await (api.getProjects ? api.getProjects() : api.call('get_projects'))) || [];
    } catch (e) {
      console.error('Error loading projects:', e);
      return [];
    }
  };

  // Run bridge calls concurrently instead of blocking project load on get_app_data_path.
  const [appDataPath, projects] = await Promise.all([fetchAppDataPath(), fetchProjects()]);
  window.__appDataPath = appDataPath;
  cachedHomeProjects = projects;
  renderHomeProjects(projects);
}

window.addEventListener('languageChanged', () => {
  if (Array.isArray(cachedHomeProjects)) {
    renderHomeProjects(cachedHomeProjects);
  } else {
    initHome();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  let initialized = false;
  const safeInit = () => {
    if (initialized) return;
    initialized = true;
    initHome();
  };
  if (window.AppApi && typeof window.AppApi.ready === 'function') {
    window.AppApi.ready().then(safeInit).catch(safeInit);
  } else if (window.pywebview && window.pywebview.api && window.pywebview.api.get_projects) {
    safeInit();
  } else {
    window.addEventListener('pywebviewready', safeInit);
    setTimeout(safeInit, 1000);
  }
});
