const express = require('express');
const { Op } = require('sequelize');

const { Car, Tariff, User } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { estimateRangeKm, chargeTimeRemainingMin } = require('../utils/socValidator');
const { geocodeAddress } = require('../utils/geocoding');
const { calculateRoute, haversineKm } = require('../utils/routeCalculation');

const router = express.Router();

function priceModifier(car, now = new Date()) {
  const rules = [];
  let modifier = 1.0;
  const hour = now.getHours();
  if (Number(car.soc_level) < 30) {
    modifier *= 0.8;
    rules.push({ name: 'Скидка за низкий заряд', delta: -20 });
  }
  if (hour >= 22 || hour < 6) {
    modifier *= 1.15;
    rules.push({ name: 'Ночной тариф', delta: 15 });
  } else if ((hour >= 7 && hour < 9) || (hour >= 17 && hour < 19)) {
    modifier *= 1.1;
    rules.push({ name: 'Час пик', delta: 10 });
  }
  return { modifier, rules };
}

function decorateCar(car) {
  const plain = car.toJSON ? car.toJSON() : car;
  plain.estimated_range_km = Math.round(estimateRangeKm(plain) * 10) / 10;
  if (plain.status === 'charging') {
    plain.charge_time_remaining_min = chargeTimeRemainingMin(plain, 'standard');
  }
  return plain;
}

// GET /api/cars — публичный список доступных машин (только одобренные)
router.get('/', async (req, res, next) => {
  try {
    const { status, min_soc, tariff_id } = req.query;

    // Авто-перевод машин с soc_level < 15 в статус charging
    await Car.update(
      { status: 'charging' },
      { where: { status: 'available', soc_level: { [Op.lt]: 15 } } }
    );

    const where = { is_approved: true };
    if (status) where.status = status;
    if (min_soc !== undefined) where.soc_level = { [Op.gte]: Number(min_soc) };
    if (tariff_id) where.tariff_id = Number(tariff_id);

    // По умолчанию — только доступные с SoC >= 15
    if (!status && min_soc === undefined) {
      where.status = 'available';
      where.soc_level = { [Op.gte]: 15 };
    }

    const cars = await Car.findAll({
      where,
      include: [
        { model: Tariff, as: 'tariff' },
        { model: User, as: 'driver', attributes: ['id', 'full_name', 'is_on_shift'] },
      ],
    });
    res.json(cars.map(decorateCar));
  } catch (err) {
    next(err);
  }
});

// POST /api/cars/search-nearby — поиск ближайших машин по маршруту (для пассажира)
router.post('/search-nearby', async (req, res, next) => {
  try {
    const { pickup_address, destination_address } = req.body;
    if (!pickup_address || !destination_address) {
      return res.status(400).json({ error: 'Укажите адрес подачи и назначения' });
    }

    const [pickup, destination] = await Promise.all([
      geocodeAddress(pickup_address),
      geocodeAddress(destination_address),
    ]);
    if (!pickup) return res.status(400).json({ error: 'Не удалось определить адрес подачи' });
    if (!destination) return res.status(400).json({ error: 'Не удалось определить адрес назначения' });

    const route = await calculateRoute(pickup.lat, pickup.lon, destination.lat, destination.lon);

    // Все доступные одобренные машины с SoC >= 15
    const cars = await Car.findAll({
      where: { status: 'available', is_approved: true, soc_level: { [Op.gte]: 15 } },
      include: [
        { model: Tariff, as: 'tariff' },
        { model: User, as: 'driver', attributes: ['id', 'full_name', 'is_on_shift'] },
      ],
    });

    const result = cars
      .map((c) => {
        const plain = c.toJSON();
        const range = estimateRangeKm(plain);
        const distToPickup = haversineKm(
          Number(plain.lat),
          Number(plain.lon),
          pickup.lat,
          pickup.lon
        );
        // Достаточно заряда на маршрут с 20% запасом
        if (range < route.distance_km * 1.2) return null;
        // Цена с модификаторами
        const tariff = plain.tariff;
        if (!tariff) return null;
        const basePrice =
          Number(tariff.price_per_km) * route.distance_km +
          Number(tariff.price_per_min) * route.duration_min;
        const { modifier, rules } = priceModifier(plain);
        const final = Math.round(basePrice * modifier * 100) / 100;
        // ETA подачи: 35 км/ч в городе
        const etaMin = Math.max(1, Math.round((distToPickup / 35) * 60));
        return {
          car_id: plain.id,
          model: plain.model,
          license_plate: plain.license_plate,
          color: plain.color,
          driver_id: plain.driver_id,
          driver_name: plain.driver?.full_name || '—',
          soc_level: plain.soc_level,
          estimated_range_km: Math.round(range * 10) / 10,
          tariff: { id: tariff.id, name: tariff.name },
          lat: Number(plain.lat),
          lon: Number(plain.lon),
          distance_to_pickup_km: Math.round(distToPickup * 10) / 10,
          eta_min: etaMin,
          base_price: Math.round(basePrice * 100) / 100,
          estimated_price: final,
          price_rules: rules,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distance_to_pickup_km - b.distance_to_pickup_km);

    res.json({
      route_info: {
        distance_km: route.distance_km,
        duration_min: route.duration_min,
        pickup_coords: { lat: pickup.lat, lon: pickup.lon, address: pickup.display_name },
        destination_coords: {
          lat: destination.lat,
          lon: destination.lon,
          address: destination.display_name,
        },
        geometry: route.geometry,
      },
      cars: result,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/cars/:id — детали машины
router.get('/:id', async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id, {
      include: [
        { model: Tariff, as: 'tariff' },
        { model: User, as: 'driver', attributes: ['id', 'full_name', 'phone', 'is_on_shift'] },
      ],
    });
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    res.json(decorateCar(car));
  } catch (err) {
    next(err);
  }
});

// POST /api/cars — добавить (admin)
router.post('/', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.create({ ...req.body, is_approved: true });
    res.status(201).json(decorateCar(car));
  } catch (err) {
    next(err);
  }
});

// PUT /api/cars/:id — обновить (admin)
router.put('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    await car.update(req.body);
    res.json(decorateCar(car));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cars/:id — удалить (admin)
router.delete('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    await car.destroy();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
