/* Shared helpers for the DOT GRB dashboard. No dependencies. */
"use strict";

const DOT = { lat: 29.36111, lon: 79.68444, name: "Devasthal (DOT)" };
const IST = "Asia/Kolkata";
const DEG = Math.PI / 180;

const STATUS = {
  now: { label: "Observable now", tone: "now", observable: true },
  later: { label: "Later tonight", tone: "later", observable: true },
  upcoming: { label: "Upcoming night", tone: "upcoming", observable: true },
  next: { label: "Next night", tone: "next", observable: true },
  none: { label: "Not observable", tone: "none", observable: false },
  below: { label: "Below DOT limit", tone: "below", observable: false },
  pending: { label: "Pending", tone: "pending", observable: false },
};
const STATUS_COLOR = {
  now: "var(--green)", later: "var(--green)", upcoming: "var(--teal)", next: "var(--blue)",
  none: "var(--amber)", below: "var(--red)", pending: "var(--muted)",
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function fetchJSON(url) {
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}

function toDate(iso) { return iso ? new Date(iso) : null; }

const istFormat = {
  full: new Intl.DateTimeFormat("en-GB", { timeZone: IST, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }),
  date: new Intl.DateTimeFormat("en-GB", { timeZone: IST, day: "2-digit", month: "short" }),
  time: new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false }),
  clock: new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
};

function fmtIST(iso, kind = "full") {
  const date = iso instanceof Date ? iso : toDate(iso);
  return date ? istFormat[kind].format(date).replace(",", "") : "—";
}

function fmtUTC(iso) {
  const date = toDate(iso);
  if (!date) return "—";
  return date.toISOString().replace("T", " ").replace(/\.\d+Z$/, "").replace("Z", "") + " UTC";
}

function fmtDuration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
  return `${Math.round(hours / 24)} days`;
}

function fmtAgo(iso, now = Date.now()) {
  const date = toDate(iso);
  if (!date) return "";
  const ms = now - date.getTime();
  if (ms < 0) return `in ${fmtDuration(-ms)}`;
  if (ms < 60000) return "just now";
  return `${fmtDuration(ms)} ago`;
}

function fmtRadius(arcsec) {
  if (arcsec === null || arcsec === undefined || !isFinite(arcsec)) return "Unknown";
  const trim = (v) => v.toFixed(2).replace(/\.?0+$/, "");
  if (arcsec >= 3600) return `${trim(arcsec / 3600)}°`;
  if (arcsec >= 60) return `${trim(arcsec / 60)}′`;
  if (arcsec >= 0.01) return `${trim(arcsec)}″`;
  return `${arcsec.toPrecision(3)}″`;
}

function sexagesimal(value, hours) {
  const sign = value < 0 ? "-" : "+";
  let x = Math.abs(hours ? value / 15 : value);
  let a = Math.floor(x); x = (x - a) * 60;
  let b = Math.floor(x); let c = (x - b) * 60;
  const digits = hours ? 2 : 1;
  if (Number(c.toFixed(digits)) >= 60) { c = 0; b += 1; }
  if (b >= 60) { b = 0; a += 1; }
  const body = `${String(a).padStart(2, "0")}:${String(b).padStart(2, "0")}:${c.toFixed(digits).padStart(3 + digits, "0")}`;
  return hours ? body : sign + body;
}
const fmtRA = (deg) => (deg === null || deg === undefined ? "—" : sexagesimal(((deg % 360) + 360) % 360, true));
const fmtDec = (deg) => (deg === null || deg === undefined ? "—" : sexagesimal(deg, false));

function mission(instrument) {
  const text = instrument || "";
  if (/fermi/i.test(text)) return "Fermi";
  if (/svom/i.test(text)) return "SVOM";
  if (/einstein|^ep\b/i.test(text)) return "Einstein Probe";
  if (/swift/i.test(text)) return "Swift";
  if (/integral/i.test(text)) return "INTEGRAL";
  return "Other";
}

/* Badge for the DOT status, phrased for the present moment using the stored windows. */
function statusBadge(status, windows, nature) {
  if (nature) return `<span class="badge past" title="GCN Circular ${esc(String(nature.circular))}: not a GRB">${esc(nature.label)}</span>`;
  const meta = STATUS[status] || STATUS.pending;
  if (!meta.observable) return `<span class="badge ${meta.tone}">${esc(meta.label)}</span>`;
  const live = windowState(windows);
  if (live.state === "open") return `<span class="badge now live">Observable now</span>`;
  if (live.state === "future") return `<span class="badge ${meta.tone}">${meta.tone === "next" ? "Next night" : "Window ahead"}</span>`;
  return `<span class="badge past">Was observable</span>`;
}

/* Where "now" sits relative to a list of [start, end] DOT windows. */
function windowState(windows, now = Date.now()) {
  for (const [start, end] of windows || []) {
    const s = Date.parse(start), e = Date.parse(end);
    if (now < s) return { state: "future", start: s, end: e, text: `Window in ${fmtDuration(s - now)}` };
    if (now < e) return { state: "open", start: s, end: e, text: `Window open · ${fmtDuration(e - now)} left` };
  }
  return (windows || []).length ? { state: "past", text: "Windows passed" } : { state: "none", text: "No DOT window" };
}

/* ---------------- Low-precision ephemerides (no dependencies) ----------------
   Sun: ~0.01°. Moon: main terms of Meeus ch. 47, ~0.3°, with topocentric parallax.
   Good to a minute or two for twilight and a few minutes for moonrise/moonset. */
const SUN_HORIZON = -0.833;   // centre of the Sun at sunrise/sunset (refraction + radius)
const MOON_HORIZON = 0.125;   // centre of the Moon at moonrise/moonset (topocentric)

function daysSinceJ2000(date) { return date.getTime() / 86400000 + 2440587.5 - 2451545.0; }

function eclipticToEquatorial(lon, lat, n) {
  const e = (23.4393 - 0.0000004 * n) * DEG;
  const ra = Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon));
  const dec = Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon));
  return { ra: ((ra / DEG) + 360) % 360, dec: dec / DEG };
}

function sunPosition(date) {
  const n = daysSinceJ2000(date);
  const L = 280.460 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * DEG;
  const lambda = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * DEG;
  return { ...eclipticToEquatorial(lambda, 0, n), dist: 149598000 };
}

function moonPosition(date) {
  const n = daysSinceJ2000(date);
  const Lp = 218.3165 + 13.17639648 * n;
  const D = (297.8502 + 12.19074912 * n) * DEG;
  const M = (357.5291 + 0.98560028 * n) * DEG;
  const Mp = (134.9634 + 13.06499295 * n) * DEG;
  const F = (93.2721 + 13.22935024 * n) * DEG;
  const lon = Lp + 6.289 * Math.sin(Mp) + 1.274 * Math.sin(2 * D - Mp) + 0.658 * Math.sin(2 * D)
    + 0.214 * Math.sin(2 * Mp) - 0.186 * Math.sin(M) - 0.114 * Math.sin(2 * F);
  const lat = 5.128 * Math.sin(F) + 0.281 * Math.sin(Mp + F) + 0.278 * Math.sin(Mp - F) + 0.173 * Math.sin(2 * D - F);
  const dist = 385001 - 20905 * Math.cos(Mp) - 3699 * Math.cos(2 * D - Mp) - 2956 * Math.cos(2 * D);
  return { ...eclipticToEquatorial(lon * DEG, lat * DEG, n), dist };
}

function lstDegrees(date, lon = DOT.lon) {
  return (((280.46061837 + 360.98564736629 * daysSinceJ2000(date) + lon) % 360) + 360) % 360;
}

function altitudeOf(ra, dec, date, lat = DOT.lat, lon = DOT.lon) {
  const ha = (lstDegrees(date, lon) - ra) * DEG;
  return Math.asin(Math.sin(lat * DEG) * Math.sin(dec * DEG) + Math.cos(lat * DEG) * Math.cos(dec * DEG) * Math.cos(ha)) / DEG;
}

/* J2000 → mean equator of date (first-order precession, good to a few arcsec over decades). */
function precessJ2000(ra, dec, date) {
  const years = daysSinceJ2000(date) / 365.25;
  const m = 46.124 / 3600, n = 20.043 / 3600;   // degrees per year
  const a = ra * DEG, d = dec * DEG;
  return [ra + (m + n * Math.sin(a) * Math.tan(d)) * years, dec + n * Math.cos(a) * years];
}

/* Altitude of a catalogue (J2000) position. */
function altitudeJ2000(ra, dec, date) {
  const [r, d] = precessJ2000(ra, dec, date);
  return altitudeOf(r, d, date);
}

function sunAltitude(date) { const s = sunPosition(date); return altitudeOf(s.ra, s.dec, date); }

function moonAltitude(date) {
  const m = moonPosition(date);
  const alt = altitudeOf(m.ra, m.dec, date);
  return alt - Math.asin(6378.14 / m.dist) / DEG * Math.cos(alt * DEG); // parallax
}

function angularDistance(ra1, dec1, ra2, dec2) {
  const c = Math.sin(dec1 * DEG) * Math.sin(dec2 * DEG) + Math.cos(dec1 * DEG) * Math.cos(dec2 * DEG) * Math.cos((ra1 - ra2) * DEG);
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}

function moonIllumination(date) {
  const s = sunPosition(date), m = moonPosition(date);
  const phi = angularDistance(s.ra, s.dec, m.ra, m.dec) * DEG;
  const inc = Math.atan2(s.dist * Math.sin(phi), m.dist - s.dist * Math.cos(phi));
  const angle = Math.atan2(Math.cos(s.dec * DEG) * Math.sin((s.ra - m.ra) * DEG),
    Math.sin(s.dec * DEG) * Math.cos(m.dec * DEG) - Math.cos(s.dec * DEG) * Math.sin(m.dec * DEG) * Math.cos((s.ra - m.ra) * DEG));
  const phase = 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / Math.PI;
  const names = ["New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  return { fraction: (1 + Math.cos(inc)) / 2, phase, name: names[Math.round(phase * 8) % 8] };
}

/* Times when fn(t) crosses level in [start, end] (ms), linearly interpolated. */
function crossings(fn, start, end, level, stepMinutes = 2) {
  const step = stepMinutes * 60000, found = [];
  let t0 = start, a0 = fn(new Date(t0));
  for (let t1 = start + step; t1 <= end; t1 += step) {
    const a1 = fn(new Date(t1));
    if ((a0 - level) * (a1 - level) < 0) {
      found.push({ time: new Date(t0 + step * (level - a0) / (a1 - a0)), rising: a1 > a0 });
    }
    t0 = t1; a0 = a1;
  }
  return found;
}

/* The observing night containing `now`: local (IST) noon to the next noon. */
function nightReport(now = new Date()) {
  const shift = 5.5 * 3600000;
  const local = new Date(now.getTime() + shift);
  let start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 12) - shift;
  if (start > now.getTime()) start -= 86400000;
  const end = start + 86400000;
  const pick = (list, rising) => (list.find((c) => c.rising === rising) || {}).time || null;
  const twilight = {};
  for (const [key, level] of [["sun", SUN_HORIZON], ["civil", -6], ["nautical", -12], ["astronomical", -18]]) {
    const list = crossings(sunAltitude, start, end, level);
    twilight[key] = { evening: pick(list, false), morning: pick(list, true) };
  }
  const moonEvents = crossings(moonAltitude, start, end, MOON_HORIZON, 4);
  const samples = [], step = 5 * 60000;
  let dark = 0, darkLeft = 0, moonUp = 0, moonUpLeft = 0;
  for (let t = start; t <= end; t += step) {
    const date = new Date(t), sun = sunAltitude(date), moon = moonAltitude(date);
    samples.push({ t, sun, moon });
    if (sun < -18) {
      dark += 5; if (t >= now.getTime()) darkLeft += 5;
      if (moon >= 0) { moonUp += 5; if (t >= now.getTime()) moonUpLeft += 5; }
    }
  }
  const { evening: dusk, morning: dawn } = twilight.astronomical;
  if (dusk && dawn) {   // exact, rather than from the 5-minute samples
    dark = Math.round((dawn - dusk) / 60000);
    darkLeft = Math.max(0, Math.round((dawn - Math.max(now.getTime(), dusk.getTime())) / 60000));
  }
  const moonFree = Math.max(0, dark - moonUp), moonFreeLeft = Math.max(0, darkLeft - moonUpLeft);
  const midnight = twilight.astronomical.evening && twilight.astronomical.morning
    ? new Date((twilight.astronomical.evening.getTime() + twilight.astronomical.morning.getTime()) / 2)
    : new Date(start + 12 * 3600000);
  return {
    start, end, twilight, samples, now,
    darkMinutes: dark, darkLeftMinutes: darkLeft, moonFreeMinutes: moonFree, moonFreeLeftMinutes: moonFreeLeft,
    moonrise: pick(moonEvents, true), moonset: pick(moonEvents, false),
    moon: { ...moonIllumination(midnight), altNow: moonAltitude(now) },
    sunAltNow: sunAltitude(now), lstNow: lstDegrees(now),
  };
}

function skyPhase(sunAlt) {
  if (sunAlt > SUN_HORIZON) return { key: "day", label: "Daytime" };
  if (sunAlt > -6) return { key: "civil", label: "Civil twilight" };
  if (sunAlt > -12) return { key: "nautical", label: "Nautical twilight" };
  if (sunAlt > -18) return { key: "astronomical", label: "Astronomical twilight" };
  return { key: "night", label: "Astronomical night" };
}
const PHASE_COLOR = { day: "#f5c76c", civil: "#e8895c", nautical: "#6f57aa", astronomical: "#372d6c", night: "#12122a" };

function fmtLST(deg) {
  const hours = deg / 15, h = Math.floor(hours), m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/* ---------------- Sky projections (RA increases to the left, as on the sky) ---------------- */
function wrap360(deg) { return ((deg % 360) + 360) % 360; }

/* Point at angular distance `dist` and position angle `pa` (degrees, east of north) from (ra, dec). */
function offsetPoint(ra, dec, dist, pa) {
  const d = dist * DEG, p = pa * DEG, d0 = dec * DEG;
  const dec2 = Math.asin(Math.sin(d0) * Math.cos(d) + Math.cos(d0) * Math.sin(d) * Math.cos(p));
  const ra2 = ra * DEG + Math.atan2(Math.sin(p) * Math.sin(d) * Math.cos(d0), Math.cos(d) - Math.sin(d0) * Math.sin(dec2));
  return [wrap360(ra2 / DEG), dec2 / DEG];
}

/* Equal-area Hammer–Aitoff, whole sky, centred on RA 12h. */
function hammerProjection(width, height, pad = 18) {
  const scale = Math.min((width - 2 * pad) / (4 * Math.SQRT2), (height - 2 * pad) / (2 * Math.SQRT2));
  const cx = width / 2, cy = height / 2;
  return {
    kind: "hammer", width, height, scale, cx, cy,
    forward(ra, dec) {
      let lambda = ((ra - 180 + 540) % 360) - 180;
      lambda = Math.max(-179.999, Math.min(179.999, lambda)) * DEG;
      const phi = dec * DEG;
      const z = Math.sqrt(1 + Math.cos(phi) * Math.cos(lambda / 2));
      return [cx - (2 * Math.SQRT2 * Math.cos(phi) * Math.sin(lambda / 2) / z) * scale,
        cy - (Math.SQRT2 * Math.sin(phi) / z) * scale];
    },
    inverse(px, py) {
      const X = (cx - px) / scale, Y = (cy - py) / scale;
      if (X * X / 8 + Y * Y / 2 > 1) return null;
      const z = Math.sqrt(1 - X * X / 16 - Y * Y / 4);
      const lambda = 2 * Math.atan2(z * X, 2 * (2 * z * z - 1));
      return [wrap360(lambda / DEG + 180), Math.asin(Math.max(-1, Math.min(1, z * Y))) / DEG];
    },
  };
}

/* Lambert azimuthal equal-area centred on (ra0, dec0); `radius` degrees fit half the height. */
function azimuthalProjection(width, height, ra0, dec0, radius, pad = 6) {
  const rhoMax = 2 * Math.sin(Math.min(radius, 179.9) * DEG / 2);
  const scale = (Math.min(width, height) / 2 - pad) / rhoMax;
  const cx = width / 2, cy = height / 2, s0 = Math.sin(dec0 * DEG), c0 = Math.cos(dec0 * DEG);
  return {
    kind: "azimuthal", width, height, scale, cx, cy, ra0, dec0, radius,
    forward(ra, dec) {
      const phi = dec * DEG, dl = (ra - ra0) * DEG;
      const cosc = s0 * Math.sin(phi) + c0 * Math.cos(phi) * Math.cos(dl);
      if (cosc < -0.9995) return null;
      const k = Math.sqrt(2 / (1 + cosc));
      return [cx - k * Math.cos(phi) * Math.sin(dl) * scale,
        cy - k * (c0 * Math.sin(phi) - s0 * Math.cos(phi) * Math.cos(dl)) * scale];
    },
    inverse(px, py) {
      const x = (cx - px) / scale, y = (cy - py) / scale, rho = Math.hypot(x, y);
      if (rho > 2) return null;
      if (rho < 1e-12) return [ra0, dec0];
      const c = 2 * Math.asin(rho / 2);
      const dec = Math.asin(Math.max(-1, Math.min(1, Math.cos(c) * s0 + (y * Math.sin(c) * c0) / rho)));
      const ra = ra0 + Math.atan2(x * Math.sin(c), rho * c0 * Math.cos(c) - y * s0 * Math.sin(c)) / DEG;
      return [wrap360(ra), dec / DEG];
    },
  };
}

function galacticToEquatorial(lDeg, bDeg) {
  const T = [[-0.0548755604, 0.4941094279, -0.8676661490], [-0.8734370902, -0.4448296300, -0.1980763734], [-0.4838350155, 0.7469822445, 0.4559837762]];
  const l = lDeg * DEG, b = bDeg * DEG;
  const g = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)];
  const e = [0, 1, 2].map((j) => T[0][j] * g[0] + T[1][j] * g[1] + T[2][j] * g[2]);
  return [wrap360(Math.atan2(e[1], e[0]) / DEG), Math.asin(e[2]) / DEG];
}

/* Project a list of [ra, dec] into an SVG path, breaking at gaps and wrap-around jumps. */
function skyPath(proj, points, closed = false) {
  let d = "", previous = null;
  for (const [ra, dec] of points) {
    const p = proj.forward(ra, dec);
    if (!p) { previous = null; continue; }
    const jump = previous && (Math.abs(p[0] - previous[0]) > proj.width / 3 || Math.abs(p[1] - previous[1]) > proj.height / 2);
    d += `${!previous || jump ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    previous = p;
  }
  return closed && d ? `${d}Z` : d;
}

function circlePoints(ra, dec, radius, count = 180) {
  return Array.from({ length: count + 1 }, (_, i) => offsetPoint(ra, dec, radius, (360 * i) / count));
}

function fmtRAShort(deg) {
  const minutes = Math.round(wrap360(deg) * 4);
  const h = Math.floor(minutes / 60) % 24, m = minutes % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/* Graticule, Galactic plane and labels as SVG for any projection above. */
function skyGridSVG(proj, { step = 30, raStep = step } = {}) {
  const parts = [];
  if (proj.kind === "hammer") {
    const edge = (sign) => Array.from({ length: 91 }, (_, i) => proj.forward(180 + sign * 179.999, -90 + i * 2));
    const ring = [...edge(1), ...edge(-1).reverse()];
    parts.push(`<path class="outline" d="${ring.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("")}Z"/>`);
  } else if (proj.radius > 100) {
    parts.push(`<circle class="outline" cx="${proj.cx}" cy="${proj.cy}" r="${(2 * proj.scale).toFixed(1)}"/>`);
  }
  const fine = proj.kind === "hammer" ? 3 : Math.max(0.25, Math.min(2, proj.radius / 40));
  const labels = [];
  for (let ra = 0; ra < 360; ra += raStep) {
    const points = [];
    for (let dec = -90 + step; dec <= 90 - step + 1e-9; dec += fine) points.push([ra || 0.001, dec]);
    parts.push(`<path class="grat" d="${skyPath(proj, points)}"/>`);
    if (proj.kind !== "hammer") labels.push({ points, text: fmtRAShort(ra), side: "bottom" });
  }
  for (let dec = -90 + step; dec < 90; dec += step) {
    const points = [];
    for (let ra = 0.001; ra <= 360; ra += fine) points.push([ra, dec]);
    parts.push(`<path class="grat" d="${skyPath(proj, points)}"/>`);
    if (proj.kind !== "hammer") labels.push({ points, text: `${dec > 0 ? "+" : ""}${Math.round(dec)}°`, side: "left" });
  }
  parts.push(`<path class="galactic" d="${skyPath(proj, Array.from({ length: 721 }, (_, i) => galacticToEquatorial(i / 2, 0)))}"/>`);
  if (proj.kind === "hammer") {
    for (let h = 2; h < 24; h += 4) {
      const [x, y] = proj.forward(h * 15, 0);
      parts.push(`<text class="label" x="${x}" y="${y + 14}" text-anchor="middle">${h}h</text>`);
    }
    for (const dec of [-60, -30, 30, 60]) {
      const [x, y] = proj.forward(359.5, dec);
      parts.push(`<text class="label" x="${x - 6}" y="${y + 4}" text-anchor="end">${dec > 0 ? "+" : ""}${dec}°</text>`);
    }
  } else {
    // Label parallels where they meet the left edge and meridians at the bottom edge only.
    const margin = 12, band = 34, placed = [];
    for (const { points, text, side } of labels) {
      let best = null;
      for (const [ra, dec] of points) {
        const p = proj.forward(ra, dec);
        if (!p || p[0] < margin || p[0] > proj.width - margin || p[1] < margin || p[1] > proj.height - margin) continue;
        if (!best || (side === "left" ? p[0] < best[0] : p[1] > best[1])) best = p;
      }
      if (!best) continue;
      if (side === "left" ? best[0] > margin + band : best[1] < proj.height - margin - band) continue;
      if (placed.some(([x, y]) => Math.hypot(x - best[0], y - best[1]) < 38)) continue;
      placed.push(best);
      parts.push(side === "left"
        ? `<text class="label" x="${(best[0] + 3).toFixed(1)}" y="${(best[1] - 3).toFixed(1)}">${text}</text>`
        : `<text class="label" x="${best[0].toFixed(1)}" y="${(best[1] - 4).toFixed(1)}" text-anchor="middle">${text}</text>`);
    }
  }
  return parts.join("");
}

function gridStep(radius) {
  if (radius <= 6) return 1;
  if (radius <= 14) return 2;
  if (radius <= 30) return 5;
  if (radius <= 60) return 10;
  if (radius <= 100) return 15;
  return 30;
}

function cssRGB(variable) {
  const probe = document.createElement("span");
  probe.style.color = `var(${variable})`;
  document.body.appendChild(probe);
  const match = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0];
  probe.remove();
  return match.slice(0, 3).map(Number);
}

function skyColors() {
  return {
    sky: cssRGB("--panel-2"), below: cssRGB("--bg"), reach: cssRGB("--green"), twilight: cssRGB("--amber"),
    region: cssRGB("--blue"), hit: cssRGB("--accent"), limit: cssRGB("--amber"), horizon: cssRGB("--muted"),
  };
}

/* Per-pixel layer on a canvas: what DOT can reach at a given time, the sky that never
   rises above the limit (hatched), and the filled error region. */
function createSkyCanvas(canvas, proj, { minAlt = 20, region = null } = {}) {
  const k = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(proj.width * k);
  canvas.height = Math.round(proj.height * k);
  const W = canvas.width, H = canvas.height, count = W * H;
  const sinDec = new Float32Array(count), cosDec = new Float32Array(count);
  const sinRA = new Float32Array(count), cosRA = new Float32Array(count);
  const flags = new Uint8Array(count); // 1 inside the projection, 2 never above minAlt, 4 inside region
  const limitDec = DOT.lat - (90 - minAlt);
  const cosR = region ? Math.cos(region.r * DEG) : 2;
  const rs = region ? Math.sin(region.dec * DEG) : 0, rc = region ? Math.cos(region.dec * DEG) : 0;
  const rsa = region ? Math.sin(region.ra * DEG) : 0, rca = region ? Math.cos(region.ra * DEG) : 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, sky = proj.inverse((x + 0.5) / k, (y + 0.5) / k);
      if (!sky) continue;
      let f = 1;
      sinDec[i] = Math.sin(sky[1] * DEG); cosDec[i] = Math.cos(sky[1] * DEG);
      sinRA[i] = Math.sin(sky[0] * DEG); cosRA[i] = Math.cos(sky[0] * DEG);
      if (sky[1] < limitDec && (x + y) % Math.round(8 * k) < k * 1.6) f |= 2;
      if (region && sinDec[i] * rs + cosDec[i] * rc * (cosRA[i] * rca + sinRA[i] * rsa) >= cosR) f |= 4;
      flags[i] = f;
    }
  }
  const context = canvas.getContext("2d");
  const image = context.createImageData(W, H);
  const degPerPixel = 1 / (DEG * proj.scale * k);

  function render(date, colors) {
    // Grid is J2000; remove the bulk of precession (≈0.36° in RA by 2026) by shifting the sidereal time.
    const lst = (lstDegrees(date) - (46.124 / 3600) * (daysSinceJ2000(date) / 365.25)) * DEG, sinLat = Math.sin(DOT.lat * DEG), cosLat = Math.cos(DOT.lat * DEG);
    const cosL = Math.cos(lst), sinL = Math.sin(lst), sinMin = Math.sin(minAlt * DEG);
    const dark = sunAltitude(date) < -17.7;   // tolerance for the night limits computed by astropy
    const reach = dark ? colors.reach : colors.twilight, reachMix = dark ? 0.24 : 0.14;
    const data = image.data, line = degPerPixel * 0.8;
    for (let i = 0; i < count; i++) {
      const o = i * 4, f = flags[i];
      if (!f) { data[o + 3] = 0; continue; }
      const sinAlt = sinLat * sinDec[i] + cosLat * cosDec[i] * (cosL * cosRA[i] + sinL * sinRA[i]);
      let [r, g, b] = sinAlt < 0 ? colors.below : colors.sky;
      const reachable = sinAlt >= sinMin;
      if (reachable) { r += (reach[0] - r) * reachMix; g += (reach[1] - g) * reachMix; b += (reach[2] - b) * reachMix; }
      if (f & 4) {
        const col = reachable ? colors.hit : colors.region, m = reachable ? 0.55 : 0.32;
        r += (col[0] - r) * m; g += (col[1] - g) * m; b += (col[2] - b) * m;
      }
      if (f & 2) { r += (colors.horizon[0] - r) * 0.35; g += (colors.horizon[1] - g) * 0.35; b += (colors.horizon[2] - b) * 0.35; }
      if (Math.abs(sinAlt - sinMin) < 0.03 || Math.abs(sinAlt) < 0.03) {
        const alt = Math.asin(sinAlt) / DEG;
        if (Math.abs(alt - minAlt) < line) [r, g, b] = colors.limit;
        else if (Math.abs(alt) < line) [r, g, b] = colors.horizon;
      }
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    return { dark };
  }
  return { render };
}

/* Area-uniform sample of a circular region (Fibonacci spiral), for "how much of it can DOT see". */
function regionSamples(ra, dec, radius, count = 800) {
  const golden = Math.PI * (3 - Math.sqrt(5)), cosR = Math.cos(radius * DEG), out = [];
  for (let i = 0; i < count; i++) {
    const dist = Math.acos(1 - ((i + 0.5) / count) * (1 - cosR)) / DEG;
    out.push(offsetPoint(ra, dec, dist, ((i * golden) / DEG) % 360));
  }
  return out;
}

function reachableShare(samples, date, minAlt = 20) {
  let hit = 0;
  for (const [ra, dec] of samples) if (altitudeJ2000(ra, dec, date) >= minAlt) hit++;
  return hit / samples.length;
}

/* Range slider bound to a time span. */
function timeSlider(input, start, end, stepMinutes, onChange) {
  input.step = stepMinutes;
  const setRange = (a, b) => { start = a; end = b; input.min = 0; input.max = Math.round((end - start) / 60000); };
  setRange(start, end);
  const set = (ms) => { input.value = Math.round((Math.max(start, Math.min(end, ms)) - start) / 60000); onChange(start + input.value * 60000); };
  input.addEventListener("input", () => onChange(start + Number(input.value) * 60000));
  return { set, setRange, value: () => start + Number(input.value) * 60000 };
}

/* ---------------- nights by IST calendar date ---------------- */
const IST_SHIFT = 5.5 * 3600000;
function istDateString(ms) { return new Date(ms + IST_SHIFT).toISOString().slice(0, 10); }
function shiftDateString(dateStr, days) { return new Date(Date.parse(`${dateStr}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10); }

/* The night that begins on the evening of an IST calendar date. */
function nightOfDate(dateStr) {
  return nightReport(new Date(Date.parse(`${dateStr}T18:00:00+05:30`)));
}

/* "Tonight": the night containing now, or the coming one once the Sun is up. */
function currentNight(now = new Date()) {
  let report = nightReport(now);
  const sunrise = report.twilight.sun.morning;
  if (sunrise && now >= sunrise) report = nightReport(new Date(report.end + 60000));
  return report;
}

function setFooterUpdated(iso) {
  const node = document.getElementById("updated");
  if (node && iso) node.textContent = `Data updated ${fmtIST(iso)} IST (${fmtAgo(iso)})`;
}

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    if (button) { button.classList.add("done"); button.title = "Copied"; setTimeout(() => { button.classList.remove("done"); button.title = "Copy coordinates"; }, 1200); }
  } catch { /* clipboard unavailable (non-HTTPS preview) */ }
}

/* ---------------- DOT instruments ---------------- */
// Fields of view as used by the DOT Transient Monitor (github.com/Yashandyash30/dot-transient-monitor).
const DOT_INSTRUMENTS = [
  { name: "SPIM", fov: 6.5, use: "Optical imaging", label: "SPIM (4K×4K side-port imager)",
    detail: "Side-Port Imager · 4K×4K CCD · 0.35–1 µm · Bessel UBVRI and SDSS ugriz" },
  { name: "ADFOSC", fov: 13.6, use: "Optical imaging and spectroscopy", label: "ADFOSC (4K×4K imager and spectrograph)",
    detail: "Faint Object Spectrograph and Camera · 4K×4K CCD · imaging and low-resolution spectra" },
  { name: "TANSPEC", fov: 1.0, use: "Optical–NIR imaging (r′ i′ Y J H Ks) and spectroscopy", spec: true, label: "TANSPEC (0.55–2.5 µm spectrograph, 1′ imager)",
    detail: "TIFR-ARIES Near Infrared Spectrometer · 0.55–2.5 µm spectra · 1′ imaging camera" },
  { name: "TIRCAM2", fov: 1.44, use: "NIR imaging", label: "TIRCAM2 (512×512 NIR imager)",
    detail: "TIFR-ARIES Near Infrared Imaging Camera-II · 512×512 InSb · 1–3.6 µm" },
];

function fmtArcmin(value) { return value >= 120 ? `${(value / 60).toFixed(1)}°` : `${value < 20 ? value.toFixed(1) : value.toFixed(0)}′`; }

function triageInstrument(inst, radiusArcsec) {
  if (!radiusArcsec) return { cls: "unknown", label: "Radius unquoted", note: "No error radius was reported for this position." };
  const r = radiusArcsec / 60, d = 2 * r;
  if (radiusArcsec <= 5) {
    return { cls: "fit", label: "One pointing",
      note: inst.spec ? `A ±${fmtRadius(radiusArcsec)} point source: image it in the ${fmtArcmin(inst.fov)} field, or put it on the slit for a spectrum.`
        : `A ±${fmtRadius(radiusArcsec)} point source: centre it in the ${fmtArcmin(inst.fov)} field.` };
  }
  // Imaging verdicts; a slit spectrum needs a position good to a few arcsec.
  const slit = inst.spec ? " A slit spectrum needs a sharper position." : "";
  if (d <= 0.8 * inst.fov) return { cls: "fit", label: "One pointing", note: `The ${fmtArcmin(d)} error circle fits inside the ${fmtArcmin(inst.fov)} field.${slit}` };
  if (d <= inst.fov) return { cls: "fit", label: "Tight fit", note: `The ${fmtArcmin(d)} error circle just fits the ${fmtArcmin(inst.fov)} field; its edge may be cut.${slit}` };
  const n = Math.ceil(d / (0.9 * inst.fov)), tiles = n * n;
  if (n <= 4) return { cls: "mosaic", label: `${n}×${n} mosaic`, note: `About ${tiles} pointings of ${fmtArcmin(inst.fov)} with 10% overlap cover the ${fmtArcmin(d)} circle.${slit}` };
  return { cls: "large", label: "Too large", note: `The ${fmtArcmin(d)} circle would need ${tiles > 1000 ? "thousands of" : `about ${tiles}`} pointings; wait for a sharper position.` };
}

/* Best imaging verdict for an error circle: the instrument that needs the fewest pointings. */
function bestImagingVerdict(radiusArcsec) {
  const score = (t) => t.label === "One pointing" ? 0 : t.label === "Tight fit" ? 1
    : t.cls === "mosaic" ? 1 + Number(t.label[0]) : t.cls === "large" ? 50 : 99;
  let best = null;
  for (const inst of DOT_INSTRUMENTS) {
    const t = triageInstrument(inst, radiusArcsec);
    if (!best || score(t) < score(best.t)) best = { inst, t };
  }
  return best;
}

/* A target through one night's dark time: windows above minAlt, best moment, Moon at that moment. */
function darkTrack(ra, dec, start, end, minAlt = 20, stepMinutes = 5) {
  const windows = [];
  let open = null, best = null;
  for (let t = start; t <= end; t += stepMinutes * 60000) {
    const alt = altitudeJ2000(ra, dec, new Date(t));
    const ok = alt >= minAlt;
    if (ok && open === null) open = t;
    if (open !== null && (!ok || t + stepMinutes * 60000 > end)) { windows.push([open, ok ? t : t - stepMinutes * 60000]); open = null; }
    if (!best || alt > best.alt) best = { t, alt };
  }
  const usable = windows.filter(([a, b]) => b - a >= 10 * 60000);
  let moonSep = null, moonUp = false;
  if (best) {
    const when = new Date(best.t), moon = moonPosition(when);
    moonSep = angularDistance(ra, dec, moon.ra, moon.dec);
    moonUp = moonAltitude(when) > 0;
  }
  const minutes = usable.reduce((sum, [a, b]) => sum + (b - a) / 60000, 0);
  return { windows: usable, minutes, best, moonSep, moonUp };
}

/* Gnomonic (tangent-plane) offset: xi east, eta north, both in degrees, from (ra0, dec0). */
function tangentToSky(ra0, dec0, xi, eta) {
  const x = xi * DEG, y = eta * DEG, d0 = dec0 * DEG;
  const dra = Math.atan2(x, Math.cos(d0) - y * Math.sin(d0));
  const dec = Math.atan(((Math.sin(d0) + y * Math.cos(d0)) * Math.cos(dra)) / (Math.cos(d0) - y * Math.sin(d0)));
  return [wrap360(ra0 + dra / DEG), dec / DEG];
}

/* Rotate an (east, north) offset by a position angle measured from north through east. */
function rotatePA(east, north, pa) {
  const p = pa * DEG;
  return [east * Math.cos(p) + north * Math.sin(p), -east * Math.sin(p) + north * Math.cos(p)];
}

/* ---------------- URL state and live updates ---------------- */
function urlParams() { return new URLSearchParams(location.search); }

/* Merge values into the address bar without reloading; empty values are removed. */
function setUrlParams(values) {
  const params = urlParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined || value === "") params.delete(key); else params.set(key, value);
  }
  const query = params.toString();
  history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
}

/* Poll a JSON file every `seconds` while the tab is visible, and at once when it comes back. */
function pollJSON(url, seconds, onData) {
  let timer = null;
  const tick = async () => {
    clearTimeout(timer);
    if (!document.hidden) {
      try { onData(await fetchJSON(url)); } catch { /* offline or mid-publish: try again later */ }
    }
    timer = setTimeout(tick, seconds * 1000);
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  timer = setTimeout(tick, seconds * 1000);
}

/* A dismissible banner fixed at the bottom of the page. */
function showBanner(html, { action = null, actionLabel = "", id = "live-banner" } = {}) {
  let node = document.getElementById(id);
  if (!node) {
    node = document.createElement("div");
    node.id = id; node.className = "live-banner"; node.setAttribute("role", "status");
    document.body.appendChild(node);
  }
  node.innerHTML = `<span class="pulse-dot"></span><span class="msg">${html}</span>${action ? `<button class="btn small primary" type="button">${esc(actionLabel)}</button>` : ""}<button class="icon-btn close" type="button" aria-label="Dismiss">✕</button>`;
  if (action) node.querySelector(".primary").onclick = action;
  node.querySelector(".close").onclick = () => node.remove();
  node.hidden = false;
  return node;
}

function setTitleCount(count) {
  const base = document.title.replace(/^\(\d+\) /, "");
  document.title = count ? `(${count}) ${base}` : base;
}

/* ---------------- light / dark switch ---------------- */
const systemLight = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

function activeTheme() {
  return document.documentElement.dataset.theme || (systemLight && systemLight.matches ? "light" : "dark");
}

/* Mark the theme in use, label the switch, and tell canvases to repaint. */
function applyTheme() {
  const theme = activeTheme(), next = theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.activeTheme = theme;
  const button = document.getElementById("theme-toggle");
  if (button) { button.title = `Switch to ${next} theme`; button.setAttribute("aria-label", button.title); }
  window.dispatchEvent(new Event("themechange"));
}

(function setupThemeToggle() {
  const button = document.getElementById("theme-toggle");
  if (button) button.addEventListener("click", () => {
    const next = activeTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("dot-theme", next); } catch { /* private mode */ }
    applyTheme();
  });
  if (systemLight) systemLight.addEventListener("change", () => { if (!document.documentElement.dataset.theme) applyTheme(); });
  document.documentElement.dataset.activeTheme = activeTheme();
  if (button) { const next = activeTheme() === "dark" ? "light" : "dark"; button.title = `Switch to ${next} theme`; button.setAttribute("aria-label", button.title); }
})();

/* ---------------- afterglow brightness ---------------- */
/* Bands close to r. DOT and DFOT usually start in r, so the fade fit tries r/R first,
   then the other red or unfiltered bands, and blue or infrared bands only after those. */
const R_BANDS = new Set(["r", "R"]);
const RED_BANDS = new Set(["r", "R", "clear", "VT_R", "L", "o", "c", "G", "w", "CR"]);
const bandRank = (band) => R_BANDS.has(band) ? 0 : RED_BANDS.has(band) ? 1 : 2;

const EARLY_SECONDS = 900;   // first 15 min: rising light or a reverse-shock flash, left out when later points exist
const STEEP_ALPHA = 2.2;     // decay after a jet break, used for the faint end of the range
const SN_REDSHIFT = 0.3;     // below this a supernova may follow, weeks after the burst

/* Power-law fade m(t) = a + b·log10(t) from reported detections (photometry rows are
   {t, mag, band, upper} or the compact [t, mag, band, upper] of events.json), the same
   rules as fit_decay() in dot_circulars.py. Bands are tried closest to r first: r or R,
   then other red bands (VT_R, clear, …) one at a time, then all red bands together,
   then blue or infrared bands; within each, the band with most points. The first with
   detections spread in time and a fade of α 0.2–3 is used; failing that, the latest
   red-band detection (else any) with the typical decay F ∝ t^-1 (b = 2.5). Detections
   in the first 15 minutes are left out when later ones exist.

   fit.range(t) gives [bright, faint]: up to the last detection both follow the fit;
   after it the bright end keeps the fitted slope and the faint end steepens to
   α = 2.2, as after a jet break. */
function fitDecay(photometry) {
  const rows = (photometry || []).map((p) => Array.isArray(p) ? { t: p[0], mag: p[1], band: p[2], upper: !!p[3] } : p);
  const all = rows.filter((p) => !p.upper && p.t > 0);
  if (!all.length) return null;
  const late = all.filter((p) => p.t >= EARLY_SECONDS);
  const det = late.length ? late : all;
  for (const p of rows) p.early = !p.upper && late.length > 0 && p.t > 0 && p.t < EARLY_SECONDS;
  const spread = (list) => list.length >= 2 && Math.max(...list.map((p) => p.t)) / Math.min(...list.map((p) => p.t)) >= 1.5;
  const byBand = {};
  for (const p of det) (byBand[p.band] ||= []).push(p);
  const singles = Object.entries(byBand).filter(([, list]) => spread(list))
    .sort((a, b) => bandRank(a[0]) - bandRank(b[0]) || b[1].length - a[1].length);
  const red = det.filter((p) => RED_BANDS.has(p.band));
  const pooled = spread(red) && new Set(red.map((p) => p.band)).size > 1 ? [["r-like", red]] : [];
  const candidates = [...singles.filter(([b]) => bandRank(b) < 2), ...pooled, ...singles.filter(([b]) => bandRank(b) === 2)];
  let fit = null;
  for (const [band, points] of candidates) {
    const xs = points.map((p) => Math.log10(p.t)), ys = points.map((p) => p.mag);
    const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
    const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx;
    if (b / 2.5 >= 0.2 && b / 2.5 <= 3) { fit = { a: my - b * mx, b, band, n: points.length, assumed: false }; break; }
  }
  if (!fit) {
    const last = (red.length ? red : det).reduce((x, y) => (y.t > x.t ? y : x));
    fit = { a: last.mag - 2.5 * Math.log10(last.t), b: 2.5, band: last.band, n: 1, assumed: true };
  }
  fit.alpha = fit.b / 2.5;
  fit.at = (seconds) => fit.a + fit.b * Math.log10(seconds);
  fit.tLast = Math.max(...det.map((p) => p.t));
  fit.range = (seconds) => {
    if (seconds <= fit.tLast) return [fit.at(seconds), fit.at(seconds)];
    const steep = fit.at(fit.tLast) + 2.5 * STEEP_ALPHA * Math.log10(seconds / fit.tLast);
    return [Math.min(fit.at(seconds), steep), Math.max(fit.at(seconds), steep)];
  };
  // A later upper limit that is fainter-than-predicted is fine; a brighter one means it faded faster.
  const pool = fit.band === "r-like" ? (p) => RED_BANDS.has(p.band) : (p) => p.band === fit.band;
  const lastDet = fit.tLast;
  fit.fasterFade = rows.some((p) => p.upper && p.t > lastDet && pool(p) && p.mag < fit.at(p.t) - 0.3);
  fit.rows = rows;
  return fit;
}

function fmtMagRange([bright, faint]) {
  return faint - bright < 0.05 ? bright.toFixed(1) : `${bright.toFixed(1)}–${faint.toFixed(1)}`;
}

/* The moment a night's expected brightness is quoted for: the target's best moment, or now
   once that has passed. After the last window it is the best moment again, or the end of the
   window when the burst came later than that; null when the burst came after every window. */
function brightnessTime(track, trigger, now = Date.now()) {
  if (!track.best || !track.windows.length) return null;
  const end = track.windows[track.windows.length - 1][1];
  const t = now <= end ? Math.max(track.best.t, now) : track.best.t > trigger ? track.best.t : end;
  return t > trigger ? t : null;
}

/* ---------------- DOT exposure estimate ----------------
   A simple CCD signal-to-noise model with assumed numbers. They are rough: change them
   here when better values for DOT are known. */
const DOT_PHOT = {
  area_m2: 9.5,                 // 3.6 m primary minus the central obstruction
  seeing: 1.2,                  // arcsec FWHM; aperture radius = 1 FWHM holds ~70% of the light
  skyDark: 21.0,                // r mag per arcsec², moonless Devasthal sky
  bands: {
    // photons s⁻¹ m⁻² for AB = 0 through the filter, moonless sky (AB mag/arcsec²), extinction per airmass
    r: { photonsAB0: 1.21e10, skyDark: 21.0, extinction: 0.12 },   // ~1400 Å r filter
    J: { photonsAB0: 7.0e9, skyDark: 16.8, extinction: 0.10 },     // ~0.16 µm J; sky ≈ 15.9 Vega, the Moon barely matters
  },
  instruments: {
    // atmosphere-free throughput per band (optics × filter × detector QE), read noise (e⁻), pixel (arcsec)
    SPIM: { r: 0.25, readNoise: 6, pixel: 0.2 },                    // 0.1″ pixels, binned 2×2
    ADFOSC: { r: 0.18, readNoise: 6, pixel: 0.25 },
    // TANSPEC imaging camera (H1RG): effective values fitted to the measured limits in
    // Sharma et al. 2022 (PASP 134, 085002), Table 6 and §8.2.3: S/N 10 at r′ 22.5 in 1 h and
    // 20.5 in 10 min, S/N 3 at r′ 23.7 in 2 h; S/N 10 at J 20.5 (Vega, 21.4 AB) in 1 h and
    // 19.7 in 10 min; 1″ seeing, elevation ~50°. The fit lands within ~0.4 mag of each.
    TANSPEC: { r: 0.006, J: 0.10, readNoise: 15, pixel: 0.245 },
  },
};
/* Afterglow colour for J: F_ν ∝ ν^−0.75 between r (0.62 µm) and J (1.25 µm) gives
   r − J ≈ 0.57 (AB), without dust in the host. */
const AFTERGLOW_R_MINUS_J = 0.57;

/* Sky brightness in r with the Moon, from the Krisciunas & Schaefer (1991, PASP 103, 1033)
   moonlight model: Moon phase, Moon and target altitudes and their separation give the
   brightening in V. Scattered moonlight is bluer than the dark sky, so r brightens by about
   0.65 of the V change (measured night-sky tables give 0.55–0.7 for R).
   { fraction, sep, moonAlt, targetAlt } in degrees; returns r mag/arcsec². */
const SKY_MOON = { kV: 0.2, darkV: 21.5, rOverV: 0.65 };
function skyBrightness({ fraction, sep, moonAlt, targetAlt }) {
  if (!(moonAlt > 0) || !(fraction > 0)) return DOT_PHOT.skyDark;
  const { kV, darkV, rOverV } = SKY_MOON;
  const alpha = Math.acos(Math.min(1, Math.max(-1, 2 * fraction - 1))) / DEG;        // phase angle, 0 = full
  const moonI = 10 ** (-0.4 * (3.84 + 0.026 * alpha + 4e-9 * alpha ** 4));
  const rho = Math.max(sep || 90, 1);
  const scatter = 10 ** 5.36 * (1.06 + Math.cos(rho * DEG) ** 2) + 10 ** (6.15 - rho / 40);
  const X = (alt) => 1 / Math.sqrt(1 - 0.96 * Math.sin((90 - Math.max(alt, 5)) * DEG) ** 2);
  const moonB = scatter * moonI * 10 ** (-0.4 * kV * X(moonAlt)) * (1 - 10 ** (-0.4 * kV * X(targetAlt)));  // nanolamberts
  const darkB = 34.08 * Math.exp(20.7233 - 0.92104 * darkV);
  const dV = 2.5 * Math.log10((moonB + darkB) / darkB);
  return DOT_PHOT.skyDark - rOverV * dV;
}

/* Seconds for a point source of magnitude mag to reach S/N = snr. */
function exposureSeconds(mag, { instrument = "SPIM", band = "r", snr = 10, sky, airmass = 1.2 } = {}) {
  const P = DOT_PHOT, inst = P.instruments[instrument], filt = P.bands[band];
  const zero = filt.photonsAB0 * P.area_m2 * (inst[band] || 0.2);   // e⁻/s at mag 0
  const aperture = Math.PI * P.seeing ** 2;                     // arcsec²
  const S = 0.7 * zero * 10 ** (-0.4 * (mag + filt.extinction * airmass));
  const B = zero * aperture * 10 ** (-0.4 * (sky ?? filt.skyDark));
  const npix = aperture / inst.pixel ** 2, R2 = npix * inst.readNoise ** 2;
  // snr² (S t + B t + R²) = S² t²  →  quadratic in t
  const a = S * S, b = -(snr * snr) * (S + B), c = -(snr * snr) * R2;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

function fmtExposure(seconds) {
  if (!isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.max(5, Math.round(seconds / 5) * 5)} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${(seconds / 3600).toFixed(seconds < 36000 ? 1 : 0)} h`;
}

/* What DOT can do with a source in this r range [bright, faint], with the r sky and airmass
   at that time. Times are given for both ends. TANSPEC is also given in J, with J from the
   typical afterglow colour. */
function exposureAdvice([bright, faint], sky, airmass) {
  const imaging = [["SPIM", "r"], ["ADFOSC", "r"], ["TANSPEC", "r"], ["TANSPEC", "J"]].map(([inst, band]) => {
    const mags = [bright, faint].map((m) => (band === "J" ? m - AFTERGLOW_R_MINUS_J : m));
    const opts = { instrument: inst, band, sky: band === "r" ? sky : undefined, airmass };
    const s5 = mags.map((m) => exposureSeconds(m, { ...opts, snr: 5 })), s10 = mags.map((m) => exposureSeconds(m, { ...opts, snr: 10 }));
    // Green when even the faint end is quick, amber when at least the bright end is reachable.
    const ok = (i) => s10[i] <= 1800 ? "fit" : s5[i] <= 3600 ? "mosaic" : "large";
    const cls = ok(1) === "fit" ? "fit" : ok(0) !== "large" || ok(1) === "mosaic" ? "mosaic" : "large";
    return { inst, band, mags, s5, s10, cls };
  });
  const verdict = (mag) => mag <= 20 ? { cls: "fit", label: "Feasible", note: "A low-resolution ADFOSC spectrum with S/N ≈ 10 in well under an hour." }
    : mag <= 21.5 ? { cls: "mosaic", label: "Long exposure", note: "An ADFOSC spectrum needs about 1–2 hours; redshift from strong lines only." }
      : { cls: "large", label: "Too faint", note: "Too faint for a useful ADFOSC spectrum; image it instead." };
  const vb = verdict(bright), vf = verdict(faint);
  const spec = vb.label === vf.label ? vb
    : { cls: "mosaic", label: `${vb.label} at ${bright.toFixed(1)} · ${vf.label.toLowerCase()} at ${faint.toFixed(1)}`, note: vb.note };
  return { imaging, spec };
}

/* "18 min – 6.3 h" for the bright and faint ends, one value when they round the same. */
function fmtExposureRange([a, b]) {
  const fa = fmtExposure(a), fb = fmtExposure(b);
  return fa === fb ? fa : `${fa} – ${fb}`;
}

/* Airmass from altitude (Kasten & Young 1989). */
function airmassAt(alt) {
  return alt <= 0 ? Infinity : 1 / (Math.sin(alt * DEG) + 0.50572 * (alt + 6.07995) ** -1.6364);
}

/* ---------------- mission colours ----------------
   Fixed order, never cycled: the three missions seen most get the first three slots,
   which stay distinct even when every pair can meet (sky map). Values live in style.css. */
const MISSIONS = ["Fermi", "Einstein Probe", "SVOM", "Swift", "INTEGRAL", "Other"];
const MISSION_COLOR = { Fermi: "var(--m1)", "Einstein Probe": "var(--m2)", SVOM: "var(--m3)", Swift: "var(--m4)", INTEGRAL: "var(--m5)", Other: "var(--muted)" };
const MISSION_SHORT = { Fermi: "Fermi", "Einstein Probe": "EP", SVOM: "SVOM", Swift: "Swift", INTEGRAL: "INTEGRAL", Other: "Other" };
function missionBadge(instrument) {
  const m = mission(instrument);
  return `<span class="mission-badge" style="--mc:${MISSION_COLOR[m]}">${esc(MISSION_SHORT[m])}</span>`;
}

/* ---------------- cloud forecast for Devasthal (Open-Meteo: free, no key) ----------------
   One request per browser session (cached 30 min): hourly total, low, mid and high cloud,
   humidity and wind for four days. Only the site's public coordinates are sent. */
const CLOUD_URL = `https://api.open-meteo.com/v1/forecast?latitude=${DOT.lat}&longitude=${DOT.lon}&elevation=2450`
  + "&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,wind_speed_10m&forecast_days=4&timezone=GMT&timeformat=unixtime";
let cloudPromise = null;
function cloudForecast() {
  if (cloudPromise) return cloudPromise;
  cloudPromise = (async () => {
    try {
      const cached = JSON.parse(sessionStorage.getItem("dot-clouds") || "null");
      if (cached && Date.now() - cached.fetched < 30 * 60000) return cached;
    } catch { /* no storage */ }
    const response = await fetch(CLOUD_URL);
    if (!response.ok) throw new Error(`forecast ${response.status}`);
    const h = (await response.json()).hourly;
    const data = { fetched: Date.now(), t: h.time.map((s) => s * 1000), total: h.cloud_cover, low: h.cloud_cover_low,
      mid: h.cloud_cover_mid, high: h.cloud_cover_high, rh: h.relative_humidity_2m, wind: h.wind_speed_10m };
    try { sessionStorage.setItem("dot-clouds", JSON.stringify(data)); } catch { /* full */ }
    return data;
  })().catch(() => null);
  return cloudPromise;
}

/* Forecast averaged over [a, b] (ms), or null when the span is outside the forecast. */
function cloudOver(fc, a, b) {
  if (!fc || !fc.t.length || b > fc.t[fc.t.length - 1] + 3600000 || a < fc.t[0] - 3600000) return null;
  const idx = fc.t.map((t, i) => i).filter((i) => fc.t[i] >= a - 1800000 && fc.t[i] <= b + 1800000);
  if (!idx.length) return null;
  const mean = (key) => idx.reduce((s, i) => s + (fc[key][i] ?? 0), 0) / idx.length;
  return { total: mean("total"), low: mean("low"), mid: mean("mid"), high: mean("high"), rh: mean("rh"),
    wind: Math.max(...idx.map((i) => fc.wind[i] ?? 0)), hours: idx.length };
}

function cloudClass(pct) {
  return pct < 20 ? { cls: "clear", text: "Clear" } : pct < 50 ? { cls: "some", text: "Some cloud" }
    : pct < 80 ? { cls: "cloudy", text: "Cloudy" } : { cls: "overcast", text: "Overcast" };
}

function cloudChip(c) {
  if (!c) return "";
  const k = cloudClass(c.total);
  return `<span class="cloud-chip ${k.cls}" title="Forecast cloud ${Math.round(c.total)}% (low ${Math.round(c.low)}%, mid ${Math.round(c.mid)}%, high ${Math.round(c.high)}%) · humidity ${Math.round(c.rh)}% · wind up to ${Math.round(c.wind)} km/h · Open-Meteo">${k.text} · ${Math.round(c.total)}%</span>`;
}
