/* EcoTaxi v2 — passenger map / search-nearby flow */
(function () {
  const MINSK_CENTER = [53.9006, 27.559];
  let map = null;
  let carsLayer = null;
  let routeLayer = null;
  let pickupMarker = null;
  let destMarker = null;
  let selectedCarMarker = null;
  let searchResults = null;
  let selectedCar = null;
  let routeInfo = null;
  let carsRefreshTimer = null;

  function initMap() {
    map = L.map('map').setView(MINSK_CENTER, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    carsLayer = L.layerGroup().addTo(map);
    refreshCars();
    carsRefreshTimer = setInterval(refreshCars, 10000);
  }

  async function refreshCars() {
    try {
      const cars = await EcoAPI.get('/api/cars');
      carsLayer.clearLayers();
      cars.forEach((c) => {
        if (!c.lat || !c.lon) return;
        if (selectedCar && c.id === selectedCar.car_id) return;
        const color = window.socColor(c.soc_level);
        const icon = L.divIcon({
          className: '',
          html: `<div class="car-marker ${color}"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });
        const m = L.marker([c.lat, c.lon], { icon }).addTo(carsLayer);
        m.bindPopup(`
          <div>
            <strong>${escapeHtml(c.model)}</strong><br>
            <span class="muted">${escapeHtml(c.license_plate)}</span><br>
            SoC: ${c.soc_level}% · ${c.estimated_range_km} км<br>
            Тариф: ${escapeHtml(c.tariff?.name || '—')}<br>
            Статус: ${escapeHtml(c.status)}
          </div>
        `);
      });
    } catch (e) {
      // ignore
    }
  }

  // ===== Nominatim autocomplete =====
  function attachAutocomplete(inputId, suggestId) {
    const input = document.getElementById(inputId);
    const sug = document.getElementById(suggestId);
    if (!input || !sug) return;
    let lastQ = '';
    let timer = null;
    input.addEventListener('input', () => {
      const q = input.value.trim();
      if (q.length < 3) {
        sug.style.display = 'none';
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (q === lastQ) return;
        lastQ = q;
        try {
          const url =
            'https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=ru&countrycodes=by&q=' +
            encodeURIComponent(q);
          const res = await fetch(url, { headers: { Accept: 'application/json' } });
          const list = await res.json();
          sug.innerHTML = list
            .map(
              (item, i) =>
                `<button type="button" class="list-group-item list-group-item-action" data-i="${i}">${escapeHtml(
                  item.display_name
                )}</button>`
            )
            .join('');
          sug.style.display = list.length ? 'block' : 'none';
          sug.querySelectorAll('button').forEach((btn) =>
            btn.addEventListener('click', () => {
              input.value = btn.textContent;
              sug.style.display = 'none';
            })
          );
        } catch (e) {
          // ignore
        }
      }, 300);
    });
    document.addEventListener('click', (e) => {
      if (e.target !== input) sug.style.display = 'none';
    });
  }

  function clearRoute() {
    if (routeLayer) {
      routeLayer.remove();
      routeLayer = null;
    }
    if (pickupMarker) {
      pickupMarker.remove();
      pickupMarker = null;
    }
    if (destMarker) {
      destMarker.remove();
      destMarker = null;
    }
    if (selectedCarMarker) {
      selectedCarMarker.remove();
      selectedCarMarker = null;
    }
  }

  function drawRoute(geometry, pickup, destination) {
    clearRoute();
    if (geometry && geometry.length >= 2) {
      routeLayer = L.polyline(geometry, { color: '#1a73e8', weight: 5, opacity: 0.85 }).addTo(map);
      map.fitBounds(routeLayer.getBounds(), { padding: [40, 40] });
    }
    pickupMarker = L.marker([pickup.lat, pickup.lon], {
      icon: L.divIcon({
        html: '<div style="background:#43a047;color:white;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-weight:bold;border:2px solid white;box-shadow:0 0 0 2px rgba(0,0,0,0.3)">A</div>',
        className: '',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    }).addTo(map);
    destMarker = L.marker([destination.lat, destination.lon], {
      icon: L.divIcon({
        html: '<div style="background:#c62828;color:white;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-weight:bold;border:2px solid white;box-shadow:0 0 0 2px rgba(0,0,0,0.3)">B</div>',
        className: '',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    }).addTo(map);
  }

  async function search() {
    const pickup_address = document.getElementById('pickupAddr').value.trim();
    const destination_address = document.getElementById('destAddr').value.trim();
    const err = document.getElementById('searchErr');
    err.textContent = '';
    if (!pickup_address || !destination_address) {
      err.textContent = 'Заполните оба адреса';
      return;
    }
    if (!EcoAuth.user()) {
      err.textContent = 'Чтобы заказать такси, войдите в аккаунт';
      setTimeout(() => (window.location.href = '/login.html'), 1200);
      return;
    }
    try {
      document.getElementById('resultsPanel').style.display = 'none';
      err.textContent = 'Ищем маршрут и ближайшие машины…';
      const data = await EcoAPI.post('/api/cars/search-nearby', {
        pickup_address,
        destination_address,
      });
      err.textContent = '';
      searchResults = data;
      drawRoute(
        data.route_info.geometry,
        data.route_info.pickup_coords,
        data.route_info.destination_coords
      );
      renderResults(data);
    } catch (e) {
      err.textContent = e.message || 'Ошибка поиска';
    }
  }

  function renderResults(data) {
    document.getElementById('searchPanel').style.display = 'block';
    document.getElementById('resultsPanel').style.display = 'block';
    document.getElementById('confirmPanel').style.display = 'none';
    document.getElementById('successPanel').style.display = 'none';
    const ri = data.route_info;
    document.getElementById('routeInfo').innerHTML = `
      Маршрут: <strong>${ri.distance_km} км</strong> ·
      ${ri.duration_min} мин · полилиния ${ri.geometry.length} точек по дорогам OSM
    `;
    const list = document.getElementById('taxiList');
    if (!data.cars.length) {
      list.innerHTML = '<div class="alert alert-warning">Нет доступных машин с достаточным зарядом для этого маршрута.</div>';
      return;
    }
    list.innerHTML = data.cars
      .slice(0, 8)
      .map(
        (c) => `
      <div class="taxi-card" data-id="${c.car_id}">
        <div class="head">
          <span class="model">${escapeHtml(c.model)}</span>
          <span class="price">${c.estimated_price.toFixed(2)} BYN</span>
        </div>
        <div class="meta">
          ${escapeHtml(c.license_plate)} ·
          ${c.soc_level}% (${c.estimated_range_km} км) ·
          подача ~${c.eta_min} мин (${c.distance_to_pickup_km} км)
        </div>
        <div class="meta">Тариф: ${escapeHtml(c.tariff.name)}</div>
        ${c.price_rules.length ? `<div class="rules">${c.price_rules
          .map(
            (r) =>
              `<span class="chip">${escapeHtml(r.name)} ${r.delta > 0 ? '+' : ''}${r.delta}%</span>`
          )
          .join('')}</div>` : ''}
        <div class="mt-2">
          <button class="btn btn-sm btn-warning w-100" onclick="EcoBooking.select(${c.car_id})">Выбрать</button>
        </div>
      </div>
    `
      )
      .join('');
  }

  function select(carId) {
    if (!searchResults) return;
    const car = searchResults.cars.find((c) => c.car_id === carId);
    if (!car) return;
    selectedCar = car;
    document.querySelectorAll('.taxi-card').forEach((el) => el.classList.remove('selected'));
    document.querySelector(`.taxi-card[data-id="${carId}"]`)?.classList.add('selected');

    // На карте отдельный маркер выбранной машины
    if (selectedCarMarker) selectedCarMarker.remove();
    selectedCarMarker = L.marker([car.lat, car.lon], {
      icon: L.divIcon({
        html: '<div style="font-size:24px">🚖</div>',
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
    })
      .addTo(map)
      .bindPopup(
        `<strong>${escapeHtml(car.model)}</strong><br>${escapeHtml(car.license_plate)}<br>SoC ${car.soc_level}%`
      );

    document.getElementById('resultsPanel').style.display = 'none';
    document.getElementById('confirmPanel').style.display = 'block';
    const ri = searchResults.route_info;
    document.getElementById('confirmDetails').innerHTML = `
      <div><strong>${escapeHtml(car.model)}</strong> (${escapeHtml(car.license_plate)})</div>
      <div>Водитель: ${escapeHtml(car.driver_name)}</div>
      <div>Откуда: ${escapeHtml(ri.pickup_coords.address)}</div>
      <div>Куда: ${escapeHtml(ri.destination_coords.address)}</div>
      <div>Расстояние: ${ri.distance_km} км · Время: ${ri.duration_min} мин</div>
      <div>Подача: ~${car.eta_min} мин</div>
      <div class="mt-2"><strong>Стоимость: ${car.estimated_price.toFixed(2)} BYN</strong></div>
      ${car.price_rules.length ? '<div class="rules">' + car.price_rules.map(r => `<span class="chip">${escapeHtml(r.name)} ${r.delta>0?'+':''}${r.delta}%</span>`).join('') + '</div>' : ''}
    `;
  }

  async function confirm() {
    if (!selectedCar || !searchResults) return;
    const err = document.getElementById('confirmErr');
    err.textContent = '';
    const ri = searchResults.route_info;
    try {
      const booking = await EcoAPI.post('/api/bookings', {
        car_id: selectedCar.car_id,
        pickup_address: ri.pickup_coords.address,
        pickup_lat: ri.pickup_coords.lat,
        pickup_lon: ri.pickup_coords.lon,
        destination_address: ri.destination_coords.address,
        destination_lat: ri.destination_coords.lat,
        destination_lon: ri.destination_coords.lon,
      });
      document.getElementById('confirmPanel').style.display = 'none';
      document.getElementById('successPanel').style.display = 'block';
      document.getElementById('successDetails').innerHTML = `
        ID #${booking.booking.id} · ${escapeHtml(selectedCar.model)}<br>
        Сумма: ${booking.booking.estimated_price} BYN · CO₂: ${booking.co2_saved} кг
      `;
      // Запустить симуляцию движения по реальному маршруту OSRM
      if (window.EcoSim && booking.route && booking.route.geometry) {
        window.EcoSim.startRide({
          carId: selectedCar.car_id,
          carLat: selectedCar.lat,
          carLon: selectedCar.lon,
          pickupGeometry: null, // упрощение: используем основной маршрут
          mainGeometry: booking.route.geometry,
          map,
        });
      }
    } catch (e) {
      err.textContent = e.message;
    }
  }

  function backToList() {
    document.getElementById('confirmPanel').style.display = 'none';
    document.getElementById('resultsPanel').style.display = 'block';
    if (selectedCarMarker) {
      selectedCarMarker.remove();
      selectedCarMarker = null;
    }
    selectedCar = null;
    document.querySelectorAll('.taxi-card').forEach((el) => el.classList.remove('selected'));
  }

  function reset() {
    searchResults = null;
    selectedCar = null;
    clearRoute();
    if (window.EcoSim) window.EcoSim.stop();
    document.getElementById('resultsPanel').style.display = 'none';
    document.getElementById('confirmPanel').style.display = 'none';
    document.getElementById('successPanel').style.display = 'none';
    document.getElementById('searchPanel').style.display = 'block';
  }

  window.EcoBooking = { search, select, confirm, backToList, reset };

  document.addEventListener('DOMContentLoaded', () => {
    initMap();
    attachAutocomplete('pickupAddr', 'pickupSuggest');
    attachAutocomplete('destAddr', 'destSuggest');
  });
})();
