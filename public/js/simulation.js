// simulation.js — имитация живого движения маркеров со статусом booked.
(function () {
  const SimState = {
    enabled: true,
    intervalId: null,
    bookedCars: new Map(), // carId -> {marker, lat, lon, soc}
  };

  function jitter() {
    return (Math.random() - 0.5) * 0.001; // +- 0.0005
  }

  function tick() {
    if (!SimState.enabled) return;
    SimState.bookedCars.forEach((rec) => {
      rec.lat += jitter();
      rec.lon += jitter();
      rec.soc = Math.max(5, rec.soc - (0.1 + Math.random() * 0.2));
      if (rec.marker) {
        rec.marker.setLatLng([rec.lat, rec.lon]);
        if (rec.popupRef) {
          rec.popupRef.setContent(rec.popupBuilder ? rec.popupBuilder(rec) : '');
        }
      }
    });
  }

  function start() {
    if (SimState.intervalId) return;
    SimState.intervalId = setInterval(tick, 5000);
  }

  function stop() {
    if (SimState.intervalId) clearInterval(SimState.intervalId);
    SimState.intervalId = null;
  }

  function register(carId, marker, lat, lon, soc, popupRef, popupBuilder) {
    SimState.bookedCars.set(carId, { marker, lat, lon, soc, popupRef, popupBuilder });
  }
  function unregister(carId) {
    SimState.bookedCars.delete(carId);
  }
  function clear() {
    SimState.bookedCars.clear();
  }

  window.Simulation = { start, stop, register, unregister, clear };
  document.addEventListener('DOMContentLoaded', start);
})();
