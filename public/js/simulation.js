/* EcoTaxi v2 — симуляция движения такси по реальному маршруту OSRM */
(function () {
  let timer = null;
  let marker = null;
  let polylineDriven = null;
  let polylineRemaining = null;

  function osrmRoute(fromLat, fromLon, toLat, toLon) {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=full&geometries=geojson`;
    return fetch(url)
      .then((r) => r.json())
      .then((d) => {
        if (!d.routes?.length) return null;
        return d.routes[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]);
      })
      .catch(() => null);
  }

  /**
   * Запускает симуляцию: машина едет от своей позиции по геометрии OSRM
   * через точку подачи (pickup) → точку назначения. Геометрия OSRM
   * передаётся снаружи. Шаг — 1 точка / 700ms.
   */
  async function startRide({ carLat, carLon, mainGeometry, map }) {
    stop();
    if (!map) return;
    // 1) подача — от машины до начала mainGeometry
    const start = mainGeometry[0];
    const pickupGeometry = await osrmRoute(carLat, carLon, start[0], start[1]);
    const fullPath = (pickupGeometry || [[carLat, carLon], start]).concat(mainGeometry.slice(1));

    marker = L.marker([carLat, carLon], {
      icon: L.divIcon({
        html: '<div style="font-size:24px">🚖</div>',
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
      zIndexOffset: 1000,
    }).addTo(map);

    polylineDriven = L.polyline([[carLat, carLon]], {
      color: '#43a047',
      weight: 5,
      opacity: 0.7,
    }).addTo(map);
    polylineRemaining = L.polyline(fullPath, {
      color: '#ffc107',
      weight: 5,
      opacity: 0.5,
      dashArray: '6,8',
    }).addTo(map);

    let i = 0;
    const stepMs = 700;
    timer = setInterval(() => {
      i += 1;
      if (i >= fullPath.length) {
        clearInterval(timer);
        timer = null;
        return;
      }
      const pt = fullPath[i];
      marker.setLatLng(pt);
      polylineDriven.addLatLng(pt);
      // remaining = path[i:]
      polylineRemaining.setLatLngs(fullPath.slice(i));
    }, stepMs);
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (marker) {
      marker.remove();
      marker = null;
    }
    if (polylineDriven) {
      polylineDriven.remove();
      polylineDriven = null;
    }
    if (polylineRemaining) {
      polylineRemaining.remove();
      polylineRemaining = null;
    }
  }

  window.EcoSim = { startRide, stop };
})();
