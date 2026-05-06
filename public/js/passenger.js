/* EcoTaxi v2 — passenger dashboard */
(async function () {
  const u = EcoAuth.user();
  if (!u) return;
  document.getElementById('profileInfo').innerHTML = `
    <div><strong>${escapeHtml(u.full_name)}</strong></div>
    <div class="muted">${escapeHtml(u.email)}</div>
    <div class="muted">${escapeHtml(u.phone || 'Телефон не указан')}</div>
    <div class="muted small mt-2">Роль: пассажир</div>
  `;

  try {
    const me = await EcoAPI.get('/api/auth/me');
    document.getElementById('co2Total').textContent =
      (Number(me.user.total_co2_saved) || 0).toFixed(2) + ' кг';
  } catch (e) {}

  try {
    const list = await EcoAPI.get('/api/bookings/my');
    document.getElementById('bookingsCount').textContent = `Всего: ${list.length}`;
    if (!list.length) {
      document.getElementById('bookingsList').innerHTML = `
        <div class="muted">Поездок пока нет. <a href="/index.html">Заказать первую</a>.</div>`;
      return;
    }
    document.getElementById('bookingsList').innerHTML = `
      <div class="table-responsive"><table class="table table-striped table-hover">
        <thead><tr>
          <th>#</th><th>Дата</th><th>Машина</th><th>Маршрут</th><th>Сумма</th><th>CO₂</th><th>Статус</th>
        </tr></thead>
        <tbody>
          ${list
            .map(
              (b) => `
            <tr>
              <td>${b.id}</td>
              <td class="small">${formatTime(b.created_at)}</td>
              <td>${escapeHtml(b.car?.model || '—')}<br><span class="small muted">${escapeHtml(b.car?.license_plate || '')}</span></td>
              <td class="small">${escapeHtml(b.pickup_address || '')} →<br>${escapeHtml(b.destination_address || '')}</td>
              <td><strong>${Number(b.estimated_price).toFixed(2)} BYN</strong></td>
              <td>${Number(b.co2_saved).toFixed(2)} кг</td>
              <td>${statusBadge(b.status)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table></div>
    `;
  } catch (e) {
    document.getElementById('bookingsList').innerHTML =
      '<div class="text-danger">Ошибка загрузки</div>';
  }

  function statusBadge(s) {
    if (s === 'active') return '<span class="badge bg-warning">Активна</span>';
    if (s === 'completed') return '<span class="badge bg-success">Завершена</span>';
    if (s === 'cancelled') return '<span class="badge bg-secondary">Отменена</span>';
    return s;
  }
})();
