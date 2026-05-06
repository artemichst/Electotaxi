/* EcoTaxi v2 — общий модуль (тема, авторизация, навбар, уведомления) */
(function () {
  // ===== Тема =====
  const THEME_KEY = 'ecotaxi.theme';
  const stored = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', stored);

  window.EcoTheme = {
    toggle() {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const next = cur === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(THEME_KEY, next);
      const btn = document.querySelector('.theme-toggle-btn');
      if (btn) btn.textContent = next === 'dark' ? '☀️ Светлая' : '🌙 Тёмная';
    },
    label() {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      return cur === 'dark' ? '☀️ Светлая' : '🌙 Тёмная';
    },
  };

  // ===== Auth helpers =====
  const TOKEN_KEY = 'ecotaxi.token';
  const USER_KEY = 'ecotaxi.user';

  window.EcoAuth = {
    token() {
      return localStorage.getItem(TOKEN_KEY);
    },
    user() {
      try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      } catch (e) {
        return null;
      }
    },
    save(token, user) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    },
    clear() {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },
    logout() {
      this.clear();
      window.location.href = '/login.html';
    },
    requireRole(role) {
      const u = this.user();
      if (!u || !this.token()) {
        window.location.href = '/login.html';
        return false;
      }
      if (role && u.role !== role) {
        // редирект по роли
        window.location.href = roleHomePage(u.role);
        return false;
      }
      return true;
    },
    redirectByRole(role) {
      window.location.href = roleHomePage(role);
    },
  };

  function roleHomePage(role) {
    if (role === 'admin') return '/admin-dashboard.html';
    if (role === 'driver') return '/driver-dashboard.html';
    return '/index.html';
  }

  // ===== API wrapper =====
  window.EcoAPI = {
    async call(method, url, body) {
      const headers = { 'Content-Type': 'application/json' };
      const token = window.EcoAuth.token();
      if (token) headers.Authorization = 'Bearer ' + token;
      const opts = { method, headers };
      if (body !== undefined) opts.body = JSON.stringify(body);
      const res = await fetch(url, opts);
      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        data = null;
      }
      if (!res.ok) {
        const err = new Error((data && data.error) || ('HTTP ' + res.status));
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    },
    get(url) {
      return this.call('GET', url);
    },
    post(url, body) {
      return this.call('POST', url, body);
    },
    put(url, body) {
      return this.call('PUT', url, body);
    },
    patch(url, body) {
      return this.call('PATCH', url, body || {});
    },
    del(url) {
      return this.call('DELETE', url);
    },
  };

  // ===== Навбар =====
  window.EcoNavbar = {
    render(active) {
      const u = window.EcoAuth.user();
      const isAuth = !!u;
      const role = u && u.role;
      const navHtml = `
        <nav class="navbar navbar-expand-lg">
          <div class="container-fluid">
            <a class="navbar-brand" href="/index.html">⚡ EcoTaxi</a>
            <button class="navbar-toggler" type="button" data-bs-toggle="collapse"
              data-bs-target="#mainNav">
              <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="mainNav">
              <ul class="navbar-nav me-auto">
                ${isAuth && role === 'passenger' ? `
                  <li class="nav-item"><a class="nav-link ${active==='map'?'fw-bold':''}" href="/index.html">Карта</a></li>
                  <li class="nav-item"><a class="nav-link ${active==='profile'?'fw-bold':''}" href="/passenger-dashboard.html">Профиль</a></li>
                ` : ''}
                ${isAuth && role === 'driver' ? `
                  <li class="nav-item"><a class="nav-link ${active==='driver'?'fw-bold':''}" href="/driver-dashboard.html">Кабинет водителя</a></li>
                ` : ''}
                ${isAuth && role === 'admin' ? `
                  <li class="nav-item"><a class="nav-link ${active==='admin'?'fw-bold':''}" href="/admin-dashboard.html">Админ-панель</a></li>
                ` : ''}
                ${!isAuth ? `<li class="nav-item"><a class="nav-link" href="/index.html">Карта</a></li>` : ''}
              </ul>
              <div class="d-flex align-items-center gap-2">
                ${isAuth ? `
                  <a class="nav-link notif-bell-wrap" href="javascript:void(0)" id="ecoNotifLink" title="Уведомления">
                    🔔
                    <span class="badge-count" id="ecoNotifCount">0</span>
                  </a>
                  ${role !== 'admin' ? `<a class="nav-link" href="/chat.html" title="Чат с поддержкой">💬</a>` : ''}
                  <span class="navbar-text small">${u.full_name} <span class="badge bg-secondary ms-1">${roleLabel(role)}</span></span>
                  <button class="theme-toggle-btn" onclick="EcoTheme.toggle()">${window.EcoTheme.label()}</button>
                  <button class="btn btn-sm btn-outline-dark" onclick="EcoAuth.logout()">Выйти</button>
                ` : `
                  <button class="theme-toggle-btn" onclick="EcoTheme.toggle()">${window.EcoTheme.label()}</button>
                  <a class="btn btn-sm btn-warning" href="/login.html">Войти</a>
                  <a class="btn btn-sm btn-outline-dark" href="/register.html">Регистрация</a>
                `}
              </div>
            </div>
          </div>
        </nav>
        <div id="ecoNotifPanel" class="position-fixed end-0 top-0 mt-5 me-3 p-2"
             style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:12px;
                    width:340px;box-shadow:var(--shadow);display:none;z-index:1100;max-height:80vh;overflow-y:auto;">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <strong>Уведомления</strong>
            <div>
              <button class="btn btn-sm btn-secondary" onclick="EcoNavbar.markAllRead()">Прочитать все</button>
              <button class="btn btn-sm btn-secondary" onclick="EcoNavbar.toggleNotifs()">×</button>
            </div>
          </div>
          <div id="ecoNotifList" class="small">Загрузка…</div>
        </div>
      `;
      const slot = document.getElementById('navbar-slot');
      if (slot) slot.innerHTML = navHtml;
      else document.body.insertAdjacentHTML('afterbegin', `<div id="navbar-slot">${navHtml}</div>`);
      const link = document.getElementById('ecoNotifLink');
      if (link) link.addEventListener('click', () => window.EcoNavbar.toggleNotifs());
      if (isAuth) {
        this.refreshNotifs();
        setInterval(() => this.refreshNotifs(), 20000);
      }
    },
    async refreshNotifs() {
      try {
        const data = await window.EcoAPI.get('/api/notifications/unread-count');
        const el = document.getElementById('ecoNotifCount');
        if (el) {
          if (data.count > 0) {
            el.textContent = data.count;
            el.classList.add('show');
          } else {
            el.classList.remove('show');
          }
        }
      } catch (e) {
        /* ignore */
      }
    },
    async toggleNotifs() {
      const panel = document.getElementById('ecoNotifPanel');
      if (!panel) return;
      const isOpen = panel.style.display === 'block';
      panel.style.display = isOpen ? 'none' : 'block';
      if (!isOpen) await this.loadNotifsList();
    },
    async loadNotifsList() {
      const list = document.getElementById('ecoNotifList');
      if (!list) return;
      try {
        const data = await window.EcoAPI.get('/api/notifications');
        if (!data.length) {
          list.innerHTML = '<div class="muted">Уведомлений нет</div>';
          return;
        }
        list.innerHTML = data
          .map(
            (n) =>
              `<div class="notification-item ${n.is_read ? '' : 'unread'}">
                <div>${escapeHtml(n.message)}</div>
                <div class="time">${formatTime(n.created_at)}</div>
              </div>`
          )
          .join('');
      } catch (e) {
        list.innerHTML = '<div class="text-danger">Ошибка загрузки</div>';
      }
    },
    async markAllRead() {
      try {
        await window.EcoAPI.patch('/api/notifications/read-all');
        await this.loadNotifsList();
        await this.refreshNotifs();
      } catch (e) {
        /* ignore */
      }
    },
  };

  function roleLabel(role) {
    if (role === 'admin') return 'Админ';
    if (role === 'driver') return 'Водитель';
    if (role === 'passenger') return 'Пассажир';
    return role || '';
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }
  window.escapeHtml = escapeHtml;

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const diff = (now - d) / 1000;
    if (diff < 60) return 'только что';
    if (diff < 3600) return Math.floor(diff / 60) + ' мин назад';
    if (diff < 86400) return Math.floor(diff / 3600) + ' ч назад';
    return d.toLocaleString('ru-RU');
  }
  window.formatTime = formatTime;

  // ===== SoC bar helper =====
  window.renderSocBar = function (soc) {
    const v = Math.max(0, Math.min(100, Number(soc || 0)));
    return `
      <div class="soc-bar"><div class="soc-bar-fill" style="width:${v}%"></div></div>
      <div class="soc-bar-text">${v}% SoC</div>
    `;
  };

  window.socColor = function (soc) {
    const v = Number(soc || 0);
    if (v < 20) return 'red';
    if (v < 50) return 'yellow';
    return 'green';
  };
})();
