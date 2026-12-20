/* =========================================================================
   TOURLYTRANSFER — 4-STEP LUXURY BOOKING WIZARD (Vienna Day Trip Architecture)
   Synced with /payment/pricing.php, /payment/quote.php,
   /payment/create-checkout-session.php, and /payment/create-booking-request.php
   ========================================================================= */
(function () {
  "use strict";

  const ROOT = document.getElementById("vdt-booking-app");

  const WHATSAPP_NUM = "436766663733";
  const CHILD_SEAT_RATE = 10;
  const PROMO_CODES = { WELCOME10: 10 };
  const MIN_ADVANCE_MS = 12 * 60 * 60 * 1000; // Matches backend 12h advance rule

  const VEHICLES = [
    {
      id: "sedan_business",
      name: "Mercedes-Benz E-Class",
      tag: "Business Class",
      pax: 3,
      bags: 2,
      kmRate: 1.90,
      hourlyRate: 55,
      img: "assets/e_class.webp",
      _tier: 0
    },
    {
      id: "eqe",
      name: "Mercedes-Benz EQE",
      tag: "Electric Business",
      pax: 3,
      bags: 2,
      kmRate: 1.90,
      hourlyRate: 55,
      img: "assets/mercedes_eclass_executive.webp",
      _tier: 0
    },
    {
      id: "van_business",
      name: "Mercedes-Benz V-Class",
      tag: "Executive Van",
      pax: 7,
      bags: 7,
      kmRate: 2.03,
      hourlyRate: 65,
      img: "assets/v_class.webp",
      _tier: 1
    },
    {
      id: "sedan_first",
      name: "Mercedes-Benz S-Class",
      tag: "First Class VIP",
      pax: 3,
      bags: 2,
      kmRate: 2.70,
      hourlyRate: 85,
      img: "assets/s_class.webp",
      _tier: 2
    },
    {
      id: "eqs",
      name: "Mercedes-Benz EQS",
      tag: "Electric VIP",
      pax: 3,
      bags: 2,
      kmRate: 2.70,
      hourlyRate: 85,
      img: "assets/eqs.webp",
      _tier: 2
    },
    {
      id: "sprinter_vip",
      name: "Mercedes-Benz Sprinter",
      tag: "VIP Minibus",
      pax: 16,
      bags: 14,
      kmRate: null,
      hourlyRate: null,
      isCustomQuote: true,
      img: "assets/mercedes_minibus_group.webp",
      _tier: 3
    }
  ];

  const DAY_TRIPS = [
    {
      routeKey: "vienna_hallstatt",
      name: "Hallstatt Day Trip",
      destLabel: "Hallstatt, Austria",
      km: 290,
      min: 200,
      prices: { sedan_business: 595, eqe: 595, van_business: 637, sedan_first: 803, eqs: 803, sprinter_vip: null }
    },
    {
      routeKey: "vienna_salzburg",
      name: "Salzburg Day Trip",
      destLabel: "Salzburg, Austria",
      km: 300,
      min: 180,
      prices: { sedan_business: 595, eqe: 595, van_business: 637, sedan_first: 803, eqs: 803, sprinter_vip: null }
    },
    {
      routeKey: "vienna_wachau",
      name: "Wachau Valley Day Trip",
      destLabel: "Melk & Wachau Valley, Austria",
      km: 90,
      min: 65,
      prices: { sedan_business: 416, eqe: 416, van_business: 445, sedan_first: 562, eqs: 562, sprinter_vip: null }
    },
    {
      routeKey: "vienna_bratislava",
      name: "Bratislava Day Trip",
      destLabel: "Bratislava, Slovakia",
      km: 80,
      min: 60,
      prices: { sedan_business: 208, eqe: 208, van_business: 223, sedan_first: 281, eqs: 281, sprinter_vip: null }
    },
    {
      routeKey: "vienna_budapest",
      name: "Budapest Day Trip",
      destLabel: "Budapest, Hungary",
      km: 245,
      min: 150,
      prices: { sedan_business: 495, eqe: 495, van_business: 530, sedan_first: 668, eqs: 668, sprinter_vip: null }
    },
    {
      routeKey: "vienna_prague",
      name: "Prague Day Trip",
      destLabel: "Prague, Czechia",
      km: 330,
      min: 210,
      prices: { sedan_business: 513, eqe: 513, van_business: 549, sedan_first: 693, eqs: 693, sprinter_vip: null }
    },
    {
      routeKey: "vienna_sightseeing",
      name: "Vienna Sightseeing Tour",
      destLabel: "Vienna City Landmarks",
      km: 25,
      min: 60,
      prices: { sedan_business: 208, eqe: 208, van_business: 223, sedan_first: 281, eqs: 281, sprinter_vip: null }
    }
  ];

  const KNOWN_ROAD_ROUTES = {
    salzburg: { km: 300, min: 180, lat: 47.8095, lon: 13.0550 },
    hallstatt: { km: 290, min: 200, lat: 47.5622, lon: 13.6493 },
    budapest: { km: 245, min: 150, lat: 47.4979, lon: 19.0402 },
    prague: { km: 330, min: 210, lat: 50.0755, lon: 14.4378 },
    praha: { km: 330, min: 210, lat: 50.0755, lon: 14.4378 },
    bratislava: { km: 80, min: 60, lat: 48.1486, lon: 17.1077 },
    graz: { km: 200, min: 130, lat: 47.0707, lon: 15.4395 },
    wachau: { km: 90, min: 65, lat: 48.3962, lon: 15.5204 },
    melk: { km: 90, min: 65, lat: 48.2274, lon: 15.3324 },
    linz: { km: 185, min: 115, lat: 48.3069, lon: 14.2858 },
    munich: { km: 435, min: 270, lat: 48.1351, lon: 11.5820 },
    "münchen": { km: 435, min: 270, lat: 48.1351, lon: 11.5820 },
    innsbruck: { km: 480, min: 295, lat: 47.2692, lon: 11.4041 },
    "zell am see": { km: 395, min: 255, lat: 47.3235, lon: 12.7969 },
    kitzbuhel: { km: 380, min: 255, lat: 47.4492, lon: 12.3919 },
    "kitzbühel": { km: 380, min: 255, lat: 47.4492, lon: 12.3919 },
    semmering: { km: 100, min: 75, lat: 47.6383, lon: 15.8300 },
    mariazell: { km: 135, min: 110, lat: 47.7736, lon: 15.3186 },
    mauthausen: { km: 165, min: 115, lat: 48.2411, lon: 14.5161 },
    sonnentherme: { km: 105, min: 80, lat: 47.5003, lon: 16.5978 },
    "cesky krumlov": { km: 205, min: 150, lat: 48.8127, lon: 14.3175 },
    krumlov: { km: 205, min: 150, lat: 48.8127, lon: 14.3175 },
    brno: { km: 140, min: 95, lat: 49.1951, lon: 16.6068 },
    venice: { km: 610, min: 390, lat: 45.4408, lon: 12.3155 }
  };

  const POPULAR_LOCATIONS = [
    "Vienna International Airport (VIE), Schwechat",
    "Vienna City Center (Innere Stadt / Stephansplatz)",
    "Hotel Sacher Vienna, Philharmoniker Str. 4",
    "Hotel Bristol, Kärntner Ring 1, Vienna",
    "Hotel Imperial, Kärntner Ring 16, Vienna",
    "The Ritz-Carlton, Schubertring 5-7, Vienna",
    "Palais Coburg, Coburgbastei 4, Vienna",
    "Vienna Central Station (Wien Hauptbahnhof)",
    "Vienna West Station (Westbahnhof)",
    "Schönbrunn Palace, Schloßstraße 47, Vienna",
    "Parndorf Designer Outlet, Austria",
    "Baden bei Wien, Austria",
    "Bratislava, Slovakia",
    "Budapest, Hungary",
    "Salzburg, Austria",
    "Hallstatt, Austria",
    "Prague, Czech Republic",
    "Graz, Austria",
    "Innsbruck, Austria",
    "Linz, Austria",
    "Munich, Germany"
  ];
  function isPopularLocation(value) {
    const normalized = (value || "").trim().toLowerCase();
    return POPULAR_LOCATIONS.some((location) => location.toLowerCase() === normalized);
  }

  function canonicalPopularLocation(value) {
    const normalized = (value || "").trim().toLowerCase();
    return POPULAR_LOCATIONS.find((location) => location.toLowerCase() === normalized) || "";
  }

  function requiresManualQuote() {
    return needsManualQuoteForRoute();
  }

  function needsManualQuoteForRoute() {
    if (state.mode === "transfer") return false;
    if (state.customPickup || state.customDropoff) return true;
    if (state.mode === "daytrip") {
      return Boolean(state.pu && (!isViennaCity(state.pu) || isAirport(state.pu)));
    }
    if (state.mode === "hourly") {
      return Boolean(state.pu && (!isViennaCity(state.pu) || isAirport(state.pu)));
    }
    return false;
  }

  // ---------------- Location Helpers ----------------
  function isAirport(loc) {
    const s = (loc || "").toLowerCase();
    return /\b(vie|airport|flughafen|schwechat)\b/i.test(s);
  }

  function isViennaCity(loc) {
    const s = (loc || "").toLowerCase();
    if (isAirport(s)) return false;
    if (/\b1[0-2]\d{2}\b/.test(s)) return true; // 1010..1230
    return /(vienna|wien|innere stadt|stephansplatz|ringstrasse|schönbrunn|schoenbrunn|prater|naschmarkt|meidling|floridsdorf|donaustadt|simmering|favoriten|hernals|währing|döbling|brigittenau|leopoldstadt|wieden|margareten|mariahilf|neubau|josefstadt|alsergrund|hietzing|penzing|ottakring|liesing|landstrasse)/i.test(s);
  }

  function internationalSurcharge(pickup, dropoff) {
    const combined = `${pickup || ""} ${dropoff || ""}`.toLowerCase();
    if (/(hungary|ungarn|budapest|győr|gyor|sopron|balaton|debrecen|szeged|pecs)/i.test(combined)) {
      return { amount: 80, name: "Hungary Cross-Border Surcharge" };
    }
    if (/(bratislava|slovakia|slowakei|prague|prag|praha|czech|tschech|brno|krumlov|germany|deutschland|munich|münchen|passau|slovenia|ljubljana|italy|venice|venezia|trieste|switzerland)/i.test(combined)) {
      return { amount: 15, name: "Central Europe Cross-Border Fee" };
    }
    return { amount: 0, name: "" };
  }

  function estimateRouteDistance(pu, dr, mode, tourIdx) {
    if (mode === "hourly") return { km: 0, min: 0 };
    if (mode === "daytrip") {
      const trip = DAY_TRIPS[tourIdx] || DAY_TRIPS[0];
      return { km: trip.km, min: trip.min };
    }
    const tx = `${pu || ""} ${dr || ""}`.toLowerCase();
    for (const [key, info] of Object.entries(KNOWN_ROAD_ROUTES)) {
      if (tx.includes(key)) return { km: info.km, min: info.min };
    }
    if (isAirport(pu) || isAirport(dr)) return { km: 22, min: 25 };
    if (pu.trim() && dr.trim()) return { km: 15, min: 25 };
    return { km: 22, min: 25 };
  }

  // ---------------- State ----------------
  const pad2 = (n) => String(n).padStart(2, "0");
  function toDateStr(dt) {
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }
  function defaultDateTime12h() {
    const dt = new Date(Date.now() + MIN_ADVANCE_MS + 15 * 60 * 1000);
    const rem = dt.getMinutes() % 15;
    if (rem !== 0) dt.setMinutes(dt.getMinutes() + (15 - rem), 0, 0);
    else dt.setSeconds(0, 0);
    return {
      date: toDateStr(dt),
      time: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`
    };
  }

  const defDT = defaultDateTime12h();
  const state = {
    step: 1,
    mode: "transfer", // 'transfer' | 'hourly' | 'daytrip'
    carId: "sedan_business",
    d: defDT.date,
    t: defDT.time,
    pu: "",
    dr: "",
    customPickup: false,
    customDropoff: false,
    ty: "oneway", // 'oneway' | 'return'
    hr: 3,
    tr: 0,
    ex: 0,
    km: 22,
    min: 25,
    fn: "",
    ln: "",
    em: "",
    ph: "",
    px: 1,
    bg: 1,
    cs: 0,
    fl: "",
    wt: "Still Water",
    nt: "",
    promo: "",
    disc: null, // { c: 'WELCOME10', p: 10 }
    paymentMethod: "online", // 'online' | 'later'
    a1: false,
    a2: false,
    isSubmitting: false,
    doneResult: null,
    serverQuote: null,
    quoteLoading: false,
    quoteUnavailable: false,
    routeCoords: null // { origin, dest, coords }
  };

  // ---------------- Elements ----------------
  if (ROOT) {
  const $ = (id) => document.getElementById(id);
  const elSteps = document.querySelectorAll("#vdt-steps .step");
  const elPanels = document.querySelectorAll("#bk .panel");
  const elModeTabs = document.querySelectorAll("#vdt-mode-tabs .tab");

  const elDate = $("vdt-d");
  const elTime = $("vdt-t");
  const elPu = $("vdt-pu");
  const elDr = $("vdt-dr");
  const elPuHelp = $("vdt-f-pu-help");
  const elTy = $("vdt-ty");
  const elHr = $("vdt-hr");
  const elTr = $("vdt-tr");
  const elEx = $("vdt-ex");
  const elRowDr = $("vdt-rd");
  const elRowTy = $("vdt-rt");
  const elRowHr = $("vdt-rh");
  const elRowTr = $("vdt-rtr");

  const elKm = $("vdt-km");
  const elMn = $("vdt-mn");
  const elRouteLabel = $("vdt-route-lbl");
  const elCarsList = $("vdt-cars");
  const elRouteBanner = $("vdt-route-banner");

  const elFn = $("vdt-fn");
  const elLn = $("vdt-ln");
  const elEm = $("vdt-em");
  const elPh = $("vdt-ph");
  const elPx = $("vdt-px");
  const elBg = $("vdt-bg");
  const elCs = $("vdt-cs");
  const elFl = $("vdt-fl");
  const elWt = $("vdt-wt");
  const elNt = $("vdt-nt");

  const elAlert = $("vdt-al");
  const elPromoInput = $("vdt-cd");
  const elPromoBtn = $("vdt-ap");
  const elPromoMsg = $("vdt-dm");
  const elA1 = $("vdt-a1");
  const elA2 = $("vdt-a2");
  const elSendBtn = $("vdt-send");
  const elDone = $("vdt-done");

  // ---------------- Maps (Leaflet + OSRM) ----------------
  let map1 = null, map1Layer = null;
  let map2 = null, map2Layer = null;

  function ensureMap1() {
    const el = $("vdt-map");
    if (!el || !window.L) return null;
    if (!map1) {
      map1 = L.map(el, { zoomControl: true, attributionControl: true }).setView([48.2082, 16.3738], 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap"
      }).addTo(map1);
      map1Layer = L.layerGroup().addTo(map1);
    }
    return map1;
  }

  function ensureMap2() {
    const el = $("vdt-map2-canvas");
    if (!el || !window.L) return null;
    if (!map2) {
      map2 = L.map(el, { zoomControl: true, attributionControl: false }).setView([48.2082, 16.3738], 10);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18
      }).addTo(map2);
      map2Layer = L.layerGroup().addTo(map2);
    }
    return map2;
  }

  const geocodeCache = {};
  async function geocodePlace(query, isCustomAddress = false) {
    const q = (query || "").trim();
    if (!q) return null;
    const key = q.toLowerCase();
    const cacheKey = `${isCustomAddress ? "custom" : "preset"}:${key}`;
    if (geocodeCache[cacheKey]) return geocodeCache[cacheKey];

    if (!isCustomAddress) {
      if (isAirport(key)) {
        const res = { lat: 48.1103, lon: 16.5697 };
        geocodeCache[cacheKey] = res;
        return res;
      }
      for (const [k, info] of Object.entries(KNOWN_ROAD_ROUTES)) {
        if (key === k || key === `${k}, austria` || key === `${k}, germany` || key === `${k}, hungary` || key === `${k}, slovakia` || key === `${k}, czech republic`) {
          const res = { lat: info.lat, lon: info.lon };
          geocodeCache[cacheKey] = res;
          return res;
        }
      }
      if (isViennaCity(key) && (key.includes("center") || key.includes("centre") || key.includes("stephansplatz") || key === "vienna" || key === "wien")) {
        const res = { lat: 48.2082, lon: 16.3738 };
        geocodeCache[cacheKey] = res;
        return res;
      }
    }

    try {
      const parts = q.split(",");
      const searchBase = parts.length > 1 && !/\d/.test(parts[0]) && /\d/.test(parts[1])
        ? parts.slice(1).join(",").trim()
        : q;
      const searchQ = /austria|vienna|wien|budapest|prague|bratislava|munich|germany|hungary|czech|slovakia|italy|italia|venice|switzerland|schweiz|croatia|hrvatska|slovenia/i.test(searchBase) ? searchBase : `${searchBase}, Austria`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=at,de,hu,cz,sk,it,si,ch,hr&q=${encodeURIComponent(searchQ)}`;
      const resp = await fetch(url);
      if (resp.ok) {
        const arr = await resp.json();
        if (arr && arr[0]) {
          const res = { lat: parseFloat(arr[0].lat), lon: parseFloat(arr[0].lon) };
          geocodeCache[cacheKey] = res;
          return res;
        }
      }
    } catch (_) {}
    return null;
  }

  function getSelectedLocationCoordinates(inputEl, value) {
    if (inputEl.dataset.selectedLabel !== value) return null;
    const lat = Number(inputEl.dataset.selectedLat);
    const lon = Number(inputEl.dataset.selectedLon);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  }

  function setSelectedLocationCoordinates(inputEl, coordinates, label) {
    delete inputEl.dataset.selectedLabel;
    delete inputEl.dataset.selectedLat;
    delete inputEl.dataset.selectedLon;
    if (!coordinates || !Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lon)) return;
    inputEl.dataset.selectedLabel = label;
    inputEl.dataset.selectedLat = String(coordinates.lat);
    inputEl.dataset.selectedLon = String(coordinates.lon);
  }

  function renderMap1Fallback(show, text) {
    const fb = $("vdt-map-fallback");
    const tx = $("vdt-map-fallback-route");
    const cv = $("vdt-map");
    if (fb) fb.style.display = show ? "block" : "none";
    if (cv) cv.style.display = show ? "none" : "block";
    if (tx && text) tx.textContent = text;
  }

  function renderMap2Fallback(show, text) {
    const fb = $("vdt-map2-fallback");
    const tx = $("vdt-map2-fallback-route");
    const cv = $("vdt-map2-canvas");
    if (fb) fb.style.display = show ? "block" : "none";
    if (cv) cv.style.display = show ? "none" : "block";
    if (tx && text) tx.textContent = text;
  }

  function drawRouteOnMaps(origin, dest, latLngs) {
    const m1 = ensureMap1();
    if (m1 && map1Layer) {
      renderMap1Fallback(false);
      map1Layer.clearLayers();
      const line = L.polyline(latLngs, { color: "#c9a04f", weight: 5, opacity: 0.95 }).addTo(map1Layer);
      L.marker([origin.lat, origin.lon]).addTo(map1Layer);
      L.marker([dest.lat, dest.lon]).addTo(map1Layer);
      setTimeout(() => {
        m1.invalidateSize();
        m1.fitBounds(line.getBounds(), { padding: [26, 26] });
      }, 60);
    }
    if (state.step === 4) {
      const m2 = ensureMap2();
      if (m2 && map2Layer) {
        renderMap2Fallback(false);
        map2Layer.clearLayers();
        const line2 = L.polyline(latLngs, { color: "#c9a04f", weight: 4, opacity: 0.95 }).addTo(map2Layer);
        L.marker([origin.lat, origin.lon]).addTo(map2Layer);
        L.marker([dest.lat, dest.lon]).addTo(map2Layer);
        setTimeout(() => {
          m2.invalidateSize();
          m2.fitBounds(line2.getBounds(), { padding: [20, 20] });
        }, 60);
      }
    }
  }

  let routeReqSeq = 0;
  let quoteReqSeq = 0;
  let routeUpdateTimer = null;
  function scheduleRouteAndMapUpdate() {
    window.clearTimeout(routeUpdateTimer);
    routeUpdateTimer = window.setTimeout(() => {
      routeUpdateTimer = null;
      updateRouteAndMap();
    }, 500);
  }

  async function updateRouteAndMap() {
    window.clearTimeout(routeUpdateTimer);
    routeUpdateTimer = null;
    const seq = ++routeReqSeq;

    if (requiresManualQuote()) {
      state.km = 0;
      state.min = 0;
      state.routeCoords = null;
      state.serverQuote = null;
      renderStats();
      const preview = "This service needs a custom quote";
      renderMap1Fallback(true, preview);
      renderMap2Fallback(true, preview);
      return;
    }

    if (state.mode === "hourly") {
      state.km = 0;
      state.min = (Number(state.hr) || 3) * 60;
      state.routeCoords = null;
      renderStats();
      renderMap1Fallback(true, `${state.pu.trim() || "Vienna"} → ${state.hr} Hours As Directed`);
      renderMap2Fallback(true, `${state.pu.trim() || "Vienna"} → ${state.hr} Hours As Directed`);
      return;
    }

    let originText = state.pu.trim();
    let destText = state.dr.trim();
    if (state.mode === "daytrip") {
      const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];
      if (!originText) originText = "Vienna City Center, Austria";
      destText = trip.destLabel;
    }

    const isCustomTransfer = state.mode === "transfer" && (state.customPickup || state.customDropoff);
    const est = estimateRouteDistance(originText, destText, state.mode, state.tr);
    state.km = isCustomTransfer ? 0 : est.km;
    state.min = isCustomTransfer ? 0 : est.min;
    renderStats();

    if (!originText || !destText || originText.toLowerCase() === destText.toLowerCase()) {
      const preview = state.mode === "daytrip"
        ? `${originText || "Vienna"} → ${(DAY_TRIPS[state.tr] || DAY_TRIPS[0]).name}`
        : (originText || "Vienna City Center / Airport");
      renderMap1Fallback(true, preview);
      renderMap2Fallback(true, preview);
      state.routeCoords = null;
      return;
    }

    renderMap1Fallback(true, `${originText} → ${destText}`);

    const pickupCoordinates = getSelectedLocationCoordinates(elPu, originText);
    const dropoffCoordinates = getSelectedLocationCoordinates(elDr, destText);
    const [orig, dest] = await Promise.all([
      pickupCoordinates || geocodePlace(originText, state.customPickup),
      dropoffCoordinates || geocodePlace(destText, state.customDropoff)
    ]);
    if (seq !== routeReqSeq) return;
    if (!orig || !dest) {
      state.routeCoords = null;
      if (isCustomTransfer) {
        renderMap1Fallback(true, "Could not locate one of these addresses. Check the full address, city and country.");
        renderMap2Fallback(true, "Could not locate one of these addresses. Check the full address, city and country.");
      }
      return;
    }

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${orig.lon},${orig.lat};${dest.lon},${dest.lat}?overview=full&geometries=geojson`;
      const resp = await fetch(url);
      if (seq !== routeReqSeq) return;
      if (resp.ok) {
        const data = await resp.json();
        const route = data?.routes?.[0];
        if (route && route.distance > 0) {
          const latLngs = route.geometry.coordinates.map((c) => [c[1], c[0]]);
          state.routeCoords = { origin: orig, dest: dest, latLngs };
          const txLow = `${originText} ${destText}`.toLowerCase();
          const isCatalog =
            !isCustomTransfer &&
            (state.mode === "daytrip" ||
              Object.keys(KNOWN_ROAD_ROUTES).some((k) => txLow.includes(k)) ||
              isAirport(originText) ||
              isAirport(destText) ||
              (isViennaCity(originText) && isViennaCity(destText)));
          if (!isCatalog && !(state.mode === "transfer" && Number(state.serverQuote?.distance) > 0)) {
            state.km = Math.max(1, Math.round(route.distance / 1000));
            state.min = Math.max(1, Math.round(route.duration / 60));
            renderStats();
          }
          drawRouteOnMaps(orig, dest, latLngs);
          return;
        }
      }
    } catch (_) {}

    state.routeCoords = null;
    if (isCustomTransfer) {
      state.km = 0;
      state.min = 0;
      renderStats();
      renderMap1Fallback(true, "Could not calculate a driving route. Check the addresses and try again.");
      renderMap2Fallback(true, "Could not calculate a driving route. Check the addresses and try again.");
      return;
    }

    // Keep the visual fallback for preset routes; it is never used as a payable fare.
    const fallbackLine = [[orig.lat, orig.lon], [dest.lat, dest.lon]];
    state.routeCoords = { origin: orig, dest: dest, latLngs: fallbackLine };
    drawRouteOnMaps(orig, dest, fallbackLine);
  }

  // ---------------- Pricing Engine (Client + Authoritative PHP Sync) ----------------
  function getVehicleById(id) {
    return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
  }

  function calculateVehiclePrice(vehicle, opts = {}) {
    const includeExtras = !!opts.includeExtras;
    const csCount = includeExtras ? Math.max(0, Number(state.cs) || 0) : 0;
    const promoCode = includeExtras && state.disc ? state.disc.c : "";
    const extraMins = Number(state.ex) || 0;

    if (state.quoteLoading || state.quoteUnavailable || (!state.serverQuote && !requiresManualQuote())) {
      return {
        isCustomQuote: false,
        isUnavailable: true,
        basePrice: 0,
        extraTimeTotal: 0,
        intlSurcharge: 0,
        intlIncluded: false,
        intlName: "",
        childSeatCharge: 0,
        discountAmount: 0,
        total: 0,
        subLabel: state.quoteLoading || !state.quoteUnavailable
          ? "Verifying route and fare"
          : "Route could not be verified"
      };
    }

    if (requiresManualQuote()) {
      return {
        isCustomQuote: true,
        basePrice: 0,
        extraTimeTotal: 0,
        intlSurcharge: 0,
        intlIncluded: false,
        intlName: "",
        childSeatCharge: 0,
        discountAmount: 0,
        total: 0,
        subLabel: "Custom quote required"
      };
    }

    const serverBd = state.serverQuote?.breakdowns?.[vehicle.id];

    let basePrice = 0;
    let isCustomQuote = Boolean(vehicle.isCustomQuote || vehicle.kmRate === null);
    let isFixed = false;
    let intlSurcharge = 0;
    let intlName = "";
    let intlIncluded = false;
    let subLabel = "";

    if (isCustomQuote) {
      subLabel = "Bespoke group quotation";
    } else if (!serverBd || typeof serverBd.basePrice !== "number") {
      return {
        isCustomQuote: false,
        isUnavailable: true,
        basePrice: 0,
        extraTimeTotal: 0,
        intlSurcharge: 0,
        intlIncluded: false,
        intlName: "",
        childSeatCharge: 0,
        discountAmount: 0,
        total: 0,
        subLabel: "Route fare could not be verified"
      };
    } else {
      basePrice = serverBd.basePrice;
      isFixed = state.mode !== "transfer" || Boolean(state.serverQuote.isLocal);
      intlSurcharge = Number(serverBd.extraSurcharge) || 0;
      intlName = serverBd.surcharge?.name || "";
      if (state.mode === "hourly") {
        const hours = Math.max(2, Math.min(12, Number(state.hr) || 3));
        subLabel = `Hourly rate · ${(basePrice / hours).toFixed(2)} /hr · ${hours}h`;
      } else if (state.mode === "daytrip") {
        subLabel = intlSurcharge > 0 ? `Fixed price + ${intlSurcharge} border fee` : "Fixed price · all-inclusive";
      } else {
        subLabel = isFixed
          ? (state.ty === "return" ? "Return trip · fixed price" : "Fixed price · all-inclusive")
          : `${vehicle.kmRate.toFixed(2)}/km · ${Math.round(state.km)} km`;
      }
    }
    if (isCustomQuote) {
      return {
        isCustomQuote: true,
        basePrice: 0,
        extraTimeTotal: 0,
        intlSurcharge: 0,
        intlIncluded: false,
        intlName: "",
        childSeatCharge: 0,
        discountAmount: 0,
        total: 0,
        subLabel
      };
    }

    const extraTimeTotal = extraMins > 0 && vehicle.hourlyRate > 0 ? Math.round(((extraMins / 60) * vehicle.hourlyRate) * 100) / 100 : 0;
    const childSeatCharge = csCount * CHILD_SEAT_RATE;
    const vehicleSubtotal = Math.round((basePrice + extraTimeTotal) * 100) / 100;
    const subtotal = Math.round((vehicleSubtotal + intlSurcharge + childSeatCharge) * 100) / 100;
    const discPct = PROMO_CODES[promoCode.toUpperCase()] || 0;
    const discountAmount = discPct > 0 ? Math.round(vehicleSubtotal * (discPct / 100) * 100) / 100 : 0;
    const total = Math.max(35, Math.round((subtotal - discountAmount) * 100) / 100);

    return {
      isCustomQuote: false,
      basePrice,
      extraTimeTotal,
      intlSurcharge,
      intlIncluded,
      intlName,
      childSeatCharge,
      discountAmount,
      total,
      isFixed,
      subLabel
    };
  }

  async function fetchServerQuote() {
    const seq = ++quoteReqSeq;
    const tab = state.mode === "hourly" ? "hourly" : (state.mode === "daytrip" ? "intercity" : "airport");
    const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];
    state.serverQuote = null;
    state.quoteLoading = true;
    state.quoteUnavailable = false;
    renderStep2Cars();

    if (needsManualQuoteForRoute()) {
      state.quoteLoading = false;
      state.quoteUnavailable = false;
      renderStep2Cars();
      return;
    }

    if (tab === "airport" && (!state.pu.trim() || !state.dr.trim())) {
      state.quoteLoading = false;
      state.quoteUnavailable = true;
      renderStep2Cars();
      return;
    }

    try {
      const resp = await fetch("/payment/quote.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab,
          pickup: state.pu.trim() || "Vienna",
          dropoff: state.dr.trim() || trip.destLabel,
          route: tab === "intercity" ? trip.routeKey : "",
          hours: state.hr,
          tripType: state.ty,
          extraMinutes: state.ex,
          babySeat: state.cs > 0,
          childSeatCount: Math.max(1, state.cs),
          promoCode: state.disc ? state.disc.c : ""
        })
      });
      const data = await resp.json();
      if (seq !== quoteReqSeq) return;
      if (!resp.ok) {
        state.quoteLoading = false;
        state.quoteUnavailable = true;
      } else if (
        data &&
        data.prices &&
        data.breakdowns &&
        (tab !== "airport" ||
          (Number(data.distance) > 0 && typeof data.breakdowns[VEHICLES[0].id]?.basePrice === "number"))
      ) {
        state.quoteLoading = false;
        state.serverQuote = data;
        if (state.mode === "transfer") clearAlert();
        if (state.mode === "transfer") {
          state.km = data.distance;
          if (data.duration > 0) state.min = data.duration;
          renderStats();
        }
      } else {
        state.quoteLoading = false;
        state.quoteUnavailable = true;
      }
    } catch (_) {
      if (seq !== quoteReqSeq) return;
      state.quoteLoading = false;
      state.quoteUnavailable = true;
    }

    if (seq === quoteReqSeq) {
      renderStep2Cars();
      if (state.step === 4) renderStep4Summary();
    }
  }

  // ---------------- Formatters ----------------
  const eur = (n) => `€${Math.round(n)}`;
  const money = (n) => `€${Number(n).toFixed(2)}`;

  // ---------------- Render Functions ----------------
  function renderStats() {
    if (elRouteLabel) {
      elRouteLabel.textContent = state.mode === "transfer" && state.ty === "return" ? "Outbound route" : "One-way route";
    }
    if (elKm) elKm.textContent = state.km > 0 ? `${Math.round(state.km)} km` : "—";
    if (elMn) {
      elMn.textContent = state.min > 0 ? `${Math.floor(state.min / 60)}h ${Math.round(state.min % 60)}m` : "—";
    }
  }

  function renderModeUI() {
    elModeTabs.forEach((btn) => {
      btn.setAttribute("aria-selected", btn.dataset.m === state.mode ? "true" : "false");
    });
    if (elPuHelp) {
      elPuHelp.textContent = state.mode === "transfer"
        ? "Choose a suggestion or type a full address; custom transfer routes are map-verified before pricing."
        : "Choose a suggested Vienna pickup; custom pickup addresses may need a quote.";
    }
    if (elRowDr) elRowDr.style.display = state.mode === "transfer" ? "block" : "none";
    if (elRowTy) elRowTy.style.display = state.mode === "transfer" ? "block" : "none";
    const elSwapRow = $("vdt-swap-row");
    if (elSwapRow) elSwapRow.style.display = state.mode === "transfer" ? "flex" : "none";
    if (elRowHr) elRowHr.style.display = state.mode === "hourly" ? "block" : "none";
    if (elRowTr) elRowTr.style.display = state.mode === "daytrip" ? "block" : "none";
  }

  function renderStep2Cars() {
    if (!elCarsList) return;

    if (elRouteBanner) {
      if (state.quoteLoading) {
        elRouteBanner.style.display = "flex";
        elRouteBanner.innerHTML = `<span style="color:#c9a04f;font-size:18px;">&#128270;</span><span>Verifying the route and fare with our booking server…</span>`;
      } else if (state.quoteUnavailable) {
        elRouteBanner.style.display = "flex";
        elRouteBanner.innerHTML = `<span style="color:#b42318;font-size:18px;">&#9888;</span><span><strong>Instant fare unavailable</strong> — we could not verify the route and price. You can still continue and send an enquiry for our team to confirm the fare; no payment will be taken.</span>`;
      } else if (requiresManualQuote()) {
        elRouteBanner.style.display = "flex";
        elRouteBanner.innerHTML = `<span style="color:#c9a04f;font-size:18px;">&#128172;</span><span><strong>Custom quote required</strong> — we’ll review this route and confirm the fare before any payment.</span>`;
      } else if (state.mode === "transfer" && state.km > 0) {
        const isFixedRoute = state.serverQuote
          ? Boolean(state.serverQuote.isLocal)
          : (!state.customPickup && !state.customDropoff && (
              (isAirport(state.pu) && isViennaCity(state.dr)) ||
              (isViennaCity(state.pu) && isAirport(state.dr)) ||
              (isViennaCity(state.pu) && isViennaCity(state.dr))
            ));
        elRouteBanner.style.display = "flex";
        elRouteBanner.innerHTML = `<span style="color:#c9a04f;font-size:18px;">&#128205;</span><span>${
          state.ty === "return" ? `Outbound route: ${Math.round(state.km)} km` : `Route distance: ${Math.round(state.km)} km`
        } — ${
          isFixedRoute
            ? `<strong style="color:#1c1a17;">Fixed price · all-inclusive</strong>`
            : "Price varies by vehicle and distance"
        }</span>`;
      } else if (state.mode === "daytrip") {
        const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];
        elRouteBanner.style.display = "flex";
        elRouteBanner.innerHTML = `<span style="color:#c9a04f;font-size:18px;">&#128205;</span><span><strong>${trip.name}</strong> (${trip.km} km each way) — Fixed all-inclusive round-trip excursion</span>`;
      } else if (state.mode === "hourly") {
        elRouteBanner.style.display = "flex";
        elRouteBanner.innerHTML = `<span style="color:#c9a04f;font-size:18px;">&#128337;</span><span><strong>Hourly Chauffeur Service</strong> — ${state.hr} hours as directed in Vienna</span>`;
      } else {
        elRouteBanner.style.display = "none";
      }
    }

    elCarsList.innerHTML = VEHICLES.map((v) => {
      const calc = calculateVehiclePrice(v, { includeExtras: false });
      const isSelected = state.carId === v.id;
      const priceStr = calc.isUnavailable ? "Unavailable" : (calc.isCustomQuote ? "Request Quote" : money(calc.total));
      return `
        <div class="car" role="button" tabindex="0" data-id="${v.id}" aria-pressed="${isSelected ? "true" : "false"}">
          <img src="${v.img}" alt="${v.name}" loading="lazy" width="170" height="100">
          <div>
            <h3>${v.name}</h3>
            <p>${v.tag} &middot; up to ${v.pax} passengers &middot; ${v.bags} bags</p>
          </div>
          <div class="price">
            ${priceStr}
            <small>${calc.subLabel}</small>
          </div>
        </div>
      `;
    }).join("");

    elCarsList.querySelectorAll(".car").forEach((card) => {
      const pick = () => {
        state.carId = card.dataset.id;
        renderStep2Cars();
      };
      card.addEventListener("click", pick);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick();
        }
      });
    });
  }

  function renderStep4Summary() {
    const vehicle = getVehicleById(state.carId);
    const calc = calculateVehiclePrice(vehicle, { includeExtras: true });

    // Contact card
    $("vdt-sum-fn").textContent = state.fn || "-";
    $("vdt-sum-ln").textContent = state.ln || "-";
    $("vdt-sum-em").textContent = state.em || "-";
    $("vdt-sum-ph").textContent = state.ph || "-";
    $("vdt-sum-wt").textContent = state.wt || "Still Water";
    $("vdt-sum-pxbg").textContent = `${state.px} pax / ${state.bg} bags / ${state.cs} child seat(s)`;

    // Ride details card
    const serviceNames = { transfer: "Transfer", hourly: "Hourly Chauffeur", daytrip: "Day Trip" };
    $("vdt-sum-svc").textContent = serviceNames[state.mode];
    $("vdt-sum-pu").textContent = state.pu || (state.mode === "daytrip" ? "Vienna" : "-");
    $("vdt-sum-dt").textContent = `${state.d}, ${state.t}`;

    const rTy = $("vdt-sum-r-ty");
    const rDr = $("vdt-sum-r-dr");
    const rHr = $("vdt-sum-r-hr");
    const rTr = $("vdt-sum-r-tr");
    const rKm = $("vdt-sum-r-km");

    if (state.mode === "transfer") {
      rTy.style.display = "block";
      rDr.style.display = "block";
      rKm.style.display = "grid";
      rHr.style.display = "none";
      rTr.style.display = "none";
      $("vdt-sum-ty").textContent = state.ty === "return" ? "Return" : "One way";
      $("vdt-sum-dr").textContent = state.dr || "-";
      $("vdt-sum-km-lbl").textContent = state.ty === "return" ? "Outbound route distance" : "One-way route distance";
      $("vdt-sum-km").textContent = requiresManualQuote() ? "To be confirmed" : `${Math.round(state.km)} km`;
      $("vdt-sum-mn").textContent = requiresManualQuote()
        ? "To be confirmed"
        : `${Math.floor(state.min / 60)}h ${Math.round(state.min % 60)}m`;
    } else if (state.mode === "hourly") {
      rTy.style.display = "none";
      rDr.style.display = "none";
      rKm.style.display = "none";
      rHr.style.display = "block";
      rTr.style.display = "none";
      $("vdt-sum-hr").textContent = `${state.hr} hours`;
    } else {
      const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];
      rTy.style.display = "none";
      rDr.style.display = "none";
      rKm.style.display = "none";
      rHr.style.display = "none";
      rTr.style.display = "block";
      $("vdt-sum-tr").textContent = trip.name;
    }

    // Vehicle image & info
    const simg = $("vdt-simg");
    if (simg) {
      simg.src = vehicle.img;
      simg.alt = vehicle.name;
    }
    $("vdt-sum-veh").textContent = `${vehicle.name} (${vehicle.tag})`;

    // Payment method availability (Custom quote disables online Stripe)
    const needsFareEnquiry = calc.isCustomQuote || calc.isUnavailable;
    const pmOnline = document.querySelector('input[name="vdt-pm"][value="online"]');
    const pmLater = document.querySelector('input[name="vdt-pm"][value="later"]');
    if (needsFareEnquiry) {
      state.paymentMethod = "later";
      if (pmOnline) {
        pmOnline.checked = false;
        pmOnline.disabled = true;
      }
      if (pmLater) pmLater.checked = true;
    } else {
      if (pmOnline) pmOnline.disabled = false;
      if (pmOnline) pmOnline.checked = state.paymentMethod === "online";
      if (pmLater) pmLater.checked = state.paymentMethod === "later";
    }

    // Price breakdown
    const prBox = $("vdt-pr");
    const priceNote = $("vdt-summary-price-note");
    if (priceNote) {
      priceNote.textContent = calc.isUnavailable
        ? "Instant pricing is unavailable for this route. Send an enquiry and our team will confirm the fare; no payment is due now."
        : calc.isCustomQuote
          ? "No payment is due now. Our team will confirm the fare before booking."
        : state.mode === "transfer" && !calc.isFixed
          ? "Final fare calculated from the verified driving distance. Any applicable cross-border fee is included."
          : "Fixed fare. Applicable waiting-time and flight-monitoring policies apply.";
    }
    if (prBox) {
      if (needsFareEnquiry) {
        prBox.innerHTML = `<div class="pr t"><span>Total</span><span>Fare to be confirmed</span></div>`;
      } else {
        let html = `<div class="pr"><span>Vehicle price</span><span>${money(calc.basePrice)}</span></div>`;
        if (calc.extraTimeTotal > 0) {
          html += `<div class="pr"><span>Extra time (${state.ex} min)</span><span>+${money(calc.extraTimeTotal)}</span></div>`;
        }
        if (calc.intlIncluded && calc.intlName) {
          html += `<div class="pr"><span>Cross-border &amp; tolls</span><span style="color:#2e7d32;">Included</span></div>`;
        } else if (calc.intlSurcharge > 0) {
          html += `<div class="pr"><span>${calc.intlName}</span><span>+${money(calc.intlSurcharge)}</span></div>`;
        }
        if (calc.childSeatCharge > 0) {
          html += `<div class="pr"><span>Child seat${state.cs > 1 ? "s" : ""} (${state.cs} &times; &euro;${CHILD_SEAT_RATE})</span><span>+${money(calc.childSeatCharge)}</span></div>`;
        }
        if (calc.discountAmount > 0 && state.disc) {
          html += `<div class="pr"><span>Discount (${state.disc.c})</span><span>-${money(calc.discountAmount)}</span></div>`;
        }
        html += `<div class="pr t"><span>Total</span><span>${money(calc.total)}</span></div>`;
        prBox.innerHTML = html;
      }
    }

    // Submit button text
    if (elSendBtn) {
      elSendBtn.textContent = state.paymentMethod === "online" && !needsFareEnquiry
        ? "Pay & confirm booking ›"
        : "Send booking request ›";
    }

    // Summary Map
    if (state.routeCoords) {
      drawRouteOnMaps(state.routeCoords.origin, state.routeCoords.dest, state.routeCoords.latLngs);
    } else {
      const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];
      const txt = state.mode === "hourly"
        ? `${state.pu || "Vienna"} → ${state.hr} Hours As Directed`
        : state.mode === "daytrip"
        ? `${state.pu || "Vienna"} → ${trip.name}`
        : `${state.pu || "Vienna"} → ${state.dr || "Destination"}`;
      renderMap2Fallback(true, txt);
    }
  }

  function setStep(targetStep) {
    state.step = targetStep;
    elSteps.forEach((s) => {
      const num = Number(s.dataset.s);
      s.classList.toggle("on", num === targetStep);
      s.classList.toggle("done", num < targetStep);
      const badge = s.querySelector("i");
      if (badge) badge.textContent = num < targetStep ? "✓" : String(num);
    });
    elPanels.forEach((p) => {
      p.classList.toggle("on", Number(p.dataset.p) === targetStep);
    });

    if (targetStep === 1 && map1) {
      setTimeout(() => map1.invalidateSize(), 80);
    }
    if (targetStep === 2) {
      if (state.mode === "transfer" && (state.customPickup || state.customDropoff)) {
        updateRouteAndMap();
      }
      renderStep2Cars();
      fetchServerQuote();
    }
    if (targetStep === 4) {
      renderStep4Summary();
    }
  }

  // ---------------- Validation ----------------
  function clearStepErrors() {
    document.querySelectorAll("#bk .f.err").forEach((el) => el.classList.remove("err"));
  }

  function isValid12hNotice(dVal, tVal) {
    if (!dVal || !tVal) return false;
    const dt = new Date(`${dVal}T${tVal}`);
    if (isNaN(dt.getTime())) return false;
    return dt.getTime() >= Date.now() + MIN_ADVANCE_MS - 5 * 60 * 1000;
  }

  function hasValidLocation(isPickup) {
    const isCustom = isPickup ? state.customPickup : state.customDropoff;
    const value = isPickup ? state.pu : state.dr;
    return isCustom ? value.trim().length >= 5 : isPopularLocation(value);
  }

  function validateStep(stepNum) {
    clearStepErrors();
    let ok = true;

    if (stepNum === 1) {
      const today = toDateStr(new Date());
      if (!state.d || state.d < today) {
        $("vdt-f-d").classList.add("err");
        ok = false;
      }
      if (!state.t) {
        $("vdt-f-t").classList.add("err");
        ok = false;
      }
      if (state.d && state.t && !isValid12hNotice(state.d, state.t)) {
        $("vdt-f-t").classList.add("err");
        $("vdt-f-t-err").textContent = "Bookings require at least 12 hours advance notice";
        ok = false;
      } else {
        $("vdt-f-t-err").textContent = "Choose a valid time";
      }
      if (!hasValidLocation(true)) {
        $("vdt-f-pu").classList.add("err");
        elPuHelp.textContent = state.customPickup
          ? "Enter a full pickup address, including city and country."
          : "Choose a suggested location or type a full pickup address.";
        ok = false;
      } else {
        elPuHelp.textContent = state.mode === "transfer"
          ? "Choose a suggestion or type a full address; custom transfer routes are map-verified before pricing."
          : "Choose a suggested Vienna pickup.";
      }
      if (state.mode === "transfer") {
        if (!hasValidLocation(false)) {
          $("vdt-f-dr").classList.add("err");
          $("vdt-f-dr-err").textContent = state.customDropoff
            ? "Enter a full drop-off address, including city and country."
            : "Choose a suggested location or type a full drop-off address.";
          ok = false;
        } else if (state.pu.trim() && state.pu.trim().toLowerCase() === state.dr.trim().toLowerCase()) {
          $("vdt-f-dr").classList.add("err");
          $("vdt-f-dr-err").textContent = "Pickup and drop-off cannot be identical.";
          ok = false;
        } else {
          $("vdt-f-dr-err").textContent = "Choose a suggested location or type a full drop-off address.";
        }
      }
    }

    if (stepNum === 3) {
      if (!state.fn.trim()) {
        $("vdt-f-fn").classList.add("err");
        ok = false;
      }
      if (!state.ln.trim()) {
        $("vdt-f-ln").classList.add("err");
        ok = false;
      }
      if (!/^\S+@\S+\.\S+$/.test(state.em.trim())) {
        $("vdt-f-em").classList.add("err");
        ok = false;
      }
      if (state.ph.replace(/\D/g, "").length < 7) {
        $("vdt-f-ph").classList.add("err");
        ok = false;
      }
    }

    return ok;
  }

  function go(targetStep) {
    if (targetStep > state.step) {
      if (state.step === 1 && !validateStep(1)) return;
      if (state.step === 2 && !requiresManualQuote()) {
        if (state.quoteLoading) {
          setAlert("info", "Please wait while we verify the route and final fare.");
          return;
        }
        if (!state.quoteUnavailable && !state.serverQuote) {
          setAlert("bad", "The driving route and final fare must be verified before continuing. Check both addresses and try again.");
          return;
        }
        if (state.quoteUnavailable) state.paymentMethod = "later";
      }
      if (state.step === 3 && !validateStep(3)) return;
    }
    setStep(targetStep);
    const bk = $("bk");
    if (bk) bk.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------------- Location inputs ----------------
  function syncLocationControlsFromState() {
    state.pu = canonicalPopularLocation(state.pu) || state.pu.trim();
    state.dr = canonicalPopularLocation(state.dr) || state.dr.trim();
    state.customPickup = Boolean(state.pu && !canonicalPopularLocation(state.pu));
    state.customDropoff = Boolean(state.dr && !canonicalPopularLocation(state.dr));
    elPu.value = state.pu;
    elDr.value = state.dr;
  }

  function setupLocationInput(inputEl, suggestionsEl, isPickup) {
    if (!inputEl || !suggestionsEl) return;
    let activeIndex = -1;
    let requestId = 0;
    let debounceTimer = null;
    let requestController = null;
    let isFocused = false;
    let selectingSuggestion = false;

    const hideSuggestions = () => {
      suggestionsEl.hidden = true;
      inputEl.setAttribute("aria-expanded", "false");
      inputEl.removeAttribute("aria-activedescendant");
      activeIndex = -1;
    };

    const renderSuggestions = (remoteMatches = [], statusMessage = "") => {
      const query = inputEl.value.trim().toLowerCase();
      const localMatches = query
        ? POPULAR_LOCATIONS.filter((location) => location.toLowerCase().includes(query)).slice(0, 3)
        : POPULAR_LOCATIONS.slice(0, 7);
      const seenLabels = new Set(localMatches.map((label) => label.toLowerCase()));
      const matches = localMatches.map((label) => ({ label }));
      remoteMatches.forEach((place) => {
        const key = place.label.toLowerCase();
        if (!seenLabels.has(key) && matches.length < 6) {
          seenLabels.add(key);
          matches.push(place);
        }
      });

      suggestionsEl.replaceChildren();
      activeIndex = -1;
      inputEl.removeAttribute("aria-activedescendant");

      if (!matches.length && !statusMessage) {
        hideSuggestions();
        return;
      }

      matches.forEach((place, index) => {
        const option = document.createElement("div");
        option.className = "vdt-location-suggestion";
        option.id = `${suggestionsEl.id}-option-${index}`;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.textContent = place.label;
        option.addEventListener("mousedown", (event) => event.preventDefault());
        option.addEventListener("click", () => {
          selectingSuggestion = true;
          inputEl.value = place.label;
          inputEl.dispatchEvent(new Event("input", { bubbles: true }));
          setSelectedLocationCoordinates(inputEl, place.coordinates, place.label);
          hideSuggestions();
          selectingSuggestion = false;
        });
        suggestionsEl.append(option);
      });

      if (statusMessage) {
        const status = document.createElement("div");
        status.className = "vdt-location-suggestion vdt-location-status";
        status.setAttribute("role", "status");
        status.textContent = statusMessage;
        suggestionsEl.append(status);
      }

      suggestionsEl.hidden = false;
      inputEl.setAttribute("aria-expanded", "true");
    };

    const searchPlaces = (query, currentRequestId) => {
      const params = new URLSearchParams({
        q: query,
        limit: "8",
        lat: "48.2082",
        lon: "16.3738",
        lang: "en"
      });

      requestController = new AbortController();
      fetch(`https://photon.komoot.io/api/?${params.toString()}`, { signal: requestController.signal })
        .then((response) => {
          if (!response.ok) throw new Error(`Place search failed (${response.status}).`);
          return response.json();
        })
        .then((data) => {
          if (currentRequestId !== requestId || !isFocused) return;
          const places = (data.features || []).reduce((results, feature) => {
            const properties = feature.properties || {};
            const coordinates = feature.geometry?.coordinates || [];
            const lat = Number(coordinates[1]);
            const lon = Number(coordinates[0]);
            const street = [properties.housenumber, properties.street].filter(Boolean).join(" ");
            const primary = properties.name || street || properties.city || properties.district || properties.country;
            if (!primary || !Number.isFinite(lat) || !Number.isFinite(lon)) return results;
            const context = [properties.postcode, properties.city, properties.state, properties.country]
              .filter((part) => part && part !== primary);
            const label = [primary, ...context].join(", ");
            if (!results.some((place) => place.label.toLowerCase() === label.toLowerCase())) {
              results.push({ label, coordinates: { lat, lon } });
            }
            return results;
          }, []);
          const hasLocalMatches = POPULAR_LOCATIONS.some((location) => location.toLowerCase().includes(query.toLowerCase()));
          const status = places.length || hasLocalMatches ? "" : "No matching places found. You can still enter a full address.";
          renderSuggestions(places, status);
        })
        .catch((error) => {
          if (error.name === "AbortError" || currentRequestId !== requestId || !isFocused) return;
          renderSuggestions([], "Live suggestions are unavailable right now. You can still enter a full address.");
        });
    };

    const updateActiveOption = () => {
      const options = suggestionsEl.querySelectorAll('[role="option"]');
      options.forEach((option, index) => {
        option.setAttribute("aria-selected", String(index === activeIndex));
      });

      if (activeIndex >= 0 && options[activeIndex]) {
        inputEl.setAttribute("aria-activedescendant", options[activeIndex].id);
        options[activeIndex].scrollIntoView({ block: "nearest" });
      } else {
        inputEl.removeAttribute("aria-activedescendant");
      }
    };

    inputEl.addEventListener("focus", () => {
      isFocused = true;
      renderSuggestions();
    });
    inputEl.addEventListener("blur", () => {
      isFocused = false;
      window.clearTimeout(debounceTimer);
      requestId += 1;
      requestController?.abort();
      window.setTimeout(hideSuggestions, 120);
    });
    inputEl.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        window.clearTimeout(debounceTimer);
        requestId += 1;
        requestController?.abort();
        hideSuggestions();
        return;
      }

      if (suggestionsEl.hidden) return;
      const optionCount = suggestionsEl.querySelectorAll('[role="option"]').length;
      if (!optionCount) return;

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (event.key === "ArrowDown") {
          activeIndex = Math.min(activeIndex + 1, optionCount - 1);
        } else {
          activeIndex = activeIndex <= 0 ? optionCount - 1 : activeIndex - 1;
        }
        updateActiveOption();
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        suggestionsEl.querySelectorAll('[role="option"]')[activeIndex]?.click();
      }
    });

    inputEl.addEventListener("input", () => {
      const entered = inputEl.value.trim();
      const canonical = canonicalPopularLocation(entered);
      const location = canonical || entered;
      setSelectedLocationCoordinates(inputEl, null);
      if (isPickup) {
        state.pu = location;
        state.customPickup = Boolean(location && !canonical);
      } else {
        state.dr = location;
        state.customDropoff = Boolean(location && !canonical);
      }

      quoteReqSeq += 1;
      routeReqSeq += 1;
      state.serverQuote = null;
      state.quoteLoading = false;
      state.quoteUnavailable = false;
      state.km = 0;
      state.min = 0;
      state.routeCoords = null;
      renderStats();
      renderMap1Fallback(true, "Updating the driving route…");
      renderMap2Fallback(true, "Updating the driving route…");
      inputEl.closest(".f")?.classList.remove("err");
      window.clearTimeout(debounceTimer);
      requestId += 1;
      requestController?.abort();
      const currentRequestId = requestId;
      const query = entered.trim();
      if (isFocused && !selectingSuggestion) {
        if (query.length < 2) {
          renderSuggestions();
        } else {
          renderSuggestions([], "Searching nearby places…");
          debounceTimer = window.setTimeout(() => searchPlaces(query, currentRequestId), 350);
        }
      }
      scheduleRouteAndMapUpdate();
      if (state.step >= 2) renderStep2Cars();
    });
  }

  // ---------------- Submission ----------------
  function setAlert(type, text) {
    if (!elAlert) return;
    elAlert.className = `alert${type === "bad" ? " bad" : type === "warn" ? " warn" : ""}`;
    elAlert.textContent = text;
  }

  function clearAlert() {
    if (!elAlert) return;
    elAlert.className = "alert";
    elAlert.textContent = "Please accept the agreements below to continue.";
  }

  function buildSummaryLines(calc, vehicle) {
    const serviceNames = { transfer: "Transfer", hourly: "Hourly Chauffeur", daytrip: "Day Trip" };
    const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];
    const lines = [
      ["Service", serviceNames[state.mode]],
      ["Date & time", `${state.d} at ${state.t}`],
      ["Pickup", state.pu || (state.mode === "daytrip" ? "Vienna" : "-")]
    ];
    if (state.mode === "transfer") {
      lines.push(["Transfer type", state.ty === "return" ? "Return" : "One way"]);
      lines.push(["Drop-off", state.dr]);
      lines.push(["Distance", requiresManualQuote() ? "To be confirmed" : `${Math.round(state.km)} km`]);
    } else if (state.mode === "hourly") {
      lines.push(["Duration", `${state.hr} hours`]);
    } else {
      lines.push(["Tour", trip.name]);
    }
    if (Number(state.ex) > 0) lines.push(["Extra time", `${state.ex} min`]);
    lines.push(["Vehicle", vehicle.name]);
    lines.push(["Passengers / bags / child seats", `${state.px} / ${state.bg} / ${state.cs}`]);
    if (state.fl) lines.push(["Flight", state.fl]);
    lines.push(["Water", state.wt]);
    lines.push(["Name", `${state.fn} ${state.ln}`.trim()]);
    lines.push(["Email", state.em]);
    lines.push(["Phone", state.ph]);
    if (state.nt) lines.push(["Notes", state.nt]);
    if (state.disc) lines.push(["Promo code", `${state.disc.c} (-${state.disc.p}%)`]);
    lines.push(["Total", calc.isCustomQuote || calc.isUnavailable ? "Fare to be confirmed" : money(calc.total)]);
    return lines;
  }

  async function handleConfirmSubmit() {
    if (state.isSubmitting) return;

    if (state.quoteLoading) {
      setAlert("warn", "Please wait while we verify the route and fare.");
      return;
    }
    if (!state.a1 || !state.a2) {
      setAlert("bad", "Please accept both required agreements to complete your booking.");
      elAlert?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (!state.fn.trim() || !state.ln.trim() || !/^\S+@\S+\.\S+$/.test(state.em.trim()) || state.ph.replace(/\D/g, "").length < 7 || !hasValidLocation(true) || (state.mode === "transfer" && !hasValidLocation(false))) {
      setAlert("bad", "Please ensure all required contact and pickup fields are valid.");
      elAlert?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (!isValid12hNotice(state.d, state.t)) {
      setAlert("bad", "Bookings require at least 12 hours advance notice. Please adjust your pickup date/time in Step 1.");
      elAlert?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const vehicle = getVehicleById(state.carId);
    if (state.px > vehicle.pax || state.bg > vehicle.bags) {
      setAlert("bad", `${vehicle.name} accommodates up to ${vehicle.pax} passengers and ${vehicle.bags} bags. Please adjust Step 3 or choose a larger vehicle (e.g. V-Class or Sprinter) in Step 2.`);
      elAlert?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (state.cs > state.px) {
      setAlert("bad", "The number of child seats cannot exceed the passenger count.");
      elAlert?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const calc = calculateVehiclePrice(vehicle, { includeExtras: true });
    const requiresFareEnquiry = calc.isCustomQuote || calc.isUnavailable;
    const useStripe = state.paymentMethod === "online" && !requiresFareEnquiry;
    const trip = DAY_TRIPS[state.tr] || DAY_TRIPS[0];

    const tab = state.mode === "hourly" ? "hourly" : (state.mode === "daytrip" ? "intercity" : "airport");
    const serviceLabel = state.mode === "hourly"
      ? `Hourly Chauffeur (${state.hr}h)`
      : state.mode === "daytrip"
      ? trip.name
      : (isAirport(state.pu) || isAirport(state.dr)
        ? (state.ty === "return" ? "Airport Transfer (Round-Trip)" : "Airport Transfer")
        : (state.ty === "return" ? "Round-Trip Transfer" : "One-Way Transfer"));

    const pickupVal = state.pu.trim() || "Vienna";
    const dropoffVal = state.mode === "transfer"
      ? state.dr.trim()
      : (state.mode === "hourly" ? "Vienna (As Directed)" : trip.destLabel);

    const payload = {
      tab,
      vehicle: vehicle.id,
      route: state.mode === "daytrip" ? trip.routeKey : "",
      hours: state.hr,
      tripType: state.ty,
      extraMinutes: Number(state.ex) || 0,
      service: serviceLabel,
      pickup: pickupVal,
      dropoff: dropoffVal,
      pickupExact: pickupVal,
      dropoffExact: dropoffVal,
      name: `${state.fn} ${state.ln}`.trim(),
      phone: state.ph.trim(),
      email: state.em.trim().toLowerCase(),
      date: state.d,
      time: state.t,
      flight: state.fl.trim(),
      passengers: Number(state.px),
      luggage: Number(state.bg),
      luggageNotes: [state.nt.trim(), state.wt ? `Water: ${state.wt}` : "", state.ex > 0 ? `Extra time: ${state.ex} min` : ""].filter(Boolean).join(" | "),
      babySeat: state.cs > 0,
      childSeatCount: state.cs > 0 ? Number(state.cs) : 0,
      childSeatDetails: state.cs > 0 ? `${state.cs} certified seat(s)` : "",
      waterPreference: state.wt,
      promoCode: state.disc ? state.disc.c : "",
      price: calc.isCustomQuote ? "Request Quote" : String(calc.total)
    };

    state.isSubmitting = true;
    elSendBtn.disabled = true;
    elSendBtn.textContent = "Processing...";
    setAlert("info", "Processing your booking...");

    try {
      if (requiresFareEnquiry) {
        const enquiryNotes = [
          `Requested service: ${serviceLabel}`,
          `Transfer type: ${state.ty}`,
          `Passengers: ${state.px}`,
          `Luggage: ${state.bg}`,
          `Child seats: ${state.cs}`,
          state.fl ? `Flight: ${state.fl}` : "",
          state.nt ? `Customer notes: ${state.nt}` : "",
          calc.isUnavailable
            ? "Fare status: automatic route pricing unavailable; manual fare confirmation requested"
            : "Fare status: pending manual confirmation"
        ].filter(Boolean).join("\n");
        const enquiryResp = await fetch("/payment/submit-enquiry.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: `${state.fn} ${state.ln}`.trim(),
            email: state.em.trim().toLowerCase(),
            phone: state.ph.trim(),
            service: calc.isUnavailable ? "Fare Unavailable - Manual Quote Request" : "Custom Route Quote Request",
            route: `${pickupVal} → ${dropoffVal}`,
            date: state.d,
            time: state.t,
            vehicle: vehicle.name,
            pax: Number(state.px),
            quote_required: true,
            price: 0,
            notes: enquiryNotes,
            tab
          })
        });
        const enquiryData = await enquiryResp.json();
        if (!enquiryResp.ok || !enquiryData.ok) {
          throw new Error(enquiryData?.error || "Could not submit your custom quote enquiry. Please try again.");
        }

        elSendBtn.style.display = "none";
        setAlert("info", calc.isUnavailable
          ? "Your fare enquiry has been received."
          : "Your custom quote enquiry has been received.");
        elDone.innerHTML = `
          <div class="ok">
            <h3 class="serif"></h3>
            <p></p>
          </div>
        `;
        elDone.querySelector("h3").textContent = calc.isUnavailable
          ? "Fare Enquiry Received"
          : "Custom Quote Request Received";
        elDone.querySelector("p").textContent =
          `Thank you, ${state.fn}. Your enquiry reference is ${enquiryData.reference}. We’ll review the route and confirm the fare before any payment.`;
        elDone.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      if (useStripe) {
        const resp = await fetch("/payment/create-checkout-session.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (resp.ok && data && data.url) {
          elSendBtn.textContent = "Redirecting to Stripe...";
          window.location.href = data.url;
          return;
        }
        // If Stripe key is unconfigured (e.g., local dev), gracefully fall through to request-only
        if (!(data && data.enabled === false)) {
          throw new Error(data?.error || "Could not start online checkout. Please try again or select Request only.");
        }
      }

      // Request-only flow (or local fallback when Stripe key is unset)
      const reqResp = await fetch("/payment/create-booking-request.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const reqData = await reqResp.json();
      if (!reqResp.ok || !reqData.ok) {
        throw new Error(reqData?.error || "Could not submit your booking request. Please try again.");
      }

      const ref = `TT-${Date.now().toString().slice(-6)}`;
      const lines = buildSummaryLines(calc, vehicle);
      const waText = "New booking request - TourlyTransfer\n" + lines.map((r) => `${r[0]}: ${r[1]}`).join("\n") + "\nPayment: Pay later / Request only";

      elSendBtn.style.display = "none";
      setAlert("info", "Your booking request has been received.");
      elDone.innerHTML = `
        <div class="ok">
          <h3 class="serif">Booking Request Received</h3>
          <p>
            Thank you, ${state.fn}. Your booking reference is <b>${ref}</b>.
            We will confirm your booking and itinerary by email at <b>${state.em}</b> shortly.
          </p>
          <a class="pill" target="_blank" rel="noopener noreferrer"
             href="https://wa.me/${WHATSAPP_NUM}?text=${encodeURIComponent(waText)}"
             style="margin-top: 16px;">
            Send details on WhatsApp
          </a>
        </div>
      `;
      elDone.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      setAlert("bad", err.message || "An error occurred while submitting your booking.");
      elSendBtn.disabled = false;
      elSendBtn.textContent = useStripe ? "Pay & confirm booking ›" : "Send booking request ›";
      elAlert?.scrollIntoView({ behavior: "smooth", block: "center" });
    } finally {
      state.isSubmitting = false;
    }
  }

  // ---------------- Event Wiring & Init ----------------
  function initFromQueryParams() {
    const q = new URLSearchParams(window.location.search);
    const service = (q.get("service") || q.get("mode") || q.get("tab") || "").toLowerCase();

    if (service === "hourly") state.mode = "hourly";
    else if (service === "daytrip") state.mode = "daytrip";
    else if (service === "intercity") {
      const routeParam = (q.get("route") || "").toLowerCase();
      const dtIdx = DAY_TRIPS.findIndex((t) => t.routeKey === routeParam);
      if (dtIdx !== -1) {
        state.mode = "daytrip";
        state.tr = dtIdx;
      } else {
        state.mode = "transfer";
      }
    } else if (service === "transfer" || service === "airport") {
      state.mode = "transfer";
    }

    const tourParam = (q.get("tour") || q.get("route") || "").toLowerCase();
    if (q.get("tr") !== null && q.get("tr") !== "") {
      const trIdx = Number(q.get("tr"));
      if (!Number.isNaN(trIdx) && trIdx >= 0 && trIdx < DAY_TRIPS.length) state.tr = trIdx;
    } else if (tourParam && state.mode === "daytrip") {
      const dtIdx = DAY_TRIPS.findIndex((t) => t.routeKey === tourParam || t.name.toLowerCase().includes(tourParam));
      if (dtIdx !== -1) state.tr = dtIdx;
    } else if (tourParam && !q.get("pickup")) {
      const dtIdx = DAY_TRIPS.findIndex((t) => t.routeKey === tourParam || t.name.toLowerCase().includes(tourParam));
      if (dtIdx !== -1) {
        state.mode = "daytrip";
        state.tr = dtIdx;
      }
    }

    const qPu = q.get("pickup") || q.get("pickupExact") || "";
    const qDr = q.get("dropoff") || q.get("dropoffExact") || "";
    if (qPu) state.pu = canonicalPopularLocation(qPu) || qPu.trim();
    if (qDr && qDr !== "Hourly Disposal" && qDr !== "Destination") state.dr = canonicalPopularLocation(qDr) || qDr.trim();

    const qDate = q.get("date");
    const qTime = q.get("time");
    if (qDate && qTime && isValid12hNotice(qDate, qTime)) {
      state.d = qDate;
      state.t = qTime;
    }

    const qTy = q.get("tripType") || q.get("type") || q.get("ty");
    if (qTy === "return" || qTy === "roundtrip") state.ty = "return";

    if (q.get("hours")) state.hr = Math.max(2, Math.min(12, Number(q.get("hours")) || 3));
    if (q.get("extraMinutes") || q.get("extra")) state.ex = Number(q.get("extraMinutes") || q.get("extra")) || 0;

    const qVeh = (q.get("vehicle") || q.get("fleet") || "").toLowerCase();
    if (qVeh) {
      const mapV = {
        "e-class": "sedan_business",
        sedan_business: "sedan_business",
        eqe: "eqe",
        "v-class": "van_business",
        van_business: "van_business",
        "s-class": "sedan_first",
        sedan_first: "sedan_first",
        eqs: "eqs",
        sprinter: "sprinter_vip",
        sprinter_vip: "sprinter_vip"
      };
      if (mapV[qVeh]) state.carId = mapV[qVeh];
    }

    if (q.get("passengers") || q.get("pax")) state.px = Math.max(1, Math.min(16, Number(q.get("passengers") || q.get("pax")) || 1));
    const qBags = q.get("luggage") ?? q.get("bags");
    if (qBags !== null) state.bg = Math.max(0, Math.min(16, Number(qBags) || 0));
    if (q.get("name")) {
      const parts = q.get("name").trim().split(/\s+/);
      if (parts[0]) state.fn = parts[0];
      if (parts.length > 1) state.ln = parts.slice(1).join(" ");
    }
    if (q.get("email")) state.em = q.get("email");
    if (q.get("phone")) state.ph = q.get("phone");

    // Sync inputs
    elDate.min = toDateStr(new Date());
    elDate.value = state.d;
    elTime.value = state.t;
    syncLocationControlsFromState();
    // Exact map point from the home page suggestion (only when the address was not changed)
    const applyQueryCoords = (inputEl, rawValue, prefix) => {
      const lat = Number(q.get(`${prefix}Lat`));
      const lon = Number(q.get(`${prefix}Lon`));
      if (!inputEl || !rawValue || !q.get(`${prefix}Lat`) || !q.get(`${prefix}Lon`)) return;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
      if (inputEl.value.trim() !== rawValue.trim()) return;
      setSelectedLocationCoordinates(inputEl, { lat, lon }, inputEl.value.trim());
    };
    applyQueryCoords(elPu, qPu, "pu");
    applyQueryCoords(elDr, qDr, "dr");
    elTy.value = state.ty;
    elHr.value = String(state.hr);
    elTr.value = String(state.tr);
    elEx.value = String(state.ex);
    elFn.value = state.fn;
    elLn.value = state.ln;
    elEm.value = state.em;
    elPh.value = state.ph;
    elPx.value = String(state.px);
    elBg.value = String(state.bg);
    elCs.value = String(state.cs);

    renderModeUI();

    const payStatus = q.get("payment_status");
    if (payStatus === "cancelled") {
      setAlert("bad", 'Your Stripe payment was cancelled. Your booking details have been preserved. You can try again or select "Request only".');
      setStep(4);
      return;
    }

    // If arriving from homepage calculator with complete Step 1 params, jump to Step 2
    const wantsStep2 = q.get("step") === "2" || Boolean(q.get("tab"));
    if (
      wantsStep2 &&
      state.d &&
      state.t &&
      isValid12hNotice(state.d, state.t) &&
      hasValidLocation(true) &&
      (state.mode !== "transfer" || (hasValidLocation(false) && state.pu.trim().toLowerCase() !== state.dr.trim().toLowerCase()))
    ) {
      setStep(2);
      setTimeout(() => {
        $("bk")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } else {
      setStep(1);
    }
  }

  // Bind controls
  elModeTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.m;
      if (state.mode !== "transfer" && state.customDropoff) {
        state.customDropoff = false;
        state.dr = "";
        elDr.value = "";
      }
      quoteReqSeq += 1;
      state.serverQuote = null;
      state.quoteLoading = false;
      state.quoteUnavailable = false;
      clearStepErrors();
      renderModeUI();
      updateRouteAndMap();
    });
  });

  elSteps.forEach((s) => {
    s.addEventListener("click", () => {
      const target = Number(s.dataset.s);
      if (target < state.step) go(target);
    });
  });

  document.querySelectorAll("#bk [data-go]").forEach((btn) => {
    btn.addEventListener("click", () => go(Number(btn.dataset.go)));
  });

  elDate.addEventListener("change", () => { state.d = elDate.value; });
  elTime.addEventListener("change", () => { state.t = elTime.value; });
  elTy.addEventListener("change", () => { state.ty = elTy.value; renderStats(); });
  elHr.addEventListener("change", () => { state.hr = Number(elHr.value) || 3; updateRouteAndMap(); });
  elTr.addEventListener("change", () => { state.tr = Number(elTr.value) || 0; updateRouteAndMap(); });
  elEx.addEventListener("change", () => { state.ex = Number(elEx.value) || 0; });

  setupLocationInput(elPu, $("vdt-pu-options"), true);
  setupLocationInput(elDr, $("vdt-dr-options"), false);

  const elSwapBtn = $("vdt-swap-btn");
  if (elSwapBtn) {
    elSwapBtn.addEventListener("click", () => {
      const pickupCoordinates = getSelectedLocationCoordinates(elPu, elPu.value);
      const dropoffCoordinates = getSelectedLocationCoordinates(elDr, elDr.value);
      const tmpPickup = state.pu;
      const tmpPickupCustom = state.customPickup;
      state.pu = state.dr;
      state.customPickup = state.customDropoff;
      state.dr = tmpPickup;
      state.customDropoff = tmpPickupCustom;
      quoteReqSeq += 1;
      state.serverQuote = null;
      state.quoteLoading = false;
      state.quoteUnavailable = false;
      syncLocationControlsFromState();
      setSelectedLocationCoordinates(elPu, dropoffCoordinates, elPu.value);
      setSelectedLocationCoordinates(elDr, pickupCoordinates, elDr.value);
      clearStepErrors();
      updateRouteAndMap();
    });
  }

  elFn.addEventListener("input", () => { state.fn = elFn.value; });
  elLn.addEventListener("input", () => { state.ln = elLn.value; });
  elEm.addEventListener("input", () => { state.em = elEm.value; });
  elPh.addEventListener("input", () => { state.ph = elPh.value; });
  elPx.addEventListener("change", () => { state.px = Number(elPx.value) || 1; });
  elBg.addEventListener("change", () => { state.bg = Number(elBg.value) || 0; });
  elCs.addEventListener("change", () => { state.cs = Number(elCs.value) || 0; });
  elFl.addEventListener("input", () => { state.fl = elFl.value; });
  elWt.addEventListener("change", () => { state.wt = elWt.value; });
  elNt.addEventListener("input", () => { state.nt = elNt.value; });

  document.querySelectorAll('input[name="vdt-pm"]').forEach((r) => {
    r.addEventListener("change", () => {
      state.paymentMethod = r.value;
      renderStep4Summary();
    });
  });

  elPromoBtn.addEventListener("click", () => {
    const code = (elPromoInput.value || "").trim().toUpperCase();
    if (PROMO_CODES[code]) {
      state.disc = { c: code, p: PROMO_CODES[code] };
      elPromoMsg.className = "msg ok";
      elPromoMsg.textContent = `${PROMO_CODES[code]}% discount applied.`;
    } else {
      state.disc = null;
      elPromoMsg.className = "msg no";
      elPromoMsg.textContent = "This code is not valid. Please check it and try again.";
    }
    elPromoMsg.style.display = "block";
    renderStep4Summary();
  });

  elA1.addEventListener("change", () => { state.a1 = elA1.checked; });
  elA2.addEventListener("change", () => { state.a2 = elA2.checked; });
  elSendBtn.addEventListener("click", handleConfirmSubmit);

  const heroBookBtn = $("vdt-hero-book-btn");
  if (heroBookBtn) {
    heroBookBtn.addEventListener("click", (e) => {
      e.preventDefault();
      $("bk")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  initFromQueryParams();
  updateRouteAndMap();
  } // end if (ROOT)

  // =========================================================================
  // HERO EMBEDDED STEP-1 WIDGET (#vdt-hero-step1) — Home & Landing Pages
  // =========================================================================
  const HERO_WIDGET = document.getElementById("vdt-hero-step1");
  if (HERO_WIDGET) {
    const hw$ = (id) => document.getElementById(id);
    const hwTabs = HERO_WIDGET.querySelectorAll("#vdt-hw-tabs .tab");
    const hwDate = hw$("vdt-hw-d");
    const hwTime = hw$("vdt-hw-t");
    const hwPu = hw$("vdt-hw-pu");
    const hwDr = hw$("vdt-hw-dr");
    const hwTy = hw$("vdt-hw-ty");
    const hwHr = hw$("vdt-hw-hr");
    const hwTr = hw$("vdt-hw-tr");
    const hwEx = hw$("vdt-hw-ex");
    const hwPax = hw$("vdt-hw-pax");
    const hwBags = hw$("vdt-hw-bags");
    const hwPuAc = hw$("vdt-hw-pu-ac");
    const hwDrAc = hw$("vdt-hw-dr-ac");
    const hwSubmit = hw$("vdt-hw-submit");

    const pad2Hw = (n) => String(n).padStart(2, "0");
    const toDateStrHw = (dt) => `${dt.getFullYear()}-${pad2Hw(dt.getMonth() + 1)}-${pad2Hw(dt.getDate())}`;
    const defHwDT = (() => {
      const dt = new Date(Date.now() + MIN_ADVANCE_MS + 15 * 60 * 1000);
      const rem = dt.getMinutes() % 15;
      if (rem !== 0) dt.setMinutes(dt.getMinutes() + (15 - rem), 0, 0);
      else dt.setSeconds(0, 0);
      return { date: toDateStrHw(dt), time: `${pad2Hw(dt.getHours())}:${pad2Hw(dt.getMinutes())}` };
    })();

    let hwMode = HERO_WIDGET.dataset.defaultMode || "transfer";
    const heroQuery = new URLSearchParams(window.location.search);
    if (hwPax && heroQuery.has("passengers")) hwPax.value = String(Math.max(1, Math.min(7, Number(heroQuery.get("passengers")) || 1)));
    if (hwBags && (heroQuery.has("luggage") || heroQuery.has("bags"))) hwBags.value = String(Math.max(0, Math.min(7, Number(heroQuery.get("luggage") || heroQuery.get("bags")) || 0)));
    if (HERO_WIDGET.dataset.defaultTr !== undefined && hwTr) {
      hwTr.value = HERO_WIDGET.dataset.defaultTr;
    }
    if (HERO_WIDGET.dataset.defaultHours !== undefined && hwHr) {
      hwHr.value = HERO_WIDGET.dataset.defaultHours;
    }

    function isHwValid12h(dStr, tStr) {
      if (!dStr || !tStr) return false;
      const dt = new Date(`${dStr}T${tStr}:00`);
      if (Number.isNaN(dt.getTime())) return false;
      return dt.getTime() >= Date.now() + MIN_ADVANCE_MS - 5 * 60 * 1000;
    }

    function renderHwMode() {
      hwTabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.m === hwMode)));
      const rd = hw$("vdt-hw-rd");
      const rt = hw$("vdt-hw-rt");
      const rswap = hw$("vdt-hw-swap-row");
      const rh = hw$("vdt-hw-rh");
      const rtr = hw$("vdt-hw-rtr");
      if (rd) rd.style.display = hwMode === "transfer" ? "block" : "none";
      if (rt) rt.style.display = hwMode === "transfer" ? "block" : "none";
      if (rswap) rswap.style.display = hwMode === "transfer" ? "flex" : "none";
      if (rh) rh.style.display = hwMode === "hourly" ? "block" : "none";
      if (rtr) rtr.style.display = hwMode === "daytrip" ? "block" : "none";
    }

    function clearHwErrors() {
      HERO_WIDGET.querySelectorAll(".f.err").forEach((f) => f.classList.remove("err"));
    }

    function setupHwAc(inputEl, listEl) {
      if (!inputEl || !listEl) return;
      let activeIndex = -1;
      let requestId = 0;
      let debounceTimer = null;
      let requestController = null;
      let isFocused = false;

      const hideList = () => {
        listEl.style.display = "none";
        inputEl.setAttribute("aria-expanded", "false");
        inputEl.removeAttribute("aria-activedescendant");
        activeIndex = -1;
      };

      inputEl.setAttribute("role", "combobox");
      inputEl.setAttribute("aria-autocomplete", "list");
      inputEl.setAttribute("aria-haspopup", "listbox");
      inputEl.setAttribute("aria-controls", listEl.id);
      inputEl.setAttribute("aria-expanded", "false");
      listEl.setAttribute("role", "listbox");

      const renderList = (items) => {
        listEl.replaceChildren();
        activeIndex = -1;
        inputEl.removeAttribute("aria-activedescendant");
        const options = items.filter((item) => item && item.label);
        const statusMessage = items.statusMessage || "";
        if (!options.length && !statusMessage) {
          hideList();
          return;
        }

        options.forEach((place, index) => {
          const option = document.createElement("li");
          option.id = `${listEl.id}-option-${index}`;
          option.setAttribute("role", "option");
          option.setAttribute("aria-selected", "false");
          option.textContent = place.label;
          option.addEventListener("mousedown", (event) => event.preventDefault());
          option.addEventListener("click", () => {
            inputEl.value = place.label;
            inputEl.dataset.selectedPlace = place.label;
            delete inputEl.dataset.selectedLat;
            delete inputEl.dataset.selectedLon;
            if (place.coordinates && Number.isFinite(place.coordinates.lat) && Number.isFinite(place.coordinates.lon)) {
              inputEl.dataset.selectedLat = String(place.coordinates.lat);
              inputEl.dataset.selectedLon = String(place.coordinates.lon);
            }
            hideList();
            inputEl.closest(".f")?.classList.remove("err");
          });
          listEl.append(option);
        });

        if (statusMessage) {
          const status = document.createElement("li");
          status.setAttribute("role", "status");
          status.textContent = statusMessage;
          listEl.append(status);
        }
        listEl.style.display = "block";
        inputEl.setAttribute("aria-expanded", "true");
      };

      const getLocalMatches = (query) => {
        const normalized = query.toLowerCase();
        return POPULAR_LOCATIONS
          .filter((location) => !normalized || location.toLowerCase().includes(normalized))
          .slice(0, query ? 3 : 7)
          .map((label) => ({ label }));
      };

      const mergeMatches = (remoteMatches, query) => {
        const matches = getLocalMatches(query);
        const seen = new Set(matches.map((place) => place.label.toLowerCase()));
        remoteMatches.forEach((place) => {
          const key = place.label.toLowerCase();
          if (!seen.has(key) && matches.length < 6) {
            seen.add(key);
            matches.push(place);
          }
        });
        return matches;
      };

      const searchPlaces = (query, currentRequestId) => {
        const params = new URLSearchParams({
          q: query,
          limit: "8",
          lat: "48.2082",
          lon: "16.3738",
          lang: "en"
        });

        requestController = new AbortController();
        fetch(`https://photon.komoot.io/api/?${params.toString()}`, { signal: requestController.signal })
          .then((response) => {
            if (!response.ok) throw new Error(`Place search failed (${response.status}).`);
            return response.json();
          })
          .then((data) => {
            if (currentRequestId !== requestId || !isFocused) return;
            const places = (data.features || []).reduce((results, feature) => {
              const properties = feature.properties || {};
              const coordinates = feature.geometry?.coordinates || [];
              const lat = Number(coordinates[1]);
              const lon = Number(coordinates[0]);
              const street = [properties.housenumber, properties.street].filter(Boolean).join(" ");
              const primary = properties.name || street || properties.city || properties.district || properties.country;
              if (!primary || !Number.isFinite(lat) || !Number.isFinite(lon)) return results;
              const context = [properties.postcode, properties.city, properties.state, properties.country]
                .filter((part) => part && part !== primary);
              const label = [primary, ...context].join(", ");
              if (!results.some((place) => place.label.toLowerCase() === label.toLowerCase())) {
                results.push({ label, coordinates: { lat, lon } });
              }
              return results;
            }, []);
            const matches = mergeMatches(places, query);
            if (!matches.length) matches.statusMessage = "No matching places found. You can still enter a full address.";
            renderList(matches);
          })
          .catch((error) => {
            if (error.name === "AbortError" || currentRequestId !== requestId || !isFocused) return;
            const matches = getLocalMatches(query);
            matches.statusMessage = "Live suggestions are unavailable right now. You can still enter a full address.";
            renderList(matches);
          });
      };

      const updateActiveOption = () => {
        const options = listEl.querySelectorAll('[role="option"]');
        options.forEach((option, index) => {
          option.setAttribute("aria-selected", String(index === activeIndex));
        });
        if (activeIndex >= 0 && options[activeIndex]) {
          inputEl.setAttribute("aria-activedescendant", options[activeIndex].id);
          options[activeIndex].scrollIntoView({ block: "nearest" });
        } else {
          inputEl.removeAttribute("aria-activedescendant");
        }
      };

      inputEl.addEventListener("focus", () => {
        isFocused = true;
        renderList(getLocalMatches(inputEl.value.trim()));
      });
      inputEl.addEventListener("input", () => {
        inputEl.closest(".f")?.classList.remove("err");
        const val = inputEl.value.trim();
        delete inputEl.dataset.selectedPlace;
        delete inputEl.dataset.selectedLat;
        delete inputEl.dataset.selectedLon;
        window.clearTimeout(debounceTimer);
        requestId += 1;
        requestController?.abort();
        const currentRequestId = requestId;
        if (!val) {
          renderList(getLocalMatches(""));
          return;
        }
        const localMatches = getLocalMatches(val);
        if (val.length < 2) {
          renderList(localMatches);
          return;
        }
        localMatches.statusMessage = "Searching nearby places…";
        renderList(localMatches);
        debounceTimer = window.setTimeout(() => searchPlaces(val, currentRequestId), 350);
      });
      inputEl.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          window.clearTimeout(debounceTimer);
          requestId += 1;
          requestController?.abort();
          hideList();
          return;
        }
        if (listEl.style.display === "none") return;
        const options = listEl.querySelectorAll('[role="option"]');
        if (!options.length) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          activeIndex = event.key === "ArrowDown"
            ? Math.min(activeIndex + 1, options.length - 1)
            : activeIndex <= 0 ? options.length - 1 : activeIndex - 1;
          updateActiveOption();
        } else if (event.key === "Enter" && activeIndex >= 0) {
          event.preventDefault();
          options[activeIndex].click();
        }
      });
      inputEl.addEventListener("blur", () => {
        isFocused = false;
        window.clearTimeout(debounceTimer);
        requestId += 1;
        requestController?.abort();
        setTimeout(() => {
          hideList();
          const canonical = canonicalPopularLocation(inputEl.value);
          if (canonical) inputEl.value = canonical;
          if (!canonical && inputEl.value.trim().length < 5) inputEl.closest(".f")?.classList.add("err");
        }, 180);
      });
    }

    if (hwDate) {
      hwDate.min = toDateStrHw(new Date());
      hwDate.value = defHwDT.date;
      hwDate.addEventListener("change", () => hw$("vdt-hw-f-d")?.classList.remove("err"));
    }
    if (hwTime) {
      hwTime.value = defHwDT.time;
      hwTime.addEventListener("change", () => hw$("vdt-hw-f-t")?.classList.remove("err"));
    }

    setupHwAc(hwPu, hwPuAc);
    setupHwAc(hwDr, hwDrAc);

    const hwSwapBtn = hw$("vdt-hw-swap");
    if (hwSwapBtn && hwPu && hwDr) {
      hwSwapBtn.addEventListener("click", () => {
        const tmp = hwPu.value;
        hwPu.value = hwDr.value;
        hwDr.value = tmp;
        ["selectedPlace", "selectedLat", "selectedLon"].forEach((key) => {
          const puData = hwPu.dataset[key];
          const drData = hwDr.dataset[key];
          if (drData === undefined) delete hwPu.dataset[key]; else hwPu.dataset[key] = drData;
          if (puData === undefined) delete hwDr.dataset[key]; else hwDr.dataset[key] = puData;
        });
        clearHwErrors();
      });
    }

    hwTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        hwMode = btn.dataset.m || "transfer";
        clearHwErrors();
        renderHwMode();
      });
    });

    renderHwMode();

    if (hwSubmit) {
      hwSubmit.addEventListener("click", () => {
        clearHwErrors();
        let ok = true;
        const today = toDateStrHw(new Date());
        const dVal = hwDate?.value || "";
        const tVal = hwTime?.value || "";
        const puVal = (hwPu?.value || "").trim();
        const drVal = (hwDr?.value || "").trim();

        if (!dVal || dVal < today) {
          hw$("vdt-hw-f-d")?.classList.add("err");
          ok = false;
        }
        if (!tVal) {
          hw$("vdt-hw-f-t")?.classList.add("err");
          ok = false;
        } else if (dVal && !isHwValid12h(dVal, tVal)) {
          hw$("vdt-hw-f-t")?.classList.add("err");
          const errEl = hw$("vdt-hw-f-t-err");
          const msg12h = {
            de: "Buchungen erfordern mindestens 12 Stunden Vorlaufzeit",
            fr: "Les réservations nécessitent un préavis d'au moins 12 heures",
            es: "Las reservas requieren al menos 12 horas de antelación",
            it: "Le prenotazioni richiedono almeno 12 ore di preavviso",
            zh: "预订需至少提前12小时",
            ar: "تتطلب الحجوزات إشعاراً مسبقاً قبل 12 ساعة على الأقل",
            en: "Bookings require at least 12 hours advance notice"
          };
          const pgLang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase();
          if (errEl) errEl.textContent = msg12h[pgLang] || msg12h.en;
          ok = false;
        } else {
          const errEl = hw$("vdt-hw-f-t-err");
          const msgTime = {
            de: "Gültige Uhrzeit wählen",
            fr: "Choisissez une heure valide",
            es: "Elija una hora válida",
            it: "Scegli un orario valido",
            zh: "请选择有效时间",
            ar: "اختر وقتاً صحيحاً",
            en: "Choose a valid time"
          };
          const pgLang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase();
          if (errEl) errEl.textContent = msgTime[pgLang] || msgTime.en;
        }
        if (!isPopularLocation(puVal) && puVal.length < 5) {
          hw$("vdt-hw-f-pu")?.classList.add("err");
          ok = false;
        }
        if (hwMode === "transfer") {
          const pgLang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase();
          if (!isPopularLocation(drVal) && drVal.length < 5) {
            hw$("vdt-hw-f-dr")?.classList.add("err");
            const drErr = hw$("vdt-hw-f-dr-err");
            const msgDr = {
              de: "Zielort eingeben",
              fr: "Saisir une destination",
              es: "Introduzca un destino",
              it: "Inserisci una destinazione",
              zh: "请输入目的地",
              ar: "أدخل وجهة الوصول",
              en: "Enter a drop-off location"
            };
            if (drErr) drErr.textContent = msgDr[pgLang] || msgDr.en;
            ok = false;
          } else if (puVal && puVal.toLowerCase() === drVal.toLowerCase()) {
            hw$("vdt-hw-f-dr")?.classList.add("err");
            const drErr = hw$("vdt-hw-f-dr-err");
            const msgSame = {
              de: "Abhol- und Zielort dürfen nicht identisch sein",
              fr: "Le départ et la destination ne peuvent pas être identiques",
              es: "La recogida y el destino no pueden ser idénticos",
              it: "Partenza e destinazione non possono essere identiche",
              zh: "上车地点和目的地不能相同",
              ar: "لا يمكن أن يكون موقع الاستلام والوجهة متطابقين",
              en: "Pickup and drop-off cannot be identical"
            };
            if (drErr) drErr.textContent = msgSame[pgLang] || msgSame.en;
            ok = false;
          }
        }
        if (!ok) return;

        const params = new URLSearchParams();
        params.set("step", "2");
        params.set("tab", hwMode);
        params.set("service", hwMode);
        params.set("date", dVal);
        params.set("time", tVal);
        params.set("pickup", puVal);
        // Carry the exact map point of a chosen suggestion, as /booking does
        const addCoords = (inputEl, value, prefix) => {
          if (!inputEl || inputEl.dataset.selectedPlace !== value) return;
          const lat = Number(inputEl.dataset.selectedLat);
          const lon = Number(inputEl.dataset.selectedLon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
          params.set(`${prefix}Lat`, lat.toFixed(6));
          params.set(`${prefix}Lon`, lon.toFixed(6));
        };
        addCoords(hwPu, puVal, "pu");
        if (hwMode === "transfer") {
          params.set("dropoff", drVal);
          addCoords(hwDr, drVal, "dr");
          params.set("ty", hwTy?.value || "oneway");
        } else if (hwMode === "hourly") {
          params.set("hours", hwHr?.value || "3");
        } else if (hwMode === "daytrip") {
          const trIdx = Number(hwTr?.value || 0);
          params.set("tr", String(trIdx));
          if (DAY_TRIPS[trIdx]) params.set("tour", DAY_TRIPS[trIdx].routeKey);
        }
        params.set("extra", hwEx?.value || "0");
        params.set("passengers", hwPax?.value || "1");
        params.set("luggage", hwBags?.value || "0");

        const curSearch = new URLSearchParams(window.location.search);
        if (curSearch.get("vehicle")) params.set("vehicle", curSearch.get("vehicle"));

        window.location.href = `/booking?${params.toString()}`;
      });
    }
  }
})();
