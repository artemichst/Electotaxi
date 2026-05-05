const fetch = require('node-fetch');

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'EcoTaxi/1.0 (https://github.com/artemichst/Electotaxi)';

/**
 * Геокодинг адреса через Nominatim (OSM).
 * @param {string} address Адрес в свободной форме
 * @returns {Promise<{lat:number, lon:number, display_name:string}|null>}
 */
async function geocodeAddress(address) {
  if (!address) return null;
  const params = new URLSearchParams({
    q: address,
    format: 'json',
    limit: '1',
    'accept-language': 'ru',
  });
  const url = `${NOMINATIM_URL}?${params.toString()}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'ru' },
      timeout: 10000,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const item = data[0];
    return {
      lat: Number(item.lat),
      lon: Number(item.lon),
      display_name: item.display_name,
    };
  } catch (err) {
    console.error('[GEOCODING] Ошибка:', err.message);
    return null;
  }
}

module.exports = { geocodeAddress };
