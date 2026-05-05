// booking.js — логика модального окна бронирования.
(function () {
  let selectedCar = null;
  let lastEstimate = null;
  let routePolyline = null;

  function getMap() {
    return window.EcoMap && window.EcoMap.map ? window.EcoMap.map : null;
  }

  function escape(str) {
    return window.Notifications ? Notifications.escapeHtml(str) : String(str);
  }

  function show(car) {
    if (!Auth.isLoggedIn()) {
      Notifications.show('Чтобы забронировать, нужно войти в аккаунт.', 'warning');
      setTimeout(() => (location.href = '/login.html'), 800);
      return;
    }
    selectedCar = car;
    lastEstimate = null;
    document.getElementById('bookingError').classList.add('d-none');
    document.getElementById('bookingEstimate').classList.add('d-none');
    document.getElementById('pickupAddress').value = '';
    document.getElementById('destAddress').value = '';
    document.getElementById('pickupSuggestions').classList.remove('show');
    document.getElementById('destSuggestions').classList.remove('show');

    const tariffName = car.tariff ? car.tariff.name : '—';
    const pricePerKm = car.tariff ? Number(car.tariff.price_per_km).toFixed(2) : '—';
    const pricePerMin = car.tariff ? Number(car.tariff.price_per_min).toFixed(2) : '—';
    document.getElementById('bookingCarInfo').innerHTML = `
      <div class="d-flex justify-content-between align-items-center bg-secondary-subtle text-dark rounded p-3">
        <div>
          <div class="fw-bold">${escape(car.model)}</div>
          <div class="small">${escape(car.license_plate)} · Тариф: ${escape(tariffName)}</div>
        </div>
        <div class="text-end">
          <div>SoC: <strong>${car.soc_level}%</strong></div>
          <div class="small">Запас: ~${car.estimated_range_km} км</div>
          <div class="small">${pricePerKm} BYN/км · ${pricePerMin} BYN/мин</div>
        </div>
      </div>
    `;
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('bookingModal'));
    modal.show();
  }

  // ---- Автодополнение через Nominatim ----
  let timer = null;
  function bindAutocomplete(inputId, listId) {
    const input = document.getElementById(inputId);
    const list = document.getElementById(listId);
    if (!input) return;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 3) {
        list.innerHTML = '';
        list.classList.remove('show');
        return;
      }
      timer = setTimeout(async () => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=ru&q=${encodeURIComponent(
              q + ', Минск'
            )}`,
            { headers: { 'Accept-Language': 'ru' } }
          );
          const data = await res.json();
          list.innerHTML = '';
          data.forEach((item) => {
            const li = document.createElement('li');
            li.className = 'list-group-item';
            li.textContent = item.display_name;
            li.addEventListener('click', () => {
              input.value = item.display_name;
              list.classList.remove('show');
              recomputeEstimate();
            });
            list.appendChild(li);
          });
          list.classList.toggle('show', data.length > 0);
        } catch (e) {
          // ignore
        }
      }, 350);
    });
    document.addEventListener('click', (e) => {
      if (e.target !== input && !list.contains(e.target)) {
        list.classList.remove('show');
      }
    });
  }

  async function recomputeEstimate() {
    if (!selectedCar) return;
    const pickup = document.getElementById('pickupAddress').value.trim();
    const dest = document.getElementById('destAddress').value.trim();
    if (!pickup || !dest) return;

    const estBox = document.getElementById('bookingEstimate');
    estBox.innerHTML = '<i class="bi bi-hourglass-split"></i> Рассчитываем маршрут...';
    estBox.classList.remove('d-none', 'alert-danger');
    estBox.classList.add('alert-secondary');

    try {
      const [p, d] = await Promise.all([nominatim(pickup), nominatim(dest)]);
      if (!p || !d) {
        estBox.classList.remove('alert-secondary');
        estBox.classList.add('alert-danger');
        estBox.textContent = 'Не удалось определить координаты адресов';
        return;
      }
      const route = await osrm(p, d);
      const tariff = selectedCar.tariff || {};
      const base = Number(tariff.price_per_km || 0) * route.distance_km +
        Number(tariff.price_per_min || 0) * route.duration_min;
      const mods = computeModifier(selectedCar);
      const final = Math.round(base * mods.modifier * 100) / 100;
      const co2 = Math.round(route.distance_km * 0.12 * 100) / 100;

      lastEstimate = { p, d, route, final, mods, co2 };

      const rulesHtml = mods.rules.length
        ? `<div class="small mt-1">${mods.rules.map((r) => `<span class="badge bg-info me-1">${r.name} ${r.delta > 0 ? '+' : ''}${r.delta}%</span>`).join('')}</div>`
        : '';
      estBox.innerHTML = `
        <div><i class="bi bi-signpost-2-fill text-success"></i> Расстояние: <strong>${route.distance_km} км</strong>, ~${route.duration_min} мин</div>
        <div>Базовая цена: ${base.toFixed(2)} BYN → итого: <strong>${final.toFixed(2)} BYN</strong></div>
        <div class="small">CO₂ сэкономлено: ${co2} кг</div>
        ${rulesHtml}
      `;

      // Рисуем маршрут на карте (простая прямая линия — реальный геометрия от OSRM не запрашивается)
      const map = getMap();
      if (map) {
        if (routePolyline) routePolyline.remove();
        routePolyline = L.polyline(
          [
            [p.lat, p.lon],
            [d.lat, d.lon],
          ],
          { color: '#00b4d8', weight: 4, opacity: 0.8, dashArray: '6 6' }
        ).addTo(map);
      }
    } catch (err) {
      estBox.classList.remove('alert-secondary');
      estBox.classList.add('alert-danger');
      estBox.textContent = 'Ошибка расчёта: ' + (err.message || err);
    }
  }

  async function nominatim(q) {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ru&q=${encodeURIComponent(q)}`,
      { headers: { 'Accept-Language': 'ru' } }
    );
    const data = await res.json();
    if (!data.length) return null;
    return { lat: Number(data[0].lat), lon: Number(data[0].lon), display_name: data[0].display_name };
  }
  async function osrm(from, to) {
    try {
      const r = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`
      );
      const data = await r.json();
      const route = data.routes && data.routes[0];
      if (!route) throw new Error('OSRM no route');
      return {
        distance_km: Math.round((route.distance / 1000) * 100) / 100,
        duration_min: Math.round(route.duration / 60),
      };
    } catch (e) {
      // fallback haversine
      const dx = haversine(from.lat, from.lon, to.lat, to.lon);
      return { distance_km: Math.round(dx * 100) / 100, duration_min: Math.max(1, Math.round((dx / 35) * 60)) };
    }
  }
  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function computeModifier(car) {
    let modifier = 1;
    const rules = [];
    const h = new Date().getHours();
    if (Number(car.soc_level) < 30) {
      modifier *= 0.8;
      rules.push({ name: 'Низкий заряд', delta: -20 });
    }
    if (h >= 22 || h < 6) {
      modifier *= 1.15;
      rules.push({ name: 'Ночной тариф', delta: 15 });
    } else if ((h >= 7 && h < 9) || (h >= 17 && h < 19)) {
      modifier *= 1.1;
      rules.push({ name: 'Час пик', delta: 10 });
    }
    return { modifier, rules };
  }

  async function confirmBooking() {
    if (!selectedCar) return;
    const pickup = document.getElementById('pickupAddress').value.trim();
    const dest = document.getElementById('destAddress').value.trim();
    const errBox = document.getElementById('bookingError');
    errBox.classList.add('d-none');
    if (!pickup || !dest) {
      errBox.textContent = 'Заполните оба адреса';
      errBox.classList.remove('d-none');
      return;
    }
    const btn = document.getElementById('confirmBookingBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Бронируем...';
    const { ok, data } = await Auth.fetch('/api/bookings', {
      method: 'POST',
      body: { car_id: selectedCar.id, pickup_address: pickup, destination_address: dest },
    });
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-check-circle"></i> Подтвердить бронирование';
    if (!ok) {
      errBox.textContent = (data && data.error) || 'Ошибка бронирования';
      errBox.classList.remove('d-none');
      return;
    }
    Notifications.show(
      `Бронирование подтверждено! Машина: ${selectedCar.model}, стоимость ~${data.booking.estimated_price} BYN.`
    );
    bootstrap.Modal.getInstance(document.getElementById('bookingModal')).hide();

    // Рисуем итоговый маршрут (синяя линия)
    const map = getMap();
    if (map && data.pickup && data.destination) {
      if (routePolyline) routePolyline.remove();
      routePolyline = L.polyline(
        [
          [data.pickup.lat, data.pickup.lon],
          [data.destination.lat, data.destination.lon],
        ],
        { color: '#28a745', weight: 5, opacity: 0.9 }
      ).addTo(map);
      map.fitBounds(routePolyline.getBounds().pad(0.2));
    }

    if (window.EcoMap && window.EcoMap.reload) {
      window.EcoMap.reload();
    }
  }

  function init() {
    bindAutocomplete('pickupAddress', 'pickupSuggestions');
    bindAutocomplete('destAddress', 'destSuggestions');
    document.getElementById('pickupAddress').addEventListener('change', recomputeEstimate);
    document.getElementById('destAddress').addEventListener('change', recomputeEstimate);
    const btn = document.getElementById('confirmBookingBtn');
    if (btn) btn.addEventListener('click', confirmBooking);
  }
  document.addEventListener('DOMContentLoaded', init);
  window.Booking = { show };
})();
