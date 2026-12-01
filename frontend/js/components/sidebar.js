/**
 * components/sidebar.js - Collapsible Sidebar with Project Sub-Nav, SVG Icons & Non-blocking Exit
 */
(function () {
  function readCollapsedState() {
    try {
      const v = localStorage.getItem('sidebarCollapsed');
      return v === 'true' || v === '1';
    } catch (e) { return false; }
  }

  function injectSidebarIfNeeded() {
    let sidebar = document.getElementById('sidebar');
    if (sidebar) {
      document.body.classList.add('has-sidebar');
      return sidebar;
    }

    const currentPath = window.location.pathname.split('/').pop() || 'index.html';
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('id');
    const isCollapsed = readCollapsedState();

    const icon = (name) => (window.AppIcons ? window.AppIcons.get(name) : '');
    const t = (k, def) => {
      const v = window.AppI18n ? window.AppI18n.t(k) : '';
      return (v && v !== k) ? v : def;
    };

    const projQuery = projectId ? `?id=${encodeURIComponent(projectId)}` : '';
    const projectSubNavHTML = projectId ? `
      <div class="sidebar-section-divider"></div>
      <div class="sidebar-section-label" data-i18n="sidebar.currentProject">${t('sidebar.currentProject', 'المشروع الحالي')}</div>
      <div class="sidebar-project-nav">
        <a href="project-dashboard.html${projQuery}" class="sidebar-link ${currentPath === 'project-dashboard.html' ? 'active' : ''}">${icon('dashboard')}<span data-i18n="sidebar.projDashboard">${t('sidebar.projDashboard', 'لوحة المشروع')}</span></a>
        <a href="preprocessing.html${projQuery}&page=0" class="sidebar-link ${currentPath === 'preprocessing.html' ? 'active' : ''}">${icon('preprocess')}<span data-i18n="dash.stepPreprocess">${t('dash.stepPreprocess', 'المعالجة الأولية')}</span></a>
        <a href="layout-editor.html${projQuery}&page=0" class="sidebar-link ${currentPath === 'layout-editor.html' ? 'active' : ''}">${icon('layout')}<span data-i18n="dash.stepLayout">${t('dash.stepLayout', 'محرر التخطيط')}</span></a>
        <a href="review.html${projQuery}&page=0" class="sidebar-link ${currentPath === 'review.html' ? 'active' : ''}">${icon('review')}<span data-i18n="dash.stepReview">${t('dash.stepReview', 'التدقيق والمراجعة')}</span></a>
        <a href="export.html${projQuery}" class="sidebar-link ${currentPath === 'export.html' ? 'active' : ''}">${icon('export')}<span data-i18n="dash.export">${t('dash.export', 'التصدير')}</span></a>
        <a href="project-settings.html${projQuery}" class="sidebar-link ${currentPath === 'project-settings.html' ? 'active' : ''}">${icon('settings')}<span data-i18n="dash.settings">${t('dash.settings', 'إعدادات المشروع')}</span></a>
      </div>
    ` : '';

    const sidebarHTML = `
            <aside id="sidebar" class="${isCollapsed ? 'collapsed' : ''}">
                <div id="sidebar-toggle-row">
                    <span class="sidebar-app-name">${icon('logo')} <span data-i18n="app.name">أداة مراجعة OCR</span></span>
                    <button id="toggle-sidebar" data-i18n-title="sidebar.hide" title="إخفاء الشريط الجانبي">${icon('collapseRTL')}</button>
                </div>
                <nav class="sidebar-nav">
                    <a href="index.html" class="sidebar-link ${currentPath === 'index.html' ? 'active' : ''}">${icon('home')}<span data-i18n="nav.home">الرئيسية</span></a>
                    <a href="projects.html" class="sidebar-link ${currentPath === 'projects.html' ? 'active' : ''}">${icon('projects')}<span data-i18n="nav.projects">المشاريع</span></a>
                    <a href="lan.html" class="sidebar-link ${currentPath === 'lan.html' ? 'active' : ''}">${icon('lan')}<span data-i18n="nav.lan">${t('nav.lan', 'الشبكة المحلية (LAN)')}</span></a>
                    <a href="#" class="sidebar-link sidebar-link-accent trigger-new-project">${icon('plus')}<span data-i18n="nav.newProject">مشروع جديد</span></a>
                    <a href="settings.html" class="sidebar-link ${currentPath === 'settings.html' ? 'active' : ''}">${icon('settings')}<span data-i18n="nav.settings">الإعدادات</span></a>
                    ${projectSubNavHTML}
                    <div class="sidebar-section-divider"></div>
                    <button type="button" id="sidebar-palette-btn" class="sidebar-link sidebar-palette-btn" title="Ctrl+K">
                        <span class="sidebar-palette-label">${icon('command')}<span data-i18n="sidebar.quickJump">${t('sidebar.quickJump', 'أوامر سريعة')}</span></span>
                        <kbd class="sidebar-shortcut-kbd" dir="ltr">Ctrl+K</kbd>
                    </button>
                    <button type="button" id="sidebar-theme-toggle" class="sidebar-link theme-toggle-btn">
                        ${icon('moon')}<span class="theme-label" data-i18n="nav.theme">الوضع الليلي</span>
                    </button>
                    <a href="#" id="sidebar-exit-btn" class="sidebar-link sidebar-link-danger">${icon('exit')}<span data-i18n="nav.exit">خروج</span></a>
                </nav>
                <div class="sidebar-project-info" id="sidebar-project-info">
                    <div class="sidebar-project-title" id="sidebar-proj-title"></div>
                    <div class="sidebar-project-meta" id="sidebar-proj-meta"></div>
                </div>
            </aside>
            <button id="sidebar-collapsed-tab" class="${isCollapsed ? '' : 'hidden'}" data-i18n-title="sidebar.show" title="فتح الشريط الجانبي">${icon('expandRTL')}</button>
        `;

    document.body.classList.add('has-sidebar');
    document.body.insertAdjacentHTML('afterbegin', sidebarHTML);
    const injected = document.getElementById('sidebar');
    if (globalThis.AppI18n) globalThis.AppI18n.applyDocumentLanguage();
    return injected;
  }

  function bindSidebarEvents() {
    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.getElementById('toggle-sidebar');
    const tabBtn = document.getElementById('sidebar-collapsed-tab');
    const exitBtn = document.getElementById('sidebar-exit-btn');
    const themeBtn = document.getElementById('sidebar-theme-toggle');
    const paletteBtn = document.getElementById('sidebar-palette-btn');

    if (!sidebar) return;

    if (paletteBtn && !paletteBtn._paletteBound) {
      paletteBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.CommandPalette && typeof window.CommandPalette.open === 'function') {
          window.CommandPalette.open();
        }
      });
      paletteBtn._paletteBound = true;
    }

    if (themeBtn && !themeBtn._themeBound) {
      themeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.ThemeManager) window.ThemeManager.toggle();
      });
      themeBtn._themeBound = true;
    }

    function setCollapsed(collapsed) {
      sidebar.classList.toggle('collapsed', collapsed);
      if (tabBtn) tabBtn.classList.toggle('hidden', !collapsed);
      try { localStorage.setItem('sidebarCollapsed', collapsed ? '1' : '0'); } catch (e) {}
      document.body.classList.add('has-sidebar');
    }

    setCollapsed(readCollapsedState());

    if (toggleBtn && !toggleBtn._sidebarBound) {
      toggleBtn.addEventListener('click', () => {
        const isCollapsed = sidebar.classList.contains('collapsed');
        setCollapsed(!isCollapsed);
      });
      toggleBtn._sidebarBound = true;
    }

    if (tabBtn && !tabBtn._sidebarBound) {
      tabBtn.addEventListener('click', () => {
        setCollapsed(false);
      });
      tabBtn._sidebarBound = true;
    }

    if (exitBtn && !exitBtn._sidebarBound) {
      exitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const confirmExit = () => {
          if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.close_app === 'function') {
            window.pywebview.api.close_app();
          } else {
            window.close();
          }
        };

        if (window.AestheticDialog) {
          window.AestheticDialog.confirm({
            title: window.AppI18n ? window.AppI18n.t('nav.exit') : 'خروج',
            message: window.AppI18n ? window.AppI18n.t('sidebar.exitConfirm') : 'هل أنت متأكد من رغبتك في إغلاق التطبيق؟',
            confirmText: window.AppI18n ? window.AppI18n.t('nav.exit') : 'خروج',
            danger: true,
            onConfirm: confirmExit
          });
        }
      });
      exitBtn._sidebarBound = true;
    }

    // Active link highlighting
    const current = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.sidebar-link').forEach(link => {
      const href = link.getAttribute('href') || '';
      const hrefPath = href.split('?')[0];
      if (hrefPath && current === hrefPath) {
        link.classList.add('active');
      }
    });
  }

  function initSidebar() {
    injectSidebarIfNeeded();
    setTimeout(bindSidebarEvents, 0);
    setTimeout(bindSidebarEvents, 100);
  }

  document.addEventListener('DOMContentLoaded', initSidebar);
  window.addEventListener('pywebviewready', initSidebar);
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setTimeout(initSidebar, 0);
  }
})();
