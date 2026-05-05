/**
 * Расчёт запаса хода, км
 */
function estimateRangeKm(car) {
  const soc = Number(car.soc_level);
  const cap = Number(car.battery_capacity_kwh);
  const cons = Number(car.avg_consumption_kwh_per_km);
  if (!cap || !cons) return 0;
  return (soc / 100) * cap / cons;
}

/**
 * Проверяет, хватит ли заряда на поездку с 20% запасом.
 * Возвращает { ok: bool, reason?: string, range_km: number }
 */
function validateSoc(car, distanceKm) {
  const range = estimateRangeKm(car);
  if (Number(car.soc_level) < 15) {
    return {
      ok: false,
      range_km: range,
      reason: 'Машина переведена на зарядку (SoC < 15%).',
    };
  }
  if (range < distanceKm * 1.2) {
    return {
      ok: false,
      range_km: range,
      reason: 'Недостаточно заряда для этой поездки.',
    };
  }
  return { ok: true, range_km: range };
}

/**
 * Расчёт оставшегося времени зарядки до 80%
 */
function chargeTimeRemainingMin(car, chargerType = 'standard') {
  const power = chargerType === 'fast' ? 50 : 7;
  const cap = Number(car.battery_capacity_kwh);
  const soc = Number(car.soc_level);
  if (soc >= 80) return 0;
  return Math.round(((80 - soc) / 100) * cap / power * 60);
}

module.exports = { estimateRangeKm, validateSoc, chargeTimeRemainingMin };
