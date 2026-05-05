// notifications.js — простые toast-уведомления + загрузка серверных уведомлений.
(function () {
  function ensureContainer() {
    let c = document.getElementById('toastContainer');
    if (!c) {
      c = document.createElement('div');
      c.id = 'toastContainer';
      c.className = 'toast-container position-fixed top-0 end-0 p-3';
      c.style.zIndex = '1080';
      document.body.appendChild(c);
    }
    return c;
  }

  function showToast(message, variant = 'success') {
    const c = ensureContainer();
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${variant} border-0 fade-in`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    `;
    c.appendChild(el);
    if (window.bootstrap && bootstrap.Toast) {
      const t = new bootstrap.Toast(el, { delay: 4500 });
      t.show();
      el.addEventListener('hidden.bs.toast', () => el.remove());
    } else {
      setTimeout(() => el.remove(), 5000);
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  async function loadServerNotifications() {
    if (!window.Auth || !Auth.isLoggedIn()) return [];
    const { ok, data } = await Auth.fetch('/api/notifications');
    return ok && Array.isArray(data) ? data : [];
  }

  window.Notifications = { show: showToast, loadServer: loadServerNotifications, escapeHtml };
})();
