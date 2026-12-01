/**
 * components/modal.js - Canonical Modal & AestheticDialog Helpers (Zero Native Popups)
 */
(function (global) {
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  // Delegated close for overlay and close buttons
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      const modal = e.target.closest('.modal');
      if (modal) modal.classList.add('hidden');
    }
    if (e.target.classList.contains('modal-close')) {
      const modal = e.target.closest('.modal');
      if (modal) modal.classList.add('hidden');
    }
  });

  // Escape closes top-most dynamic AestheticDialog overlay if present
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const aesOverlays = document.querySelectorAll('.aes-overlay');
      if (aesOverlays.length > 0) {
        const top = aesOverlays[aesOverlays.length - 1];
        if (typeof top._onEscape === 'function') top._onEscape();
        else top.remove();
      }
    }
  });

  const modalText = (key, fallback = '') => {
    const translated = global.AppI18n?.t(key);
    if (translated && translated !== key) return translated;
    return fallback || key;
  };
  const getIcon = (name) => (global.AppIcons ? global.AppIcons.get(name) : '');
  const escapeHtml = (str) =>
    global.AppUtils?.escapeHtml ? global.AppUtils.escapeHtml(String(str)) : String(str);

  const AestheticDialog = {
    show(title, fieldsHtml, onConfirm, onCancel) {
      const overlay = document.createElement('div');
      overlay.className = 'aes-overlay';
      overlay.innerHTML = `
        <div class="aes-dialog" role="dialog" aria-modal="true">
          <h3>${title}</h3>
          <div class="aes-dialog-content">${fieldsHtml}</div>
          <div class="aes-actions">
            <button type="button" class="aes-btn-cancel">${modalText('dialog.cancel', 'إلغاء')}</button>
            <button type="button" class="aes-btn-confirm">${modalText('dialog.confirm', 'تأكيد')}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const close = (cancelled = false) => {
        overlay.remove();
        if (cancelled && typeof onCancel === 'function') onCancel();
      };
      overlay._onEscape = () => close(true);

      overlay.querySelector('.aes-btn-cancel').addEventListener('click', () => close(true));
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close(true);
      });
      overlay.querySelector('.aes-btn-confirm').addEventListener('click', () => {
        if (typeof onConfirm === 'function') onConfirm(overlay);
        close(false);
      });

      const firstInput = overlay.querySelector('input, select, textarea, .aes-btn-confirm');
      if (firstInput) setTimeout(() => firstInput.focus(), 10);
      return overlay;
    },

    confirm({
      title = modalText('dialog.confirm', 'تأكيد'),
      message = '',
      confirmText = modalText('dialog.apply', 'نعم، طبق الآن'),
      cancelText = modalText('dialog.notNow', 'إلغاء'),
      danger = false,
      onConfirm,
      onCancel
    }) {
      const overlay = document.createElement('div');
      overlay.className = 'aes-overlay';
      overlay.innerHTML = `
        <div class="aes-dialog aes-dialog-wide" role="dialog" aria-modal="true">
          <h3 class="${danger ? 'aes-title-danger' : ''}">${danger ? getIcon('warning') : ''} <span>${title}</span></h3>
          <div class="aes-dialog-message">${message}</div>
          <div class="aes-actions">
            <button type="button" class="aes-btn-cancel">${cancelText}</button>
            <button type="button" class="aes-btn-confirm ${danger ? 'aes-btn-danger' : ''}">${confirmText}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const cancel = () => {
        overlay.remove();
        if (typeof onCancel === 'function') onCancel();
      };
      overlay._onEscape = cancel;

      overlay.querySelector('.aes-btn-cancel').addEventListener('click', cancel);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cancel();
      });
      overlay.querySelector('.aes-btn-confirm').addEventListener('click', () => {
        overlay.remove();
        if (typeof onConfirm === 'function') onConfirm();
      });

      setTimeout(() => overlay.querySelector('.aes-btn-confirm')?.focus(), 10);
      return overlay;
    },

    alert({
      title = modalText('dialog.alert', 'تنبيه'),
      message = '',
      buttonText = modalText('dialog.ok', 'حسناً'),
      onOk
    }) {
      const overlay = document.createElement('div');
      overlay.className = 'aes-overlay';
      overlay.innerHTML = `
        <div class="aes-dialog aes-dialog-wide" role="alertdialog" aria-modal="true">
          <h3>${title}</h3>
          <div class="aes-dialog-message">${message}</div>
          <div class="aes-actions">
            <button type="button" class="aes-btn-confirm">${buttonText}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const dismiss = () => {
        overlay.remove();
        if (typeof onOk === 'function') onOk();
      };
      overlay._onEscape = dismiss;

      overlay.querySelector('.aes-btn-confirm').addEventListener('click', dismiss);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) dismiss();
      });

      setTimeout(() => overlay.querySelector('.aes-btn-confirm')?.focus(), 10);
      return overlay;
    },

    prompt({
      title = modalText('dialog.confirm', 'إدخال'),
      message = '',
      defaultValue = '',
      placeholder = '',
      confirmText = modalText('dialog.confirm', 'تأكيد'),
      cancelText = modalText('dialog.cancel', 'إلغاء'),
      onConfirm,
      onCancel
    }) {
      const overlay = document.createElement('div');
      overlay.className = 'aes-overlay';
      overlay.innerHTML = `
        <div class="aes-dialog aes-dialog-wide" role="dialog" aria-modal="true">
          <h3>${title}</h3>
          ${message ? `<div class="aes-dialog-message">${message}</div>` : ''}
          <div class="aes-group">
            <input type="text" class="aes-prompt-input" value="${escapeHtml(defaultValue)}" placeholder="${escapeHtml(placeholder)}">
          </div>
          <div class="aes-actions">
            <button type="button" class="aes-btn-cancel">${cancelText}</button>
            <button type="button" class="aes-btn-confirm">${confirmText}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const input = overlay.querySelector('.aes-prompt-input');
      const cancel = () => {
        overlay.remove();
        if (typeof onCancel === 'function') onCancel(null);
      };
      const submit = () => {
        const val = input ? input.value : '';
        overlay.remove();
        if (typeof onConfirm === 'function') onConfirm(val);
      };
      overlay._onEscape = cancel;

      overlay.querySelector('.aes-btn-cancel').addEventListener('click', cancel);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cancel();
      });
      overlay.querySelector('.aes-btn-confirm').addEventListener('click', submit);
      input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      });

      setTimeout(() => {
        input?.focus();
        input?.select();
      }, 10);
      return overlay;
    },

    confirmAsync(opts) {
      return new Promise((resolve) => {
        this.confirm({
          ...opts,
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false)
        });
      });
    },

    promptAsync(opts) {
      return new Promise((resolve) => {
        this.prompt({
          ...opts,
          onConfirm: (val) => resolve(val),
          onCancel: () => resolve(null)
        });
      });
    },

    deleteConfirm({
      title = modalText('dialog.deleteTitle', 'تأكيد الحذف'),
      message = modalText('dialog.deleteMessage', 'هل أنت متأكد من الرغبة في الحذف؟'),
      deleteFilesLabel = modalText('dialog.deleteFiles', 'حذف الملفات المرتبطة من القرص الصلب أيضاً'),
      defaultDeleteFiles = false,
      showRemember = true,
      confirmText = modalText('dialog.delete', 'حذف نهائي'),
      cancelText = modalText('dialog.cancel', 'إلغاء'),
      onConfirm,
      onCancel
    }) {
      const overlay = document.createElement('div');
      overlay.className = 'aes-overlay';
      const warnIcon = getIcon('warning');
      overlay.innerHTML = `
        <div class="aes-dialog aes-dialog-wide" role="dialog" aria-modal="true">
          <h3 class="aes-title-danger">${warnIcon} <span>${title}</span></h3>
          <div class="aes-dialog-message">${message}</div>
          <div class="aes-delete-options">
            <label class="aes-delete-option-row">
              <input type="checkbox" id="aes-chk-delete-files" ${defaultDeleteFiles ? 'checked' : ''}>
              <span>${deleteFilesLabel}</span>
            </label>
            ${showRemember ? `
            <label class="aes-delete-option-row aes-remember-row">
              <input type="checkbox" id="aes-chk-remember">
              <span>${modalText('dialog.remember', 'تذكر تفضيلي وعدم السؤال مجدداً')}</span>
            </label>
            ` : ''}
          </div>
          <div class="aes-actions">
            <button type="button" class="aes-btn-cancel">${cancelText}</button>
            <button type="button" class="aes-btn-confirm aes-btn-danger">${confirmText}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const cancel = () => {
        overlay.remove();
        if (typeof onCancel === 'function') onCancel();
      };
      overlay._onEscape = cancel;

      overlay.querySelector('.aes-btn-cancel').addEventListener('click', cancel);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cancel();
      });
      overlay.querySelector('.aes-btn-confirm').addEventListener('click', () => {
        const deleteFiles = overlay.querySelector('#aes-chk-delete-files')?.checked || false;
        const remember = overlay.querySelector('#aes-chk-remember')?.checked || false;
        overlay.remove();
        if (typeof onConfirm === 'function') onConfirm({ deleteFiles, remember });
      });

      setTimeout(() => overlay.querySelector('.aes-btn-cancel')?.focus(), 10);
      return overlay;
    }
  };

  global.AestheticDialog = AestheticDialog;
  global.AppModal = { openModal, closeModal };
})(window);
