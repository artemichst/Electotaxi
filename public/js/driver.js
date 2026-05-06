/* EcoTaxi v2 — driver dashboard */
(function () {
  let myCar = null;
  let pickerMap = null;
  let pickerMarker = null;
  let shiftMap = null;
  let shiftMarker = null;

  function showTab(tab) {
    ['vehicle', 'shift', 'orders'].forEach((t) => {
      document.getElementById('tab-' + t).style.display = t === tab ? 'block' : 'none';
    });
    document.querySelectorAll('#driverTabs .nav-link').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (tab === 'shift') renderShift();
    if (tab === 'orders') renderOrders();
  }

  document.querySelectorAll('#driverTabs .nav-link').forEach((b) => {
    b.addEventListener('click', () => showTab(b.dataset.tab));
  });

  async function init() {
    const u = EcoAuth.user();
    document.getElementById('driverGreet').textContent =
      'Кабинет водителя — ' + u.full_name;
    await loadVehicle();
    if (!myCar) {
      // показать форму регистрации
      document.getElementById('registerCarCard').style.display = 'block';
      await loadTariffs();
      initPickerMap();
      attachRegisterForm();
    }
  }

  async function loadVehicle() {
    const body = document.getElementById('vehicleBody');
    try {
      myCar = await EcoAPI.get('/api/driver/my-vehicle');
      const approvedBadge = myCar.is_approved
        ? '<span class="badge bg-success">Одобрено</span>'
        : '<span class="badge bg-warning">Ожидает одобрения</span>';
      body.innerHTML = `
        <div class="row g-3">
          <div class="col-md-6">
            <div><strong>${escapeHtml(myCar.model)}</strong> · ${escapeHtml(myCar.license_plate)} ${approvedBadge}</div>
            <div class="muted small">Цвет: ${escapeHtml(myCar.color || '—')} · Год: ${myCar.year || '—'}</div>
            <div class="muted small">VIN: ${escapeHtml(myCar.vin || '—')}</div>
            <div class="muted small">Тариф: ${escapeHtml(myCar.tariff?.name || '—')}</div>
            <div class="muted small">Статус: ${escapeHtml(myCar.status)}</div>
          </div>
          <div class="col-md-6">
            <div>SoH: <strong>${myCar.battery_health}%</strong></div>
            <div>Ёмкость: ${myCar.battery_capacity_kwh} кВт·ч</div>
            <div>Расход: ${myCar.avg_consumption_kwh_per_km} кВт·ч/км</div>
            ${renderSocBar(myCar.soc_level)}
          </div>
        </div>
      `;
    } catch (e) {
      body.innerHTML = `<div class="muted">У вас пока нет зарегистрированного ТС. Заполните форму ниже — после одобрения администратором машина появится на карте пассажиров.</div>`;
      myCar = null;
    }
  }

  async function loadTariffs() {
    try {
      const ts = await EcoAPI.get('/api/tariffs');
      const sel = document.getElementById('car_tariff');
      sel.innerHTML = ts
        .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${t.price_per_km} BYN/км)</option>`)
        .join('');
    } catch (e) {}
  }

  function initPickerMap() {
    pickerMap = L.map('pickerMap').setView([53.9006, 27.559], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    }).addTo(pickerMap);
    pickerMap.on('click', (e) => {
      document.getElementById('car_lat').value = e.latlng.lat.toFixed(6);
      document.getElementById('car_lon').value = e.latlng.lng.toFixed(6);
      if (pickerMarker) pickerMarker.remove();
      pickerMarker = L.marker(e.latlng).addTo(pickerMap);
    });
  }

  function attachRegisterForm() {
    document.getElementById('registerCarForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('regCarErr');
      err.textContent = '';
      try {
        await EcoAPI.post('/api/driver/register-vehicle', {
          model: document.getElementById('car_model').value,
          license_plate: document.getElementById('car_plate').value,
          color: document.getElementById('car_color').value,
          year: Number(document.getElementById('car_year').value) || null,
          vin: document.getElementById('car_vin').value,
          battery_capacity_kwh: Number(document.getElementById('car_capacity').value),
          avg_consumption_kwh_per_km: Number(document.getElementById('car_consumption').value),
          tariff_id: Number(document.getElementById('car_tariff').value),
          lat: Number(document.getElementById('car_lat').value),
          lon: Number(document.getElementById('car_lon').value),
        });
        document.getElementById('registerCarCard').style.display = 'none';
        await loadVehicle();
      } catch (e) {
        err.textContent = e.message;
      }
    });
  }

  async function renderShift() {
    const body = document.getElementById('shiftBody');
    const u = EcoAuth.user();
    if (!myCar) {
      body.innerHTML = '<div class="muted">Сначала зарегистрируйте ТС во вкладке «Моё ТС».</div>';
      return;
    }
    const onShift = u.is_on_shift;
    const lowSoc = Number(myCar.soc_level) < 30;
    body.innerHTML = `
      <div class="row g-3">
        <div class="col-md-6">
          <div>Статус смены: ${onShift ? '<span class="badge bg-success">На смене</span>' : '<span class="badge bg-secondary">Не на смене</span>'}</div>
          <div class="mt-2">${renderSocBar(myCar.soc_level)}</div>
          ${lowSoc ? '<div class="alert alert-warning small mt-2">⚠️ Низкий заряд (&lt; 30%) — рекомендуем обновить SoC и/или встать на зарядку.</div>' : ''}
          <div class="mt-3 d-flex gap-2">
            ${onShift
              ? '<button class="btn btn-secondary" onclick="EcoDriver.endShift()">Завершить смену</button>'
              : `<button class="btn btn-warning" onclick="EcoDriver.startShift()" ${myCar.is_approved ? '' : 'disabled title="Сначала ТС должно быть одобрено"'}>Выйти на смену</button>`}
          </div>
          <hr>
          <div>
            <label class="form-label">Обновить SoC (%)</label>
            <div class="d-flex gap-2">
              <input type="number" id="newSoc" class="form-control" value="${myCar.soc_level}" min="0" max="100">
              <button class="btn btn-warning" onclick="EcoDriver.updateSoc()">Обновить</button>
            </div>
          </div>
        </div>
        <div class="col-md-6">
          <div>📍 Текущее местоположение (кликните на карту, чтобы изменить)</div>
          <div id="shiftMap" style="height:300px;border-radius:12px;margin-top:6px;border:1px solid var(--border);"></div>
          <div class="d-flex gap-2 mt-2">
            <input type="number" id="shiftLat" class="form-control" step="0.000001" value="${myCar.lat}">
            <input type="number" id="shiftLon" class="form-control" step="0.000001" value="${myCar.lon}">
            <button class="btn btn-warning" onclick="EcoDriver.updateLocation()">Сохранить</button>
          </div>
        </div>
      </div>
    `;
    setTimeout(() => {
      shiftMap = L.map('shiftMap').setView([myCar.lat, myCar.lon], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
      }).addTo(shiftMap);
      shiftMarker = L.marker([myCar.lat, myCar.lon]).addTo(shiftMap);
      shiftMap.on('click', (e) => {
        document.getElementById('shiftLat').value = e.latlng.lat.toFixed(6);
        document.getElementById('shiftLon').value = e.latlng.lng.toFixed(6);
        shiftMarker.setLatLng(e.latlng);
      });
    }, 100);
  }

  async function renderOrders() {
    const body = document.getElementById('ordersBody');
    body.innerHTML = 'Загрузка…';
    try {
      const list = await EcoAPI.get('/api/driver/my-bookings');
      if (!list.length) {
        body.innerHTML = '<div class="muted">Заказов пока нет.</div>';
        return;
      }
      body.innerHTML = `
        <div class="table-responsive"><table class="table table-striped">
          <thead><tr>
            <th>#</th><th>Дата</th><th>Пассажир</th><th>Маршрут</th><th>Сумма</th><th>Статус</th><th></th>
          </tr></thead>
          <tbody>
            ${list
              .map(
                (b) => `
              <tr>
                <td>${b.id}</td>
                <td class="small">${formatTime(b.created_at)}</td>
                <td>${escapeHtml(b.passenger?.full_name || '—')}<br><span class="muted small">${escapeHtml(b.passenger?.phone || '')}</span></td>
                <td class="small">${escapeHtml(b.pickup_address || '')} →<br>${escapeHtml(b.destination_address || '')}</td>
                <td><strong>${Number(b.estimated_price).toFixed(2)} BYN</strong></td>
                <td>${statusBadge(b.status)}</td>
                <td>
                  ${b.status === 'active' ? `<button class="btn btn-sm btn-warning" onclick="EcoDriver.complete(${b.id})">Завершить</button>` : ''}
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table></div>
      `;
    } catch (e) {
      body.innerHTML = '<div class="text-danger">Ошибка: ' + e.message + '</div>';
    }
  }

  function statusBadge(s) {
    if (s === 'active') return '<span class="badge bg-warning">Активна</span>';
    if (s === 'completed') return '<span class="badge bg-success">Завершена</span>';
    if (s === 'cancelled') return '<span class="badge bg-secondary">Отменена</span>';
    return s;
  }

  async function startShift() {
    try {
      const res = await EcoAPI.patch('/api/driver/shift-start');
      const u = EcoAuth.user();
      u.is_on_shift = true;
      EcoAuth.save(EcoAuth.token(), u);
      myCar = res.car;
      renderShift();
    } catch (e) {
      alert(e.message);
    }
  }
  async function endShift() {
    try {
      await EcoAPI.patch('/api/driver/shift-end');
      const u = EcoAuth.user();
      u.is_on_shift = false;
      EcoAuth.save(EcoAuth.token(), u);
      await loadVehicle();
      renderShift();
    } catch (e) {
      alert(e.message);
    }
  }
  async function updateLocation() {
    try {
      const lat = Number(document.getElementById('shiftLat').value);
      const lon = Number(document.getElementById('shiftLon').value);
      const res = await EcoAPI.patch('/api/driver/update-location', { lat, lon });
      myCar = res.car;
      alert('Координаты обновлены');
    } catch (e) {
      alert(e.message);
    }
  }
  async function updateSoc() {
    try {
      const soc_level = Number(document.getElementById('newSoc').value);
      const res = await EcoAPI.patch('/api/driver/update-soc', { soc_level });
      myCar = res.car;
      renderShift();
    } catch (e) {
      alert(e.message);
    }
  }
  async function complete(id) {
    try {
      await EcoAPI.patch(`/api/bookings/${id}/complete`);
      renderOrders();
      loadVehicle();
    } catch (e) {
      alert(e.message);
    }
  }

  window.EcoDriver = { startShift, endShift, updateLocation, updateSoc, complete };
  document.addEventListener('DOMContentLoaded', init);
})();
