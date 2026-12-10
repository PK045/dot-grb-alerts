/* Trigger list, live sky panel, upcoming windows and sky map. */
"use strict";

const state = { events: [], query: "", status: "all", mission: "", sort: "trigger_time", dir: -1 };
const OBSERVABLE = new Set(["now", "later", "upcoming", "next"]);
const STATUS_ORDER = { now: 0, later: 1, upcoming: 2, next: 3, none: 4, below: 5, pending: 6 };

/* ---------------- live sky panel ---------------- */
let night = null;

function renderSkyNow() {
  const now = new Date();
  if (!night || now.getTime() > night.end || now.getTime() - night.now.getTime() > 5 * 60000) {
    night = currentNight(now);
    renderTonight();
  }
  const sun = sunAltitude(now), moon = moonAltitude(now), phase = skyPhase(sun);
  document.getElementById("ist-clock").textContent = `${fmtIST(now, "clock")} IST`;
  document.getElementById("lst-clock").textContent = `${fmtLST(lstDegrees(now))} LST`;
  document.getElementById("sky-label").textContent = phase.label;
  const lit = Math.round(moonIllumination(now).fraction * 100);
  document.getElementById("sky-sub").textContent = `Sun ${sun.toFixed(1)}° · Moon ${moon >= 0 ? `up ${moon.toFixed(0)}°` : "below the horizon"} · ${lit}% lit`;
  const dot = document.getElementById("sun-dot");
  dot.style.background = phase.key === "day" ? "linear-gradient(135deg,#ffd27a,#f39c4a)"
    : phase.key === "night" ? "radial-gradient(circle at 35% 30%,#4a4290,#12122a 70%)"
    : `linear-gradient(160deg,${PHASE_COLOR[phase.key]},#12122a)`;
  
  const { evening: dusk, morning: dawn } = night.twilight.astronomical;
  const label = document.getElementById("dark-label"), value = document.getElementById("dark-when");
  if (dusk && now < dusk) { label.textContent = "Dark time begins"; value.textContent = `${fmtIST(dusk, "time")} · in ${fmtDuration(dusk - now)}`; }
  else if (dawn && now < dawn) { label.textContent = "Dark time ends"; value.textContent = `${fmtIST(dawn, "time")} · in ${fmtDuration(dawn - now)}`; }
  else { label.textContent = "Dark time"; value.textContent = "over for tonight"; }
  const marker = document.getElementById("night-now");
  if (marker) placeNightNow(now);
}

/* ---------------- tonight panel ---------------- */
const NIGHT_BAR = { W: 1000, L: 6, R: 6, bandTop: 24, bandH: 44, moonTop: 76, moonH: 12, compact: false };

function nightX(ms) {
  const { W, L, R } = NIGHT_BAR;
  return L + ((ms - night.start) / (night.end - night.start)) * (W - L - R);
}

function placeNightNow(now) {
  const g = document.getElementById("night-now");
  const inside = now.getTime() >= night.start && now.getTime() <= night.end;
  g.setAttribute("visibility", inside ? "visible" : "hidden");
  if (!inside) return;
  const x = nightX(now.getTime());
  g.setAttribute("transform", `translate(${x.toFixed(1)},0)`);
  const text = g.querySelector("text");
  text.textContent = `Now ${fmtIST(now, "time")}`;
  text.setAttribute("text-anchor", x > NIGHT_BAR.W - 70 ? "end" : x < 70 ? "start" : "middle");
}

function renderTonight() {
  // Narrow screens get a narrower drawing so its text stays readable.
  NIGHT_BAR.compact = document.getElementById("night-wrap").clientWidth < 640;
  NIGHT_BAR.W = NIGHT_BAR.compact ? 400 : 1000;
  document.getElementById("night-bar").setAttribute("viewBox", `0 0 ${NIGHT_BAR.W} 118`);
  const { W, L, R, bandTop, bandH, moonTop, moonH, compact } = NIGHT_BAR;
  const parts = [`<defs><clipPath id="band-clip"><rect x="${L}" y="${bandTop}" width="${W - L - R}" height="${bandH}" rx="8"/></clipPath></defs>`];
  // Sky phase segments at one-minute resolution.
  const segments = [];
  for (let t = night.start; t <= night.end; t += 60000) {
    const key = skyPhase(sunAltitude(new Date(t))).key;
    const last = segments[segments.length - 1];
    if (last && last.key === key) last.end = t + 60000; else segments.push({ key, start: t, end: t + 60000 });
  }
  parts.push(`<g clip-path="url(#band-clip)">`);
  for (const seg of segments) {
    const x1 = nightX(seg.start), x2 = nightX(Math.min(seg.end, night.end));
    parts.push(`<rect x="${x1.toFixed(1)}" y="${bandTop}" width="${(x2 - x1 + 0.6).toFixed(1)}" height="${bandH}" fill="${PHASE_COLOR[seg.key]}"/>`);
  }
  parts.push(`</g><rect class="band-edge" x="${L}" y="${bandTop}" width="${W - L - R}" height="${bandH}" rx="8"/>`);
  const { evening: dusk, morning: dawn } = night.twilight.astronomical;
  if (dusk && dawn) {
    const x1 = nightX(dusk), x2 = nightX(dawn);
    if (!compact) {
      parts.push(`<text class="in-band" x="${(x1 + 8).toFixed(1)}" y="${bandTop + 27}">Dark from ${fmtIST(dusk, "time")}</text>`);
      parts.push(`<text class="in-band" x="${(x2 - 8).toFixed(1)}" y="${bandTop + 27}" text-anchor="end">until ${fmtIST(dawn, "time")}</text>`);
    }
    parts.push(`<text class="in-band strong" x="${((x1 + x2) / 2).toFixed(1)}" y="${bandTop + 27}" text-anchor="middle">${compact ? `Dark ${fmtIST(dusk, "time")}–${fmtIST(dawn, "time")}` : `${fmtDuration(dawn - dusk)} of dark time`}</text>`);
  }
  // Moon above the horizon.
  parts.push(`<rect class="moon-track" x="${L}" y="${moonTop}" width="${W - L - R}" height="${moonH}" rx="6"/>`);
  const opacity = (0.3 + 0.6 * night.moon.fraction).toFixed(2);
  let from = null;
  night.samples.forEach((s, i) => {
    const up = s.moon > 0, last = i === night.samples.length - 1;
    if (up && from === null) from = s.t;
    if ((!up || last) && from !== null) {
      const x1 = nightX(from), x2 = nightX(up ? s.t : night.samples[i - 1].t);
      parts.push(`<rect x="${x1.toFixed(1)}" y="${moonTop}" width="${Math.max(2, x2 - x1).toFixed(1)}" height="${moonH}" rx="6" fill="var(--moon)" opacity="${opacity}"/>`);
      if (x2 - x1 > (compact ? 96 : 120)) parts.push(`<text class="moon-label" x="${((x1 + x2) / 2).toFixed(1)}" y="${moonTop + 10}" text-anchor="middle">Moon up · ${Math.round(night.moon.fraction * 100)}% lit</text>`);
      from = null;
    }
  });
  // Hour ticks every 3 h (IST).
  const shift = 5.5 * 3600000, step = (compact ? 6 : 3) * 3600000;
  for (let ms = Math.ceil((night.start + shift) / step) * step - shift; ms <= night.end; ms += step) {
    const x = nightX(ms);
    parts.push(`<line class="tick" x1="${x}" x2="${x}" y1="${moonTop + moonH + 3}" y2="${moonTop + moonH + 8}"/>`);
    parts.push(`<text class="tick-label" x="${x}" y="${moonTop + moonH + 22}" text-anchor="${x < 20 ? "start" : x > W - 20 ? "end" : "middle"}">${fmtIST(new Date(ms), "time")}</text>`);
  }
  parts.push(`<g id="night-now" visibility="hidden"><line class="now-line" x1="0" x2="0" y1="${bandTop - 6}" y2="${moonTop + moonH + 2}"/><text class="now-label" y="${bandTop - 10}">Now</text></g>`);
  parts.push(`<line id="night-cursor" class="cursor" x1="0" x2="0" y1="${bandTop}" y2="${moonTop + moonH}" visibility="hidden"/>`);
  parts.push(`<rect id="night-hover" x="${L}" y="${bandTop - 4}" width="${W - L - R}" height="${moonTop + moonH - bandTop + 8}" fill="transparent"/>`);
  const svg = document.getElementById("night-bar");
  svg.innerHTML = parts.join("");
  placeNightNow(new Date());

  const wrap = document.getElementById("night-wrap");
  let tip = wrap.querySelector(".tooltip");
  if (!tip) { tip = document.createElement("div"); tip.className = "tooltip"; tip.hidden = true; wrap.appendChild(tip); }
  const cursor = svg.querySelector("#night-cursor");
  const hover = svg.querySelector("#night-hover");
  hover.addEventListener("pointermove", (ev) => {
    const box = svg.getBoundingClientRect();
    const x = ((ev.clientX - box.left) / box.width) * W;
    const t = night.start + Math.max(0, Math.min(1, (x - L) / (W - L - R))) * (night.end - night.start);
    const date = new Date(t), sun = sunAltitude(date), moon = moonAltitude(date);
    cursor.setAttribute("x1", x); cursor.setAttribute("x2", x); cursor.setAttribute("visibility", "visible");
    tip.innerHTML = `<b>${fmtIST(date, "time")} IST · ${fmtLST(lstDegrees(date))} LST</b>${skyPhase(sun).label}<br>Sun ${sun.toFixed(1)}° · Moon ${moon >= 0 ? `${moon.toFixed(0)}°` : "below horizon"}`;
    tip.style.left = `${(x / W) * box.width}px`;
    tip.style.top = `${(bandTop / 118) * box.height}px`;
    tip.style.left = `${Math.max(90, Math.min(box.width - 90, (x / W) * box.width))}px`;
    tip.hidden = false;
  });
  hover.addEventListener("pointerleave", () => { tip.hidden = true; cursor.setAttribute("visibility", "hidden"); });

  // Twilight table.
  const t = night.twilight, time = (d) => (d ? fmtIST(d, "time") : "—");
  const rows = [
    ["Sunset · sunrise", "0°", "Upper edge of the Sun on the horizon", t.sun],
    ["Civil twilight", "−6°", "Brightest stars and planets appear", t.civil],
    ["Nautical twilight", "−12°", "Horizon fades; sky still too bright for faint targets", t.nautical],
    ["Astronomical twilight", "−18°", "Sky fully dark: DOT science time", t.astronomical],
  ];
  document.getElementById("twilight-table").innerHTML = `
    <thead><tr><th>Sun reaches</th><th>Evening</th><th>Morning</th></tr></thead>
    <tbody>${rows.map(([name, alt, note, tw]) => `
      <tr><td><span class="tw-dot" style="background:${PHASE_COLOR[name.startsWith("Sunset") ? "day" : name.split(" ")[0].toLowerCase()]}"></span><strong>${name}</strong> <span class="mono muted">${alt}</span><div class="muted small">${note}</div></td>
      <td class="mono">${time(tw.evening)}</td><td class="mono">${time(tw.morning)}</td></tr>`).join("")}
    </tbody>`;
  const sunset = t.sun.evening, sunrise = t.sun.morning;
  const evening = sunset && dusk ? fmtDuration(dusk - sunset) : "—", morning = dawn && sunrise ? fmtDuration(sunrise - dawn) : "—";

  // Facts.
  const now = Date.now();
  const left = night.darkLeftMinutes, moonFree = night.moonFreeMinutes;
  const minutes = (m) => fmtDuration(m * 60000);
  const moonEvents = [[night.moonrise, "rises"], [night.moonset, "sets"]].filter(([d]) => d).sort((x, y) => x[0] - y[0])
    .map(([d, verb]) => `${verb} ${fmtIST(d, "time")}`);
  const facts = [
    ["Dark time", minutes(night.darkMinutes), dusk && dawn ? `${fmtIST(dusk, "time")} → ${fmtIST(dawn, "time")} IST` : "No astronomical night"],
    ["Dark time left", dusk && now < dusk.getTime() ? "Not started" : minutes(left), dusk && now < dusk.getTime() ? `Begins in ${fmtDuration(dusk - now)}` : left ? `Until ${fmtIST(dawn, "time")} IST` : "Over for tonight"],
    ["Moon-free dark time", minutes(moonFree), moonFree === night.darkMinutes ? "Moon below the horizon all night" : moonFree ? "Dark and the Moon is down" : "Moon is up all through the dark"],
    ["Moon", `${night.moon.name} · ${Math.round(night.moon.fraction * 100)}%`, moonEvents.length ? `${moonEvents.join(" · ")} IST` : "No rise or set tonight"],
    ["Twilight length", `${evening} · ${morning}`, "Sunset to dark · dark to sunrise"],
    ["On the meridian", dusk && dawn ? `${fmtRAShort(lstDegrees(dusk))} → ${fmtRAShort(lstDegrees(dawn))}` : "—", "RA transiting from dusk to dawn (LST)"],
  ];
  document.getElementById("night-facts").innerHTML = facts.map(([label, value, sub]) =>
    `<div><dt>${label}</dt><dd>${value}</dd><div class="muted small">${sub}</div></div>`).join("");
  const a = new Date(night.start), b = new Date(night.end);
  document.getElementById("tonight-date").textContent = `Night of ${fmtIST(a, "date")} → ${fmtIST(b, "date")} · computed in your browser`;
  if (mapState) setupMapTime();
}

/* ---------------- stats + upcoming ---------------- */
function renderStats(events) {
  document.getElementById("stat-total").textContent = events.length;
  document.getElementById("stat-obs").textContent = events.filter((e) => OBSERVABLE.has(e.status)).length;
  document.getElementById("stat-circ").textContent = events.reduce((sum, e) => sum + (e.circulars || 0), 0);
  const latest = events.map((e) => e.trigger_time).filter(Boolean).sort().pop();
  document.getElementById("stat-last").textContent = latest ? fmtDuration(Date.now() - Date.parse(latest)) : "—";
}

function renderUpcoming(events) {
  const now = Date.now();
  const items = [];
  for (const event of events) {
    const live = windowState(event.windows, now);
    if (live.state === "open" || live.state === "future") items.push({ event, live });
  }
  items.sort((a, b) => a.live.start - b.live.start);
  const node = document.getElementById("upcoming");
  if (!items.length) {
    node.innerHTML = `<div class="empty">No DOT observing window is open or scheduled for the recorded triggers.</div>`;
    return;
  }
  node.innerHTML = items.map(({ event, live }) => `
    <a class="upcoming-item" href="event.html?id=${encodeURIComponent(event.id)}">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
        <strong>${esc(event.event_name || event.name)}</strong>
        <span class="badge ${live.state === "open" ? "now live" : "upcoming"}">${live.state === "open" ? "Window open" : "Scheduled"}</span>
      </div>
      <div class="when">${esc(live.text)}</div>
      <div class="sub">${fmtIST(new Date(live.start), "date")} · ${fmtIST(new Date(live.start), "time")}–${fmtIST(new Date(live.end), "time")} IST · error ${esc(fmtRadius(event.radius_arcsec))}</div>
    </a>`).join("");
}

/* ---------------- sky map ---------------- */
const mapState = { proj: null, layer: null, colors: null, minAlt: 30, slider: null, followNow: true };

function renderSkyMap(events, minAlt) {
  const proj = hammerProjection(920, 470);
  Object.assign(mapState, { proj, minAlt, colors: skyColors() });
  mapState.layer = createSkyCanvas(document.getElementById("skymap-canvas"), proj, { minAlt });
  const svg = document.getElementById("skymap");
  const parts = [skyGridSVG(proj), `<g id="map-dynamic"></g>`];
  const sorted = [...events].filter((e) => e.ra !== null && e.ra !== undefined).sort((a, b) => (b.radius_arcsec || 0) - (a.radius_arcsec || 0));
  for (const event of sorted) {
    const [x, y] = proj.forward(event.ra, event.dec);
    const deg = (event.radius_arcsec || 0) / 3600;
    const r = Math.min(13, 4.5 + Math.sqrt(deg) * 2.2);
    const color = STATUS_COLOR[event.status] || STATUS_COLOR.pending;
    parts.push(`<circle class="pt" data-id="${esc(event.id)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" fill-opacity=".6" stroke="${color}" stroke-width="1.2"/>`);
  }
  svg.innerHTML = parts.join("");
  setupMapTime();

  const wrap = document.getElementById("skymap-wrap");
  const tip = document.createElement("div");
  tip.className = "tooltip"; tip.hidden = true; wrap.appendChild(tip);
  const byId = Object.fromEntries(events.map((e) => [e.id, e]));
  svg.addEventListener("mouseover", (ev) => {
    const id = ev.target.dataset && ev.target.dataset.id;
    if (!id) return;
    const event = byId[id], box = ev.target.getBoundingClientRect(), outer = wrap.getBoundingClientRect();
    tip.innerHTML = `<b>${esc(event.event_name || event.name)}</b>${esc(STATUS[event.status]?.label || "")} · ${esc(fmtRadius(event.radius_arcsec))}<br><span class="muted">${fmtIST(event.trigger_time)} IST · ${esc(mission(event.instrument))}</span>`;
    tip.style.left = `${box.left - outer.left + box.width / 2}px`;
    tip.style.top = `${box.top - outer.top}px`;
    tip.hidden = false;
  });
  svg.addEventListener("mouseout", (ev) => { if (ev.target.dataset?.id) tip.hidden = true; });
  svg.addEventListener("click", (ev) => {
    const id = ev.target.dataset?.id;
    if (id) location.href = `event.html?id=${encodeURIComponent(id)}`;
  });
}

/* The map's time slider spans tonight's dark time (falls back to the whole night). */
function setupMapTime() {
  if (!mapState.proj || !night) return;
  const { evening: dusk, morning: dawn } = night.twilight.astronomical;
  const start = dusk ? dusk.getTime() : night.start, end = dawn ? dawn.getTime() : night.end;
  const input = document.getElementById("map-time");
  const fresh = input.cloneNode(true);            // drop old listeners when the night rolls over
  input.replaceWith(fresh);
  mapState.slider = timeSlider(fresh, start, end, 5, (ms) => drawMapAt(new Date(ms)));
  fresh.addEventListener("input", () => { mapState.followNow = false; });
  document.getElementById("map-now").onclick = () => { mapState.followNow = true; mapState.slider.set(Date.now()); };
  mapState.slider.set(mapState.followNow ? Date.now() : mapState.slider.value());
}

function drawMapAt(date) {
  const { proj, layer, colors } = mapState;
  const { dark } = layer.render(date, colors);
  const now = Date.now(), isNow = Math.abs(date - now) < 3 * 60000;
  const label = document.getElementById("map-time-label");
  label.textContent = `${fmtIST(date, "time")} IST${isNow ? " · now" : ""}${dark ? "" : " · not yet dark"}`;
  const moon = moonPosition(date), [mx, my] = proj.forward(moon.ra, moon.dec);
  const zenith = proj.forward(lstDegrees(date), DOT.lat);
  const lit = moonIllumination(date).fraction;
  document.getElementById("map-dynamic").innerHTML =
    `<g class="zenith" transform="translate(${zenith[0].toFixed(1)},${zenith[1].toFixed(1)})"><path d="M-6,0H6M0,-6V6"/><text y="-9" text-anchor="middle">Zenith</text></g>` +
    `<g class="moon-mark" transform="translate(${mx.toFixed(1)},${my.toFixed(1)})"><circle r="7" opacity="${(0.45 + 0.55 * lit).toFixed(2)}"/><text y="-11" text-anchor="middle">Moon ${Math.round(lit * 100)}%</text></g>`;
}

/* ---------------- table ---------------- */
function matches(event) {
  if (state.status === "observable" && !OBSERVABLE.has(event.status)) return false;
  if (state.status === "not" && OBSERVABLE.has(event.status)) return false;
  if (state.status === "circ" && !event.circulars) return false;
  if (state.mission && mission(event.instrument) !== state.mission) return false;
  if (state.query) {
    const haystack = [event.name, event.event_name, event.trigger_id, event.instrument, event.best_instrument, ...(event.detections || [])]
      .join(" ").toLowerCase().replace(/\s+/g, "");
    if (!haystack.includes(state.query.toLowerCase().replace(/\s+/g, ""))) return false;
  }
  return true;
}

function sortValue(event, key) {
  if (key === "status") return STATUS_ORDER[event.status] ?? 9;
  if (key === "name") return (event.event_name || event.name || "").toLowerCase();
  if (key === "radius_arcsec") return event.radius_arcsec ?? Infinity;
  return event[key] ?? "";
}

function renderTable() {
  const rows = state.events.filter(matches).sort((a, b) => {
    const x = sortValue(a, state.sort), y = sortValue(b, state.sort);
    return (x < y ? -1 : x > y ? 1 : 0) * state.dir;
  });
  const now = Date.now();
  const body = document.getElementById("rows");
  if (!rows.length) {
    body.innerHTML = `<tr><td colspan="8"><div class="notice-box">${state.events.length ? "No triggers match these filters." : "No triggers recorded yet."}</div></td></tr>`;
  } else {
    body.innerHTML = rows.map((e) => {
      const live = windowState(e.windows, now);
      const liveText = live.state === "open" || live.state === "future" ? `<div class="ev-sub">${esc(live.text)}</div>` : "";
      const sub = e.event_name ? esc(e.name) : `Trigger ${esc(e.trigger_id)}`;
      return `<tr data-id="${esc(e.id)}" tabindex="0">
        <td><div class="ev-name">${esc(e.event_name || e.name)}</div><div class="ev-sub">${sub}</div></td>
        <td>${statusBadge(e.status, e.windows)}${liveText}</td>
        <td class="num"><span class="nowrap">${fmtIST(e.trigger_time)}</span><div class="ev-sub">${fmtAgo(e.trigger_time, now)}</div></td>
        <td class="col-inst">${esc(e.instrument)}${(e.detections || []).length > 1 ? `<div class="ev-sub">+${e.detections.length - 1} more</div>` : ""}</td>
        <td class="num"><strong>${esc(fmtRadius(e.radius_arcsec))}</strong><div class="ev-sub">${esc(e.best_instrument || "")}</div></td>
        <td class="col-pos mono">${fmtRA(e.ra)}<br>${fmtDec(e.dec)}</td>
        <td><span class="count ${e.circulars ? "" : "zero"}">${e.circulars || 0}</span></td>
        <td class="col-upd ev-sub">${fmtAgo(e.updated, now)}</td>
      </tr>`;
    }).join("");
  }
  document.getElementById("table-foot").textContent = `${rows.length} of ${state.events.length} triggers${rows.length > 8 ? " · scroll the table for more" : ""}`;
}

/* The table scrolls inside a fixed-height window; a fade at the edges shows there is more. */
function bindTableWindow() {
  const box = document.getElementById("table-window");
  const update = () => {
    box.classList.toggle("more-below", box.scrollTop + box.clientHeight < box.scrollHeight - 2);
    box.classList.toggle("scrolled", box.scrollTop > 2);
  };
  box.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  new MutationObserver(update).observe(document.getElementById("rows"), { childList: true });
  update();
}

function renderListSummary(events) {
  document.getElementById("list-count").textContent = events.length;
  const latest = [...events].filter((e) => e.trigger_time).sort((a, b) => (a.trigger_time < b.trigger_time ? 1 : -1))[0];
  const observable = events.filter((e) => OBSERVABLE.has(e.status)).length;
  document.getElementById("list-summary").textContent = latest
    ? `Latest: ${latest.event_name || latest.name} · ${fmtAgo(latest.trigger_time)} · ${observable} observable`
    : "";
}

function bindTable() {
  document.getElementById("q").addEventListener("input", (ev) => { state.query = ev.target.value.trim(); renderTable(); });
  document.getElementById("status-filter").addEventListener("click", (ev) => {
    const button = ev.target.closest("button");
    if (!button) return;
    state.status = button.dataset.status;
    for (const chip of ev.currentTarget.children) chip.setAttribute("aria-pressed", String(chip === button));
    renderTable();
  });
  document.getElementById("mission").addEventListener("change", (ev) => { state.mission = ev.target.value; renderTable(); });
  for (const th of document.querySelectorAll("th[data-sort]")) {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      state.dir = state.sort === key ? -state.dir : (key === "name" || key === "status" || key === "radius_arcsec" ? 1 : -1);
      state.sort = key;
      for (const other of document.querySelectorAll("th[data-sort]")) other.classList.remove("sorted-asc", "sorted-desc");
      th.classList.add(state.dir > 0 ? "sorted-asc" : "sorted-desc");
      renderTable();
    });
  }
  const rows = document.getElementById("rows");
  const open = (ev) => {
    const row = ev.target.closest("tr[data-id]");
    if (row && !ev.target.closest("a")) location.href = `event.html?id=${encodeURIComponent(row.dataset.id)}`;
  };
  rows.addEventListener("click", open);
  rows.addEventListener("keydown", (ev) => { if (ev.key === "Enter") open(ev); });
}

async function main() {
  renderSkyNow();
  setInterval(renderSkyNow, 1000);
  bindTableWindow();
  window.addEventListener("resize", () => {
    const compact = document.getElementById("night-wrap").clientWidth < 640;
    if (night && compact !== NIGHT_BAR.compact) renderTonight();
  });
  bindTable();
  let data;
  try {
    data = await fetchJSON("data/events.json");
  } catch (error) {
    document.getElementById("rows").innerHTML = `<tr><td colspan="8"><div class="notice-box">No data yet. The observer publishes <code>data/events.json</code> after its first trigger.</div></td></tr>`;
    renderSkyMap([], 30);
    return;
  }
  const minAlt = data.min_alt || 30;
  for (const node of document.querySelectorAll("#min-alt, .min-alt")) node.textContent = minAlt;
  state.events = data.events || [];
  const missions = [...new Set(state.events.map((e) => mission(e.instrument)))].sort();
  document.getElementById("mission").insertAdjacentHTML("beforeend", missions.map((m) => `<option>${esc(m)}</option>`).join(""));
  renderStats(state.events);
  renderListSummary(state.events);
  renderUpcoming(state.events);
  renderSkyMap(state.events, minAlt);
  renderTable();
  setFooterUpdated(data.generated);
  setInterval(() => {
    renderUpcoming(state.events); renderTable();
    if (mapState.followNow && mapState.slider) mapState.slider.set(Date.now());
  }, 60000);
}

main();
