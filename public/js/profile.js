// profile.js — личный кабинет.
(function () {
  const STATUS_BADGE = {
    active: '<span class="badge bg-info">Активна</span>',
    completed: '<span class="badge bg-success">Завершена</span>',
    cancelled: '<span class="badge bg-secondary">Отменена</span>',
  };

  function escape(s) {
    return Notifications.escapeHtml(s || '');
  }

  async function loadProfile() {
    const { ok, data } = await Auth.fetch('/api/auth/me');
    if (!ok) return;
    const u = data.user;
    document.getElementById('profName').textContent = u.full_name;
    document.getElementById('profEmail').textContent = u.email;
    document.getElementById('profPhone').textContent = u.phone || '—';
    document.getElementById('profRole').textContent = u.role === 'admin' ? 'Администратор' : 'Клиент';
    document.getElementById('profCo2').textContent = Number(u.total_co2_saved).toFixed(2);
    if (u.role === 'admin') {
      const link = document.getElementById('adminLink');
      if (link) link.classList.remove('d-none');
    }
  }

  async function loadBookings() {
    const tbody = document.getElementById('bookingsTable');
    const { ok, data } = await Auth.fetch('/api/bookings/my');
    if (!ok) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-danger text-center">Ошибка загрузки</td></tr>';
      return;
    }
    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-secondary text-center">Бронирований пока нет</td></tr>';
      return;
    }
    tbody.innerHTML = data
      .map((b) => {
        const d = new Date(b.created_at).toLocaleString('ru-RU');
        const car = b.car ? `${escape(b.car.model)} (${escape(b.car.license_plate)})` : '—';
        const route = `${escape(b.pickup_address || '')}<br><small class="text-secondary">→ ${escape(b.destination_address || '')}</small>`;
        const action =
          b.status === 'active'
            ? `<button class="btn btn-sm btn-outline-danger" data-cancel="${b.id}">Отменить</button>`
            : '—';
        return `<tr>
          <td>${d}</td>
          <td>${car}</td>
          <td>${route}</td>
          <td>${Number(b.estimated_price || 0).toFixed(2)} BYN</td>
          <td>${STATUS_BADGE[b.status] || b.status}</td>
          <td>${action}</td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('[data-cancel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Отменить бронирование?')) return;
        const id = btn.getAttribute('data-cancel');
        const { ok, data } = await Auth.fetch(`/api/bookings/${id}/cancel`, { method: 'PATCH' });
        if (ok) {
          Notifications.show('Бронирование отменено');
          loadBookings();
        } else {
          Notifications.show((data && data.error) || 'Ошибка отмены', 'danger');
        }
      });
    });
  }

  async function loadNotifications() {
    const list = document.getElementById('notificationsList');
    const items = await Notifications.loadServer();
    if (!items.length) {
      list.innerHTML = '<li class="list-group-item text-bg-dark text-secondary">Уведомлений нет</li>';
      return;
    }
    list.innerHTML = items
      .map(
        (n) => `<li class="list-group-item text-bg-dark list-group-item-notification ${n.is_read ? '' : 'unread'}">
          <div class="d-flex justify-content-between">
            <div>${escape(n.message)}</div>
            <small class="text-secondary ms-3">${new Date(n.created_at).toLocaleString('ru-RU')}</small>
          </div>
          ${n.is_read ? '' : `<button class="btn btn-sm btn-link text-success p-0 mt-1" data-read="${n.id}">Отметить как прочитанное</button>`}
        </li>`
      )
      .join('');

    list.querySelectorAll('[data-read]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await Auth.fetch(`/api/notifications/${btn.getAttribute('data-read')}/read`, { method: 'PATCH' });
        loadNotifications();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadProfile();
    loadBookings();
    loadNotifications();
  });
})();
