// auth.js — общая логика авторизации (используется на всех страницах).
(function () {
  const TOKEN_KEY = 'ecotaxi.token';
  const USER_KEY = 'ecotaxi.user';

  const Auth = {
    getToken() {
      return localStorage.getItem(TOKEN_KEY);
    },
    getUser() {
      try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      } catch (e) {
        return null;
      }
    },
    setSession(token, user) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    },
    clearSession() {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },
    isLoggedIn() {
      return !!this.getToken();
    },
    isAdmin() {
      const u = this.getUser();
      return !!(u && u.role === 'admin');
    },
    async fetch(url, options = {}) {
      const headers = Object.assign({}, options.headers || {});
      if (this.getToken()) {
        headers['Authorization'] = 'Bearer ' + this.getToken();
      }
      if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(options.body);
      }
      const res = await fetch(url, Object.assign({}, options, { headers }));
      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        data = null;
      }
      if (res.status === 401) {
        this.clearSession();
        if (location.pathname !== '/login.html' && !location.pathname.endsWith('/login.html')) {
          location.href = '/login.html';
        }
      }
      return { ok: res.ok, status: res.status, data };
    },
  };

  window.Auth = Auth;

  // ---------- UI обновления навигации ----------
  function updateNav() {
    const user = Auth.getUser();
    const userBadge = document.getElementById('userBadge');
    const loginLink = document.getElementById('loginLink');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminLink = document.getElementById('adminLink');
    const navAdmin = document.querySelector('.nav-admin');

    if (user) {
      if (userBadge) {
        userBadge.classList.remove('d-none');
        userBadge.textContent = user.full_name + (user.role === 'admin' ? ' (admin)' : '');
      }
      if (loginLink) loginLink.classList.add('d-none');
      if (logoutBtn) logoutBtn.classList.remove('d-none');
      if (user.role === 'admin') {
        if (adminLink) adminLink.classList.remove('d-none');
        if (navAdmin) navAdmin.classList.remove('d-none');
      }
    } else {
      if (userBadge) userBadge.classList.add('d-none');
      if (loginLink) loginLink.classList.remove('d-none');
      if (logoutBtn) logoutBtn.classList.add('d-none');
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        Auth.clearSession();
        location.href = '/login.html';
      });
    }
  }

  // ---------- Формы логина/регистрации ----------
  function bindLoginForm() {
    const form = document.getElementById('loginForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const errBox = document.getElementById('loginError');
      errBox.classList.add('d-none');
      if (!email || !password) {
        errBox.textContent = 'Заполните все поля';
        errBox.classList.remove('d-none');
        return;
      }
      const { ok, data } = await Auth.fetch('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      if (!ok) {
        errBox.textContent = (data && data.error) || 'Ошибка авторизации';
        errBox.classList.remove('d-none');
        return;
      }
      Auth.setSession(data.token, data.user);
      location.href = data.user.role === 'admin' ? '/admin.html' : '/';
    });
  }

  function bindRegisterForm() {
    const form = document.getElementById('registerForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const full_name = document.getElementById('full_name').value.trim();
      const email = document.getElementById('email').value.trim();
      const phone = document.getElementById('phone').value.trim();
      const password = document.getElementById('password').value;
      const password2 = document.getElementById('password2').value;
      const errBox = document.getElementById('registerError');
      errBox.classList.add('d-none');

      if (!full_name || !email || !password) {
        errBox.textContent = 'Заполните обязательные поля';
        errBox.classList.remove('d-none');
        return;
      }
      if (password.length < 6) {
        errBox.textContent = 'Пароль должен содержать минимум 6 символов';
        errBox.classList.remove('d-none');
        return;
      }
      if (password !== password2) {
        errBox.textContent = 'Пароли не совпадают';
        errBox.classList.remove('d-none');
        return;
      }
      if (phone && !/^\+375\d{9}$/.test(phone)) {
        errBox.textContent = 'Телефон должен быть в формате +375XXXXXXXXX';
        errBox.classList.remove('d-none');
        return;
      }
      const { ok, data } = await Auth.fetch('/api/auth/register', {
        method: 'POST',
        body: { full_name, email, password, phone: phone || null },
      });
      if (!ok) {
        errBox.textContent = (data && data.error) || 'Ошибка регистрации';
        errBox.classList.remove('d-none');
        return;
      }
      Auth.setSession(data.token, data.user);
      location.href = '/';
    });
  }

  // ---------- Защита страниц ----------
  function guardPage() {
    const path = location.pathname;
    if (/profile\.html$/.test(path) && !Auth.isLoggedIn()) {
      location.href = '/login.html';
    }
    if (/admin\.html$/.test(path) && !Auth.isAdmin()) {
      location.href = '/login.html';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    guardPage();
    updateNav();
    bindLoginForm();
    bindRegisterForm();
  });
})();
