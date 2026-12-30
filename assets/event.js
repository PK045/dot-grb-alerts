/* Single-trigger page: facts, visibility chart, Aladin sky view, history, Circulars. */
"use strict";

const KIND_LABEL = {
  notice: "GCN notice", initial: "First DOT alert", detection: "Also detected", refinement: "Refined position",
  candidate: "Counterpart candidate", region: "Search region", gbm_correction: "GBM correction",
  counterpart_confirmation: "Counterpart confirmed", circular: "From the Circulars",
};
let record = null;
let minAlt = 20, dfotAlt = 30;
// What the address bar remembers: night, time, sky tab, zoom and instrument field.
const view = { night: "", t: "", tab: "", zoom: "", inst: null, pa: 0, mosaic: null };

function readViewParams() {
  const p = urlParams();
  view.night = /^\d{4}-\d{2}-\d{2}$/.test(p.get("night") || "") ? p.get("night") : "";
  view.t = /^\d{2}:?\d{2}$/.test(p.get("t") || "") ? p.get("t").replace(":", "") : "";
  view.tab = ["context", "images"].includes(p.get("view")) ? p.get("view") : "";
  view.zoom = ["region", "wide", "all"].includes(p.get("zoom")) ? p.get("zoom") : "";
  view.inst = p.has("inst") ? p.get("inst").replace(/^4K×4K Imager$/, "SPIM") : null;   // old links
  view.pa = Number(p.get("pa")) || 0;
  view.mosaic = p.has("mosaic") ? p.get("mosaic") === "1" : null;
}

let urlTimer = null, urlPending = {};
function rememberView(values) {
  Object.assign(urlPending, values);
  clearTimeout(urlTimer);
  // Browsers limit how often the URL may change, so batch the updates.
  urlTimer = setTimeout(() => { setUrlParams(urlPending); urlPending = {}; }, 250);
}

/* "0230" on the night of dateStr: times before noon belong to the next calendar day. */
function nightTimeMs(dateStr, hhmm) {
  const h = Number(hhmm.slice(0, 2)), m = Number(hhmm.slice(2, 4));
  const day = h < 12 ? shiftDateString(dateStr, 1) : dateStr;
  return Date.parse(`${day}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:30`);
}

const COUNTERPART_LABEL = { optical: "Optical counterpart", xray: "X-ray position", radio: "Radio counterpart" };

/* The position everything on the page uses: a counterpart reported in a Circular when
   there is one, else the best notice position. */
function bestPosition() {
  const c = record.counterpart;
  if (c) return { ra: c.ra, dec: c.dec, radius_arcsec: c.radius_arcsec, instrument: `${COUNTERPART_LABEL[c.kind]} (GCN ${c.circular})`, counterpart: c };
  return record.best || {};
}

function isBest(entry) {
  const best = record.best || {};
  return entry.ra === best.ra && entry.dec === best.dec && entry.radius_arcsec === best.radius_arcsec && entry.instrument === best.instrument;
}

/* ---------------- header + facts ---------------- */
function renderHead() {
  const title = record.event_name || record.name;
  document.title = `${title} · DOT GRB Alerts`;
  document.getElementById("ev-eyebrow").textContent = record.event_name ? record.name : "GRB trigger";
  document.getElementById("ev-title").textContent = title;
  const meta = [
    `<span>${missionBadge(record.instrument)} ${esc(record.instrument)}</span>`,
    `<span>Trigger <code>${esc(record.trigger_id)}</code></span>`,
    `<span>${fmtUTC(record.trigger_time)}</span>`,
    `<span class="muted">${fmtAgo(record.trigger_time)}</span>`,
  ];
  for (const alias of record.aliases || []) meta.push(`<span class="tag">${esc(alias)}</span>`);
  if (record.high_z && !record.nature) meta.push(`<a class="tag kind highz" href="#cp-card" title="${esc(highZTitle(record.high_z))}">High z?</a>`);
  if (record.nature) {
    const what = record.nature.label === "Not a GRB" ? "not a GRB" : `${record.nature.label.toLowerCase()}, not a GRB`;
    meta.push(`<span class="tag nature">🚫 <a href="https://gcn.nasa.gov/circulars/${esc(String(record.nature.circular))}" target="_blank" rel="noopener">GCN ${esc(String(record.nature.circular))}</a>: ${esc(what)}</span>`);
  }
  document.getElementById("ev-meta").innerHTML = meta.join("");
  renderLive();
}

function renderLive() {
  const vis = record.visibility || {};
  const live = windowState(vis.windows);
  document.getElementById("ev-status").innerHTML = statusBadge(record.status, vis.windows, record.nature);
  const countdown = document.getElementById("ev-countdown");
  const sub = document.getElementById("ev-countdown-sub");
  if (live.state === "open" || live.state === "future") {
    countdown.textContent = live.text;
    sub.textContent = `${fmtIST(new Date(live.start), "time")}–${fmtIST(new Date(live.end), "time")} IST`;
  } else {
    countdown.textContent = "";
    sub.textContent = vis.windows && vis.windows.length ? "Its DOT windows have passed" : "";
  }
}

function renderFacts() {
  const best = bestPosition();
  const detections = record.detections || [];
  const raDec = best.ra === null || best.ra === undefined ? "—"
    : `<span class="mono">${fmtRA(best.ra)}</span> <span class="mono">${fmtDec(best.dec)}</span>`;
  const copy = best.ra !== null && best.ra !== undefined
    ? ` <button class="icon-btn copy" id="copy-coords" title="Copy coordinates" aria-label="Copy coordinates"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="5" width="9" height="9" rx="2"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg></button>` : "";
  const facts = [
    ["Best position (J2000)", raDec + copy, best.ra !== null && best.ra !== undefined ? `${best.ra.toFixed(5)}°, ${best.dec.toFixed(5)}°` : ""],
    ["Error radius", esc(fmtRadius(best.radius_arcsec)), esc(best.instrument || "")],
    ["Trigger time (IST)", fmtIST(record.trigger_time), fmtUTC(record.trigger_time)],
    ["Detected by", detections.map((d) => esc(d.instrument)).join(", ") || esc(record.instrument),
      detections.length > 1 ? `${detections.length} triggers` : `Trigger ${esc(record.trigger_id)}`],
  ];
  document.getElementById("facts").innerHTML = facts.map(([label, value, sub]) =>
    `<div class="fact"><div class="eyebrow">${label}</div><div class="v">${value}</div><div class="v2">${sub}</div></div>`).join("");
  const button = document.getElementById("copy-coords");
  if (button) button.addEventListener("click", () => copyText(`${fmtRA(best.ra)} ${fmtDec(best.dec)}`, button));
}

/* ---------------- instrument triage ---------------- */
function renderTriage() {
  const best = bestPosition();
  if (best.ra === null || best.ra === undefined) { document.getElementById("triage-card").hidden = true; return; }
  document.getElementById("triage-hint").textContent = best.counterpart
    ? `For the ${COUNTERPART_LABEL[best.counterpart.kind].toLowerCase()} from GCN ${best.counterpart.circular} (±${fmtRadius(best.radius_arcsec)})`
    : best.radius_arcsec
    ? `For the ${fmtRadius(best.radius_arcsec)} ${best.instrument || ""} error circle`.replace(/\s+error/, " error")
    : "Position without a quoted error radius";
  document.getElementById("triage").innerHTML = DOT_INSTRUMENTS.map((inst) => {
    const t = triageInstrument(inst, best.radius_arcsec);
    return `<div class="triage-item ${t.cls}"><div class="row1"><strong title="${esc(inst.detail)}">${esc(inst.name)}</strong><span class="verdict">${esc(t.label)}</span></div>
      <div class="row2"><span class="mono">${fmtArcmin(inst.fov)}</span> · ${esc(inst.use)}</div><div class="row2 detail">${esc(inst.detail)}</div><div class="row3">${esc(t.note)}</div></div>`;
  }).join("");
}

/* ---------------- visibility chart ---------------- */
const ZENITH_LIMIT = 86;   // DOT cannot track through the last few degrees around the zenith.
function renderChart(vis = record.visibility) {
  const svg = document.getElementById("chart");
  if (!svg) return;
  if (!vis || !vis.curve) {
    svg.outerHTML = `<div class="notice-box">No visibility data for this trigger.</div>`;
    return;
  }
  const best = bestPosition();
  const { t0, step_min: step, target, moon, sun } = vis.curve;
  const start = Date.parse(t0), n = target.length;
  // Main altitude panel on top, Moon-distance strip below it.
  const W = 920, H = 470, L = 46, R = 58, T = 30, ph = 300, S = T + ph + 30, sh = 66;
  const pw = W - L - R;
  const tx = (ms) => L + ((ms - start) / ((n - 1) * step * 60000)) * pw;
  const xi = (i) => L + (i / (n - 1)) * pw;
  const ya = (alt) => T + ((90 - Math.max(0, Math.min(90, alt))) / 90) * ph;
  const ys = (sep) => S + (1 - sep / 180) * sh;
  const timeAt = (i) => new Date(start + i * step * 60000);
  const sep = target.map((_, i) => { const m = moonPosition(timeAt(i)); return angularDistance(best.ra, best.dec, m.ra, m.dec); });
  const parts = [
    `<defs><pattern id="keyhole-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="var(--red)" stroke-width="1.4" opacity=".55"/></pattern></defs>`,
    `<rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="var(--panel-2)"/>`,
    `<rect x="${L}" y="${S}" width="${pw}" height="${sh}" fill="var(--panel-2)"/>`,
  ];

  // Daylight and twilight bands from the Sun's altitude, in both panels.
  const band = (test, fill, opacity) => {
    let from = null;
    for (let i = 0; i <= n; i++) {
      const on = i < n && test(sun[i]);
      if (on && from === null) from = i;
      if (!on && from !== null) {
        const w = xi(i - 1) - xi(from) + pw / (n - 1);
        parts.push(`<rect x="${xi(from)}" y="${T}" width="${w}" height="${ph}" fill="${fill}" opacity="${opacity}"/>`);
        parts.push(`<rect x="${xi(from)}" y="${S}" width="${w}" height="${sh}" fill="${fill}" opacity="${opacity}"/>`);
        from = null;
      }
    }
  };
  band((s) => s > -0.833, "var(--amber)", 0.16);
  band((s) => s <= -0.833 && s > -18, "var(--amber)", 0.07);

  for (const [a, b] of vis.windows || []) {
    const x1 = tx(Date.parse(a)), x2 = tx(Date.parse(b));
    parts.push(`<rect class="window" x="${x1}" y="${T}" width="${Math.max(1, x2 - x1)}" height="${ph}"/>`);
    parts.push(`<rect x="${x1}" y="${T - 12}" width="${Math.max(2, x2 - x1)}" height="6" rx="3" fill="var(--green)"/>`);
  }
  // Zenith keyhole: the target cannot be tracked above ZENITH_LIMIT.
  parts.push(`<rect x="${L}" y="${ya(90)}" width="${pw}" height="${ya(ZENITH_LIMIT) - ya(90)}" fill="url(#keyhole-hatch)"/>`);
  parts.push(`<line class="keyhole" x1="${L}" x2="${L + pw}" y1="${ya(ZENITH_LIMIT)}" y2="${ya(ZENITH_LIMIT)}"/>`);
  for (const alt of [0, 30, 60, 90]) {
    parts.push(`<line class="axis" x1="${L}" x2="${L + pw}" y1="${ya(alt)}" y2="${ya(alt)}" stroke-width="${alt ? 0.7 : 1.2}"/>`);
    parts.push(`<text x="${L - 8}" y="${ya(alt) + 4}" text-anchor="end">${alt}°</text>`);
  }
  for (const airmass of [1.0, 1.2, 1.5, 2.0, 3.0]) {
    const alt = Math.asin(1 / airmass) / DEG;
    parts.push(`<line class="axis" x1="${L + pw}" x2="${L + pw + 4}" y1="${ya(alt)}" y2="${ya(alt)}"/>`);
    parts.push(`<text x="${L + pw + 8}" y="${ya(alt) + 4}">${airmass.toFixed(1)}</text>`);
  }
  parts.push(`<text x="${L + pw + 8}" y="${T - 10}">airmass</text>`);
  parts.push(`<line class="limit" x1="${L}" x2="${L + pw}" y1="${ya(minAlt)}" y2="${ya(minAlt)}"/>`);
  if (dfotAlt !== minAlt) parts.push(`<line class="limit-dfot" x1="${L}" x2="${L + pw}" y1="${ya(dfotAlt)}" y2="${ya(dfotAlt)}"/>`);

  // Moon-distance strip: shaded below 30°, where scattered moonlight matters most.
  parts.push(`<rect x="${L}" y="${ys(30)}" width="${pw}" height="${ys(0) - ys(30)}" fill="var(--red)" opacity=".1"/>`);
  for (const value of [0, 90, 180]) {
    parts.push(`<line class="axis" x1="${L}" x2="${L + pw}" y1="${ys(value)}" y2="${ys(value)}" stroke-width="${value ? 0.6 : 1}"/>`);
    parts.push(`<text x="${L - 8}" y="${ys(value) + 4}" text-anchor="end">${value}°</text>`);
  }
  parts.push(`<text x="${L + 6}" y="${S - 6}" class="chart-title">Distance from the Moon</text>`);
  const sepPath = (keep) => {
    let d = "", pen = false;
    sep.forEach((value, i) => {
      if (!keep(i)) { pen = false; return; }
      d += `${pen ? "L" : "M"}${xi(i).toFixed(1)},${ys(value).toFixed(1)}`;
      pen = true;
    });
    return d;
  };
  const up = sepPath((i) => moon[i] > 0), down = sepPath((i) => moon[i] <= 0);
  if (down) parts.push(`<path class="sep set" d="${down}"/>`);
  if (up) parts.push(`<path class="sep" d="${up}"/>`);

  // Hour ticks every 2 h in IST (UTC+5:30), under the strip.
  const end = start + (n - 1) * step * 60000, shift = 5.5 * 3600000, two = 7200000;
  for (let ms = Math.ceil((start + shift) / two) * two - shift; ms <= end; ms += two) {
    const x = tx(ms);
    parts.push(`<line class="axis" x1="${x}" x2="${x}" y1="${S + sh}" y2="${S + sh + 5}"/>`);
    parts.push(`<text x="${x}" y="${S + sh + 20}" text-anchor="middle">${fmtIST(new Date(ms), "time")}</text>`);
  }
  parts.push(`<text x="${L + pw}" y="${H - 2}" text-anchor="end">IST</text>`);

  const line = (values, cls) => {
    let d = "", pen = false;
    values.forEach((alt, i) => {
      if (alt < 0) { pen = false; return; }
      d += `${pen ? "L" : "M"}${xi(i).toFixed(1)},${ya(alt).toFixed(1)}`;
      pen = true;
    });
    if (d) parts.push(`<path class="${cls}" d="${d}"/>`);
  };
  const radius = (best.radius_arcsec || 0) / 3600;
  if (radius >= 0.5) {
    // Every point of a circle of radius r around the centre lies within ±r of its altitude.
    const upper = target.map((a) => Math.min(90, a + radius)), lower = target.map((a) => Math.max(0, a - radius));
    let d = "";
    for (let i = 0; i < n; i++) {
      if (upper[i] <= 0) continue;
      let j = i;
      while (j + 1 < n && upper[j + 1] > 0) j++;
      const top = [], bottom = [];
      for (let m = i; m <= j; m++) { top.push(`${xi(m).toFixed(1)},${ya(upper[m]).toFixed(1)}`); bottom.unshift(`${xi(m).toFixed(1)},${ya(lower[m]).toFixed(1)}`); }
      d += `M${top.join("L")}L${bottom.join("L")}Z`;
      i = j;
    }
    if (d) parts.push(`<path class="spread" d="${d}"/>`);
    document.getElementById("spread-legend").hidden = false;
  }
  line(moon, "moon");
  line(target, "target");

  const peak = target.indexOf(Math.max(...target));
  if (target[peak] > 0) {
    parts.push(`<circle cx="${xi(peak)}" cy="${ya(target[peak])}" r="4.5" fill="var(--accent)" stroke="var(--panel)" stroke-width="2"/>`);
    const anchor = peak > n * 0.85 ? "end" : peak < n * 0.15 ? "start" : "middle";
    const label = target[peak] > ZENITH_LIMIT - 6 ? ya(target[peak]) + 20 : ya(target[peak]) - 10;
    parts.push(`<text x="${xi(peak)}" y="${label}" text-anchor="${anchor}" style="fill:var(--accent);font-weight:700">${target[peak].toFixed(0)}° peak</text>`);
  }
  const now = Date.now();
  if (now >= start && now <= end) {
    parts.push(`<line class="now" x1="${tx(now)}" x2="${tx(now)}" y1="${T}" y2="${S + sh}"/>`);
    parts.push(`<text x="${tx(now) + 4}" y="${T + 14}" style="fill:var(--ink);font-weight:700">Now</text>`);
  }
  parts.push(`<line class="cursor" id="cursor" x1="0" x2="0" y1="${T}" y2="${S + sh}" visibility="hidden"/>`);
  parts.push(`<rect id="hover" x="${L}" y="${T}" width="${pw}" height="${S + sh - T}" fill="transparent"/>`);
  svg.innerHTML = parts.join("");

  const wrap = document.getElementById("chart-wrap");
  let tip = wrap.querySelector(".tooltip");
  if (!tip) { tip = document.createElement("div"); tip.className = "tooltip"; wrap.appendChild(tip); }
  tip.hidden = true;
  const cursor = svg.querySelector("#cursor");
  const hover = svg.querySelector("#hover");
  const move = (ev) => {
    const box = svg.getBoundingClientRect();
    const x = ((ev.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((x - L) / pw) * (n - 1))));
    cursor.setAttribute("x1", xi(i)); cursor.setAttribute("x2", xi(i)); cursor.setAttribute("visibility", "visible");
    const alt = target[i];
    const airmass = alt > 0 ? (1 / Math.sin(alt * DEG)).toFixed(2) : "—";
    const sky = sun[i] > -0.833 ? "Day" : sun[i] > -18 ? "Twilight" : "Dark";
    const spread = radius >= 0.5 ? ` (circle ${Math.max(0, alt - radius).toFixed(0)}–${Math.min(90, alt + radius).toFixed(0)}°)` : "";
    const keyhole = alt > ZENITH_LIMIT ? `<br><span style="color:var(--red)">Inside the ${ZENITH_LIMIT}° zenith limit</span>` : "";
    tip.innerHTML = `<b>${fmtIST(timeAt(i), "time")} IST</b>Centre ${alt.toFixed(1)}° · airmass ${airmass}${spread}<br>Moon ${sep[i].toFixed(0)}° away${moon[i] > 0 ? `, ${moon[i].toFixed(0)}° up` : ", set"} · ${sky}${keyhole}`;
    tip.style.left = `${(xi(i) / W) * box.width}px`;
    tip.style.top = `${(ya(Math.max(alt, 0)) / H) * box.height}px`;
    tip.hidden = false;
  };
  hover.addEventListener("pointermove", move);
  hover.addEventListener("pointerleave", () => { tip.hidden = true; cursor.setAttribute("visibility", "hidden"); });

  document.getElementById("vis-hint").textContent = vis.browser
    ? `Night of ${fmtIST(vis.night[0], "date")} · computed in your browser`
    : `Computed ${fmtIST(vis.computed)} IST for the best position`;
  document.getElementById("limit-label").textContent = `DOT limit ${minAlt}°`;
  document.getElementById("limit-dfot-label").textContent = `DFOT limit ${dfotAlt}°`;
  renderVisStats(vis, { target, sun, sep, moon, timeAt });
  renderWindows(vis);
}

/* Transit, current altitude, best dark altitude and closest Moon for the night shown. */
function renderVisStats(vis, curve) {
  const best = bestPosition();
  const box = document.getElementById("vis-stats");
  if (best.ra === null || best.ra === undefined) { box.innerHTML = ""; return; }
  const airmass = (alt) => (alt > 0 ? (1 / Math.sin(alt * DEG)).toFixed(2) : "—");
  // Transit nearest the middle of the night: hour angle zero.
  const mid = (Date.parse(vis.night[0]) + Date.parse(vis.night[1])) / 2;
  const [ra, dec] = precessJ2000(best.ra, best.dec, new Date(mid));
  const ha = ((lstDegrees(new Date(mid)) - ra + 540) % 360) - 180;
  const transit = new Date(mid - (ha / 15.04107) * 3600000);
  const transitAlt = 90 - Math.abs(DOT.lat - dec);
  const transitDark = sunAltitude(transit) <= -18;
  const nowAlt = altitudeJ2000(best.ra, best.dec, new Date());
  let darkPeak = null, closest = null;
  curve.target.forEach((alt, i) => {
    if (curve.sun[i] > -18) return;
    if (darkPeak === null || alt > curve.target[darkPeak]) darkPeak = i;
    if (curve.moon[i] > 0 && (closest === null || curve.sep[i] < curve.sep[closest])) closest = i;
  });
  const stats = [
    ["Transit", `${fmtIST(transit, "time")} IST`, `${transitAlt.toFixed(1)}° · airmass ${airmass(transitAlt)}${transitDark ? "" : " · not in dark time"}`],
    ["Now", nowAlt > 0 ? `${nowAlt.toFixed(1)}°` : "Below horizon", nowAlt > 0 ? `airmass ${airmass(nowAlt)}` : `${nowAlt.toFixed(0)}°`],
    ["Highest while dark", darkPeak === null || curve.target[darkPeak] <= 0 ? "Not up" : `${curve.target[darkPeak].toFixed(1)}°`,
      darkPeak === null || curve.target[darkPeak] <= 0 ? "during dark time" : `${fmtIST(curve.timeAt(darkPeak), "time")} IST · airmass ${airmass(curve.target[darkPeak])}`],
    ["Closest Moon while dark", closest === null ? "Moon down" : `${curve.sep[closest].toFixed(0)}°`,
      vis.moon_illumination !== null && vis.moon_illumination !== undefined ? `${(vis.moon_illumination * 100).toFixed(0)}% illuminated` : ""],
  ];
  const keyhole = transitAlt > ZENITH_LIMIT
    ? `<p class="keyhole-note">Passes within ${(90 - transitAlt).toFixed(1)}° of the zenith: DOT cannot track above ${ZENITH_LIMIT}°, so expect a short pause around transit.</p>` : "";
  box.innerHTML = stats.map(([label, value, sub]) => `<div><div class="eyebrow">${label}</div><div class="v">${value}</div><div class="v2">${sub}</div></div>`).join("") + keyhole;
}

function renderWindows(vis) {
  const items = (vis.windows || []).map(([a, b]) => {
    const s = Date.parse(a), e = Date.parse(b), now = Date.now();
    const when = now < s ? `starts in ${fmtDuration(s - now)}` : now < e ? `open · ${fmtDuration(e - now)} left` : "passed";
    return `<li><span><strong>${fmtIST(a, "date")} · ${fmtIST(a, "time")}–${fmtIST(b, "time")} IST</strong><br><span class="state">${fmtDuration(e - s)} · ${when}</span></span></li>`;
  });
  if (!items.length) {
    const reason = record.status === "below"
      ? `The target never rises above ${minAlt}° from Devasthal (peak ≈ ${vis.peak_alt?.toFixed(0)}°).`
      : vis.browser ? "No part of this night has the Sun below −18° and the target above the limit."
      : "No stretch of the next two nights has the Sun below −18° and the target above the limit.";
    items.push(`<li><span><strong>No DOT observing window</strong><br><span class="state">${reason}</span></span></li>`);
  }
  items.push(`<li><span class="state">Dark time ${fmtIST(vis.night[0], "time")}–${fmtIST(vis.night[1], "time")} IST · Sun below −18°</span></li>`);
  document.getElementById("windows").innerHTML = items.join("");
}

/* ---------------- Aladin ---------------- */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src; script.charset = "utf-8"; script.onload = resolve; script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function renderAladin() {
  const node = document.getElementById("aladin");
  const best = bestPosition();
  if (best.ra === null || best.ra === undefined) {
    node.innerHTML = `<div class="aladin-fallback">No position to show.</div>`;
    return;
  }
  const radiusDeg = (best.radius_arcsec || 30) / 3600;
  const field = setupFovControls();
  const fov = Math.min(180, Math.max(4 / 60, radiusDeg * 3.2, field ? field.extent * 1.35 : 0));
  const survey = document.getElementById("survey");
  survey.value = fov > 8 ? "P/Mellinger/color" : "P/DSS2/color";
  try {
    await loadScript("https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js");
    await A.init;
  } catch {
    node.innerHTML = `<div class="aladin-fallback">The interactive sky view could not load.<br><a href="https://aladin.cds.unistra.fr/AladinLite/?target=${best.ra}%20${best.dec}&fov=${fov.toFixed(3)}" target="_blank" rel="noopener">Open in Aladin Lite ↗</a></div>`;
    return;
  }
  const aladin = A.aladin("#aladin", {
    survey: survey.value, fov, cooFrame: "ICRSd",
    showReticle: false, showLayersControl: false, showGotoControl: false, showFrame: true,
    showCooGridControl: true, showSimbadPointerControl: true, showFullscreenControl: true, showProjectionControl: false,
  });
  aladin.gotoRaDec(best.ra, best.dec);
  // A survey applies its own initial field of view once it loads. Re-apply ours
  // until the user pans or zooms.
  let touched = false;
  for (const type of ["pointerdown", "wheel", "touchstart"]) node.addEventListener(type, () => { touched = true; }, { passive: true });
  const holdFov = (value) => {
    for (const delay of [0, 150, 400, 1000, 2500]) {
      setTimeout(() => { if (!touched && Math.abs(aladin.getFov()[0] - value) > value * 0.02) aladin.setFoV(value); }, delay);
    }
  };
  holdFov(fov);
  const colors = { best: "#6fd3b0", old: "#8291b0", candidate: "#f3b35b" };
  const overlay = A.graphicOverlay({ lineWidth: 2 });
  aladin.addOverlay(overlay);
  const points = A.catalog({ name: "Reported positions", sourceSize: 16, color: colors.candidate, shape: "cross" });
  aladin.addCatalog(points);
  const seen = new Set();
  for (const entry of record.positions || []) {
    if (entry.ra === null || entry.ra === undefined) continue;
    const key = `${entry.ra},${entry.dec},${entry.radius_arcsec}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (entry.radius_arcsec) {
      const color = entry.candidate ? colors.candidate : colors.old;
      overlay.add(A.circle(entry.ra, entry.dec, entry.radius_arcsec / 3600, { color, lineWidth: 1.5 }));
    } else {
      points.addSources([A.source(entry.ra, entry.dec, { name: entry.instrument })]);
    }
  }
  const cpColor = "#ff6fae";
  const cps = record.counterparts || [];
  if (cps.length) {
    const marks = A.catalog({ name: "Counterparts from Circulars", sourceSize: 18, color: cpColor, shape: "circle" });
    aladin.addCatalog(marks);
    for (const c of cps) {
      if (c.radius_arcsec >= 3) overlay.add(A.circle(c.ra, c.dec, c.radius_arcsec / 3600, { color: cpColor, lineWidth: 2 }));
      marks.addSources([A.source(c.ra, c.dec, { name: `${COUNTERPART_LABEL[c.kind]} · GCN ${c.circular}` })]);
    }
  }
  // The position the page uses (counterpart from a Circular, else the best notice position),
  // drawn last so nothing covers it: its circle, and a marker when the circle is too small to see.
  const bestOverlay = A.graphicOverlay({ lineWidth: 3 });
  aladin.addOverlay(bestOverlay);
  if (best.radius_arcsec) bestOverlay.add(A.circle(best.ra, best.dec, best.radius_arcsec / 3600, { color: colors.best, lineWidth: 3 }));
  if (!best.radius_arcsec || best.radius_arcsec < 10) {
    const mark = A.catalog({ name: "Best position", sourceSize: 26, color: colors.best, shape: "plus" });
    aladin.addCatalog(mark);
    mark.addSources([A.source(best.ra, best.dec, { name: `Best position · ${best.instrument || ""}` })]);
  }
  survey.addEventListener("change", () => {
    const current = aladin.getFov()[0];
    try { aladin.setImageSurvey(survey.value); } catch { aladin.setBaseImageLayer(survey.value); }
    touched = false;
    holdFov(current);
  });
  document.getElementById("recenter").addEventListener("click", () => { aladin.gotoRaDec(best.ra, best.dec); touched = false; holdFov(fov); });
  sky.aladin = aladin;
  sky.fieldOverlay = A.graphicOverlay({ lineWidth: 2 });
  aladin.addOverlay(sky.fieldOverlay);
  sky.holdFov = (value) => { touched = false; holdFov(value); };
  document.getElementById("aladin-legend").innerHTML =
    `<span><i style="background:${colors.best}"></i>Best position (${best.counterpart ? `${esc(COUNTERPART_LABEL[best.counterpart.kind].toLowerCase())}, ` : ""}±${esc(fmtRadius(best.radius_arcsec))})</span><span><i style="background:${colors.old}"></i>Notice positions</span><span><i style="background:${colors.candidate}"></i>Candidates</span>`
    + (cps.length ? `<span><i style="background:${cpColor}"></i>From Circulars</span>` : "");
  drawField(false);
}

/* Instrument field of view (and mosaic) drawn on the survey images. */
const sky = { aladin: null, fieldOverlay: null, holdFov: null };
const FIELD_COLOR = "#ffd166";

function selectedField() {
  const inst = DOT_INSTRUMENTS.find((i) => i.name === document.getElementById("fov-inst").value);
  if (!inst) return null;
  const t = triageInstrument(inst, bestPosition().radius_arcsec);
  const d = 2 * (bestPosition().radius_arcsec || 0) / 60;
  const n = t.cls === "mosaic" ? Math.ceil(d / (0.9 * inst.fov)) : 1;
  const mosaic = document.getElementById("fov-mosaic").checked && n > 1;
  const pa = ((Number(document.getElementById("fov-pa").value) || 0) % 360 + 360) % 360;
  const tiles = mosaic ? n : 1;
  return { inst, t, n, mosaic, pa, extent: ((tiles - 1) * 0.9 * inst.fov + inst.fov) * Math.SQRT2 / 60 };
}

/* Fill the controls from the link or the triage, and return the field to draw first. */
function setupFovControls() {
  const select = document.getElementById("fov-inst");
  select.insertAdjacentHTML("beforeend", DOT_INSTRUMENTS.map((i) => `<option value="${esc(i.name)}">${esc(i.label)}</option>`).join(""));
  const best = bestPosition(), pick = bestImagingVerdict(best.radius_arcsec);
  const suggested = pick && (pick.t.cls === "fit" || pick.t.cls === "mosaic") ? pick.inst.name : "";
  select.value = view.inst !== null && (view.inst === "" || DOT_INSTRUMENTS.some((i) => i.name === view.inst)) ? view.inst : suggested;
  document.getElementById("fov-pa").value = view.pa;
  document.getElementById("fov-mosaic").checked = view.mosaic !== null ? view.mosaic : true;
  const changed = () => { drawField(true); const f = selectedField();
    rememberView({ inst: select.value === suggested ? null : select.value, pa: f && f.pa ? f.pa : "", mosaic: document.getElementById("fov-mosaic").checked ? "" : "0" }); };
  select.addEventListener("change", changed);
  document.getElementById("fov-pa").addEventListener("input", changed);
  document.getElementById("fov-mosaic").addEventListener("change", changed);
  return selectedField();
}

function drawField(refit) {
  if (!sky.aladin) return;
  sky.fieldOverlay.removeAll();
  const best = bestPosition(), field = selectedField();
  document.getElementById("fov-mosaic").disabled = !field || field.n <= 1;
  const legend = document.getElementById("field-legend");
  if (legend) legend.remove();
  if (!field) return;
  const half = field.inst.fov / 120, step = 0.9 * field.inst.fov / 60, tiles = field.mosaic ? field.n : 1;
  const square = (cx, cy) => [[-half, -half], [half, -half], [half, half], [-half, half]].map(([e, n]) => {
    const [x, y] = rotatePA(cx + e, cy + n, field.pa);
    return tangentToSky(best.ra, best.dec, x, y);
  });
  for (let i = 0; i < tiles; i++) {
    for (let j = 0; j < tiles; j++) {
      const cx = (i - (tiles - 1) / 2) * step, cy = (j - (tiles - 1) / 2) * step;
      sky.fieldOverlay.add(A.polygon(square(cx, cy), { color: FIELD_COLOR, lineWidth: tiles > 1 ? 1.4 : 2 }));
    }
  }
  const what = tiles > 1 ? `${tiles}×${tiles} mosaic of ${field.inst.name} fields` : `${field.inst.name} field`;
  document.getElementById("aladin-legend").insertAdjacentHTML("beforeend",
    `<span id="field-legend"><i style="background:${FIELD_COLOR}"></i>${esc(what)} (${fmtArcmin(field.inst.fov)}${field.pa ? `, PA ${field.pa}°` : ""})</span>`);
  if (refit && sky.aladin.getFov()[0] < field.extent * 1.2) sky.holdFov(Math.min(180, field.extent * 1.35));
}

/* ---------------- sky context (useful when the error region is large) ---------------- */
const LARGE_ERROR_DEG = 1;
const ctx = { zoom: null, proj: null, layer: null, colors: null, slider: null, samples: null, series: null, start: 0, end: 0, date: "", windows: [] };

/* The trigger's own night comes from the observer (astropy); any other night is computed here. */
function triggerNight() {
  const vis = record.visibility || {};
  if (vis.night && vis.night[0] && vis.night[1]) return { start: Date.parse(vis.night[0]), end: Date.parse(vis.night[1]), vis };
  const report = nightReport(new Date(record.trigger_time || Date.now()));
  const { evening, morning } = report.twilight.astronomical;
  return evening && morning ? { start: evening.getTime(), end: morning.getTime(), vis: null } : { start: report.start, end: report.end, vis: null };
}

/* Altitude curves and DOT windows for the best position on any night, in the observer's format. */
function browserVisibility(report) {
  const best = bestPosition();
  const { evening: dusk, morning: dawn } = report.twilight.astronomical;
  const start = dusk ? dusk.getTime() : report.start + 6 * 3600000, end = dawn ? dawn.getTime() : report.end - 6 * 3600000;
  const t0 = report.twilight.sun.evening ? report.twilight.sun.evening.getTime() : start - 5400000;
  const t1 = report.twilight.sun.morning ? report.twilight.sun.morning.getTime() : end + 5400000;
  const step = 5, target = [], moon = [], sun = [];
  for (let t = t0; t <= t1; t += step * 60000) {
    const date = new Date(t);
    target.push(+altitudeJ2000(best.ra, best.dec, date).toFixed(1));
    moon.push(+moonAltitude(date).toFixed(1));
    sun.push(+sunAltitude(date).toFixed(1));
  }
  const windows = [];
  let open = null, closest = null, minute = 0;
  for (let t = start; t <= end; t += 60000, minute++) {
    const date = new Date(t);
    const ok = altitudeJ2000(best.ra, best.dec, date) >= minAlt;
    if (ok && open === null) open = t;
    if ((!ok || t + 60000 > end) && open !== null) { windows.push([new Date(open).toISOString(), new Date(ok ? t : t - 60000).toISOString()]); open = null; }
    if (minute % 10 === 0 && moonAltitude(date) > 0) {
      const m = moonPosition(date), sep = angularDistance(best.ra, best.dec, m.ra, m.dec);
      closest = closest === null ? sep : Math.min(closest, sep);
    }
  }
  return {
    browser: true, computed: new Date().toISOString(),
    night: [new Date(start).toISOString(), new Date(end).toISOString()],
    windows: windows.filter(([a, b]) => Date.parse(b) - Date.parse(a) >= 5 * 60000),
    peak_alt: 90 - Math.abs(DOT.lat - best.dec),
    moon_illumination: moonIllumination(new Date((start + end) / 2)).fraction,
    moon_sep_min: closest,
    curve: { t0: new Date(t0).toISOString(), step_min: step, target, moon, sun },
  };
}

function setupContext() {
  const best = bestPosition();
  if (best.ra === null || best.ra === undefined) {
    document.getElementById("pane-context").innerHTML = `<div class="notice-box">No position to show.</div>`;
    return;
  }
  const radius = (best.radius_arcsec || 0) / 3600;
  ctx.colors = skyColors();
  ctx.samples = radius > 0 ? regionSamples(best.ra, best.dec, radius, 800) : [[best.ra, best.dec]];
  ctx.trigger = triggerNight();
  ctx.triggerDate = istDateString(ctx.trigger.start);
  for (const button of document.querySelectorAll("#ctx-zoom button")) {
    button.addEventListener("click", () => setContextZoom(button.dataset.zoom));
  }
  ctx.slider = timeSlider(document.getElementById("ctx-time"), ctx.trigger.start, ctx.trigger.end, 5, (ms) => drawContextAt(new Date(ms)));
  document.getElementById("ctx-time").addEventListener("input", () => {
    ctx.userMoved = true;
    rememberView({ t: fmtIST(new Date(ctx.slider.value()), "time").replace(":", "") });
  });
  document.getElementById("ctx-now").onclick = () => { ctx.userMoved = false; ctx.slider.set(Date.now()); rememberView({ t: "" }); };
  const input = document.getElementById("ctx-date");
  input.addEventListener("change", () => { if (input.value) loadNight(input.value); });
  document.getElementById("ctx-prev").onclick = () => loadNight(shiftDateString(ctx.date, -1));
  document.getElementById("ctx-next").onclick = () => loadNight(shiftDateString(ctx.date, 1));
  document.getElementById("ctx-trigger-night").onclick = () => loadNight(ctx.triggerDate);
  document.getElementById("ctx-tonight").onclick = () => loadNight(istDateString(currentNight().start + 6 * 3600000));
  setContextZoom(view.zoom || (radius >= LARGE_ERROR_DEG ? "region" : "wide"), null);
  loadNight(view.night || ctx.triggerDate, view.t);
}

/* ---------------- night picker on the visibility chart ---------------- */
const tonightDate = () => istDateString(currentNight().start + 6 * 3600000);

/* Show the night that starts on dateStr (IST) in the visibility chart, and in the sky context once it is open. */
function setVisNight(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "") || !document.getElementById("chart")) return;
  if (ctx.slider) { loadNight(dateStr); return; }
  const trig = triggerNight(), trigDate = istDateString(trig.start);
  const vis = dateStr === trigDate && trig.vis && trig.vis.curve ? trig.vis : browserVisibility(nightOfDate(dateStr));
  view.night = dateStr === trigDate ? "" : dateStr;
  renderChart(vis);
  syncVisControls(dateStr);
  rememberView({ night: view.night, t: "" });
}

function syncVisControls(dateStr) {
  const input = document.getElementById("vis-date");
  if (!input) return;
  input.value = dateStr;
  document.getElementById("vis-trigger-night").setAttribute("aria-pressed", String(dateStr === istDateString(triggerNight().start)));
  document.getElementById("vis-tonight").setAttribute("aria-pressed", String(dateStr === tonightDate()));
}

function setupVisNight() {
  const best = bestPosition(), box = document.getElementById("vis-night");
  if (best.ra === null || best.ra === undefined || !document.getElementById("chart")) { box.hidden = true; return; }
  const current = () => document.getElementById("vis-date").value || istDateString(triggerNight().start);
  const input = document.getElementById("vis-date");
  input.addEventListener("change", () => { if (input.value) setVisNight(input.value); });
  document.getElementById("vis-prev").onclick = () => setVisNight(shiftDateString(current(), -1));
  document.getElementById("vis-next").onclick = () => setVisNight(shiftDateString(current(), 1));
  document.getElementById("vis-trigger-night").onclick = () => setVisNight(istDateString(triggerNight().start));
  document.getElementById("vis-tonight").onclick = () => setVisNight(tonightDate());
  syncVisControls(view.night || istDateString(triggerNight().start));
  if (view.night) setVisNight(view.night);
}

/* Switch the sky view (and the visibility chart) to the night that starts on dateStr (IST). */
function loadNight(dateStr, hhmm = "") {
  const best = bestPosition(), radius = (best.radius_arcsec || 0) / 3600;
  const isTrigger = dateStr === ctx.triggerDate;
  const report = nightOfDate(dateStr);
  const vis = isTrigger && ctx.trigger.vis ? ctx.trigger.vis : browserVisibility(report);
  ctx.date = dateStr;
  ctx.start = isTrigger ? ctx.trigger.start : Date.parse(vis.night[0]);
  ctx.end = isTrigger ? ctx.trigger.end : Date.parse(vis.night[1]);
  ctx.windows = vis.windows || [];
  ctx.series = [];
  for (let t = ctx.start; t <= ctx.end; t += 5 * 60000) {
    const date = new Date(t);
    ctx.series.push([t, reachableShare(ctx.samples, date, minAlt), altitudeJ2000(best.ra, best.dec, date)]);
  }
  document.getElementById("ctx-date").value = dateStr;
  const tonight = istDateString(currentNight().start + 6 * 3600000);
  document.getElementById("ctx-trigger-night").setAttribute("aria-pressed", String(isTrigger));
  document.getElementById("ctx-tonight").setAttribute("aria-pressed", String(dateStr === tonight));
  const now = Date.now(), within = now >= ctx.start && now <= ctx.end;
  document.getElementById("ctx-now").hidden = !within;
  renderNightText(report, vis);
  renderShareChart(radius);
  renderChart(vis);
  syncVisControls(dateStr);
  ctx.slider.setRange(ctx.start, ctx.end);
  // Start at the linked time, else now, else the best moment: largest reachable share, then highest centre.
  const score = (p) => p[1] + p[2] / 1000;
  const peak = ctx.series.reduce((a, b) => (score(b) > score(a) ? b : a), ctx.series[0] || [ctx.start, 0, 0]);
  ctx.linkedTime = !!hhmm;
  ctx.slider.set(hhmm ? nightTimeMs(dateStr, hhmm) : within ? now : peak[0]);
  ctx.linkedTime = false;
  rememberView({ night: isTrigger ? "" : dateStr, t: hhmm || (ctx.userMoved ? fmtIST(new Date(ctx.slider.value()), "time").replace(":", "") : "") });
}

function renderNightText(report, vis) {
  const span = (a, b) => `${fmtIST(new Date(a), "time")}–${fmtIST(new Date(b), "time")}`;
  const lit = Math.round(moonIllumination(new Date((ctx.start + ctx.end) / 2)).fraction * 100);
  const moonEvents = [[report.moonrise, "rises"], [report.moonset, "sets"]].filter(([d]) => d).sort((x, y) => x[0] - y[0])
    .map(([d, verb]) => `${verb} ${fmtIST(d, "time")}`).join(", ");
  const windows = (vis.windows || []).map(([a, b]) => `${span(Date.parse(a), Date.parse(b))} (${fmtDuration(Date.parse(b) - Date.parse(a))})`);
  const now = Date.now(), tonight = istDateString(currentNight().start + 6 * 3600000);
  const when = [ctx.date === ctx.triggerDate ? "Trigger night" : "", ctx.date === tonight ? "Tonight" : "",
    ctx.date !== tonight && ctx.start > now ? "Future night" : "", ctx.end < now ? "Past night" : ""].filter(Boolean).join(" · ");
  document.getElementById("ctx-night-text").innerHTML =
    `<strong>${when}</strong> · dark ${span(ctx.start, ctx.end)} IST (${fmtDuration(ctx.end - ctx.start)}) · Moon ${lit}% lit${moonEvents ? `, ${moonEvents}` : ""}<br>` +
    (windows.length ? `Centre above ${minAlt}° while dark: <strong>${windows.join(", ")}</strong>` : `<strong>Centre never above ${minAlt}° while dark</strong>`);
}

function setContextZoom(zoom, at) {
  const best = bestPosition(), radius = (best.radius_arcsec || 0) / 3600;
  const view = zoom === "all" ? 180 : zoom === "wide" ? 60 : Math.max(6, Math.min(60, radius * 2.3));
  for (const button of document.querySelectorAll("#ctx-zoom button")) button.setAttribute("aria-pressed", String(button.dataset.zoom === zoom));
  ctx.zoom = zoom;
  if (at !== null) rememberView({ zoom });
  ctx.proj = azimuthalProjection(640, 430, best.ra, best.dec, view);
  ctx.layer = createSkyCanvas(document.getElementById("ctx-canvas"), ctx.proj, { minAlt, region: radius > 0 ? { ra: best.ra, dec: best.dec, r: radius } : null });
  const parts = [skyGridSVG(ctx.proj, { step: gridStep(view) })];
  const seen = new Set();
  for (const entry of record.positions || []) {
    if (entry.ra === null || entry.ra === undefined || isBest(entry)) continue;
    const key = `${entry.ra},${entry.dec},${entry.radius_arcsec}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (entry.radius_arcsec) parts.push(`<path class="region old" d="${skyPath(ctx.proj, circlePoints(entry.ra, entry.dec, entry.radius_arcsec / 3600), true)}"><title>${esc(entry.instrument)} · ${esc(fmtRadius(entry.radius_arcsec))}</title></path>`);
  }
  const [cx, cy] = ctx.proj.forward(best.ra, best.dec);
  const pixels = radius * DEG * ctx.proj.scale;
  if (radius > 0 && pixels >= 5) parts.push(`<path class="region" d="${skyPath(ctx.proj, circlePoints(best.ra, best.dec, radius), true)}"/>`);
  parts.push(`<g class="target-mark" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})"><path d="M-12,0H-5M5,0H12M0,-12V-5M0,5V12"/></g>`);
  parts.push(`<g id="ctx-dynamic"></g>`);
  document.getElementById("ctx-svg").innerHTML = parts.join("");
  const step = gridStep(view);
  document.getElementById("ctx-hint").textContent = zoom === "all" ? "Whole sky, centred on the burst" : `${(2 * view).toFixed(0)}° tall · grid every ${step}°`;
  if (at === null) return;   // the night loader sets the time
  if (at !== undefined) ctx.slider.set(at); else drawContextAt(new Date(ctx.slider.value()));
}

function drawContextAt(date) {
  if (!ctx.layer) return;
  if (ctx.userMoved || ctx.linkedTime) rememberView({ t: fmtIST(date, "time").replace(":", "") });
  const { dark } = ctx.layer.render(date, ctx.colors);
  const best = bestPosition(), radius = (best.radius_arcsec || 0) / 3600;
  const isNow = Math.abs(date - Date.now()) < 3 * 60000;
  document.getElementById("ctx-time-label").textContent = `${fmtIST(date, "date")} · ${fmtIST(date, "time")} IST${isNow ? " · now" : ""}${dark ? "" : " · twilight"}`;
  const dyn = [];
  const zenith = ctx.proj.forward(lstDegrees(date), DOT.lat);
  if (zenith) dyn.push(`<g class="zenith" transform="translate(${zenith[0].toFixed(1)},${zenith[1].toFixed(1)})"><path d="M-6,0H6M0,-6V6"/><text y="-9" text-anchor="middle">Zenith</text></g>`);
  const moon = moonPosition(date), mp = ctx.proj.forward(moon.ra, moon.dec), lit = moonIllumination(date).fraction;
  const moonAlt = moonAltitude(date);
  if (mp) dyn.push(`<g class="moon-mark" transform="translate(${mp[0].toFixed(1)},${mp[1].toFixed(1)})"><circle r="7" opacity="${(0.45 + 0.55 * lit).toFixed(2)}"/><text y="-11" text-anchor="middle">Moon ${Math.round(lit * 100)}%${moonAlt < 0 ? " · set" : ""}</text></g>`);
  document.getElementById("ctx-dynamic").innerHTML = dyn.join("");

  const share = reachableShare(ctx.samples, date, minAlt);
  const centre = altitudeJ2000(best.ra, best.dec, date);
  const moonSep = angularDistance(best.ra, best.dec, moon.ra, moon.dec);
  const what = radius > 0 ? "of the error circle is" : "The position is";
  const pct = `<strong>${Math.round(share * 100)}%</strong>`;
  const head = radius > 0 ? `${pct} ${what} above ${minAlt}°` : `${share ? "<strong>Above</strong>" : "<strong>Below</strong>"} ${minAlt}°`;
  const score = (p) => p[1] + p[2] / 1000;
  const peak = ctx.series.reduce((a, b) => (score(b) > score(a) ? b : a), ctx.series[0] || [0, 0, 0]);
  const half = Math.min(ctx.end - ctx.start, Math.max(0, ctx.series.filter(([, s]) => s >= 0.5).length - 1) * 5 * 60000);
  const summary = radius > 0 && peak[1] > 0
    ? `Best at ${fmtIST(new Date(peak[0]), "time")} IST (${Math.round(peak[1] * 100)}% reachable, centre at ${peak[2].toFixed(0)}°) · half or more reachable for ${fmtDuration(half)} of dark time.`
    : radius > 0 ? `None of it rises above ${minAlt}° during this night's dark time.` : "";

  document.getElementById("ctx-share-text").innerHTML =
    `${head} at ${fmtIST(date, "time")} IST <span class="muted">· centre at ${centre.toFixed(0)}° · Moon ${moonSep.toFixed(0)}° away${moonAlt < 0 ? " (set)" : ""}</span><br><span class="muted">${summary}</span>`;
  const cursor = document.getElementById("share-cursor");
  if (cursor) {
    const x = ctx.chartX(date.getTime());
    cursor.setAttribute("x1", x); cursor.setAttribute("x2", x);
  }
}

function renderShareChart(radius) {
  const svg = document.getElementById("ctx-chart");
  const W = 640, H = 120, L = 40, R = 10, T = 10, B = 24, pw = W - L - R, ph = H - T - B;
  const x = (ms) => L + ((ms - ctx.start) / (ctx.end - ctx.start || 1)) * pw;
  const y = (share) => T + (1 - share) * ph;
  ctx.chartX = x;
  const parts = [`<rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="var(--panel-2)" rx="4"/>`];
  for (const [a, b] of ctx.windows || []) {
    const x1 = x(Math.max(ctx.start, Date.parse(a))), x2 = x(Math.min(ctx.end, Date.parse(b)));
    if (x2 > x1) parts.push(`<rect class="window" x="${x1}" y="${T}" width="${x2 - x1}" height="${ph}"/>`);
  }
  for (const level of [0, 0.5, 1]) {
    parts.push(`<line class="axis" x1="${L}" x2="${L + pw}" y1="${y(level)}" y2="${y(level)}"/>`);
    parts.push(`<text x="${L - 6}" y="${y(level) + 4}" text-anchor="end">${level * 100}%</text>`);
  }
  const shift = 5.5 * 3600000, step = (ctx.end - ctx.start) > 8 * 3600000 ? 2 * 3600000 : 3600000;
  for (let ms = Math.ceil((ctx.start + shift) / step) * step - shift; ms <= ctx.end; ms += step) {
    parts.push(`<text x="${x(ms)}" y="${H - 6}" text-anchor="middle">${fmtIST(new Date(ms), "time")}</text>`);
  }
  if (ctx.series.length) {
    const pts = ctx.series.map(([t, s]) => `${x(t).toFixed(1)},${y(s).toFixed(1)}`);
    parts.push(`<path class="share-area" d="M${x(ctx.series[0][0]).toFixed(1)},${y(0)}L${pts.join("L")}L${x(ctx.series[ctx.series.length - 1][0]).toFixed(1)},${y(0)}Z"/>`);
    parts.push(`<path class="share-line" d="M${pts.join("L")}"/>`);
  }
  parts.push(`<line class="now" id="share-cursor" x1="${L}" x2="${L}" y1="${T}" y2="${T + ph}"/>`);
  parts.push(`<text x="${L + 6}" y="${T + 13}" class="chart-title">${radius > 0 ? "Share of the error circle" : "Position"} above ${minAlt}° during dark time</text>`);
  parts.push(`<rect id="share-hit" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent" style="cursor:pointer"/>`);
  svg.innerHTML = parts.join("");
  const hit = svg.querySelector("#share-hit");
  const pick = (ev) => {
    const box = svg.getBoundingClientRect();
    const px = ((ev.clientX - box.left) / box.width) * W;
    ctx.userMoved = true;
    ctx.slider.set(ctx.start + ((px - L) / pw) * (ctx.end - ctx.start));
  };
  let dragging = false;
  hit.addEventListener("pointerdown", (ev) => { dragging = true; hit.setPointerCapture(ev.pointerId); pick(ev); });
  hit.addEventListener("pointermove", (ev) => { if (dragging) pick(ev); });
  hit.addEventListener("pointerup", () => { dragging = false; });
}

/* ---------------- sky view tabs ---------------- */
const shown = { context: false, aladin: false };

function showSkyTab(name, fromUser = false) {
  for (const tab of ["context", "aladin"]) {
    document.getElementById(`tab-${tab}`).setAttribute("aria-selected", String(tab === name));
    document.getElementById(`pane-${tab}`).hidden = tab !== name;
  }
  if (fromUser) rememberView({ view: name === "context" ? "context" : "images" });
  if (shown[name]) return;
  shown[name] = true;
  if (name === "context") setupContext(); else renderAladin();
}

function setupSkyTabs() {
  const radius = (bestPosition().radius_arcsec || 0) / 3600;
  document.getElementById("tab-context").addEventListener("click", () => showSkyTab("context", true));
  document.getElementById("tab-aladin").addEventListener("click", () => showSkyTab("aladin", true));
  const linked = view.tab === "images" ? "aladin" : view.tab;
  showSkyTab(linked || (view.night || view.t ? "context" : radius >= LARGE_ERROR_DEG ? "context" : "aladin"));
}

/* ---------------- burst timeline ---------------- */
function renderBurstTimeline() {
  const svg = document.getElementById("bt");
  const t0 = Date.parse(record.trigger_time);
  if (!isFinite(t0)) { document.getElementById("bt-card").hidden = true; return; }
  const compact = document.getElementById("bt-wrap").clientWidth < 640;
  const W = compact ? 560 : 1000, L = compact ? 70 : 92, R = compact ? 16 : 24, pw = W - L - R;
  svg.setAttribute("viewBox", `0 0 ${W} 132`);
  renderBurstTimeline.compact = compact;
  const rows = { pos: 30, circ: 62, dot: 88 }, axis = 104;
  const items = [];
  let sharpest = null;
  for (const p of record.positions || []) {
    const t = Date.parse(p.time);
    if (!isFinite(t)) continue;
    let cls = "notice";
    if (p.radius_arcsec && (!sharpest || p.radius_arcsec < sharpest.radius_arcsec * 0.95)) { if (sharpest) cls = "sharper"; sharpest = p; }
    if (p.candidate) cls = "cand";
    if (p.alerted || p.kind === "initial") cls = "alert";
    const what = `${p.instrument} · ${KIND_LABEL[p.kind] || p.kind}${p.radius_arcsec ? ` · ${fmtRadius(p.radius_arcsec)}` : ""}`;
    items.push({ t, row: "pos", cls, tip: what });
  }
  for (const c of record.circulars || []) {
    const t = Date.parse(c.published);
    if (isFinite(t)) items.push({ t, row: "circ", cls: "circ", tip: `GCN ${c.id} · ${c.subject}`, circ: c.id });
  }
  const windows = ((record.visibility || {}).windows || []).map(([a, b]) => [Date.parse(a), Date.parse(b)]).filter(([, b]) => b > t0);
  const now = Date.now();
  const last = Math.max(...items.map((i) => i.t), ...windows.map(([, b]) => b), t0 + 3600000);
  const minS = 30, maxS = Math.max(86400, ((now - t0) < 30 * 86400000 ? Math.max(now, last) : last) - t0) / 1000 * 1.3;
  const lx = (ms) => L + ((Math.log10(Math.max(minS, (ms - t0) / 1000)) - Math.log10(minS)) / (Math.log10(maxS) - Math.log10(minS))) * pw;
  const parts = [];
  for (const [name, y] of [["Notices", rows.pos], ["Circulars", rows.circ], ["DOT", rows.dot]]) {
    parts.push(`<line class="bt-row" x1="${L}" x2="${L + pw}" y1="${y}" y2="${y}"/>`);
    parts.push(`<text x="${L - 12}" y="${y + 4}" text-anchor="end" class="bt-label">${name}</text>`);
  }
  for (const [a, b] of windows) {
    const x1 = lx(Math.max(a, t0 + minS * 1000)), x2 = lx(b);
    parts.push(`<rect class="bt-win" x="${x1.toFixed(1)}" y="${rows.dot - 6}" width="${Math.max(3, x2 - x1).toFixed(1)}" height="12" rx="4" data-tip="${esc(`DOT window ${fmtIST(new Date(a), "date")} ${fmtIST(new Date(a), "time")}–${fmtIST(new Date(b), "time")} IST`)}"/>`);
  }
  const ticks = [[60, "1 min"], [600, "10 min"], [3600, "1 h"], [6 * 3600, "6 h"], [86400, "1 day"], [3 * 86400, "3 days"], [10 * 86400, "10 days"], [30 * 86400, "30 days"], [100 * 86400, "100 days"]];
  parts.push(`<line class="bt-axis" x1="${L}" x2="${L + pw}" y1="${axis}" y2="${axis}"/>`);
  for (const [sec, label] of ticks) {
    if (sec > maxS) break;
    if (compact && (sec === 600 || sec === 6 * 3600 || sec === 3 * 86400)) continue;
    const x = lx(t0 + sec * 1000);
    parts.push(`<line class="bt-tick" x1="${x}" x2="${x}" y1="${rows.pos - 14}" y2="${axis + 4}"/><text x="${x}" y="${axis + 20}" text-anchor="middle" class="bt-label">${label}</text>`);
  }
  parts.push(`<path class="bt-t0" d="M${L},${axis - 7}l6,7l-6,7l-6,-7z"/><text x="${L}" y="${axis + 20}" text-anchor="middle" class="bt-label strong">T0</text>`);
  if (now - t0 > minS * 1000 && (now - t0) / 1000 < maxS) {
    const x = lx(now);
    parts.push(`<line class="bt-now" x1="${x}" x2="${x}" y1="${rows.pos - 16}" y2="${axis}"/><text x="${x + 4}" y="${rows.pos - 18}" class="bt-label strong">now</text>`);
  }
  items.sort((a, b) => (a.cls === "notice") - (b.cls === "notice"));   // highlighted dots on top
  for (const item of items.reverse()) {
    const x = lx(item.t), r = item.cls === "notice" ? 4.5 : 6;
    const tip = `T+${fmtDuration(item.t - t0)} · ${fmtIST(new Date(item.t), "date")} ${fmtIST(new Date(item.t), "time")} IST<br>${esc(item.tip)}`;
    parts.push(`<circle class="bt-dot ${item.cls}" cx="${x.toFixed(1)}" cy="${rows[item.row]}" r="${r}" data-tip="${esc(tip)}"${item.circ ? ` data-circ="${item.circ}"` : ""}/>`);
  }
  svg.innerHTML = parts.join("");

  const wrap = document.getElementById("bt-wrap");
  let tip = wrap.querySelector(".tooltip");
  if (!tip) { tip = document.createElement("div"); tip.className = "tooltip"; wrap.appendChild(tip); }
  tip.hidden = true;
  svg.onmouseover = (ev) => {
    const text = ev.target.dataset && ev.target.dataset.tip;
    if (!text) return;
    const box = ev.target.getBoundingClientRect(), outer = wrap.getBoundingClientRect();
    tip.innerHTML = text;
    tip.style.left = `${box.left - outer.left + box.width / 2}px`;
    tip.style.top = `${box.top - outer.top}px`;
    tip.hidden = false;
  };
  svg.onmouseout = (ev) => { if (ev.target.dataset?.tip) tip.hidden = true; };
  svg.onclick = (ev) => {
    const id = ev.target.dataset?.circ;
    if (!id) return;
    const node = document.getElementById(`circ-${id}`);
    if (node) { node.open = true; node.scrollIntoView({ behavior: "smooth", block: "center" }); }
  };
  const circ = (record.circulars || []).length;
  document.getElementById("bt-hint").textContent =
    `${(record.positions || []).length} positions · ${circ} Circular${circ === 1 ? "" : "s"}${sharpest ? ` · sharpest ${fmtRadius(sharpest.radius_arcsec)} at T+${fmtDuration(Date.parse(sharpest.time) - t0)}` : ""} · log time`;
}

/* ---------------- live updates and sharing ---------------- */
function watchRecord() {
  pollJSON(`data/events/${encodeURIComponent(record.id)}.json`, 60, (fresh) => {
    if (!fresh || fresh.updated === record.updated) return;
    const what = [];
    const pos = (fresh.positions || []).length - (record.positions || []).length;
    const circ = (fresh.circulars || []).length - (record.circulars || []).length;
    if (pos > 0) what.push(`${pos} new position${pos > 1 ? "s" : ""}`);
    if (circ > 0) what.push(`${circ} new Circular${circ > 1 ? "s" : ""}`);
    if (fresh.status !== record.status) what.push(`status now “${STATUS[fresh.status]?.label || fresh.status}”`);
    if (!what.length) what.push("updated data");
    setTitleCount(Math.max(1, pos + circ));
    showBanner(`<strong>${esc(fresh.event_name || fresh.name)}:</strong> ${esc(what.join(", "))}`, { action: () => location.reload(), actionLabel: "Reload" });
  });
}

function setupCopyLink() {
  const button = document.getElementById("copy-link");
  button.addEventListener("click", async () => {
    setUrlParams(urlPending); urlPending = {};
    // Prefer the share page: chat apps show its preview card, then it forwards here.
    let url = location.href.replace(/#.*$/, "");
    const share = new URL(`t/${encodeURIComponent(record.id)}.html`, location.href);
    try {
      if ((await fetch(share, { method: "HEAD", cache: "no-store" })).ok) {
        const params = new URLSearchParams(location.search);
        params.delete("id");
        share.search = params.toString();
        url = share.href;
      }
    } catch { /* keep the page address */ }
    try { await navigator.clipboard.writeText(url); } catch { window.prompt("Copy this link", url); return; }
    const label = button.querySelector("span");
    label.textContent = "Copied"; button.classList.add("done");
    setTimeout(() => { label.textContent = "Copy link"; button.classList.remove("done"); }, 1500);
  });
}

/* ---------------- history, Circulars, images, links ---------------- */
function renderTimeline() {
  // Notice and alert positions, plus the counterpart read from the Circulars (the
  // position the page uses), placed at the time its Circular came out.
  const positions = [...(record.positions || [])];
  const cp = record.counterpart;
  if (cp) {
    const n = (cp.circulars || []).length;
    positions.push({ ra: cp.ra, dec: cp.dec, radius_arcsec: cp.radius_arcsec, instrument: COUNTERPART_LABEL[cp.kind] || "Counterpart",
      kind: "circular", time: cp.published || "", source: `GCN Circular ${cp.circular}`, source_url: `https://gcn.nasa.gov/circulars/${cp.circular}`,
      candidate: !!cp.candidate, counterpart: true,
      tags: ["Best position", cp.candidate ? "Candidate" : "Confirmed", n > 1 ? `${n} Circulars` : ""].filter(Boolean) });
    positions.sort((a, b) => (Date.parse(a.time) || Infinity) - (Date.parse(b.time) || Infinity));
  }
  const best = (entry) => cp ? !!entry.counterpart : isBest(entry);
  const trigger = Date.parse(record.trigger_time);
  let previous = null;
  const items = positions.map((entry) => {
    const t = Date.parse(entry.time);
    const since = isFinite(trigger) && isFinite(t) ? `T+${fmtDuration(t - trigger)}` : "";
    let gain = "";
    if (previous && entry.radius_arcsec && previous > entry.radius_arcsec * 1.05) gain = ` <span class="tag">${(previous / entry.radius_arcsec).toFixed(previous / entry.radius_arcsec >= 10 ? 0 : 1)}× sharper</span>`;
    if (entry.radius_arcsec && (!previous || entry.radius_arcsec < previous)) previous = entry.radius_arcsec;
    const cls = [best(entry) ? "best" : "", entry.candidate ? "candidate" : "", entry.kind === "region" ? "region" : ""].join(" ");
    const source = entry.source_url
      ? `<a href="${esc(entry.source_url)}" target="_blank" rel="noopener">${esc(entry.source)}</a>`
      : esc(entry.source);
    const coords = entry.ra !== null && entry.ra !== undefined ? `<span class="mono">${fmtRA(entry.ra)} ${fmtDec(entry.dec)}</span> · ` : "";
    const flags = [...(entry.tags || []).map((tag) => `<span class="tag">${esc(tag)}</span>`),
      entry.alerted ? `<span class="tag">Alerted</span>` : "", entry.confidence ? `<span class="tag">${esc(entry.confidence)}</span>` : ""].join(" ");
    return `<li class="${cls}"><span class="dot"></span>
      <div class="row1"><span class="inst">${esc(entry.instrument)}</span><span class="muted">${esc(KIND_LABEL[entry.kind] || entry.kind)}</span><span class="radius">${esc(entry.radius_arcsec ? fmtRadius(entry.radius_arcsec) : entry.kind === "region" ? "" : "radius unquoted")}</span>${gain} ${flags}</div>
      <div class="row2">${coords}${since} · ${entry.time ? `${fmtIST(entry.time)} IST` : ""}${source ? ` · ${source}` : ""}</div></li>`;
  });
  document.getElementById("timeline").innerHTML = items.join("") || `<li class="muted">No positions recorded.</li>`;
  document.getElementById("pos-hint").textContent = `${positions.length} entr${positions.length === 1 ? "y" : "ies"}`;
}

/* Facilities and result types recognised in Circular subjects. */
const FACILITIES = [
  [/Fermi[- ]?LAT|\bLAT\b/, "Fermi-LAT"], [/Fermi[- ]?GBM|\bGBM\b/, "Fermi-GBM"], [/\bSwift\b/, "Swift"],
  [/\bSVOM\b/, "SVOM"], [/Einstein Probe|\bEP\b/, "Einstein Probe"], [/GECAM/, "GECAM"], [/Konus/, "Konus-Wind"],
  [/AstroSat|CZTI/, "AstroSat"], [/HXMT/, "Insight-HXMT"], [/INTEGRAL/, "INTEGRAL"], [/IceCube/, "IceCube"],
  [/GRANDMA/, "GRANDMA"], [/MASTER/, "MASTER"], [/\bGTC\b/, "GTC"], [/\bVLT\b|X-shooter|FORS/, "VLT"],
  [/Keck/, "Keck"], [/Gemini/, "Gemini"], [/\bNOT\b|Nordic Optical/, "NOT"], [/\bLCO\b|Las Cumbres/, "LCO"],
  [/GROWTH|\bGIT\b/, "GROWTH"], [/COLIBR/, "COLIBRÍ"], [/Liverpool/, "Liverpool Telescope"], [/\bZTF\b|Zwicky/, "ZTF"],
  [/\bGOTO\b/, "GOTO"], [/\bTNG\b/, "TNG"], [/\bLBT\b/, "LBT"], [/\bREM\b/, "REM"], [/KAIT/, "KAIT"],
  [/NuSTAR/, "NuSTAR"], [/Chandra/, "Chandra"], [/\bVLA\b/, "VLA"], [/ATCA/, "ATCA"], [/MeerKAT/, "MeerKAT"],
  [/u?GMRT/, "GMRT"], [/\bDOT\b|Devasthal|\bDFOT\b|ARIES/, "ARIES"], [/\bHCT\b|Himalayan Chandra/, "HCT"],
];
const RESULT_TYPES = [
  [/redshift|spectroscop/i, "Redshift", "z"],
  [/afterglow|counterpart|optical (?:transient|detection|source)|candidate|NIR detection/i, "Counterpart", "cp"],
  [/upper limit|non-detection|no (?:optical |X-ray )?(?:counterpart|afterglow)/i, "Upper limits", "ul"],
  [/X-ray|\bXRT\b|\bFXT\b|\bMXT\b|NuSTAR|Chandra/i, "X-ray", "x"],
  [/radio|\bVLA\b|ATCA|MeerKAT|GMRT/i, "Radio", "radio"],
];

/* "z = 4.322" from a redshift Circular, or null. */
function findRedshift(c) {
  const text = `${c.subject}\n${c.body || ""}`;
  if (!/redshift/i.test(text)) return null;
  const inSubject = /\bz\s*[=~≈∼]\s*(\d+(?:\.\d+)?)/.exec(c.subject);
  const nearWord = /redshift[^.\n]{0,60}?(?:z\s*[=~≈∼]\s*|of\s+)(\d\.\d{1,4})/i.exec(text);
  const match = inSubject || nearWord;
  return match && +match[1] < 20 ? match[1] : null;
}

function circularTags(c) {
  const facilities = [...new Set(FACILITIES.filter(([re]) => re.test(c.subject)).map(([, name]) => name))].slice(0, 3);
  const types = RESULT_TYPES.filter(([re]) => re.test(c.subject)).map(([, name, cls]) => ({ name, cls }));
  return { facilities, types, z: findRedshift(c) };
}

function renderCirculars() {
  const circulars = [...(record.circulars || [])].sort((a, b) => Date.parse(a.published) - Date.parse(b.published));
  document.getElementById("circ-hint").textContent = circulars.length ? `${circulars.length} matched · oldest first` : "";
  const tagged = circulars.map((c) => ({ c, tags: circularTags(c) }));
  document.getElementById("circulars").innerHTML = circulars.length ? tagged.map(({ c, tags }) => {
    const chips = [
      ...tags.types.map((t) => `<span class="tag kind ${t.cls}">${t.cls === "z" && tags.z ? `z = ${esc(tags.z)}` : esc(t.name)}</span>`),
      ...tags.facilities.map((f) => `<span class="tag">${esc(f)}</span>`),
    ].join("");
    return `
    <details id="circ-${c.id}">
      <summary><span class="no">${c.id}</span><span class="subj">${esc(c.subject)}${chips ? `<span class="chips">${chips}</span>` : ""}</span><span class="date">${fmtIST(c.published, "date")} · ${fmtIST(c.published, "time")}</span></summary>
      <pre>${esc(c.body)}</pre>
      <p style="margin:-4px 0 14px;font-size:13px"><span class="muted">${esc(c.submitter)}</span> · <a href="${esc(c.url)}" target="_blank" rel="noopener">Open on gcn.nasa.gov ↗</a></p>
    </details>`;
  }).join("") : `<div class="empty">No GCN Circular has quoted this trigger yet.</div>`;

  // Highlights: redshift and who reported a counterpart.
  const parsed = record.redshift;
  const redshift = parsed ? null : tagged.find(({ tags }) => tags.z);
  const counterpart = tagged.filter(({ tags }) => tags.types.some((t) => t.cls === "cp"));
  const bits = [];
  const zKind = { spectroscopic: "spectroscopic", photometric: "photometric", galaxy: "of a catalogued galaxy nearby", unspecified: "" };
  if (parsed) bits.push(`<span class="tag kind z">z = ${esc(parsed.z)}</span> ${esc([zKind[parsed.kind], parsed.tentative ? "tentative" : ""].filter(Boolean).join(", "))} · GCN ${(parsed.circulars || [parsed.circular]).join(", ")}`);
  if (redshift) bits.push(`<span class="tag kind z">z = ${esc(redshift.tags.z)}</span> ${esc(redshift.tags.facilities[0] || "")} · GCN ${redshift.c.id}`);
  if (counterpart.length) {
    const who = [...new Set(counterpart.flatMap(({ tags }) => tags.facilities))].slice(0, 4).join(", ");
    bits.push(`<span class="tag kind cp">Counterpart</span> ${counterpart.length} Circular${counterpart.length > 1 ? "s" : ""}${who ? ` · ${esc(who)}` : ""}`);
  }
  const box = document.getElementById("circ-highlights");
  box.hidden = !bits.length;
  box.innerHTML = bits.map((b) => `<div>${b}</div>`).join("") + (circulars.length > 1 ? `<button class="btn small" id="circ-toggle" type="button">Expand all</button>` : "");
  const zShown = parsed ? { z: `${parsed.z}${parsed.tentative ? "?" : ""}`, id: parsed.circular } : redshift ? { z: redshift.tags.z, id: redshift.c.id } : null;
  if (zShown) {
    const meta = document.getElementById("ev-meta");
    meta.querySelector(".kind.z")?.remove();
    meta.insertAdjacentHTML("beforeend", `<span class="tag kind z" title="From GCN ${zShown.id}">z = ${esc(zShown.z)}</span>`);
  }
  const toggle = document.getElementById("circ-toggle");
  if (toggle) toggle.addEventListener("click", () => {
    const all = document.querySelectorAll("#circulars details"), open = [...all].some((d) => !d.open);
    all.forEach((d) => { d.open = open; });
    toggle.textContent = open ? "Collapse all" : "Expand all";
  });
}

function renderImages() {
  const images = record.images || [];
  if (!images.length) return;
  document.getElementById("images-card").hidden = false;
  document.getElementById("gallery").innerHTML = images.map((img) => `
    <figure><a href="${esc(img.file)}?v=${encodeURIComponent(img.time)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(img.file)}?v=${encodeURIComponent(img.time)}" alt="${esc(img.caption)}"></a>
    <figcaption>${esc(img.caption)}</figcaption></figure>`).join("");
}

function renderLinks() {
  const best = bestPosition();
  const links = [];
  if (best.ra !== null && best.ra !== undefined) {
    const r = best.radius_arcsec || 60;
    const radiusArcmin = Math.min(60, Math.max(1, r / 60));
    const coord = `${best.ra.toFixed(5)}%20${best.dec >= 0 ? "%2B" : ""}${best.dec.toFixed(5)}`;
    links.push(["Aladin Lite", `https://aladin.cds.unistra.fr/AladinLite/?target=${coord}&fov=${Math.min(180, Math.max(0.05, r / 3600 * 3)).toFixed(3)}`]);
    links.push(["Legacy Survey", `https://www.legacysurvey.org/viewer?ra=${best.ra}&dec=${best.dec}&layer=ls-dr10&zoom=${r < 120 ? 15 : r < 1200 ? 12 : 8}&mark=${best.ra},${best.dec}`]);
    if (best.dec > -30) links.push(["Pan-STARRS1", `https://ps1images.stsci.edu/cgi-bin/ps1cutouts?pos=${coord}&filter=color&filetypes=stack&size=${Math.round(Math.min(2400, Math.max(240, (2.5 * r) / 0.25)))}`]);
    links.push(["SIMBAD", `https://simbad.cds.unistra.fr/simbad/sim-coo?Coord=${coord}&Radius=${radiusArcmin.toFixed(2)}&Radius.unit=arcmin`]);
    links.push(["NED", `https://ned.ipac.caltech.edu/conesearch?search_type=Near%20Position%20Search&coordinates=${best.ra.toFixed(5)}d%20${best.dec.toFixed(5)}d&radius=${radiusArcmin.toFixed(2)}&in_csys=Equatorial&in_equinox=J2000`]);
  }
  // "GRB 261216B" also matches every Circular containing "GRB"; the designation alone
  // (261216B) finds only this burst. Other names (EP261216a) are already unique.
  if (record.event_name) {
    const grb = /^GRB\s*(\d{6}[A-Za-z]*)$/.exec(record.event_name.trim());
    links.push(["GCN Circulars", `https://gcn.nasa.gov/circulars?query=${encodeURIComponent(grb ? grb[1] : record.event_name)}`]);
  }
  for (const alias of record.aliases || []) {
    if (/^bn\d{9}$/.test(alias)) links.push([`Fermi GBM data`, `https://heasarc.gsfc.nasa.gov/FTP/fermi/data/gbm/triggers/20${alias.slice(2, 4)}/${alias}/`]);
  }
  links.push(["Raw data (JSON)", `data/events/${encodeURIComponent(record.id)}.json`]);
  document.getElementById("links").innerHTML = links.map(([label, url]) => `<a class="btn small" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`).join("");
}

async function main() {
  const id = new URLSearchParams(location.search).get("id") || "";
  try {
    record = await fetchJSON(`data/events/${encodeURIComponent(id)}.json`);
  } catch {
    try {
      const index = await fetchJSON("data/events.json");
      const canonical = (index.aliases || {})[id];
      if (canonical) { location.replace(`event.html?id=${encodeURIComponent(canonical)}`); return; }
    } catch { /* fall through */ }
    const box = document.getElementById("loading");
    box.className = "card empty-state";
    box.innerHTML = `<div class="empty-icon" aria-hidden="true">✦</div><h2>No trigger called <code>${esc(id || "(empty)")}</code></h2>
      <p class="muted">It may be from before this dashboard started, or the link is cut short. Search the trigger list by GRB name, trigger number or date.</p>
      <form class="empty-search" action="./" method="get"><input type="search" name="q" value="${esc(id.replace(/^GRB_/, "").slice(0, 6))}" aria-label="Search triggers"><button class="btn" type="submit">Search triggers</button></form>`;
    return;
  }
  useVega(record.photometry);
  try { const idx = await fetchJSON("data/events.json"); minAlt = idx.min_alt || 20; dfotAlt = idx.min_alt_dfot || 30; } catch { /* defaults */ }
  for (const node of document.querySelectorAll(".min-alt")) node.textContent = minAlt;
  readViewParams();
  document.getElementById("loading").hidden = true;
  document.getElementById("content").hidden = false;
  renderHead();
  renderFacts();
  renderTriage();
  computeNights();
  renderNights();
  renderCounterpart();
  renderBurstTimeline();
  renderChart();
  setupVisNight();
  renderTimeline();
  renderCirculars();
  renderImages();
  renderLinks();
  setFooterUpdated(record.updated);
  if (window.setupEventTools) setupEventTools();
  cloudForecast().then((fc) => { nightsForecast = fc; if (fc) renderNights(); });
  setInterval(renderLive, 30000);
  setupSkyTabs();
  setupCopyLink();
  watchRecord();
  window.addEventListener("resize", () => {
    if ((document.getElementById("bt-wrap").clientWidth < 640) !== renderBurstTimeline.compact) renderBurstTimeline();
  });
}

main();

/* The sky-context canvas takes its colours from CSS variables: repaint it for the new theme. */
window.addEventListener("themechange", () => {
  if (!ctx.layer || !ctx.slider) return;
  ctx.colors = skyColors();
  drawContextAt(new Date(ctx.slider.value()));
});


/* ---------------- next 14 nights ---------------- */
let nights = [];
let nightsForecast = null;
let nightsAll = false;          // the user asked for all 14 nights
const AFTERGLOW_DAYS = 7;       // afterglows rarely stay within DOT's reach for longer
function computeNights() {
  const best = bestPosition();
  nights = [];
  if (best.ra === null || best.ra === undefined) return;
  const tonight = istDateString(currentNight().start + 6 * 3600000);
  for (let i = 0; i < 14; i++) {
    const date = shiftDateString(tonight, i);
    const report = nightOfDate(date);
    const dusk = report.twilight.astronomical.evening, dawn = report.twilight.astronomical.morning;
    if (!dusk || !dawn) { nights.push({ date, minutes: 0, windows: [] }); continue; }
    const track = darkTrack(best.ra, best.dec, dusk.getTime(), dawn.getTime(), minAlt);
    const when = track.windows.length ? track.best : null;
    const moon = moonIllumination(new Date(when ? when.t : (dusk.getTime() + dawn.getTime()) / 2));
    nights.push({ date, dusk: dusk.getTime(), dawn: dawn.getTime(), ...track, moonFraction: moon.fraction, moonName: moon.name, when });
  }
}

/* Expected brightness range [bright, faint] on a night, from the fade fitted to the Circular photometry. */
function expectedMag(fit, night) {
  const trigger = Date.parse(record.trigger_time), ms = fit ? brightnessTime(night, trigger) : null;
  return ms ? fit.range((ms - trigger) / 1000) : null;
}

function renderNights() {
  const card = document.getElementById("nights-card");
  if (!nights.length) { card.hidden = true; return; }
  const fit = record.counterpart ? fitDecay(record.photometry) : null;
  // Only the nights up to a week after the trigger, unless a supernova may follow
  // (low redshift) or the user asks for all 14.
  const trig = Date.parse(record.trigger_time);
  const z = record.redshift ? parseFloat(record.redshift.z) : NaN;
  const lowZ = z < SN_REDSHIFT;
  const all = nightsAll || lowZ;
  const shown = all ? nights : nights.filter((n) => Date.parse(`${n.date}T18:00:00+05:30`) <= trig + AFTERGLOW_DAYS * 86400000);
  const ageDays = (Date.now() - trig) / 86400000;
  const old = document.getElementById("nights-old"), grid = document.getElementById("nights");
  const title = document.getElementById("nights-title"), hint = document.getElementById("nights-hint");
  const age = ageDays < 2 ? `${Math.round(ageDays * 24)} h` : `${Math.round(ageDays)} days`;
  old.hidden = shown.length > 0;
  grid.hidden = document.getElementById("nights-legend").hidden = !shown.length;
  grid.classList.toggle("week", shown.length <= 7);
  if (!shown.length) {
    title.textContent = "Next nights";
    hint.textContent = "";
    old.innerHTML = `<p>Triggered ${age} ago. GRB afterglows usually fade beyond DOT's reach within a few days, so the night-by-night view is folded away.</p>
      <button class="btn small" type="button" id="nights-expand">Show the next 14 nights</button> <span class="muted small">for a host galaxy or late-time follow-up</span>`;
    document.getElementById("nights-expand").addEventListener("click", () => { nightsAll = true; renderNights(); });
    return;
  }
  title.textContent = all ? "Next 14 nights" : shown.length === 1 ? "Tonight only" : `Next ${shown.length} nights`;
  const good = shown.filter((n) => n.minutes >= 60);
  const reach = good.length
    ? `${good.length} of ${shown.length} with at least an hour above ${minAlt}° in the dark · click a night for its sky view`
    : `Not above ${minAlt}° in the dark for an hour on any of these nights`;
  hint.innerHTML = esc(lowZ ? `z = ${record.redshift.z}: a supernova may peak 1–3 weeks after the burst, so two weeks are shown · ${reach}`
    : all ? reach : `Until a week after the trigger, while afterglows are usually still bright · ${reach}`)
    + (!all ? ` · <button class="linkish" type="button" id="nights-more">Show 14 nights</button>` : "");
  const more = document.getElementById("nights-more");
  if (more) more.addEventListener("click", () => { nightsAll = true; renderNights(); });
  const maxMin = Math.max(240, ...shown.map((n) => n.minutes));
  grid.innerHTML = shown.map((n, i) => {
    const d = new Date(`${n.date}T12:00:00+05:30`);
    const day = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: IST });
    const hours = n.minutes / 60;
    const moonClose = n.when && n.moonUp && n.moonSep < 30;
    const cls = n.minutes >= 120 && !moonClose ? "good" : n.minutes >= 10 ? "part" : "none";
    const mag = n.when ? expectedMag(fit, n) : null;
    const cloud = n.windows.length ? cloudOver(nightsForecast, n.windows[0][0], n.windows[n.windows.length - 1][1]) : null;
    const tip = n.minutes
      ? `${n.windows.map(([a, b]) => `${fmtIST(new Date(a).toISOString(), "time")}–${fmtIST(new Date(b).toISOString(), "time")}`).join(", ")} IST · highest ${n.when.alt.toFixed(0)}° at ${fmtIST(new Date(n.when.t).toISOString(), "time")}`
        + ` · Moon ${Math.round(n.moonFraction * 100)}% ${n.moonUp ? `${n.moonSep.toFixed(0)}° away` : "down"}` + (mag ? ` · expected ${dotFilter(fit.band).filter} ${fmtMagRange(mag)} mag` : "")
        + (cloud ? ` · forecast cloud ${Math.round(cloud.total)}%` : "")
      : `Not above ${minAlt}° in astronomical darkness`;
    return `<button type="button" class="night-cell ${cls}" data-date="${n.date}" title="${esc(tip)}">
      <span class="nc-day">${i === 0 ? "Tonight" : esc(day)}</span><span class="nc-date">${esc(n.date.slice(8))}</span>
      <span class="nc-bar"><i style="height:${Math.round((n.minutes / maxMin) * 100)}%"></i></span>
      <span class="nc-hours">${hours >= 0.1 ? `${hours.toFixed(1)} h` : "—"}</span>
      <span class="nc-moon${moonClose ? " close" : ""}"><span class="moon-dot" style="--lit:${Math.round(n.moonFraction * 100)}%"></span>${n.moonUp && n.when ? `${n.moonSep.toFixed(0)}°` : `${Math.round(n.moonFraction * 100)}%`}</span>
      ${cloud ? `<span class="nc-cloud ${cloudClass(cloud.total).cls}" title="Forecast cloud cover during the window (Open-Meteo)">☁ ${Math.round(cloud.total)}%</span>` : ""}
      ${mag ? `<span class="nc-mag">${fmtMagRange(mag).replace("–", "–<wbr>")}</span>` : ""}</button>`;
  }).join("");
  for (const cell of document.querySelectorAll(".night-cell")) {
    cell.addEventListener("click", () => {
      showSkyTab("context", true);
      loadNight(cell.dataset.date);
      document.getElementById("pane-context").closest(".card").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
}

/* ---------------- counterpart, light curve, exposure ---------------- */
const BAND_CLASS = (band) => /^(u|U|B|g|VT_B)$/.test(band) ? "b-blue" : /^(i|I|z|y)$/.test(band) ? "b-ir" : /^(J|H|K)$/.test(band) ? "b-nir" : "b-red";

/* Why the burst may be at high redshift: what a Circular says and how red the colours are. */
function highZReasons({ said, colour }) {
  const gcn = (id) => `<a href="#circ-${id}" data-circ="${id}">GCN ${id}</a>`;
  const out = [];
  if (said) out.push(`${gcn(said.circular)} suggests ${said.text === "high z" ? "a high redshift" : `<strong>${esc(said.text)}</strong>`}: “${esc(said.quote)}”`);
  if (colour) {
    out.push(`<strong>${esc(colour.bands[0])} − ${esc(colour.bands[1])} ${colour.limit ? "&gt;" : "="} ${colour.colour.toFixed(1)}</strong> (AB) at T+${esc(fmtLcTime(colour.t))}, from ${colour.circulars.map(gcn).join(" and ")}. A normal afterglow has ${colour.normal.toFixed(1)}`);
  }
  return out;
}
function highZTitle({ said, colour }) {
  return [said ? `GCN ${said.circular} suggests ${said.text === "high z" ? "a high redshift" : said.text}` : "",
    colour ? `${colour.bands[0]} − ${colour.bands[1]} ${colour.limit ? ">" : "="} ${colour.colour.toFixed(1)}, a normal afterglow has ${colour.normal.toFixed(1)}` : ""].filter(Boolean).join("; ");
}
function renderHighZ() {
  const box = document.getElementById("cp-highz");
  box.hidden = !record.high_z || !!record.nature;
  if (box.hidden) return;
  box.innerHTML = `<strong class="hz-title">Possible high redshift</strong>
    <ul>${highZReasons(record.high_z).map((r) => `<li>${r}</li>`).join("")}</ul>
    <p>Dust in the host reddens a source in the same way, so this is a hint, not a redshift. If it is real, the light below Lyα is missing: go to z, J, H or Ks (TANSPEC, TIRCAM2) rather than r.</p>`;
}

function renderCounterpart() {
  const card = document.getElementById("cp-card");
  const list = record.counterparts || [], rows = record.photometry || [];
  if (!list.length && !rows.length) { card.hidden = true; return; }
  card.hidden = false;
  const main = record.counterpart;
  renderHighZ();
  document.getElementById("cp-title").textContent = list.length ? "Counterpart and brightness" : "Search limits";
  card.querySelector(".cp-body").classList.toggle("limits-only", !list.length);
  document.getElementById("cp-hint").textContent = !list.length
    ? "No counterpart reported yet; these are the upper limits in the Circulars"
    : main
    ? `${COUNTERPART_LABEL[main.kind]} reported in GCN ${main.circular}${main.confirmations > 1 ? `, repeated in ${main.confirmations - 1} more` : ""} · the page now uses this position`
    : "Candidates reported in Circulars; none confirmed yet, so the page keeps the notice position";
  document.getElementById("cp-list").innerHTML = list.map((c, i) => `
    <div class="cp-item ${c === main || (main && c.circular === main.circular && c.ra === main.ra) ? "main" : ""}">
      <div class="cp-row1"><span class="tag kind-${c.kind}">${esc(COUNTERPART_LABEL[c.kind])}</span>${c.candidate ? `<span class="tag">Candidate</span>` : ""}
        ${c.label ? `<span class="muted">${esc(c.label)}</span>` : ""}</div>
      <div class="cp-coords"><span class="mono">${fmtRA(c.ra)} ${fmtDec(c.dec)}</span>
        <button class="icon-btn copy" data-cp="${i}" title="Copy coordinates" aria-label="Copy coordinates"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="5" width="9" height="9" rx="2"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg></button></div>
      <div class="cp-meta">± ${esc(fmtRadius(c.radius_arcsec))} · ${c.circulars.map((id) => `<a href="#circ-${id}" data-circ="${id}">GCN ${id}</a>`).join(", ")}</div>
    </div>`).join("");
  for (const button of document.querySelectorAll("#cp-list [data-cp]")) {
    const c = list[Number(button.dataset.cp)];
    button.addEventListener("click", () => copyText(`${fmtRA(c.ra)} ${fmtDec(c.dec)}`, button));
  }
  for (const link of document.querySelectorAll("#cp-list [data-circ], #cp-highz [data-circ]")) {
    link.addEventListener("click", () => { const d = document.getElementById(`circ-${link.dataset.circ}`); if (d) d.open = true; });
  }
  renderLightCurve(main);
}

const fmtLcTime = (sec) => sec < 600 ? `${Math.round(sec)} s` : fmtDuration(sec * 1000);
const lcPointLabel = (p) => `${p.band === "?" ? "Unknown band" : p.band} ${p.upper ? "fainter than" : ""} ${p.mag.toFixed(2)}${p.err ? ` ± ${Number(p.err).toFixed(2)}` : ""}${isVegaBand(p.band) ? " Vega" : ""} at T+${fmtLcTime(p.t)}, GCN ${p.circular}`.replace(/\s+/g, " ");

/* Hovering a measurement rings it, dims the rest and shows its values with links to the Circular.
   The card stays while the pointer moves onto it, so the links can be clicked. A click or tap pins it
   until it is closed; a tap only opens the card once the finger is up, or it would press the link
   that appears under it. */
function setupLightCurveHover(rows, t0, W, H) {
  const svg = document.getElementById("cp-svg");
  const wrap = svg.closest(".lc-wrap");
  let tip = wrap.querySelector(".lc-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "tooltip lc-tip";
    tip.setAttribute("role", "tooltip");
    wrap.appendChild(tip);
  }
  tip.hidden = true;
  const ring = svg.querySelector(".lc-ring");
  const subjects = new Map((record.circulars || []).map((c) => [String(c.id), c.subject]));
  let current = null, hideTimer = null, pinned = false, openedAt = 0;
  let byTouch = false;     // the last press on the plot was a finger or pen

  const hide = () => {
    clearTimeout(hideTimer);
    pinned = false;
    tip.hidden = true;
    ring.setAttribute("visibility", "hidden");
    svg.classList.remove("hovering");
    for (const el of svg.querySelectorAll(".lc-pt.hot")) el.classList.remove("hot");
    current = null;
  };
  const hideSoon = () => { clearTimeout(hideTimer); if (!pinned) hideTimer = setTimeout(hide, 350); };

  const show = (i) => {
    clearTimeout(hideTimer);
    if (current === i && !tip.hidden) return;
    hide();
    current = i;
    const p = rows[i];
    const mark = svg.querySelector(`.lc-pt[data-i="${i}"]`);
    const hit = svg.querySelector(`.lc-hit[data-i="${i}"]`);
    const cx = Number(hit.getAttribute("cx")), cy = Number(hit.getAttribute("cy"));
    mark?.classList.add("hot");
    svg.classList.add("hovering");
    ring.setAttribute("cx", cx); ring.setAttribute("cy", cy);
    ring.setAttribute("class", `lc-ring ${BAND_CLASS(p.band)}`);
    ring.setAttribute("visibility", "visible");

    const id = String(p.circular);
    const subject = subjects.get(id) || "";
    const when = new Date(t0 + p.t * 1000);
    const band = p.band === "?" ? "band not given" : p.band;
    tip.innerHTML = `
      <button class="lc-tip-close" type="button" aria-label="Close">×</button>
      <b>${p.upper ? "&gt; " : ""}${p.mag.toFixed(2)}${p.err ? ` ± ${Number(p.err).toFixed(2)}` : ""} <span class="lc-tip-band">${esc(band)}${isVegaBand(p.band) ? " (Vega)" : ""}${p.upper ? " · upper limit" : ""}</span></b>
      ${p.quoted !== undefined ? `<span class="lc-tip-row muted">Quoted as ${p.quoted.toFixed(2)} AB</span>` : ""}
      <span class="lc-tip-row">T+${esc(fmtLcTime(p.t))} · ${esc(fmtIST(when, "date"))} ${esc(fmtIST(when, "time"))} IST</span>
      ${p.early ? `<span class="lc-tip-row muted">First 15 min, not used in the fit</span>` : ""}
      <span class="lc-tip-row lc-tip-src">GCN ${esc(id)}${subject ? ` · ${esc(subject.replace(/^[^:]{0,40}:\s*/, ""))}` : ""}</span>
      <span class="lc-tip-links"><a href="https://gcn.nasa.gov/circulars/${esc(id)}" target="_blank" rel="noopener">Open GCN ${esc(id)} ↗</a>${subjects.has(id) ? `<a href="#circ-${esc(id)}" data-circ="${esc(id)}">Read on this page</a>` : ""}</span>`;
    tip.hidden = false;
    openedAt = performance.now();
    // On a phone the card would cover the plot, so it hangs from the plot's lower edge.
    const docked = wrap.clientWidth < 480;
    tip.classList.toggle("docked", docked);
    if (docked) {
      tip.classList.remove("below");
      tip.style.left = tip.style.top = "";
      return;
    }
    // Place above the point, or below it near the top edge; keep it inside the plot box.
    const box = svg.getBoundingClientRect(), outer = wrap.getBoundingClientRect();
    const px = box.left - outer.left + (cx / W) * box.width, py = box.top - outer.top + (cy / H) * box.height;
    const below = cy < H * 0.42;
    tip.classList.toggle("below", below);
    const half = tip.offsetWidth / 2, pad = 6;
    tip.style.left = `${Math.min(Math.max(px, half + pad), outer.width - half - pad)}px`;
    tip.style.top = `${below ? py + 14 : py - 14}px`;
  };

  // The measurement at a click, or for a finger the nearest one within reach of it.
  const pointAt = (ev) => {
    if (ev.target.classList.contains("lc-hit") && !byTouch) return Number(ev.target.dataset.i);
    let best = null, reach = byTouch ? 26 : 0;
    for (const hit of svg.querySelectorAll(".lc-hit")) {
      const r = hit.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - ev.clientX, r.top + r.height / 2 - ev.clientY);
      if (d < reach) { reach = d; best = Number(hit.dataset.i); }
    }
    return best;
  };
  const pin = (i) => {
    show(i);
    clearTimeout(hideTimer);
    pinned = true;
    if (tip.classList.contains("docked")) tip.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  svg.onpointerdown = (ev) => { byTouch = ev.pointerType !== "mouse"; };
  svg.onpointerover = (ev) => { if (ev.pointerType === "mouse" && ev.target.classList.contains("lc-hit") && !pinned) show(Number(ev.target.dataset.i)); };
  svg.onpointerout = (ev) => { if (ev.pointerType === "mouse" && ev.target.classList.contains("lc-hit")) hideSoon(); };
  svg.onclick = (ev) => {
    const i = pointAt(ev);
    byTouch = false;
    if (i == null) hide(); else pin(i);
  };
  svg.onkeydown = (ev) => {
    if (ev.key === "Escape") hide();
    if (ev.key === "Enter" && current != null) { pinned = true; tip.querySelector("a")?.focus(); }
  };
  tip.onpointerenter = () => clearTimeout(hideTimer);
  tip.onpointerleave = (ev) => { if (ev.pointerType === "mouse") hideSoon(); };
  tip.onkeydown = (ev) => { if (ev.key === "Escape") { const i = current; hide(); svg.querySelector(`.lc-hit[data-i="${i}"]`)?.focus(); } };
  tip.onclick = (ev) => {
    if (performance.now() - openedAt < 350) { ev.preventDefault(); return; }   // the end of a double tap
    if (ev.target.closest(".lc-tip-close")) { hide(); return; }
    const link = ev.target.closest("[data-circ]");
    if (!link) return;
    const node = document.getElementById(`circ-${link.dataset.circ}`);
    if (node) { ev.preventDefault(); node.open = true; node.scrollIntoView({ behavior: "smooth", block: "center" }); hide(); }
  };
  // Focus has no on-property, so these listeners are added once and call the latest render's
  // functions; a tap elsewhere closes the card (touch screens have no pointer-out).
  wrap.lc = { show, hide, hideSoon, tip, svg, touching: () => byTouch };
  if (!wrap.dataset.lcHover) {
    wrap.dataset.lcHover = "1";
    svg.addEventListener("focusin", (ev) => { const i = ev.target.dataset?.i; if (i != null && !wrap.lc.touching()) wrap.lc.show(Number(i)); });
    svg.addEventListener("focusout", (ev) => { if (!wrap.lc.tip.contains(ev.relatedTarget)) wrap.lc.hideSoon(); });
    tip.addEventListener("focusout", (ev) => { if (!wrap.contains(ev.relatedTarget)) wrap.lc.hideSoon(); });
    document.addEventListener("pointerdown", (ev) => { if (!wrap.contains(ev.target)) wrap.lc.hide(); });
  }
}

function renderLightCurve(main) {
  const box = document.getElementById("cp-lc");
  const rows = (record.photometry || []);
  const advice = document.getElementById("cp-advice");
  if (!rows.length) {
    box.hidden = true;
    advice.innerHTML = main ? `<p class="muted">No magnitudes for this source in the Circulars yet, so no brightness estimate.</p>` : "";
    return;
  }
  box.hidden = false;
  const fit = fitDecay(rows);
  const t0 = Date.parse(record.trigger_time);
  const next = nights.find((n) => n.when && Date.now() < n.windows[n.windows.length - 1][1]);
  const targetT = next ? (Math.max(next.when.t, Date.now()) - t0) / 1000 : null;
  const W = 560, H = 250, L = 46, R = 14, T = 14, B = 34;
  const tMin = Math.min(...rows.map((p) => p.t)) / 2;
  const tMax = Math.max(...rows.map((p) => p.t), targetT || 0) * 1.6;
  const mags = rows.map((p) => p.mag);
  const range = fit && targetT ? fit.range(targetT) : null;
  const predicted = range ? range[1] : null;
  if (range) mags.push(...range);
  let mTop = Math.floor(Math.min(...mags) - 0.5), mBot = Math.ceil(Math.max(...mags) + 0.5);
  const X = (t) => L + (Math.log10(t) - Math.log10(tMin)) / (Math.log10(tMax) - Math.log10(tMin)) * (W - L - R);
  const Y = (m) => T + (m - mTop) / (mBot - mTop) * (H - T - B);
  const parts = [];
  for (let m = mTop; m <= mBot; m += (mBot - mTop > 8 ? 2 : 1)) parts.push(`<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(m)}" y2="${Y(m)}"/><text class="axis" x="${L - 6}" y="${Y(m) + 4}" text-anchor="end">${m}</text>`);
  for (const [sec, label] of [[60, "1 min"], [600, "10 min"], [3600, "1 h"], [36000, "10 h"], [86400, "1 d"], [864000, "10 d"], [8640000, "100 d"]]) {
    if (sec < tMin || sec > tMax) continue;
    parts.push(`<line class="grid" x1="${X(sec)}" x2="${X(sec)}" y1="${T}" y2="${H - B}"/><text class="axis" x="${X(sec)}" y="${H - B + 16}" text-anchor="middle">${label}</text>`);
  }
  if (next) {
    for (const [a, b] of next.windows) {
      const xa = X(Math.max(tMin, (a - t0) / 1000)), xb = X(Math.max(tMin, (b - t0) / 1000));
      parts.push(`<rect class="lc-window" x="${xa}" y="${T}" width="${Math.max(2, xb - xa)}" height="${H - T - B}"/>`);
    }
    // Right of the window's start, or left of it when that would run off the plot.
    const xw = X((next.windows[0][0] - t0) / 1000), left = xw + 80 > W - R;
    parts.push(`<text class="lc-window-label" x="${left ? xw - 4 : xw + 4}" y="${T + 12}"${left ? ` text-anchor="end"` : ""}>DOT ${next === nights[0] ? "tonight" : esc(next.date.slice(5))}</text>`);
  }
  if (fit) {
    // Fitted fade up to the last detection; after it, a wedge from the fitted slope (bright)
    // to a jet-break slope (faint).
    const tEnd = Math.min(fit.tLast, tMax);
    parts.push(`<line class="lc-fit${fit.assumed ? " assumed" : ""}" x1="${X(tMin)}" y1="${Y(fit.at(tMin))}" x2="${X(tEnd)}" y2="${Y(fit.at(tEnd))}"/>`);
    if (fit.tLast < tMax) {
      const steps = 24, ts = Array.from({ length: steps + 1 }, (_, i) => fit.tLast * (tMax / fit.tLast) ** (i / steps));
      const brightPts = ts.map((t) => `${X(t).toFixed(1)},${Y(fit.range(t)[0]).toFixed(1)}`);
      const faintPts = ts.map((t) => `${X(t).toFixed(1)},${Y(fit.range(t)[1]).toFixed(1)}`).reverse();
      parts.push(`<polygon class="lc-range" points="${[...brightPts, ...faintPts].join(" ")}"/>`);
      parts.push(`<polyline class="lc-fit${fit.assumed ? " assumed" : ""}" points="${brightPts.join(" ")}"/>`);
      parts.push(`<polyline class="lc-fit steep" points="${faintPts.join(" ")}"/>`);
    }
  }
  rows.forEach((p, i) => {
    const x = X(p.t), y = Y(p.mag);
    parts.push(p.upper
      ? `<path class="lc-pt ul ${BAND_CLASS(p.band)}" data-i="${i}" d="M${x - 5},${y - 4} L${x + 5},${y - 4} L${x},${y + 5} Z"/>`
      : `<circle class="lc-pt ${BAND_CLASS(p.band)}${p.early ? " early" : ""}" data-i="${i}" cx="${x}" cy="${y}" r="4.5"/>`);
  });
  if (range) {
    const x = X(targetT), yb = Y(range[0]), yf = Y(range[1]);
    parts.push(`<line class="lc-pred-bar" x1="${x}" x2="${x}" y1="${yb}" y2="${yf}"/>`
      + `<path class="lc-pred" d="M${x},${yf - 6} L${x + 6},${yf} L${x},${yf + 6} L${x - 6},${yf} Z"/>`
      + `<circle class="lc-pred-bright" cx="${x}" cy="${yb}" r="4"/>`
      + `<text class="lc-pred-label" x="${x - 10}" y="${(yb + yf) / 2 + 4}" text-anchor="end">${fmtMagRange(range)}</text>`);
  }
  parts.push(`<text class="axis" x="12" y="${T + (H - T - B) / 2}" transform="rotate(-90 12 ${T + (H - T - B) / 2})" text-anchor="middle">mag</text>`);
  // Hover layer: a ring for the point under the pointer, then hit areas larger than the marks.
  parts.push(`<circle class="lc-ring" r="9" visibility="hidden"/>`);
  rows.forEach((p, i) => parts.push(`<circle class="lc-hit" data-i="${i}" cx="${X(p.t)}" cy="${Y(p.mag)}" r="11" tabindex="0" role="button" aria-label="${esc(lcPointLabel(p))}"/>`));
  document.getElementById("cp-svg").innerHTML = parts.join("");
  setupLightCurveHover(rows, t0, W, H);
  const bands = [...new Set(rows.map((p) => p.band))];
  document.getElementById("cp-lc-legend").innerHTML = bands.map((b) => `<span class="${BAND_CLASS(b)}"><i></i>${esc(b)}</span>`).join("")
    + `<span class="ul-key">▼ upper limit</span>${fit ? `<span class="fit-key${fit.assumed ? " assumed" : ""}">${fit.assumed ? "assumed fade" : "fitted fade"}</span><span class="range-key">range to a jet-break fade (α = ${STEEP_ALPHA})</span>` : ""}`
    + (rows.some((p) => p.early) ? `<span class="early-key">○ first 15 min, not fitted</span>` : "");

  if (!fit || !next || !predicted) {
    const deep = rows.reduce((a, b) => (b.mag > a.mag ? b : a));
    advice.innerHTML = `<p class="muted">${fit ? "No DOT window in the next 14 nights to estimate for."
      : `Only upper limits so far, so no brightness estimate. The deepest is ${esc(deep.band === "?" ? "" : deep.band)} &gt; ${deep.mag.toFixed(1)} at T+${fmtLcTime(deep.t)}.`}</p>`;
    return;
  }
  const when = new Date(Math.max(next.when.t, Date.now()));
  const alt = altitudeJ2000(main.ra, main.dec, when), airmass = airmassAt(Math.max(alt, minAlt));
  const moon = moonPosition(when), moonAlt = moonAltitude(when), moonUp = moonAlt > 0, sep = angularDistance(main.ra, main.dec, moon.ra, moon.dec);
  // Magnitudes and exposures stay in the band the fade was measured in.
  const { filter, stand } = dotFilter(fit.band), vega = isVegaBand(filter), system = vega ? " (Vega)" : "";
  const moonNow = { fraction: moonIllumination(when).fraction, sep, moonAlt, targetAlt: alt };
  const nir = nirFromRed(fit, range, !!record.high_z);
  const adv = exposureAdvice(range, filter, { moon: moonNow, airmass, nir });
  const sky = skyBrightness(moonNow, filter);
  const fitText = fit.assumed
    ? `one detection, assuming the usual fade F ∝ t<sup>−1</sup>`
    : `fade α = ${fit.alpha.toFixed(2)} fitted to ${fit.n} ${esc(fit.band)} points`;
  advice.innerHTML = `
    <p class="cp-expect"><strong>${esc(filter)} ${fmtMagRange(range)} mag</strong>${system} expected ${next === nights[0] ? "tonight" : `on ${esc(next.date)}`} at ${fmtIST(when.toISOString(), "time")} IST
      <span class="muted">(${fitText}${stand ? `; ${fit.band === "?" ? "no band given, taken as" : `${esc(fit.band)} stands for`} ${esc(filter)}` : ""})</span></p>
    ${bandRank(filter) === 2 ? `<p class="muted small-print">No Circular gives a red (r-like) fade yet, so the magnitude and the exposure times are for ${esc(filter)} itself, with the DOT cameras that have that filter.</p>` : ""}
    ${range[1] - range[0] >= 0.05 ? `<p class="muted small-print">The bright end keeps the fitted fade; the faint end assumes it steepened to α = ${STEEP_ALPHA} after the last measurement, as after a jet break. Exposure times below run from the bright end (${range[0].toFixed(1)} mag) to the faint end (${range[1].toFixed(1)} mag).</p>` : ""}
    ${rows.some((p) => p.early) ? `<p class="muted small-print">Measurements from the first 15 minutes are plotted but left out of the fit (early rise or reverse-shock flash).</p>` : ""}
    ${fit.fasterFade ? `<p class="cp-warn">A later upper limit is fainter than the fitted fade allows: the source has faded faster, so expect the faint end or fainter.</p>` : ""}
    <p class="muted small-print">Sky ${esc(filter)} ${sky.toFixed(1)} mag/arcsec² (${filter && DOT_PHOT.bands[filter].moon === null ? "the Moon hardly matters in the infrared; Moon" : "Moon"} ${moonUp ? `${Math.round(moonIllumination(when).fraction * 100)}% lit, ${sep.toFixed(0)}° away, ${moonAlt.toFixed(0)}° up; Krisciunas & Schaefer 1991` : "down"}) · airmass ${airmass.toFixed(2)} · seeing ${DOT_PHOT.seeing}″</p>
    <div class="exp-grid">
      ${adv.imaging.map((x) => `<div class="exp ${x.cls}"><strong>${esc(x.inst)} · ${esc(x.band)} imaging</strong>${x.from ? `<span class="muted">J ≈ ${fmtMagRange(x.mags)} Vega, ${esc(x.from)}</span>` : ""}<span>S/N 5 in <b>${fmtExposureRange(x.s5)}</b></span><span>S/N 10 in <b>${fmtExposureRange(x.s10)}</b></span></div>`).join("")}
      ${adv.spec ? `<div class="exp ${adv.spec.cls}"><strong>${esc(adv.spec.inst)} spectrum</strong><span><b>${esc(adv.spec.label)}</b></span><span class="muted">${esc(adv.spec.note)}</span></div>` : ""}
    </div>
    <p class="muted small-print">On-source time from a simple signal-to-noise model, without overheads. Sky and extinction are measured at Devasthal, and the throughput of each camera is scaled to published detections, which the model matches within about 0.5 mag${adv.imaging.some((x) => x.assumed) ? ` (no published value for ${[...new Set(adv.imaging.filter((x) => x.assumed).map((x) => `${x.inst} ${x.band}`))].map(esc).join(", ")}: assumed)` : ""}. Use the times to choose between "go" and "too faint", not to set exposures.${nir?.typical ? ` TANSPEC J assumes the colour of a normal afterglow (r − J = ${AFTERGLOW_R_MINUS_J.toFixed(1)} with J in Vega), without dust.` : nir?.anchor ? ` TANSPEC J starts from the ${esc(nir.anchor)} magnitude, because at high redshift the r light is absorbed and would make J look too faint.` : ""}
      Sources: <a href="https://arxiv.org/abs/2111.13018" target="_blank" rel="noopener">Kumar 2022</a>, <a href="https://arxiv.org/abs/2010.02515" target="_blank" rel="noopener">Sagar 2020</a>, <a href="https://arxiv.org/abs/2207.07878" target="_blank" rel="noopener">Sharma 2022</a>, <a href="https://arxiv.org/abs/1802.05008" target="_blank" rel="noopener">Baug 2018</a>.</p>`;
}
