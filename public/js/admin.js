// admin.js — логика админ-панели.
(function () {
  let sohChart, popularChart, statusChart, heatmap, heatmapTiles;
  let currentEditContext = null;

  function escape(s) {
    return Notifications.escapeHtml(s || '');
  }

  function statusBadge(s) {
    const map = {
      available: 'bg-success',
      booked: 'bg-info',
      charging: 'bg-warning text-dark',
      maintenance: 'bg-secondary',
    };
    return `<span class="badge ${map[s] || 'bg-secondary'}">${s}</span>`;
  }
  function socBadge(soc) {
    if (soc > 50) return `<span class="badge badge-soc-high">${soc}%</span>`;
    if (soc >= 30) return `<span class="badge badge-soc-mid">${soc}%</span>`;
    if (soc >= 15) return `<span class="badge badge-soc-low">${soc}%</span>`;
    return `<span class="badge badge-soc-critical">${soc}%</span>`;
  }
  function bookingStatus(s) {
    const map = { active: 'bg-info', completed: 'bg-success', cancelled: 'bg-secondary' };
    return `<span class="badge ${map[s] || 'bg-secondary'}">${s}</span>`;
  }

  // ---------- Парк ----------
  let cachedTariffs = [];
  async function loadTariffsCache() {
    const { ok, data } = await Auth.fetch('/api/tariffs');
    cachedTariffs = ok ? data : [];
  }

  async function loadFleet() {
    const { ok, data } = await Auth.fetch('/api/cars?status=available&min_soc=0');
    // нам нужны все машины, а не только available — попробуем без фильтра status
    const all = await Auth.fetch('/api/cars?min_soc=0');
    const list = all.ok ? all.data : ok ? data : [];
    const tbody = document.getElementById('carsTable');
    tbody.innerHTML = list
      .map(
        (c) => `<tr data-car-id="${c.id}" style="cursor:pointer">
        <td>${escape(c.model)}</td>
        <td>${escape(c.license_plate)}</td>
        <td>${socBadge(c.soc_level)}</td>
        <td>${c.battery_health}%</td>
        <td>${statusBadge(c.status)}</td>
        <td class="small">${Number(c.lat).toFixed(4)}, ${Number(c.lon).toFixed(4)}</td>
        <td>
          <button class="btn btn-sm btn-outline-light" data-edit-car="${c.id}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" data-delete-car="${c.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('tr').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const id = row.getAttribute('data-car-id');
        loadSohChart(id);
      });
    });
    tbody.querySelectorAll('[data-edit-car]').forEach((btn) => {
      btn.addEventListener('click', () => editCar(btn.getAttribute('data-edit-car'), list));
    });
    tbody.querySelectorAll('[data-delete-car]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Удалить машину?')) return;
        const id = btn.getAttribute('data-delete-car');
        const { ok, data } = await Auth.fetch('/api/cars/' + id, { method: 'DELETE' });
        if (ok) {
          Notifications.show('Машина удалена');
          loadFleet();
        } else Notifications.show((data && data.error) || 'Ошибка', 'danger');
      });
    });
  }

  async function loadSohChart(carId) {
    const { ok, data } = await Auth.fetch(`/api/admin/battery-health/${carId}`);
    if (!ok) return;
    const ctx = document.getElementById('sohChart');
    if (sohChart) sohChart.destroy();
    sohChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.points.map((p) => p.date),
        datasets: [
          {
            label: `SOH ${data.model} (${data.plate})`,
            data: data.points.map((p) => p.soh),
            borderColor: '#00b4d8',
            backgroundColor: 'rgba(0,180,216,0.2)',
            fill: true,
            tension: 0.3,
          },
        ],
      },
      options: {
        scales: { y: { min: 60, max: 100, ticks: { color: '#cbd5e1' } }, x: { ticks: { color: '#cbd5e1' } } },
        plugins: { legend: { labels: { color: '#cbd5e1' } } },
      },
    });
    document.getElementById('sohHint').textContent = `Машина: ${data.model} (${data.plate})`;
  }

  function editCar(id, list) {
    const car = list.find((c) => String(c.id) === String(id));
    if (!car) return;
    openEditModal(
      'Редактирование машины',
      [
        { name: 'model', label: 'Модель', value: car.model },
        { name: 'license_plate', label: 'Госномер', value: car.license_plate },
        { name: 'soc_level', label: 'SoC, %', type: 'number', value: car.soc_level },
        { name: 'battery_capacity_kwh', label: 'Ёмкость, кВтч', type: 'number', step: '0.1', value: car.battery_capacity_kwh },
        { name: 'battery_health', label: 'SOH, %', type: 'number', value: car.battery_health },
        {
          name: 'status',
          label: 'Статус',
          type: 'select',
          options: ['available', 'booked', 'charging', 'maintenance'],
          value: car.status,
        },
        { name: 'lat', label: 'Lat', type: 'number', step: '0.0001', value: car.lat },
        { name: 'lon', label: 'Lon', type: 'number', step: '0.0001', value: car.lon },
        {
          name: 'tariff_id',
          label: 'Тариф',
          type: 'select',
          options: cachedTariffs.map((t) => ({ value: t.id, label: t.name })),
          value: car.tariff_id,
        },
      ],
      async (values) => {
        const { ok, data } = await Auth.fetch('/api/cars/' + car.id, { method: 'PUT', body: values });
        if (!ok) {
          Notifications.show((data && data.error) || 'Ошибка', 'danger');
          return false;
        }
        Notifications.show('Сохранено');
        loadFleet();
        return true;
      }
    );
  }

  function addCar() {
    openEditModal(
      'Добавить машину',
      [
        { name: 'model', label: 'Модель' },
        { name: 'license_plate', label: 'Госномер' },
        { name: 'soc_level', label: 'SoC, %', type: 'number', value: 100 },
        { name: 'battery_capacity_kwh', label: 'Ёмкость, кВтч', type: 'number', step: '0.1', value: 60 },
        { name: 'battery_health', label: 'SOH, %', type: 'number', value: 100 },
        {
          name: 'status',
          label: 'Статус',
          type: 'select',
          options: ['available', 'booked', 'charging', 'maintenance'],
          value: 'available',
        },
        { name: 'lat', label: 'Lat', type: 'number', step: '0.0001', value: 53.9006 },
        { name: 'lon', label: 'Lon', type: 'number', step: '0.0001', value: 27.559 },
        {
          name: 'tariff_id',
          label: 'Тариф',
          type: 'select',
          options: cachedTariffs.map((t) => ({ value: t.id, label: t.name })),
          value: cachedTariffs[0]?.id,
        },
      ],
      async (values) => {
        const { ok, data } = await Auth.fetch('/api/cars', { method: 'POST', body: values });
        if (!ok) {
          Notifications.show((data && data.error) || 'Ошибка', 'danger');
          return false;
        }
        Notifications.show('Машина добавлена');
        loadFleet();
        return true;
      }
    );
  }

  // ---------- Бронирования ----------
  async function loadBookings() {
    const status = document.getElementById('bookingStatusFilter').value;
    const url = '/api/bookings/all' + (status ? '?status=' + encodeURIComponent(status) : '');
    const { ok, data } = await Auth.fetch(url);
    const tbody = document.getElementById('bookingsTable');
    if (!ok) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-danger">Ошибка</td></tr>';
      return;
    }
    tbody.innerHTML = data
      .map(
        (b) => `<tr>
        <td>#${b.id}</td>
        <td>${escape(b.user ? b.user.full_name : '—')}<br><small class="text-secondary">${escape(b.user ? b.user.email : '')}</small></td>
        <td>${escape(b.car ? b.car.model : '—')}<br><small class="text-secondary">${escape(b.car ? b.car.license_plate : '')}</small></td>
        <td class="small">${escape(b.pickup_address || '')}<br>→ ${escape(b.destination_address || '')}</td>
        <td>${bookingStatus(b.status)}</td>
        <td>${Number(b.estimated_price || 0).toFixed(2)} BYN</td>
        <td class="small">${new Date(b.created_at).toLocaleString('ru-RU')}</td>
      </tr>`
      )
      .join('');
  }

  // ---------- Тарифы ----------
  async function loadTariffs() {
    const { ok, data } = await Auth.fetch('/api/tariffs');
    if (!ok) return;
    cachedTariffs = data;
    const tbody = document.getElementById('tariffsTable');
    tbody.innerHTML = data
      .map(
        (t) => `<tr>
        <td>${escape(t.name)}</td>
        <td>${Number(t.price_per_min).toFixed(2)}</td>
        <td>${Number(t.price_per_km).toFixed(2)}</td>
        <td class="small text-secondary">${escape(t.description || '')}</td>
        <td>
          <button class="btn btn-sm btn-outline-light" data-edit-tariff="${t.id}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" data-del-tariff="${t.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`
      )
      .join('');
    tbody.querySelectorAll('[data-edit-tariff]').forEach((btn) => {
      btn.addEventListener('click', () => editTariff(btn.getAttribute('data-edit-tariff'), data));
    });
    tbody.querySelectorAll('[data-del-tariff]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Удалить тариф?')) return;
        const id = btn.getAttribute('data-del-tariff');
        const { ok } = await Auth.fetch('/api/tariffs/' + id, { method: 'DELETE' });
        if (ok) loadTariffs();
      });
    });
  }
  function editTariff(id, list) {
    const t = list.find((x) => String(x.id) === String(id));
    if (!t) return;
    openEditModal(
      'Редактирование тарифа',
      [
        { name: 'name', label: 'Название', value: t.name },
        { name: 'price_per_min', label: 'BYN/мин', type: 'number', step: '0.01', value: t.price_per_min },
        { name: 'price_per_km', label: 'BYN/км', type: 'number', step: '0.01', value: t.price_per_km },
        { name: 'description', label: 'Описание', value: t.description },
      ],
      async (values) => {
        const { ok } = await Auth.fetch('/api/tariffs/' + t.id, { method: 'PUT', body: values });
        if (ok) {
          Notifications.show('Сохранено');
          loadTariffs();
          return true;
        }
        return false;
      }
    );
  }
  function addTariff() {
    openEditModal(
      'Новый тариф',
      [
        { name: 'name', label: 'Название' },
        { name: 'price_per_min', label: 'BYN/мин', type: 'number', step: '0.01' },
        { name: 'price_per_km', label: 'BYN/км', type: 'number', step: '0.01' },
        { name: 'description', label: 'Описание' },
      ],
      async (values) => {
        const { ok } = await Auth.fetch('/api/tariffs', { method: 'POST', body: values });
        if (ok) {
          Notifications.show('Тариф создан');
          loadTariffs();
          return true;
        }
        return false;
      }
    );
  }

  // ---------- Станции ----------
  async function loadStations() {
    const { ok, data } = await Auth.fetch('/api/charging-stations');
    if (!ok) return;
    const tbody = document.getElementById('stationsTable');
    tbody.innerHTML = data
      .map(
        (s) => `<tr>
        <td>${escape(s.name)}</td>
        <td class="small">${Number(s.lat).toFixed(4)}, ${Number(s.lon).toFixed(4)}</td>
        <td>${s.charger_type === 'fast' ? 'Быстрая' : 'Стандарт'}</td>
        <td>${s.available_slots}</td>
        <td>
          <button class="btn btn-sm btn-outline-danger" data-del-station="${s.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`
      )
      .join('');
    tbody.querySelectorAll('[data-del-station]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Удалить станцию?')) return;
        const id = btn.getAttribute('data-del-station');
        const { ok } = await Auth.fetch('/api/charging-stations/' + id, { method: 'DELETE' });
        if (ok) loadStations();
      });
    });
  }
  function addStation() {
    openEditModal(
      'Новая зарядная станция',
      [
        { name: 'name', label: 'Название' },
        { name: 'lat', label: 'Lat', type: 'number', step: '0.0001', value: 53.9 },
        { name: 'lon', label: 'Lon', type: 'number', step: '0.0001', value: 27.55 },
        { name: 'available_slots', label: 'Слотов', type: 'number', value: 4 },
        { name: 'charger_type', label: 'Тип', type: 'select', options: ['standard', 'fast'], value: 'fast' },
      ],
      async (values) => {
        const { ok } = await Auth.fetch('/api/charging-stations', { method: 'POST', body: values });
        if (ok) {
          Notifications.show('Станция добавлена');
          loadStations();
          return true;
        }
        return false;
      }
    );
  }

  // ---------- Аналитика ----------
  async function loadAnalytics() {
    const [statsRes, popularRes, fleetRes, heatRes] = await Promise.all([
      Auth.fetch('/api/admin/stats'),
      Auth.fetch('/api/admin/popular-routes'),
      Auth.fetch('/api/cars?min_soc=0'),
      Auth.fetch('/api/admin/heatmap-data'),
    ]);
    if (statsRes.ok) {
      const s = statsRes.data;
      document.getElementById('statsCards').innerHTML = `
        ${statCard('Всего машин', s.totalCars, 'bi-car-front-fill', 'success')}
        ${statCard('Активных броней', s.activeBookings, 'bi-bookmark-fill', 'info')}
        ${statCard('Среднее SoC', s.avgSoc + '%', 'bi-battery-half', 'warning')}
        ${statCard('CO₂ сэкономлено', s.totalCo2Saved + ' кг', 'bi-tree-fill', 'success')}
        ${statCard('Пользователей', s.totalUsers, 'bi-people-fill', 'primary')}
      `;
    }
    if (popularRes.ok) renderPopularChart(popularRes.data);
    if (fleetRes.ok) renderStatusChart(fleetRes.data);
    if (heatRes.ok) renderHeatmap(heatRes.data);
  }

  function statCard(label, value, icon, color) {
    return `<div class="col-md-4 col-lg">
      <div class="card text-bg-${color} shadow">
        <div class="card-body">
          <div class="d-flex align-items-center">
            <i class="bi ${icon} display-6 me-3"></i>
            <div>
              <div class="small">${label}</div>
              <div class="fw-bold fs-4">${value}</div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderPopularChart(rows) {
    const ctx = document.getElementById('popularChart');
    if (popularChart) popularChart.destroy();
    popularChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.slice(0, 5).map((r) => `${(r.pickup_address || '').slice(0, 20)} → ${(r.destination_address || '').slice(0, 20)}`),
        datasets: [{ label: 'Поездок', data: rows.slice(0, 5).map((r) => Number(r.count)), backgroundColor: '#00b4d8' }],
      },
      options: {
        plugins: { legend: { labels: { color: '#cbd5e1' } } },
        scales: { y: { ticks: { color: '#cbd5e1' } }, x: { ticks: { color: '#cbd5e1' } } },
      },
    });
  }

  function renderStatusChart(cars) {
    const counts = { available: 0, booked: 0, charging: 0, maintenance: 0 };
    cars.forEach((c) => (counts[c.status] = (counts[c.status] || 0) + 1));
    const ctx = document.getElementById('statusChart');
    if (statusChart) statusChart.destroy();
    statusChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Доступны', 'Заняты', 'Зарядка', 'Ремонт'],
        datasets: [
          {
            data: [counts.available, counts.booked, counts.charging, counts.maintenance],
            backgroundColor: ['#198754', '#0dcaf0', '#ffc107', '#6c757d'],
          },
        ],
      },
      options: { plugins: { legend: { labels: { color: '#cbd5e1' } } } },
    });
  }

  function renderHeatmap(points) {
    if (!heatmap) {
      heatmap = L.map('heatmap').setView([53.9, 27.56], 12);
      heatmapTiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap, © CartoDB',
      }).addTo(heatmap);
    }
    if (window._heatLayer) heatmap.removeLayer(window._heatLayer);
    if (points.length) {
      window._heatLayer = L.heatLayer(points, { radius: 30, blur: 25, maxZoom: 14 }).addTo(heatmap);
    }
  }

  // ---------- Универсальное модальное окно ----------
  function openEditModal(title, fields, onSave) {
    document.getElementById('editModalTitle').textContent = title;
    const body = document.getElementById('editModalBody');
    body.innerHTML = fields
      .map((f) => {
        if (f.type === 'select') {
          const opts = f.options
            .map((o) => {
              const v = typeof o === 'object' ? o.value : o;
              const lab = typeof o === 'object' ? o.label : o;
              return `<option value="${v}" ${String(v) === String(f.value) ? 'selected' : ''}>${lab}</option>`;
            })
            .join('');
          return `<div class="mb-3"><label class="form-label">${f.label}</label><select class="form-select" data-name="${f.name}">${opts}</select></div>`;
        }
        const type = f.type || 'text';
        const step = f.step ? `step="${f.step}"` : '';
        const value = f.value !== undefined && f.value !== null ? String(f.value).replace(/"/g, '&quot;') : '';
        return `<div class="mb-3"><label class="form-label">${f.label}</label><input type="${type}" ${step} class="form-control" data-name="${f.name}" value="${value}" /></div>`;
      })
      .join('');

    currentEditContext = { onSave };
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('editModal'));
    modal.show();
  }
  async function saveEdit() {
    if (!currentEditContext) return;
    const body = {};
    document.querySelectorAll('#editModalBody [data-name]').forEach((el) => {
      const name = el.getAttribute('data-name');
      let v = el.value;
      if (el.type === 'number') v = v === '' ? null : Number(v);
      body[name] = v;
    });
    const ok = await currentEditContext.onSave(body);
    if (ok) {
      bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!Auth.isAdmin()) {
      location.href = '/login.html';
      return;
    }
    await loadTariffsCache();
    loadFleet();

    document.getElementById('addCarBtn').addEventListener('click', addCar);
    document.getElementById('addTariffBtn').addEventListener('click', addTariff);
    document.getElementById('addStationBtn').addEventListener('click', addStation);
    document.getElementById('reloadBookings').addEventListener('click', loadBookings);
    document.getElementById('bookingStatusFilter').addEventListener('change', loadBookings);
    document.getElementById('editModalSave').addEventListener('click', saveEdit);

    // Лениво загружаем содержимое вкладок
    document.querySelector('[data-bs-target="#tab-bookings"]').addEventListener('click', loadBookings);
    document.querySelector('[data-bs-target="#tab-tariffs"]').addEventListener('click', loadTariffs);
    document.querySelector('[data-bs-target="#tab-stations"]').addEventListener('click', loadStations);
    document.querySelector('[data-bs-target="#tab-analytics"]').addEventListener('click', loadAnalytics);
  });
})();
