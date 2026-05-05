// app.js — главная карта.
(function () {
  let map;
  let lightTiles, darkTiles;
  let carLayer, stationLayer;
  let refreshTimer = null;
  let currentTariff = '';
  let currentMinSoc = 15;
  let showStations = true;
  const carMarkers = new Map();
  let stations = [];

  function socClass(soc) {
    if (soc > 50) return '';
    if (soc >= 30) return 'soc-mid';
    if (soc >= 15) return 'soc-low';
    return 'soc-critical';
  }

  function carIcon(soc) {
    return L.divIcon({
      className: '',
      html: `<div class="car-marker ${socClass(soc)}" title="SoC ${soc}%">${soc}%</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
  }

  function stationIcon() {
    return L.divIcon({
      className: '',
      html: `<div class="station-marker"><i class="bi bi-lightning-charge-fill"></i></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
  }

  function buildPopup(car) {
    const t = car.tariff || {};
    return `
      <div>
        <div class="fw-bold mb-1">${escape(car.model)}</div>
        <div class="small text-secondary">${escape(car.license_plate)}</div>
        <div class="my-2">
          <div class="small mb-1">Заряд: <strong>${car.soc_level}%</strong></div>
          <div class="progress" style="height:8px;">
            <div class="progress-bar ${progressClass(car.soc_level)}" style="width:${car.soc_level}%"></div>
          </div>
        </div>
        <div class="small">Запас хода: ~${car.estimated_range_km} км</div>
        <div class="small">Тариф: <strong>${escape(t.name || '—')}</strong></div>
        ${t.price_per_km ? `<div class="small">${Number(t.price_per_km).toFixed(2)} BYN/км · ${Number(t.price_per_min).toFixed(2)} BYN/мин</div>` : ''}
        <div class="popup-action">
          <button class="btn btn-success btn-sm w-100" data-book-car="${car.id}">
            <i class="bi bi-bookmark-plus-fill"></i> Забронировать
          </button>
        </div>
      </div>
    `;
  }
  function progressClass(soc) {
    if (soc > 50) return 'bg-success';
    if (soc >= 30) return 'bg-warning';
    if (soc >= 15) return 'bg-orange';
    return 'bg-danger';
  }
  function escape(s) {
    return window.Notifications ? Notifications.escapeHtml(s || '') : String(s || '');
  }

  function setupTiles() {
    lightTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    });
    darkTiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap, © CartoDB',
      maxZoom: 19,
    });
  }

  function applyTheme() {
    const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
    if (!map) return;
    if (isDark) {
      if (map.hasLayer(lightTiles)) map.removeLayer(lightTiles);
      if (!map.hasLayer(darkTiles)) darkTiles.addTo(map);
    } else {
      if (map.hasLayer(darkTiles)) map.removeLayer(darkTiles);
      if (!map.hasLayer(lightTiles)) lightTiles.addTo(map);
    }
  }

  async function loadCars() {
    const params = new URLSearchParams();
    params.set('status', 'available');
    params.set('min_soc', String(currentMinSoc));
    if (currentTariff) params.set('tariff_id', currentTariff);
    const res = await fetch('/api/cars?' + params.toString());
    if (!res.ok) return;
    const cars = await res.json();
    renderCars(cars);
  }

  function renderCars(cars) {
    if (!carLayer) carLayer = L.layerGroup().addTo(map);
    carLayer.clearLayers();
    carMarkers.clear();
    Simulation.clear();

    cars.forEach((car) => {
      const m = L.marker([car.lat, car.lon], { icon: carIcon(car.soc_level) });
      const popupContent = buildPopup(car);
      m.bindPopup(popupContent);
      m.on('popupopen', (e) => {
        const btn = e.popup.getElement().querySelector(`[data-book-car="${car.id}"]`);
        if (btn) {
          btn.addEventListener('click', () => Booking.show(car));
        }
      });
      m.addTo(carLayer);
      carMarkers.set(car.id, m);
      if (car.status === 'booked') {
        Simulation.register(car.id, m, Number(car.lat), Number(car.lon), car.soc_level);
      }
    });
  }

  async function loadStations() {
    const res = await fetch('/api/charging-stations');
    if (!res.ok) return;
    stations = await res.json();
    renderStations();
  }

  function renderStations() {
    if (!stationLayer) stationLayer = L.layerGroup();
    stationLayer.clearLayers();
    if (!showStations) {
      if (map.hasLayer(stationLayer)) map.removeLayer(stationLayer);
      return;
    }
    stations.forEach((s) => {
      const m = L.marker([s.lat, s.lon], { icon: stationIcon() });
      m.bindPopup(`
        <div>
          <div class="fw-bold">${escape(s.name)}</div>
          <div class="small">Тип: ${s.charger_type === 'fast' ? 'Быстрая' : 'Стандарт'}</div>
          <div class="small">Слотов: ${s.available_slots}</div>
        </div>
      `);
      m.addTo(stationLayer);
    });
    if (!map.hasLayer(stationLayer)) stationLayer.addTo(map);
  }

  async function loadTariffs() {
    const res = await fetch('/api/tariffs');
    if (!res.ok) return;
    const tariffs = await res.json();
    const sel = document.getElementById('filterTariff');
    if (!sel) return;
    sel.innerHTML = '<option value="">Любой</option>';
    tariffs.forEach((t) => {
      const o = document.createElement('option');
      o.value = t.id;
      o.textContent = t.name;
      sel.appendChild(o);
    });
  }

  function bindFilters() {
    const socInput = document.getElementById('filterSoc');
    const socValue = document.getElementById('filterSocValue');
    const tariffSel = document.getElementById('filterTariff');
    const showStationsBox = document.getElementById('filterShowStations');
    const applyBtn = document.getElementById('applyFilters');

    if (socInput && socValue) {
      socInput.addEventListener('input', () => (socValue.textContent = socInput.value));
    }
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        currentMinSoc = Number(socInput.value);
        currentTariff = tariffSel.value;
        showStations = showStationsBox.checked;
        loadCars();
        renderStations();
        const oc = bootstrap.Offcanvas.getInstance(document.getElementById('filtersPanel'));
        if (oc) oc.hide();
      });
    }
  }

  function bindThemeToggle() {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
      document.documentElement.setAttribute('data-bs-theme', isDark ? 'light' : 'dark');
      applyTheme();
    });
  }

  function init() {
    if (!document.getElementById('map')) return;
    map = L.map('map', { zoomControl: true }).setView([53.9006, 27.559], 13);
    setupTiles();
    applyTheme();

    bindFilters();
    bindThemeToggle();

    loadTariffs();
    loadStations();
    loadCars();

    refreshTimer = setInterval(loadCars, 10000);
  }

  document.addEventListener('DOMContentLoaded', init);

  window.EcoMap = {
    get map() {
      return map;
    },
    reload: loadCars,
  };
})();
