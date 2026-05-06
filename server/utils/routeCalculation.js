const fetch = require('node-fetch');

const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';

/**
 * Расстояние по прямой (Haversine), км — fallback, если OSRM недоступен.
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Расчёт автомаршрута через OSRM.
 * Возвращает { distance_km, duration_min, geometry: [[lat, lon], ...] }.
 * geometry — массив точек по реальным дорогам (decoded GeoJSON LineString).
 */
async function calculateRoute(fromLat, fromLon, toLat, toLon) {
  const coords = `${fromLon},${fromLat};${toLon},${toLat}`;
  const url = `${OSRM_URL}/${coords}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url, { timeout: 10000 });
    if (!res.ok) throw new Error('OSRM HTTP ' + res.status);
    const data = await res.json();
    if (!data.routes || data.routes.length === 0) {
      throw new Error('Маршрут не найден');
    }
    const route = data.routes[0];
    const geom = route.geometry && Array.isArray(route.geometry.coordinates)
      ? route.geometry.coordinates.map(([lon, lat]) => [lat, lon])
      : [
          [fromLat, fromLon],
          [toLat, toLon],
        ];
    return {
      distance_km: Math.round((route.distance / 1000) * 100) / 100,
      duration_min: Math.round(route.duration / 60),
      geometry: geom,
    };
  } catch (err) {
    console.warn('[OSRM] Ошибка, использую Haversine:', err.message);
    const distance_km = Math.round(haversineKm(fromLat, fromLon, toLat, toLon) * 100) / 100;
    // примерная скорость 35 км/ч в городе
    const duration_min = Math.max(1, Math.round((distance_km / 35) * 60));
    return {
      distance_km,
      duration_min,
      geometry: [
        [fromLat, fromLon],
        [toLat, toLon],
      ],
    };
  }
}

module.exports = { calculateRoute, haversineKm };
