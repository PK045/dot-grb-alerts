/* Single-trigger page: facts, visibility chart, Aladin sky view, history, Circulars. */
"use strict";

const KIND_LABEL = {
  notice: "GCN notice", initial: "First DOT alert", detection: "Also detected", refinement: "Refined position",
  candidate: "Counterpart candidate", region: "Search region", gbm_correction: "GBM correction",
  counterpart_confirmation: "Counterpart confirmed",
};
let record = null;
let minAlt = 30;

function bestPosition() { return record.best || {}; }

function isBest(entry) {
  const best = bestPosition();
  return entry.ra === best.ra && entry.dec === best.dec && entry.radius_arcsec === best.radius_arcsec && entry.instrument === best.instrument;
}

/* ---------------- header + facts ---------------- */
function renderHead() {
  const title = record.event_name || record.name;
  document.title = `${title} · DOT GRB Alerts`;
  document.getElementById("ev-eyebrow").textContent = record.event_name ? record.name : "GRB trigger";
  document.getElementById("ev-title").textContent = title;
  const meta = [
    `<span>${esc(record.instrument)}</span>`,
    `<span>Trigger <code>${esc(record.trigger_id)}</code></span>`,
    `<span>${fmtUTC(record.trigger_time)}</span>`,
    `<span class="muted">${fmtAgo(record.trigger_time)}</span>`,
  ];
  for (const alias of record.aliases || []) meta.push(`<span class="tag">${esc(alias)}</span>`);
  document.getElementById("ev-meta").innerHTML = meta.join("");
  renderLive();
}

function renderLive() {
  const vis = record.visibility || {};
  const live = windowState(vis.windows);
  document.getElementById("ev-status").innerHTML = statusBadge(record.status, vis.windows);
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

/* ---------------- visibility chart ---------------- */
function renderChart(vis = record.visibility) {
  const svg = document.getElementById("chart");
  if (!svg) return;
  if (!vis || !vis.curve) {
    svg.outerHTML = `<div class="notice-box">No visibility data for this trigger.</div>`;
    return;
  }
  const { t0, step_min: step, target, moon, sun } = vis.curve;
  const start = Date.parse(t0), n = target.length;
  const W = 920, H = 380, L = 46, R = 58, T = 30, B = 38;
  const pw = W - L - R, ph = H - T - B;
  const tx = (ms) => L + ((ms - start) / ((n - 1) * step * 60000)) * pw;
  const xi = (i) => L + (i / (n - 1)) * pw;
  const ya = (alt) => T + ((90 - Math.max(0, Math.min(90, alt))) / 90) * ph;
  const parts = [`<rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="var(--panel-2)"/>`];

  // Daylight and twilight bands from the Sun's altitude.
  const band = (test, fill, opacity) => {
    let from = null;
    for (let i = 0; i <= n; i++) {
      const on = i < n && test(sun[i]);
      if (on && from === null) from = i;
      if (!on && from !== null) {
        parts.push(`<rect x="${xi(from)}" y="${T}" width="${xi(i - 1) - xi(from) + pw / (n - 1)}" height="${ph}" fill="${fill}" opacity="${opacity}"/>`);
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
  for (const alt of [0, 30, 60, 90]) {
    parts.push(`<line class="axis" x1="${L}" x2="${L + pw}" y1="${ya(alt)}" y2="${ya(alt)}" stroke-width="${alt ? 0.7 : 1.2}"/>`);
    parts.push(`<text x="${L - 8}" y="${ya(alt) + 4}" text-anchor="end">${alt}°</text>`);
  }
  for (const airmass of [1.0, 1.2, 1.5, 2.0, 3.0]) {
    const alt = Math.asin(1 / airmass) / DEG;
    parts.push(`<text x="${L + pw + 8}" y="${ya(alt) + 4}">${airmass.toFixed(1)}</text>`);
  }
  parts.push(`<text x="${L + pw + 8}" y="${T - 10}">airmass</text>`);
  parts.push(`<line class="limit" x1="${L}" x2="${L + pw}" y1="${ya(minAlt)}" y2="${ya(minAlt)}"/>`);

  // Hour ticks every 2 h in IST (UTC+5:30).
  const end = start + (n - 1) * step * 60000, shift = 5.5 * 3600000, two = 7200000;
  for (let ms = Math.ceil((start + shift) / two) * two - shift; ms <= end; ms += two) {
    const x = tx(ms);
    parts.push(`<line class="axis" x1="${x}" x2="${x}" y1="${T + ph}" y2="${T + ph + 5}"/>`);
    parts.push(`<text x="${x}" y="${T + ph + 20}" text-anchor="middle">${fmtIST(new Date(ms), "time")}</text>`);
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
  const radius = (bestPosition().radius_arcsec || 0) / 3600;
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
    parts.push(`<text x="${xi(peak)}" y="${ya(target[peak]) - 10}" text-anchor="${anchor}" style="fill:var(--accent);font-weight:700">${target[peak].toFixed(0)}° peak</text>`);
  }
  const now = Date.now();
  if (now >= start && now <= end) {
    parts.push(`<line class="now" x1="${tx(now)}" x2="${tx(now)}" y1="${T}" y2="${T + ph}"/>`);
    parts.push(`<text x="${tx(now) + 4}" y="${T + 14}" style="fill:var(--ink);font-weight:700">Now</text>`);
  }
  parts.push(`<line class="cursor" id="cursor" x1="0" x2="0" y1="${T}" y2="${T + ph}" visibility="hidden"/>`);
  parts.push(`<rect id="hover" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent"/>`);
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
    tip.innerHTML = `<b>${fmtIST(new Date(start + i * step * 60000), "time")} IST</b>Centre ${alt.toFixed(1)}° · airmass ${airmass}${spread}<br>Moon ${moon[i].toFixed(0)}° · ${sky}`;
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
  renderWindows(vis);
}

function renderWindows(vis) {
  const items = (vis.windows || []).map(([a, b]) => {
    const s = Date.parse(a), e = Date.parse(b), now = Date.now();
    const when = now < s ? `starts in ${fmtDuration(s - now)}` : now < e ? `open · ${fmtDuration(e - now)} left` : "passed";
    return `<li><span><strong>${fmtIST(a, "date")} · ${fmtIST(a, "time")}–${fmtIST(b, "time")} IST</strong><br><span class="state">${fmtDuration(e - s)} · ${when}</span></span></li>`;
  });
  const moonBits = [];
  if (vis.moon_illumination !== null && vis.moon_illumination !== undefined) moonBits.push(`Moon ${(vis.moon_illumination * 100).toFixed(0)}% illuminated`);
  moonBits.push(vis.moon_sep_min !== null && vis.moon_sep_min !== undefined ? `closest approach ${vis.moon_sep_min.toFixed(0)}° while dark` : "Moon below the horizon while dark");
  if (!items.length) {
    const reason = record.status === "below"
      ? `The target never rises above ${minAlt}° from Devasthal (peak ≈ ${vis.peak_alt?.toFixed(0)}°).`
      : vis.browser ? "No part of this night has the Sun below −18° and the target above the limit."
      : "No stretch of the next two nights has the Sun below −18° and the target above the limit.";
    items.push(`<li><span><strong>No DOT observing window</strong><br><span class="state">${reason}</span></span></li>`);
  }
  items.push(`<li><span class="state">${moonBits.join(" · ")} · night ${fmtIST(vis.night[0], "time")}–${fmtIST(vis.night[1], "time")} IST</span></li>`);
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
  const fov = Math.min(180, Math.max(4 / 60, radiusDeg * 3.2));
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
      const color = isBest(entry) ? colors.best : entry.candidate ? colors.candidate : colors.old;
      overlay.add(A.circle(entry.ra, entry.dec, entry.radius_arcsec / 3600, { color, lineWidth: isBest(entry) ? 3 : 1.5 }));
    } else {
      points.addSources([A.source(entry.ra, entry.dec, { name: entry.instrument })]);
    }
  }
  survey.addEventListener("change", () => {
    const current = aladin.getFov()[0];
    try { aladin.setImageSurvey(survey.value); } catch { aladin.setBaseImageLayer(survey.value); }
    touched = false;
    holdFov(current);
  });
  document.getElementById("recenter").addEventListener("click", () => { aladin.gotoRaDec(best.ra, best.dec); touched = false; holdFov(fov); });
  document.getElementById("aladin-legend").innerHTML =
    `<span><i style="background:${colors.best}"></i>Best position (${esc(fmtRadius(best.radius_arcsec))})</span><span><i style="background:${colors.old}"></i>Earlier positions</span><span><i style="background:${colors.candidate}"></i>Candidates</span>`;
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
  document.getElementById("ctx-now").onclick = () => ctx.slider.set(Date.now());
  const input = document.getElementById("ctx-date");
  input.addEventListener("change", () => { if (input.value) loadNight(input.value); });
  document.getElementById("ctx-prev").onclick = () => loadNight(shiftDateString(ctx.date, -1));
  document.getElementById("ctx-next").onclick = () => loadNight(shiftDateString(ctx.date, 1));
  document.getElementById("ctx-trigger-night").onclick = () => loadNight(ctx.triggerDate);
  document.getElementById("ctx-tonight").onclick = () => loadNight(istDateString(currentNight().start + 6 * 3600000));
  setContextZoom(radius >= LARGE_ERROR_DEG ? "region" : "wide", null);
  loadNight(ctx.triggerDate);
}

/* Switch the sky view (and the visibility chart) to the night that starts on dateStr (IST). */
function loadNight(dateStr) {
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
  ctx.slider.setRange(ctx.start, ctx.end);
  // Start at now, or else the best moment: largest reachable share, then highest centre.
  const score = (p) => p[1] + p[2] / 1000;
  const peak = ctx.series.reduce((a, b) => (score(b) > score(a) ? b : a), ctx.series[0] || [ctx.start, 0, 0]);
  ctx.slider.set(within ? now : peak[0]);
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
    ctx.slider.set(ctx.start + ((px - L) / pw) * (ctx.end - ctx.start));
  };
  let dragging = false;
  hit.addEventListener("pointerdown", (ev) => { dragging = true; hit.setPointerCapture(ev.pointerId); pick(ev); });
  hit.addEventListener("pointermove", (ev) => { if (dragging) pick(ev); });
  hit.addEventListener("pointerup", () => { dragging = false; });
}

/* ---------------- sky view tabs ---------------- */
const shown = { context: false, aladin: false };

function showSkyTab(name) {
  for (const tab of ["context", "aladin"]) {
    document.getElementById(`tab-${tab}`).setAttribute("aria-selected", String(tab === name));
    document.getElementById(`pane-${tab}`).hidden = tab !== name;
  }
  if (shown[name]) return;
  shown[name] = true;
  if (name === "context") setupContext(); else renderAladin();
}

function setupSkyTabs() {
  const radius = (bestPosition().radius_arcsec || 0) / 3600;
  document.getElementById("tab-context").addEventListener("click", () => showSkyTab("context"));
  document.getElementById("tab-aladin").addEventListener("click", () => showSkyTab("aladin"));
  showSkyTab(radius >= LARGE_ERROR_DEG ? "context" : "aladin");
}

/* ---------------- history, Circulars, images, links ---------------- */
function renderTimeline() {
  const positions = record.positions || [];
  const trigger = Date.parse(record.trigger_time);
  let previous = null;
  const items = positions.map((entry) => {
    const t = Date.parse(entry.time);
    const since = isFinite(trigger) && isFinite(t) ? `T+${fmtDuration(t - trigger)}` : "";
    let gain = "";
    if (previous && entry.radius_arcsec && previous > entry.radius_arcsec * 1.05) gain = ` <span class="tag">${(previous / entry.radius_arcsec).toFixed(previous / entry.radius_arcsec >= 10 ? 0 : 1)}× sharper</span>`;
    if (entry.radius_arcsec && (!previous || entry.radius_arcsec < previous)) previous = entry.radius_arcsec;
    const cls = [isBest(entry) ? "best" : "", entry.candidate ? "candidate" : "", entry.kind === "region" ? "region" : ""].join(" ");
    const source = entry.source_url
      ? `<a href="${esc(entry.source_url)}" target="_blank" rel="noopener">${esc(entry.source)}</a>`
      : esc(entry.source);
    const coords = entry.ra !== null && entry.ra !== undefined ? `<span class="mono">${fmtRA(entry.ra)} ${fmtDec(entry.dec)}</span> · ` : "";
    const flags = [entry.alerted ? `<span class="tag">Alerted</span>` : "", entry.confidence ? `<span class="tag">${esc(entry.confidence)}</span>` : ""].join(" ");
    return `<li class="${cls}"><span class="dot"></span>
      <div class="row1"><span class="inst">${esc(entry.instrument)}</span><span class="muted">${esc(KIND_LABEL[entry.kind] || entry.kind)}</span><span class="radius">${esc(entry.radius_arcsec ? fmtRadius(entry.radius_arcsec) : entry.kind === "region" ? "" : "radius unquoted")}</span>${gain} ${flags}</div>
      <div class="row2">${coords}${since} · ${fmtIST(entry.time)} IST${source ? ` · ${source}` : ""}</div></li>`;
  });
  document.getElementById("timeline").innerHTML = items.join("") || `<li class="muted">No positions recorded.</li>`;
  document.getElementById("pos-hint").textContent = `${positions.length} entr${positions.length === 1 ? "y" : "ies"}`;
}

function renderCirculars() {
  const circulars = record.circulars || [];
  document.getElementById("circ-hint").textContent = circulars.length ? `${circulars.length} matched` : "";
  document.getElementById("circulars").innerHTML = circulars.length ? circulars.map((c) => `
    <details>
      <summary><span class="no">${c.id}</span><span class="subj">${esc(c.subject)}</span><span class="date">${fmtIST(c.published, "date")} · ${fmtIST(c.published, "time")}</span></summary>
      <pre>${esc(c.body)}</pre>
      <p style="margin:-4px 0 14px;font-size:13px"><span class="muted">${esc(c.submitter)}</span> · <a href="${esc(c.url)}" target="_blank" rel="noopener">Open on gcn.nasa.gov ↗</a></p>
    </details>`).join("") : `<div class="empty">No GCN Circular has quoted this trigger yet.</div>`;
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
  if (record.event_name) links.push([`GCN Circulars for ${record.event_name}`, `https://gcn.nasa.gov/circulars?query=${encodeURIComponent(record.event_name)}`]);
  if (best.ra !== null && best.ra !== undefined) {
    const radiusArcmin = Math.min(60, Math.max(1, (best.radius_arcsec || 60) / 60));
    links.push(["Aladin Lite", `https://aladin.cds.unistra.fr/AladinLite/?target=${best.ra}%20${best.dec}&fov=${Math.max(0.05, (best.radius_arcsec || 60) / 3600 * 3).toFixed(3)}`]);
    links.push(["Legacy Survey viewer", `https://www.legacysurvey.org/viewer?ra=${best.ra}&dec=${best.dec}&layer=ls-dr10&zoom=${best.radius_arcsec && best.radius_arcsec < 120 ? 15 : 11}`]);
    links.push([`SIMBAD within ${radiusArcmin.toFixed(radiusArcmin < 10 ? 1 : 0)}′`, `https://simbad.cds.unistra.fr/simbad/sim-coo?Coord=${best.ra}+${best.dec}&Radius=${radiusArcmin.toFixed(2)}&Radius.unit=arcmin`]);
  }
  for (const alias of record.aliases || []) {
    if (/^bn\d{9}$/.test(alias)) links.push([`Fermi GBM data ${alias}`, `https://heasarc.gsfc.nasa.gov/FTP/fermi/data/gbm/triggers/20${alias.slice(2, 4)}/${alias}/`]);
  }
  links.push(["Raw data (JSON)", `data/events/${encodeURIComponent(record.id)}.json`]);
  document.getElementById("links").innerHTML = links.map(([label, url]) => `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`).join("");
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
    document.getElementById("loading").innerHTML = `Trigger <code>${esc(id)}</code> was not found. <a href="./">Back to all triggers</a>`;
    return;
  }
  try { minAlt = (await fetchJSON("data/events.json")).min_alt || 30; } catch { /* default */ }
  document.getElementById("loading").hidden = true;
  document.getElementById("content").hidden = false;
  renderHead();
  renderFacts();
  renderChart();
  renderTimeline();
  renderCirculars();
  renderImages();
  renderLinks();
  setFooterUpdated(record.updated);
  setInterval(renderLive, 30000);
  setupSkyTabs();
}

main();
