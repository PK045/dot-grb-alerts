/* Trigger list, live sky panel, upcoming windows and sky map. */
"use strict";

const state = { events: [], aliasesById: {}, minAlt: 20, minAltDfot: 30, query: "", status: "all", mission: "", sort: "trigger_time", dir: -1 };
const OBSERVABLE = new Set(["now", "later", "upcoming", "next"]);
const isObservable = (e) => OBSERVABLE.has(e.status) && !e.nature;   // not a trigger the Circulars call no GRB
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
  renderClouds(dusk, dawn);
  if (mapState) setupMapTime();
}

/* ---------------- stats + upcoming ---------------- */
function renderStats(events) {
  document.getElementById("stat-total").textContent = events.length;
  document.getElementById("stat-obs").textContent = events.filter(isObservable).length;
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

/* ---------------- tonight's plan ---------------- */
const plan = { rows: [], skipped: [], night: null, forecast: undefined, site: "DOT" };   // site: "DOT" or "DFOT"
const planLimit = () => (plan.site === "DFOT" ? state.minAltDfot : state.minAlt);
cloudForecast().then((fc) => { plan.forecast = fc; if (state.events.length) renderPlan(); });

function planNight() {
  const report = currentNight();
  const { evening, morning } = report.twilight.astronomical;
  return { report, start: (evening || new Date(report.start + 6 * 3600000)).getTime(), end: (morning || new Date(report.end - 6 * 3600000)).getTime() };
}

function computePlan() {
  const ageDays = Number(document.getElementById("plan-age").value);
  const large = document.getElementById("plan-large").checked;
  const night = planNight();
  const now = Date.now();
  const rows = [], skipped = [];
  for (const e of state.events) {
    if (e.ra === null || e.ra === undefined) continue;
    if (now - Date.parse(e.trigger_time) > ageDays * 86400000) continue;
    if (e.nature) { skipped.push({ e, why: "not a GRB" }); continue; }   // stellar flare etc., as in the Telegram plan
    if (!large && (e.radius_arcsec || 0) > 3600) { skipped.push({ e, why: "error circle over 1°" }); continue; }
    const track = darkTrack(e.ra, e.dec, night.start, night.end, planLimit());
    if (!track.windows.length) {
      skipped.push({ e, why: track.best && track.best.alt > 0 ? `peaks at ${track.best.alt.toFixed(0)}° while dark` : "below the horizon while dark" });
      continue;
    }
    const cloud = plan.forecast ? cloudOver(plan.forecast, track.windows[0][0], track.windows[track.windows.length - 1][1]) : null;
    const verdict = plan.site === "DFOT" ? { inst: { name: "DFOT" }, t: triageInstrument({ fov: DFOT_FOV }, e.radius_arcsec) } : bestImagingVerdict(e.radius_arcsec);
    const mag = planBrightness(e, track);
    rows.push({ e, track, verdict, cloud, mag, exposure: mag.range ? planExposure(e, mag) : null });
  }
  rows.sort((a, b) => a.track.windows[0][0] - b.track.windows[0][0] || b.track.minutes - a.track.minutes);
  Object.assign(plan, { rows, skipped, night });
}

/* Brightness for the plan: the magnitude expected at the best time still left tonight, from the
   fade in the Circulars (same fit as the trigger page), else the deepest limit reported.
   text is the short value, sub the line under it (undetected sources), tip the full explanation. */
function planBrightness(e, track) {
  const trigger = Date.parse(e.trigger_time), rows = e.photometry || [];
  const fit = e.counterpart ? fitDecay(rows) : null;
  const t = fit ? brightnessTime(track, trigger) : null;
  if (t) {
    const range = fit.range((t - trigger) / 1000), { filter: band, stand } = dotFilter(fit.band);
    const basis = fit.assumed ? `one ${fit.band} detection, assuming the usual fade F ∝ t⁻¹` : `fade α = ${fit.alpha.toFixed(2)} from ${fit.n} ${fit.band} points`;
    const notes = [];
    let warn = "";
    if (stand) notes.push(`${fit.band === "?" ? "No band given, taken as" : `${fit.band} stands for`} ${band}`);
    if (bandRank(band) === 2) notes.push(`No red-band fade to fit, so this is for ${band}, not r`);
    if (e.redshift && parseFloat(e.redshift.z) < SN_REDSHIFT && t - trigger > 3 * 86400000) {
      notes.push(`z = ${e.redshift.z}: a supernova may be brighter than this`);
      warn = "A supernova may be brighter";
    }
    if (fit.fasterFade) { notes.push("A later upper limit is fainter than this fade allows, so expect the faint end or fainter"); warn = "Fading faster than the fit"; }
    if (range[1] - range[0] >= 0.05) notes.push(`Bright end: the same fade goes on; faint end: it steepened to α = ${STEEP_ALPHA} after the last measurement`);
    return { range, band, t, fit, basis, text: `${band} ${fmtMagRange(range)}`, warn,
      tip: [`Expected at ${fmtIST(new Date(t), "time")} IST: ${band} ${fmtMagRange(range)} mag${isVegaBand(band) ? " (Vega)" : ""} (${basis})`, ...notes].join(". ") + "." };
  }
  const limits = rows.filter((p) => p[3] && p[0] > 0);
  const red = limits.filter((p) => bandRank(p[2]) < 2);
  const deep = (red.length ? red : limits).reduce((a, b) => (!a || b[1] > a[1] ? b : a), null);
  if (!deep) return { range: null, text: "—", sub: e.circulars ? "No magnitude read" : "No Circular yet", basis: "no magnitude read from the Circulars",
    tip: e.circulars ? "No magnitude could be read automatically from the Circulars; the trigger page lists them." : "No GCN Circular for this trigger yet." };
  const limit = `${deep[2] === "?" ? "" : `${deep[2]} `}> ${deep[1].toFixed(1)}`, when = `T+${fmtDuration(deep[0] * 1000)}`;
  return { range: null, text: "Not detected", sub: `${limit} at ${when}`, basis: `not detected; deepest limit ${limit} at ${when}`,
    tip: `No optical or infrared detection in the Circulars. Deepest ${red.length ? "red-band " : ""}limit: ${limit} at ${when}.` };
}

/* Exposure for the plan: the camera that suits the band and the error circle, at the expected
   magnitude, for S/N 10. tip lists every camera with that filter. */
function planExposure(e, mag) {
  const moon = moonAndTarget(e.ra, e.dec, mag.t), opts = { moon, airmass: airmassAt(Math.max(moon.targetAlt, planLimit())) };
  const nir = isVegaBand(mag.band) || mag.band === "Y";
  if (plan.site === "DFOT") {
    const x = exposureFor("DFOT", mag.band, mag.range, opts);
    if (!x) return { cls: "none", text: "No infrared camera", tip: "DFOT has no infrared camera; the only measured fade is in " + mag.band + "." };
    return { ...x, text: x.cls === "large" ? "Too faint" : fmtExposureSpan(x.s10), tip: `DFOT ${x.band}, S/N 10: ${fmtExposureRange(x.s10)}; S/N 5: ${fmtExposureRange(x.s5)}.` };
  }
  const cams = nir ? ["TANSPEC", "TIRCAM2"] : ["SPIM", "ADFOSC"];
  const fits = (name) => { const t = triageInstrument(DOT_INSTRUMENTS.find((i) => i.name === name), e.radius_arcsec); return t.cls === "fit" || t.cls === "unknown"; };
  const x = [...cams].sort((a, b) => fits(b) - fits(a)).map((name) => exposureFor(name, mag.band, mag.range, opts)).find(Boolean);
  const all = exposureAdvice(mag.range, mag.band, { ...opts, nir: nirFromRed(mag.fit, mag.range, !!e.high_z) });
  const j = e.high_z ? all.imaging.find((i) => i.from) : null;      // worth its own line when z may be high
  return { ...x, also: j ? { cls: j.cls, text: j.cls === "large" ? "TANSPEC J · too faint" : `TANSPEC J ${fmtExposureSpan(j.s10)}` } : null, text: x.cls === "large" ? `${x.inst} · too faint` : `${x.inst} ${fmtExposureSpan(x.s10)}`,
    tip: `On-source time for S/N 10: ${all.imaging.map((i) => `${i.inst} ${i.band} ${fmtExposureRange(i.s10)}${i.from ? ` (J ${fmtMagRange(i.mags)} Vega, ${i.from})` : ""}`).join("; ")}.${all.spec ? ` ${all.spec.inst} spectrum: ${all.spec.label.toLowerCase()}.` : ""}` };
}

function planState(track, now = Date.now()) {
  for (const [a, b] of track.windows) {
    if (now >= a && now <= b) return { cls: "now live", text: `Up now · ${fmtDuration(b - now)} left` };
    if (now < a) return { cls: "upcoming", text: `In ${fmtDuration(a - now)}` };
  }
  return { cls: "past", text: "Done for tonight" };
}

function renderPlan() {
  if (!state.events.length) return;
  computePlan();
  const { rows, skipped, night } = plan;
  const span = `${fmtIST(new Date(night.start), "time")}–${fmtIST(new Date(night.end), "time")} IST`;
  const limit = planLimit(), site = plan.site;
  for (const b of document.getElementById("plan-site").children) b.setAttribute("aria-pressed", String(b.dataset.site === site));
  document.getElementById("plan-night").textContent = `Night of ${fmtIST(new Date(night.start), "date")} · dark ${span}`;
  document.getElementById("plan-print-title").textContent =
    `${site} GRB plan · night of ${fmtIST(new Date(night.start), "date")} · dark ${span} · ${site} limit ${limit}° · printed ${fmtIST(new Date())} IST`;
  const airmass = (alt) => (1 / Math.sin(alt * DEG)).toFixed(2);
  const table = document.getElementById("plan-table");
  if (!rows.length) {
    table.innerHTML = `<tbody><tr><td><div class="empty">No trigger from the last ${document.getElementById("plan-age").value} days rises above ${limit}° during tonight's dark time${document.getElementById("plan-age").value !== "30" ? " · try a longer span" : ""}.</div></td></tr></tbody>`;
  } else {
    table.innerHTML = `<thead><tr><th>#</th><th>Target</th><th>Error · ${site} imaging</th><th>Window (IST)</th><th>Best</th><th title="Magnitude at the best time left tonight, and the on-source time to S/N 10">Expected mag</th><th>Moon</th><th>Clouds</th><th>Tonight</th></tr></thead><tbody>` +
      rows.map(({ e, track, verdict, cloud, mag, exposure }, i) => {
        const st = planState(track);
        const windows = track.windows.map(([a, b]) => `${fmtIST(new Date(a), "time")}–${fmtIST(new Date(b), "time")}`).join(", ");
        return `<tr data-id="${esc(e.id)}" tabindex="0">
          <td class="num muted">${i + 1}</td>
          <td><div class="ev-name">${esc(e.event_name || e.name)}</div><div class="ev-sub">${missionBadge(e.instrument)} T+${fmtDuration(Date.now() - Date.parse(e.trigger_time))}${e.counterpart ? ` <span class="tag kind-${esc(e.counterpart.kind)}" title="${esc(CP_SHORT[e.counterpart.kind] || "Counterpart")} from GCN ${esc(String(e.counterpart.circular))}">${esc(CP_TAG[e.counterpart.kind] || "Counterpart")}</span>` : ""}${zTag(e)}${highZTag(e)}</div></td>
          <td><strong>${esc(fmtRadius(e.radius_arcsec))}</strong><div class="ev-sub"><span class="verdict-chip ${verdict.t.cls}">${esc(verdict.t.cls === "large" ? "Too large to tile" : `${verdict.inst.name} · ${verdict.t.label.toLowerCase()}`)}</span></div></td>
          <td class="num"><strong>${windows}</strong><div class="ev-sub">${fmtDuration(track.minutes * 60000)} up</div></td>
          <td class="num">${fmtIST(new Date(track.best.t), "time")}<div class="ev-sub">${track.best.alt.toFixed(0)}° · airmass ${airmass(track.best.alt)}</div></td>
          <td class="num plan-mag${mag.range ? "" : " none"}" title="${esc(`${mag.tip}${exposure ? ` ${exposure.tip}` : ""}`)}"><strong>${esc(mag.text)}</strong><div class="ev-sub">${exposure ? `<span class="verdict-chip ${exposure.cls}">${esc(exposure.text)}</span>${exposure.also ? `<br><span class="verdict-chip ${exposure.also.cls}">${esc(exposure.also.text)}</span>` : ""}${mag.warn ? `<div class="plan-warn">${esc(mag.warn)}</div>` : ""}` : esc(mag.sub)}</div></td>
          <td class="num">${track.moonSep.toFixed(0)}°<div class="ev-sub">${track.moonUp ? "Moon up" : "Moon down"}</div></td>
          <td>${cloud ? cloudChip(cloud) : `<span class="muted">${plan.forecast === undefined ? "…" : "—"}</span>`}</td>
          <td><span class="badge ${st.cls}">${esc(st.text)}</span></td>
        </tr>`;
      }).join("") + "</tbody>";
  }
  const ageDays = document.getElementById("plan-age").value;
  const large = skipped.filter(({ why }) => why.startsWith("error circle")).length;
  const other = skipped.filter(({ e }) => e.nature).length;
  const low = skipped.length - large - other;
  const skippedText = [large ? `${large} with error circles over 1° (tick the box to include them)` : "", low ? `${low} never above ${limit}° while dark` : "", other ? `${other} that Circulars say ${other === 1 ? "is" : "are"} not GRBs` : ""].filter(Boolean).join(", ");
  document.getElementById("plan-foot").innerHTML =
    `${rows.length} trigger${rows.length === 1 ? "" : "s"} from the last ${ageDays} days ${rows.length === 1 ? "is" : "are"} above ${limit}° in dark time, listed in order of rising.${skippedText ? ` Not listed: ${skippedText}.` : ""} Computed in your browser for the current best positions. Expected magnitudes are for the best time still left tonight and extrapolate the fade in the GCN Circulars; the second number is for a faster fade after a jet break. Exposure times are on-source estimates for S/N 10 over that range, in the band the fade was measured in; hover for every camera.${site === "DFOT" ? " The DFOT camera covers 18′ × 18′ and has no infrared filters." : ""}`;
}

function planCSV() {
  const cols = ["rank", "name", "trigger_id", "mission", "trigger_utc", "ra_deg", "dec_deg", "ra_hms", "dec_dms", "error_arcmin",
    "windows_ist", "minutes_above_limit", "best_time_ist", "best_alt_deg", "best_airmass", "moon_sep_deg", "cloud_forecast_pct", "dot_imaging", "page",
    "expected_mag_bright", "expected_mag_faint", "expected_band", "expected_time_ist", "expected_basis",
    "telescope", "exposure_camera", "exposure_filter", "exposure_sn10_min_bright", "exposure_sn10_min_faint", "high_z_hint"];
  const quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const base = location.href.replace(/[?#].*$/, "").replace(/index\.html$/, "");
  const lines = [cols.join(",")];
  plan.rows.forEach(({ e, track, verdict, cloud, mag, exposure }, i) => {
    lines.push([i + 1, e.event_name || e.name, e.trigger_id, e.instrument, e.trigger_time, e.ra.toFixed(5), e.dec.toFixed(5), fmtRA(e.ra), fmtDec(e.dec),
      e.radius_arcsec ? (e.radius_arcsec / 60).toFixed(2) : "",
      track.windows.map(([a, b]) => `${fmtIST(new Date(a), "time")}-${fmtIST(new Date(b), "time")}`).join(" "),
      Math.round(track.minutes), fmtIST(new Date(track.best.t), "time"), track.best.alt.toFixed(1), (1 / Math.sin(track.best.alt * DEG)).toFixed(2),
      track.moonSep.toFixed(0), cloud ? Math.round(cloud.total) : "", `${verdict.inst.name}: ${verdict.t.label}`, `${base}event.html?id=${encodeURIComponent(e.id)}`,
      ...(mag.range ? [mag.range[0].toFixed(2), mag.range[1].toFixed(2), mag.band, fmtIST(new Date(mag.t), "time")] : ["", "", "", ""]), mag.basis,
      plan.site, ...(exposure?.s10 ? [exposure.inst, exposure.band, ...exposure.s10.map((s) => (s / 60).toFixed(1))] : ["", "", "", ""]), e.high_z || ""].map(quote).join(","));
  });
  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${plan.site.toLowerCase()}-grb-plan-${istDateString(plan.night.start)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function bindPlan() {
  plan.site = urlParams().get("site") === "dfot" ? "DFOT" : "DOT";
  document.getElementById("plan-site").addEventListener("click", (ev) => {
    const button = ev.target.closest("button");
    if (!button) return;
    plan.site = button.dataset.site;
    setUrlParams({ site: plan.site === "DFOT" ? "dfot" : "" });
    renderPlan();
  });
  document.getElementById("plan-age").addEventListener("change", renderPlan);
  document.getElementById("plan-large").addEventListener("change", renderPlan);
  document.getElementById("plan-csv").addEventListener("click", planCSV);
  document.getElementById("plan-print").addEventListener("click", () => {
    document.body.classList.add("print-plan");
    window.print();
  });
  window.addEventListener("afterprint", () => document.body.classList.remove("print-plan"));
  const table = document.getElementById("plan-table");
  const open = (ev) => { const row = ev.target.closest("tr[data-id]"); if (row) location.href = `event.html?id=${encodeURIComponent(row.dataset.id)}`; };
  table.addEventListener("click", open);
  table.addEventListener("keydown", (ev) => { if (ev.key === "Enter") open(ev); });
}

/* ---------------- sky map ---------------- */
const mapState = { proj: null, layer: null, colors: null, minAlt: 20, slider: null, followNow: true };

function renderSkyMap(events, minAlt) {
  const proj = hammerProjection(920, 470);
  Object.assign(mapState, { proj, minAlt, colors: skyColors() });
  mapState.layer = createSkyCanvas(document.getElementById("skymap-canvas"), proj, { minAlt });
  const svg = document.getElementById("skymap");
  svg.innerHTML = `${skyGridSVG(proj)}<g id="map-points"></g><g id="map-dynamic"></g>`;
  updateMapPoints(events);
  setupMapTime();

  const wrap = document.getElementById("skymap-wrap");
  const tip = document.createElement("div");
  tip.className = "tooltip"; tip.hidden = true; wrap.appendChild(tip);
  svg.addEventListener("mouseover", (ev) => {
    const id = ev.target.dataset && ev.target.dataset.id;
    if (!id) return;
    const event = mapState.byId[id], box = ev.target.getBoundingClientRect(), outer = wrap.getBoundingClientRect();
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

function updateMapPoints(events) {
  const { proj } = mapState;
  mapState.byId = Object.fromEntries(events.map((e) => [e.id, e]));
  const sorted = [...events].filter((e) => e.ra !== null && e.ra !== undefined).sort((a, b) => (b.radius_arcsec || 0) - (a.radius_arcsec || 0));
  document.getElementById("map-points").innerHTML = sorted.map((event) => {
    const [x, y] = proj.forward(event.ra, event.dec);
    const deg = (event.radius_arcsec || 0) / 3600;
    const r = Math.min(13, 4.5 + Math.sqrt(deg) * 2.2);
    const color = mapState.colorBy === "mission" ? MISSION_COLOR[mission(event.instrument)] : STATUS_COLOR[event.status] || STATUS_COLOR.pending;
    return `<circle class="pt" data-id="${esc(event.id)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" fill-opacity=".6" stroke="${color}" stroke-width="1.2"/>`;
  }).join("");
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
  if (state.status === "observable" && !isObservable(event)) return false;
  if (state.status === "not" && isObservable(event)) return false;
  if (state.status === "circ" && !event.circulars) return false;
  if (state.mission && mission(event.instrument) !== state.mission) return false;
  if (state.query) {
    const day = event.trigger_time ? istDateString(Date.parse(event.trigger_time)) : "";
    const haystack = [event.name, event.event_name, event.trigger_id, event.instrument, event.best_instrument, ...(event.detections || []),
      ...(state.aliasesById[event.id] || []), day, day.slice(2).replace(/-/g, "")]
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
      const fresh = freshness(e);
      return `<tr data-id="${esc(e.id)}" tabindex="0"${fresh ? ` class="fresh-${fresh}"` : ""}>
        <td><div class="ev-name">${esc(e.event_name || e.name)}${fresh ? ` <span class="fresh-tag" title="Since your last visit">${fresh === "new" ? "New" : "Updated"}</span>` : ""}</div><div class="ev-sub">${sub}${zTag(e)}${highZTag(e)}</div></td>
        <td>${statusBadge(e.status, e.windows, e.nature)}${e.nature ? "" : liveText}</td>
        <td class="num"><span class="nowrap">${fmtIST(e.trigger_time)}</span><div class="ev-sub">${fmtAgo(e.trigger_time, now)}</div></td>
        <td class="col-inst">${missionBadge(e.instrument)}<div class="ev-sub">${esc((e.instrument || "").split("/").pop().trim())}${(e.detections || []).length > 1 ? ` · +${e.detections.length - 1} more` : ""}</div></td>
        <td class="num"><strong>${esc(fmtRadius(e.radius_arcsec))}</strong><div class="ev-sub">${e.counterpart ? `<span class="tag kind-${esc(e.counterpart.kind)}">${esc(CP_SHORT[e.counterpart.kind] || "Counterpart")}</span>` : esc(e.best_instrument || "")}</div></td>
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
  const observable = events.filter(isObservable).length;
  document.getElementById("list-summary").textContent = latest
    ? `Latest: ${latest.event_name || latest.name} · ${fmtAgo(latest.trigger_time)} · ${observable} observable`
    : "";
}

function syncFilterUrl() {
  setUrlParams({ q: state.query, status: state.status === "all" ? "" : state.status, mission: state.mission });
}

function setStatusFilter(value) {
  state.status = value;
  for (const chip of document.getElementById("status-filter").children) chip.setAttribute("aria-pressed", String(chip.dataset.status === value));
}

function bindTable() {
  const params = urlParams();
  const q = document.getElementById("q");
  state.query = (params.get("q") || "").trim();
  q.value = state.query;
  if (["observable", "not", "circ"].includes(params.get("status"))) setStatusFilter(params.get("status"));
  state.mission = params.get("mission") || "";
  q.addEventListener("input", (ev) => { state.query = ev.target.value.trim(); renderTable(); syncFilterUrl(); });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "/" && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { ev.preventDefault(); q.focus(); }
  });
  document.getElementById("status-filter").addEventListener("click", (ev) => {
    const button = ev.target.closest("button");
    if (!button) return;
    setStatusFilter(button.dataset.status);
    renderTable(); syncFilterUrl();
  });
  document.getElementById("mission").addEventListener("change", (ev) => { state.mission = ev.target.value; renderTable(); syncFilterUrl(); });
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

/* "New since your last visit": the previous visit time is kept for this browser session,
   so reloading does not clear the highlights. */
const lastVisit = (() => {
  try {
    let prev = sessionStorage.getItem("dot-prev-visit");
    if (prev === null) {
      prev = localStorage.getItem("dot-last-visit") || "";
      sessionStorage.setItem("dot-prev-visit", prev);
    }
    localStorage.setItem("dot-last-visit", new Date().toISOString());
    return prev ? Date.parse(prev) : null;
  } catch { return null; }
})();
function freshness(e) {
  if (!lastVisit) return "";
  if (Date.parse(e.trigger_time) > lastVisit) return "new";
  if (e.updated && Date.parse(e.updated) > lastVisit) return "updated";
  return "";
}
function zTag(e) {
  const z = e.redshift;
  return z ? ` <span class="tag kind z" title="${esc(`${z.kind === "galaxy" ? "Redshift of a catalogued galaxy nearby" : z.kind === "photometric" ? "Photometric redshift" : "Redshift"} from GCN ${z.circular}${z.tentative ? ", tentative" : ""}`)}">z = ${esc(z.z)}${z.tentative ? "?" : ""}</span>` : "";
}
function highZTag(e) {
  return e.high_z ? ` <span class="tag kind highz" title="${esc(`Possible high redshift, or dust: ${e.high_z}. TANSPEC in J, H or Ks is the safer choice`)}">High z?</span>` : "";
}
const CP_TAG = { optical: "Optical", xray: "X-ray", radio: "Radio" };   // the plan table has little room
const CP_SHORT = { optical: "Optical counterpart", xray: "X-ray position", radio: "Radio counterpart" };

/* Hourly cloud forecast from an hour before dusk to an hour after dawn. */
async function renderClouds(dusk, dawn) {
  const row = document.getElementById("cloud-row");
  if (!dusk || !dawn) { row.hidden = true; return; }
  const fc = await cloudForecast();
  const a = dusk.getTime() - 3600000, b = dawn.getTime() + 3600000;
  const hours = fc ? fc.t.map((t, i) => i).filter((i) => fc.t[i] >= a && fc.t[i] <= b) : [];
  if (!hours.length) { row.hidden = true; return; }
  const dark = cloudOver(fc, dusk.getTime(), dawn.getTime());
  const k = cloudClass(dark.total);
  row.hidden = false;
  row.innerHTML = `<div class="cloud-head"><strong>Cloud forecast</strong> <span class="cloud-chip ${k.cls}">${k.text} · ${Math.round(dark.total)}% in the dark hours</span>
      <span class="muted small">Humidity ${Math.round(dark.rh)}% · wind up to ${Math.round(dark.wind)} km/h · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> model forecast, not a measurement</span></div>
    <div class="cloud-hours">${hours.map((i) => {
      const t = fc.t[i], pct = Math.round(fc.total[i]), inDark = t >= dusk.getTime() - 1800000 && t <= dawn.getTime() + 1800000;
      return `<span class="ch ${cloudClass(pct).cls}${inDark ? "" : " twilight"}" style="--c:${pct}%" title="${fmtIST(new Date(t), "time")} IST · cloud ${pct}% (low ${Math.round(fc.low[i])}%, mid ${Math.round(fc.mid[i])}%, high ${Math.round(fc.high[i])}%) · humidity ${Math.round(fc.rh[i])}% · wind ${Math.round(fc.wind[i])} km/h">
        <i></i><b>${pct}</b><em>${fmtIST(new Date(t), "time").slice(0, 2)}</em></span>`;
    }).join("")}</div>`;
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
    renderSkyMap([], 20);
    return;
  }
  const minAlt = data.min_alt || 20;
  state.minAlt = minAlt;
  state.minAltDfot = data.min_alt_dfot || 30;
  for (const node of document.querySelectorAll("#min-alt, .min-alt")) node.textContent = minAlt;
  for (const node of document.querySelectorAll(".min-alt-dfot")) node.textContent = data.min_alt_dfot || 30;
  applyData(data);
  const missions = [...new Set(state.events.map((e) => mission(e.instrument)))].sort();
  const select = document.getElementById("mission");
  select.insertAdjacentHTML("beforeend", missions.map((m) => `<option>${esc(m)}</option>`).join(""));
  if (state.mission && !missions.includes(state.mission)) state.mission = "";
  select.value = state.mission;
  renderSkyMap(state.events, minAlt);
  bindMapColour();
  renderTable();
  bindPlan();
  renderPlan();
  loadAlive();
  setInterval(loadAlive, 5 * 60000);
  setInterval(() => {
    renderUpcoming(state.events); renderTable(); renderPlan(); renderAlive();
    if (mapState.followNow && mapState.slider) mapState.slider.set(Date.now());
  }, 60000);
  pollJSON("data/events.json", 60, onLiveData);
}

/* "Observer last seen": the observer writes data/alive.json at least once an hour while it is
   connected to GCN, so an old time means the machine or its network is down. */
const observer = { alive: null };
async function loadAlive() {
  try { observer.alive = await fetchJSON("data/alive.json"); } catch { /* an observer that does not write it yet */ }
  renderAlive();
}
function renderAlive() {
  const node = document.getElementById("observer-state");
  const { alive } = observer;
  const published = Date.parse(state.generated || ""), seen = Math.min(Date.now(), Math.max(Date.parse(alive?.seen || "") || 0, published || 0));
  if (!seen) { node.hidden = true; return; }
  const hours = (Date.now() - seen) / 3600000, every = (alive?.every || 3600) / 3600;
  const cls = !alive ? "plain" : hours <= every * 2.5 ? "ok" : hours <= every * 6 ? "late" : "down";
  const ago = fmtAgo(new Date(seen).toISOString());
  node.hidden = false;
  node.className = `observer-state ${cls}`;
  node.innerHTML = `<i aria-hidden="true"></i><span>${{ plain: "Last update published", ok: "Observer running · last seen", late: "Observer last seen", down: "Observer may be offline · last seen" }[cls]} ${esc(ago)}${cls === "down" ? ". Newer triggers are missing here until it is back" : ""}</span>`;
  node.title = `${fmtIST(new Date(seen).toISOString())} IST${alive ? `. It reports at least every ${every === 1 ? "hour" : `${every} hours`} while connected to GCN` : ""}`;
}

function applyData(data) {
  state.events = data.events || [];
  state.generated = data.generated;
  state.aliasesById = {};
  for (const [alias, id] of Object.entries(data.aliases || {})) (state.aliasesById[id] ||= []).push(alias);
  renderStats(state.events);
  renderListSummary(state.events);
  renderUpcoming(state.events);
  setFooterUpdated(data.generated);
}

/* New data while the page is open: redraw in place and say what is new. */
const live = { seen: 0 };
function onLiveData(data) {
  if (!data || data.generated === state.generated) return;
  const before = Object.fromEntries(state.events.map((e) => [e.id, e]));
  const fresh = (data.events || []).filter((e) => !before[e.id]);
  const changed = (data.events || []).filter((e) => before[e.id] && before[e.id].updated !== e.updated);
  applyData(data);
  updateMapPoints(state.events);
  renderTable();
  renderPlan();
  if (fresh.length) {
    live.seen += fresh.length;
    setTitleCount(live.seen);
    const first = fresh.sort((a, b) => (a.trigger_time < b.trigger_time ? 1 : -1))[0];
    showBanner(`<strong>New trigger:</strong> ${esc(first.event_name || first.name)} · ${esc(first.instrument)} · ${esc(fmtRadius(first.radius_arcsec))} · ${esc(STATUS[first.status]?.label || "")}${fresh.length > 1 ? ` <span class="muted">and ${fresh.length - 1} more</span>` : ""}`,
      { action: () => { location.href = `event.html?id=${encodeURIComponent(first.id)}`; }, actionLabel: "Open" });
  } else if (changed.length) {
    const names = changed.slice(0, 3).map((e) => esc(e.event_name || e.name)).join(", ");
    showBanner(`<strong>Updated:</strong> ${names}${changed.length > 3 ? ` and ${changed.length - 3} more` : ""} <span class="muted">· ${fmtIST(new Date(), "time")} IST</span>`);
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && live.seen) { live.seen = 0; setTimeout(() => setTitleCount(0), 4000); } });

main();

/* Canvas colours come from CSS variables, so repaint the map when the theme changes. */
window.addEventListener("themechange", () => {
  if (!mapState.layer || !mapState.slider) return;
  mapState.colors = skyColors();
  drawMapAt(new Date(mapState.slider.value()));
});


/* Colour the map points by DOT status or by mission; the choice is kept in the address. */
function bindMapColour() {
  const seg = document.getElementById("map-colour");
  mapState.colorBy = urlParams().get("colour") === "mission" ? "mission" : "status";
  const apply = () => {
    for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.colour === mapState.colorBy));
    document.getElementById("legend-status").hidden = mapState.colorBy !== "status";
    const ml = document.getElementById("legend-mission");
    ml.hidden = mapState.colorBy !== "mission";
    const present = MISSIONS.filter((m) => state.events.some((e) => mission(e.instrument) === m));
    ml.innerHTML = present.map((m) => `<span><i style="background:${MISSION_COLOR[m]}"></i>${esc(m)}</span>`).join("");
    if (mapState.proj) updateMapPoints(state.events);
  };
  for (const b of seg.querySelectorAll("button")) {
    b.addEventListener("click", () => { mapState.colorBy = b.dataset.colour; setUrlParams({ colour: mapState.colorBy === "mission" ? "mission" : "" }); apply(); });
  }
  apply();
}
