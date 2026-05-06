/* EcoTaxi v2 — admin dashboard */
(function () {
  const tabs = ['drivers', 'fleet', 'stations', 'bookings', 'tariffs', 'analytics', 'chats'];

  function showTab(tab) {
    tabs.forEach((t) => {
      document.getElementById('tab-' + t).style.display = t === tab ? 'block' : 'none';
    });
    document.querySelectorAll('#adminTabs .nav-link').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (tab === 'drivers') renderDrivers();
    if (tab === 'fleet') renderFleet();
    if (tab === 'stations') renderStations();
    if (tab === 'bookings') renderBookings();
    if (tab === 'tariffs') renderTariffs();
    if (tab === 'analytics') renderAnalytics();
    if (tab === 'chats') renderChats();
  }

  document.querySelectorAll('#adminTabs .nav-link').forEach((b) =>
    b.addEventListener('click', () => showTab(b.dataset.tab))
  );

  // ===== Водители =====
  async function renderDrivers() {
    const root = document.getElementById('tab-drivers');
    root.innerHTML = '<div class="muted">Загрузка…</div>';
    try {
      const list = await EcoAPI.get('/api/admin/drivers');
      const onShift = list.filter((d) => d.is_on_shift).length;
      root.innerHTML = `
        <div class="d-flex justify-content-between mb-2 align-items-center">
          <div>
            Всего водителей: <strong>${list.length}</strong> ·
            На смене: <strong class="text-success">${onShift}</strong>
          </div>
          <button class="btn btn-sm btn-danger" onclick="EcoAdmin.removeLowBattery()">⚡ Снять всех с SoC&lt;15%</button>
        </div>
        <div class="table-responsive"><table class="table table-striped table-hover">
          <thead><tr>
            <th>ID</th><th>ФИО</th><th>Email/Телефон</th><th>Удост.</th>
            <th>ТС</th><th>SoC</th><th>Смена</th><th></th>
          </tr></thead>
          <tbody>
            ${list
              .map((d) => {
                const car = d.car;
                const soc = car?.soc_level ?? null;
                const lowSoc = soc !== null && Number(soc) < 20;
                return `
                <tr ${lowSoc ? 'class="table-danger"' : ''}>
                  <td>${d.id}</td>
                  <td>${escapeHtml(d.full_name)}</td>
                  <td class="small">${escapeHtml(d.email)}<br>${escapeHtml(d.phone || '')}</td>
                  <td class="small">${escapeHtml(d.driver_license || '—')}</td>
                  <td>${car ? `${escapeHtml(car.model)}<br><span class="muted small">${escapeHtml(car.license_plate)} ${car.is_approved ? '' : '<em>(не одобрено)</em>'}</span>` : '<span class="muted">нет</span>'}</td>
                  <td>${soc !== null ? renderSocBar(soc) : '—'}</td>
                  <td>${d.is_on_shift ? '<span class="badge bg-success">На смене</span>' : '<span class="badge bg-secondary">Не на смене</span>'}</td>
                  <td>
                    ${d.is_on_shift ? `<button class="btn btn-sm ${lowSoc ? 'btn-danger' : 'btn-secondary'}" onclick="EcoAdmin.removeFromShift(${d.id})">Снять с рейса</button>` : ''}
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table></div>
      `;
    } catch (e) {
      root.innerHTML = '<div class="text-danger">' + e.message + '</div>';
    }
  }

  async function removeFromShift(driverId) {
    const reason = prompt('Причина снятия с рейса:', 'низкий уровень заряда батареи');
    if (reason === null) return;
    try {
      await EcoAPI.patch(`/api/admin/drivers/${driverId}/remove-from-shift`, { reason });
      renderDrivers();
    } catch (e) {
      alert(e.message);
    }
  }
  async function removeLowBattery() {
    if (!confirm('Снять всех водителей с заряда <15%?')) return;
    try {
      const res = await EcoAPI.post('/api/admin/drivers/remove-low-battery');
      alert(`Снято с рейса: ${res.count}`);
      renderDrivers();
    } catch (e) {
      alert(e.message);
    }
  }

  // ===== Парк / ТС =====
  async function renderFleet() {
    const root = document.getElementById('tab-fleet');
    root.innerHTML = '<div class="muted">Загрузка…</div>';
    try {
      const [pending, all] = await Promise.all([
        EcoAPI.get('/api/admin/pending-vehicles'),
        EcoAPI.get('/api/cars?status=&min_soc=0'),
      ]);
      root.innerHTML = `
        <div class="card mb-3">
          <div class="card-header">⏳ Ожидают одобрения (${pending.length})</div>
          <div class="card-body">
            ${pending.length ? `
              <div class="table-responsive"><table class="table table-striped">
                <thead><tr><th>ID</th><th>ТС</th><th>Водитель</th><th>SoC</th><th></th></tr></thead>
                <tbody>${pending.map((c) => `
                  <tr>
                    <td>${c.id}</td>
                    <td>${escapeHtml(c.model)} (${escapeHtml(c.license_plate)})<br>
                      <span class="muted small">VIN: ${escapeHtml(c.vin || '—')} · ${escapeHtml(c.color || '')} ${c.year || ''}</span></td>
                    <td>${escapeHtml(c.driver?.full_name || '—')}<br><span class="muted small">${escapeHtml(c.driver?.driver_license || '')}</span></td>
                    <td>${c.soc_level}%</td>
                    <td>
                      <button class="btn btn-sm btn-success" onclick="EcoAdmin.approveCar(${c.id})">Одобрить</button>
                      <button class="btn btn-sm btn-danger" onclick="EcoAdmin.rejectCar(${c.id})">Отклонить</button>
                    </td>
                  </tr>`).join('')}</tbody>
              </table></div>` : '<div class="muted">Нет машин на одобрении.</div>'}
          </div>
        </div>
        <div class="card">
          <div class="card-header">🚗 Весь парк (${all.length})</div>
          <div class="card-body">
            <div class="table-responsive"><table class="table table-striped table-hover">
              <thead><tr>
                <th>ID</th><th>Модель</th><th>Госномер</th><th>Тариф</th>
                <th>SoC</th><th>SoH</th><th>Статус</th><th>Водитель</th><th></th>
              </tr></thead>
              <tbody>
                ${all.map((c) => `
                  <tr>
                    <td>${c.id}</td>
                    <td>${escapeHtml(c.model)}<br><span class="muted small">${escapeHtml(c.color || '')} ${c.year || ''}</span></td>
                    <td>${escapeHtml(c.license_plate)}</td>
                    <td>${escapeHtml(c.tariff?.name || '—')}</td>
                    <td>${renderSocBar(c.soc_level)}</td>
                    <td>${c.battery_health}%</td>
                    <td>${escapeHtml(c.status)}</td>
                    <td>${escapeHtml(c.driver?.full_name || '<span class="muted">парк</span>')}</td>
                    <td>
                      <button class="btn btn-sm btn-secondary" onclick="EcoAdmin.showHealth(${c.id})">SoH график</button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table></div>
            <div id="healthChartHost" class="mt-3"></div>
          </div>
        </div>
      `;
    } catch (e) {
      root.innerHTML = '<div class="text-danger">' + e.message + '</div>';
    }
  }

  async function approveCar(id) {
    try {
      await EcoAPI.patch(`/api/admin/cars/${id}/approve`);
      renderFleet();
    } catch (e) { alert(e.message); }
  }
  async function rejectCar(id) {
    const reason = prompt('Причина отклонения:', 'не соответствует требованиям');
    if (reason === null) return;
    try {
      await EcoAPI.patch(`/api/admin/cars/${id}/reject`, { reason });
      renderFleet();
    } catch (e) { alert(e.message); }
  }
  let healthChart = null;
  async function showHealth(carId) {
    try {
      const data = await EcoAPI.get(`/api/admin/battery-health/${carId}`);
      const host = document.getElementById('healthChartHost');
      host.innerHTML = `<h6>SoH ${escapeHtml(data.model)} (${escapeHtml(data.plate)})</h6><canvas id="healthCanvas" height="80"></canvas>`;
      if (healthChart) healthChart.destroy();
      healthChart = new Chart(document.getElementById('healthCanvas'), {
        type: 'line',
        data: {
          labels: data.points.map((p) => p.date),
          datasets: [{ label: 'SoH %', data: data.points.map((p) => p.soh), borderColor: '#ffc107', tension: 0.25 }],
        },
        options: { scales: { y: { min: 60, max: 100 } } },
      });
    } catch (e) { alert(e.message); }
  }

  // ===== ЭЗС =====
  async function renderStations() {
    const root = document.getElementById('tab-stations');
    root.innerHTML = '<div class="muted">Загрузка…</div>';
    try {
      const list = await EcoAPI.get('/api/charging-stations');
      root.innerHTML = `
        <div class="card">
          <div class="card-header d-flex justify-content-between">
            <span>Зарядные станции (${list.length})</span>
            <button class="btn btn-sm btn-warning" onclick="EcoAdmin.addStation()">+ Добавить</button>
          </div>
          <div class="card-body">
            <div class="table-responsive"><table class="table table-striped">
              <thead><tr><th>ID</th><th>Название</th><th>Адрес</th><th>Тип</th><th>Слотов</th><th>Мощность</th><th></th></tr></thead>
              <tbody>${list.map((s) => `
                <tr>
                  <td>${s.id}</td><td>${escapeHtml(s.name)}</td>
                  <td class="small">${escapeHtml(s.address || '')}</td>
                  <td>${escapeHtml(s.charger_type || '—')}</td>
                  <td>${s.available_slots}/${s.total_slots || s.available_slots}</td>
                  <td>${s.power_kw || '—'} кВт</td>
                  <td><button class="btn btn-sm btn-danger" onclick="EcoAdmin.delStation(${s.id})">×</button></td>
                </tr>`).join('')}</tbody>
            </table></div>
          </div>
        </div>
      `;
    } catch (e) {
      root.innerHTML = '<div class="text-danger">' + e.message + '</div>';
    }
  }
  async function addStation() {
    const name = prompt('Название ЭЗС:'); if (!name) return;
    const address = prompt('Адрес:'); if (!address) return;
    const lat = Number(prompt('Широта (53.9006):')); if (!lat) return;
    const lon = Number(prompt('Долгота (27.559):')); if (!lon) return;
    const total_slots = Number(prompt('Слотов:', '4')) || 4;
    const charger_type = (prompt('Тип (fast/standard):', 'standard') || 'standard').trim();
    const power_kw = Number(prompt('Мощность кВт:', '50')) || 50;
    try {
      await EcoAPI.post('/api/charging-stations', { name, address, lat, lon, total_slots, available_slots: total_slots, charger_type, power_kw });
      renderStations();
    } catch (e) { alert(e.message); }
  }
  async function delStation(id) {
    if (!confirm('Удалить ЭЗС?')) return;
    try { await EcoAPI.del('/api/charging-stations/' + id); renderStations(); } catch (e) { alert(e.message); }
  }

  // ===== Бронирования =====
  async function renderBookings() {
    const root = document.getElementById('tab-bookings');
    root.innerHTML = `
      <div class="filter-row">
        <div><label class="form-label">Статус</label>
          <select id="bkStatus" class="form-select form-select-sm">
            <option value="">Все</option>
            <option value="active">Активные</option>
            <option value="completed">Завершённые</option>
            <option value="cancelled">Отменённые</option>
          </select>
        </div>
        <div><label class="form-label">С даты</label><input type="date" id="bkFrom" class="form-control form-control-sm"></div>
        <div><label class="form-label">По дату</label><input type="date" id="bkTo" class="form-control form-control-sm"></div>
        <div><button class="btn btn-sm btn-warning" onclick="EcoAdmin.loadBookings()">Применить</button></div>
      </div>
      <div id="bookingsTable">Загрузка…</div>
    `;
    loadBookings();
  }
  async function loadBookings() {
    const status = document.getElementById('bkStatus')?.value || '';
    const from = document.getElementById('bkFrom')?.value || '';
    const to = document.getElementById('bkTo')?.value || '';
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    try {
      const list = await EcoAPI.get('/api/bookings/all?' + params.toString());
      document.getElementById('bookingsTable').innerHTML = `
        <div class="table-responsive"><table class="table table-striped">
          <thead><tr>
            <th>#</th><th>Дата</th><th>Пассажир</th><th>Водитель</th><th>Машина</th>
            <th>Маршрут</th><th>Сумма</th><th>CO₂</th><th>Статус</th>
          </tr></thead>
          <tbody>${list.map((b) => `
            <tr>
              <td>${b.id}</td>
              <td class="small">${formatTime(b.created_at)}</td>
              <td>${escapeHtml(b.passenger?.full_name || '—')}</td>
              <td>${escapeHtml(b.driver?.full_name || '—')}</td>
              <td>${escapeHtml(b.car?.model || '—')}<br><span class="muted small">${escapeHtml(b.car?.license_plate || '')}</span></td>
              <td class="small">${escapeHtml(b.pickup_address || '')} →<br>${escapeHtml(b.destination_address || '')}</td>
              <td>${Number(b.estimated_price).toFixed(2)} BYN</td>
              <td>${Number(b.co2_saved).toFixed(2)} кг</td>
              <td>${statusBadge(b.status)}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      `;
    } catch (e) {
      document.getElementById('bookingsTable').innerHTML = '<div class="text-danger">' + e.message + '</div>';
    }
  }
  function statusBadge(s) {
    if (s === 'active') return '<span class="badge bg-warning">Активна</span>';
    if (s === 'completed') return '<span class="badge bg-success">Завершена</span>';
    if (s === 'cancelled') return '<span class="badge bg-secondary">Отменена</span>';
    return s;
  }

  // ===== Тарифы =====
  async function renderTariffs() {
    const root = document.getElementById('tab-tariffs');
    root.innerHTML = '<div class="muted">Загрузка…</div>';
    try {
      const list = await EcoAPI.get('/api/tariffs');
      root.innerHTML = `
        <div class="card">
          <div class="card-header d-flex justify-content-between">
            <span>Тарифы</span>
            <button class="btn btn-sm btn-warning" onclick="EcoAdmin.addTariff()">+ Добавить</button>
          </div>
          <div class="card-body">
            <div class="table-responsive"><table class="table table-striped">
              <thead><tr><th>#</th><th>Название</th><th>BYN/км</th><th>BYN/мин</th><th>Описание</th><th></th></tr></thead>
              <tbody>${list.map((t) => `
                <tr>
                  <td>${t.id}</td>
                  <td><input class="form-control form-control-sm" id="tname_${t.id}" value="${escapeHtml(t.name)}"></td>
                  <td><input type="number" step="0.01" class="form-control form-control-sm" id="tkm_${t.id}" value="${t.price_per_km}"></td>
                  <td><input type="number" step="0.01" class="form-control form-control-sm" id="tmin_${t.id}" value="${t.price_per_min}"></td>
                  <td><input class="form-control form-control-sm" id="tdesc_${t.id}" value="${escapeHtml(t.description || '')}"></td>
                  <td>
                    <button class="btn btn-sm btn-warning" onclick="EcoAdmin.saveTariff(${t.id})">💾</button>
                    <button class="btn btn-sm btn-danger" onclick="EcoAdmin.delTariff(${t.id})">×</button>
                  </td>
                </tr>`).join('')}</tbody>
            </table></div>
          </div>
        </div>
      `;
    } catch (e) {
      root.innerHTML = '<div class="text-danger">' + e.message + '</div>';
    }
  }
  async function addTariff() {
    const name = prompt('Название:'); if (!name) return;
    const km = Number(prompt('BYN/км:', '0.30')) || 0.30;
    const m = Number(prompt('BYN/мин:', '0.20')) || 0.20;
    try {
      await EcoAPI.post('/api/tariffs', { name, price_per_km: km, price_per_min: m });
      renderTariffs();
    } catch (e) { alert(e.message); }
  }
  async function saveTariff(id) {
    try {
      await EcoAPI.put('/api/tariffs/' + id, {
        name: document.getElementById('tname_' + id).value,
        price_per_km: Number(document.getElementById('tkm_' + id).value),
        price_per_min: Number(document.getElementById('tmin_' + id).value),
        description: document.getElementById('tdesc_' + id).value,
      });
      alert('Сохранено');
    } catch (e) { alert(e.message); }
  }
  async function delTariff(id) {
    if (!confirm('Удалить тариф?')) return;
    try { await EcoAPI.del('/api/tariffs/' + id); renderTariffs(); } catch (e) { alert(e.message); }
  }

  // ===== Аналитика =====
  let chartRoutes = null, chartStatus = null, chartRoles = null, heatMap = null;
  async function renderAnalytics() {
    const root = document.getElementById('tab-analytics');
    root.innerHTML = `
      <div class="row g-3">
        <div class="col-md-3"><div class="stat-tile"><div class="label">Машин в парке</div><div class="value" id="stTotalCars">—</div></div></div>
        <div class="col-md-3"><div class="stat-tile"><div class="label">Активных бронирований</div><div class="value" id="stActive">—</div></div></div>
        <div class="col-md-3"><div class="stat-tile"><div class="label">Средний SoC</div><div class="value" id="stSoc">—</div></div></div>
        <div class="col-md-3"><div class="stat-tile"><div class="label">Сэкономлено CO₂</div><div class="value" id="stCo2">—</div></div></div>
        <div class="col-md-3"><div class="stat-tile"><div class="label">Пользователей</div><div class="value" id="stUsers">—</div></div></div>
        <div class="col-md-3"><div class="stat-tile"><div class="label">Водителей на смене</div><div class="value" id="stOnShift">—</div></div></div>
      </div>
      <div class="row g-3 mt-2">
        <div class="col-md-6"><div class="card"><div class="card-header">Топ маршрутов</div><div class="card-body"><canvas id="cRoutes" height="200"></canvas></div></div></div>
        <div class="col-md-3"><div class="card"><div class="card-header">Статусы машин</div><div class="card-body"><canvas id="cStatus" height="220"></canvas></div></div></div>
        <div class="col-md-3"><div class="card"><div class="card-header">Роли пользователей</div><div class="card-body"><canvas id="cRoles" height="220"></canvas></div></div></div>
      </div>
      <div class="card mt-3">
        <div class="card-header">Тепловая карта подачи</div>
        <div class="card-body"><div id="heatMapHost" style="height:380px;border-radius:12px"></div></div>
      </div>
    `;
    try {
      const [stats, routes, cars, heat] = await Promise.all([
        EcoAPI.get('/api/admin/stats'),
        EcoAPI.get('/api/admin/popular-routes'),
        EcoAPI.get('/api/cars?status=&min_soc=0'),
        EcoAPI.get('/api/admin/heatmap-data'),
      ]);
      document.getElementById('stTotalCars').textContent = stats.totalCars;
      document.getElementById('stActive').textContent = stats.activeBookings;
      document.getElementById('stSoc').textContent = stats.avgSoc + '%';
      document.getElementById('stCo2').textContent = stats.totalCo2Saved + ' кг';
      document.getElementById('stUsers').textContent = stats.totalUsers;
      document.getElementById('stOnShift').textContent = stats.driversOnShift;

      if (chartRoutes) chartRoutes.destroy();
      chartRoutes = new Chart(document.getElementById('cRoutes'), {
        type: 'bar',
        data: {
          labels: routes.map((r) => `${(r.pickup_address || '').slice(0, 18)}…`),
          datasets: [{ label: 'Заказов', data: routes.map((r) => r.count), backgroundColor: '#ffc107' }],
        },
      });

      const statusCounts = {};
      cars.forEach((c) => { statusCounts[c.status] = (statusCounts[c.status] || 0) + 1; });
      if (chartStatus) chartStatus.destroy();
      chartStatus = new Chart(document.getElementById('cStatus'), {
        type: 'doughnut',
        data: {
          labels: Object.keys(statusCounts),
          datasets: [{ data: Object.values(statusCounts), backgroundColor: ['#43a047', '#ffc107', '#ef5350', '#90caf9', '#bdbdbd'] }],
        },
      });

      if (chartRoles) chartRoles.destroy();
      chartRoles = new Chart(document.getElementById('cRoles'), {
        type: 'pie',
        data: {
          labels: Object.keys(stats.usersByRole),
          datasets: [{ data: Object.values(stats.usersByRole), backgroundColor: ['#ffc107', '#43a047', '#1a73e8'] }],
        },
      });

      if (heatMap) { heatMap.remove(); heatMap = null; }
      heatMap = L.map('heatMapHost').setView([53.9006, 27.559], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(heatMap);
      if (heat.length) L.heatLayer(heat, { radius: 25, blur: 18 }).addTo(heatMap);
    } catch (e) {
      root.insertAdjacentHTML('beforeend', '<div class="text-danger">' + e.message + '</div>');
    }
  }

  // ===== Чаты =====
  let activeRoom = null;
  let chatTimer = null;
  async function renderChats() {
    const root = document.getElementById('tab-chats');
    root.innerHTML = `
      <div class="row g-3">
        <div class="col-md-4">
          <div class="card"><div class="card-header">Активные чаты</div>
            <div class="card-body chat-rooms-list" id="roomList">Загрузка…</div></div>
        </div>
        <div class="col-md-8">
          <div class="card"><div class="card-header" id="chatHead">Выберите чат</div>
            <div class="card-body">
              <div class="chat-window">
                <div class="chat-messages" id="chatMessages"><div class="muted">Выберите чат слева</div></div>
                <form class="chat-input-row" id="chatReplyForm">
                  <input type="text" class="form-control" id="chatReplyInput" placeholder="Ответить…" disabled autocomplete="off">
                  <button class="btn btn-warning" disabled id="chatReplyBtn">Отправить</button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.getElementById('chatReplyForm').addEventListener('submit', sendReply);
    if (chatTimer) clearInterval(chatTimer);
    await loadRooms();
    chatTimer = setInterval(() => {
      loadRooms();
      if (activeRoom) loadRoomMessages(activeRoom);
    }, 5000);
  }
  async function loadRooms() {
    try {
      const rooms = await EcoAPI.get('/api/chat/rooms');
      const list = document.getElementById('roomList');
      if (!list) return;
      if (!rooms.length) {
        list.innerHTML = '<div class="muted">Нет активных чатов</div>';
        return;
      }
      list.innerHTML = rooms
        .map((r) => `
        <div class="chat-room-card ${activeRoom === r.chat_room ? 'active' : ''}" onclick="EcoAdmin.openRoom('${r.chat_room}')">
          <div>
            <strong>${escapeHtml(r.user?.full_name || r.chat_room)}</strong>
            <div class="muted small">${escapeHtml(r.user?.email || '')} · ${escapeHtml(r.user?.role || '')}</div>
            <div class="muted small">${escapeHtml((r.last_message?.message || '').slice(0, 50))}</div>
          </div>
          ${r.unread_count ? `<span class="badge bg-danger">${r.unread_count}</span>` : ''}
        </div>`).join('');
    } catch (e) {}
  }
  async function openRoom(room) {
    activeRoom = room;
    document.getElementById('chatReplyInput').disabled = false;
    document.getElementById('chatReplyBtn').disabled = false;
    await EcoAPI.patch(`/api/chat/rooms/${room}/read`);
    await loadRoomMessages(room);
    await loadRooms();
  }
  async function loadRoomMessages(room) {
    const u = EcoAuth.user();
    try {
      const list = await EcoAPI.get(`/api/chat/rooms/${room}/messages`);
      document.getElementById('chatHead').textContent = 'Чат: ' + room;
      const root = document.getElementById('chatMessages');
      root.innerHTML = list.map((m) => {
        const own = m.sender_id === u.id;
        return `
          <div class="chat-bubble ${own ? 'own' : 'peer'}">
            ${escapeHtml(m.message)}
            <span class="time">${formatTime(m.created_at)}${own ? ' · вы (поддержка)' : ''}</span>
          </div>`;
      }).join('');
      root.scrollTop = root.scrollHeight;
    } catch (e) {}
  }
  async function sendReply(e) {
    e.preventDefault();
    if (!activeRoom) return;
    const input = document.getElementById('chatReplyInput');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    try {
      await EcoAPI.post(`/api/chat/rooms/${activeRoom}/reply`, { message: msg });
      await loadRoomMessages(activeRoom);
    } catch (e) { alert(e.message); }
  }

  window.EcoAdmin = {
    removeFromShift, removeLowBattery,
    approveCar, rejectCar, showHealth,
    addStation, delStation,
    loadBookings,
    addTariff, saveTariff, delTariff,
    openRoom,
  };

  document.addEventListener('DOMContentLoaded', () => showTab('drivers'));
})();
