/* Statistics page: weekly triggers by mission, error radii, DOT outcome, table. */
const OUTCOMES = [
  { key: "obs", label: "Observable", statuses: ["now", "later", "upcoming", "next"], color: "var(--green)" },
  { key: "none", label: "Not observable", statuses: ["none"], color: "var(--amber)" },
  { key: "below", label: "Below DOT limit", statuses: ["below"], color: "var(--red)" },
  { key: "pending", label: "Pending", statuses: ["pending"], color: "var(--muted)" },
];
const RADIUS_BINS = [
  [0, 10, "≤ 10″"], [10, 60, "10″–1′"], [60, 300, "1′–5′"], [300, 1800, "5′–30′"],
  [1800, 7200, "30′–2°"], [7200, 36000, "2°–10°"], [36000, Infinity, "> 10°"],
];
let events = [];

function outcomeOf(e) { return OUTCOMES.find((o) => o.statuses.includes(e.status)) || OUTCOMES[3]; }
function median(values) {
  const v = values.filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
}

/* One tooltip per chart wrapper, fed from data-tip on the marks. */
function bindTips(wrapId) {
  const wrap = document.getElementById(wrapId);
  const tip = document.createElement("div");
  tip.className = "tooltip"; tip.hidden = true; wrap.appendChild(tip);
  const svg = wrap.querySelector("svg");
  svg.addEventListener("pointermove", (ev) => {
    const mark = ev.target.closest("[data-tip]");
    for (const m of svg.querySelectorAll(".hot")) m.classList.remove("hot");
    if (!mark) { tip.hidden = true; return; }
    for (const m of svg.querySelectorAll(`[data-group="${mark.dataset.group}"]`)) m.classList.add("hot");
    const box = wrap.getBoundingClientRect();
    tip.innerHTML = mark.dataset.tip;
    tip.style.left = `${ev.clientX - box.left}px`;
    tip.style.top = `${ev.clientY - box.top}px`;
    tip.hidden = false;
  });
  svg.addEventListener("pointerleave", () => { tip.hidden = true; for (const m of svg.querySelectorAll(".hot")) m.classList.remove("hot"); });
}

function renderKpis() {
  const now = Date.now(), recent = events.filter((e) => now - Date.parse(e.trigger_time) < 30 * 86400000);
  const reach = events.filter((e) => outcomeOf(e).key === "obs");
  const cps = events.filter((e) => e.counterpart);
  const med = median(events.map((e) => e.radius_arcsec || 0));
  const tiles = [
    [events.length, "Triggers recorded", `${recent.length} in the last 30 days`],
    [`${Math.round((reach.length / Math.max(1, events.length)) * 100)}%`, "Reachable from DOT", `${reach.length} of ${events.length} at alert time`],
    [cps.length, "With a counterpart", "optical or X-ray position from Circulars"],
    [med ? fmtRadius(med) : "—", "Median error radius", "of the best position"],
  ];
  document.getElementById("kpis").innerHTML = tiles.map(([v, l, s]) =>
    `<div class="card stat"><div class="value">${esc(String(v))}</div><div class="label">${esc(l)}</div><div class="sub">${esc(s)}</div></div>`).join("");
}

function weekStart(ms) {
  const d = new Date(ms + IST_SHIFT);
  const day = (d.getUTCDay() + 6) % 7;     // Monday = 0
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}

function legendHTML(items) {
  return items.map(([label, color]) => `<span><i style="background:${color}"></i>${esc(label)}</span>`).join("");
}

function renderWeeks() {
  const present = MISSIONS.filter((m) => events.some((e) => mission(e.instrument) === m));
  document.getElementById("weeks-legend").innerHTML = legendHTML(present.map((m) => [m, MISSION_COLOR[m]]));
  const first = weekStart(Math.min(...events.map((e) => Date.parse(e.trigger_time))));
  const last = weekStart(Date.now());
  const weeks = [];
  for (let w = first; w <= last; w += 7 * 86400000) weeks.push({ start: w, counts: {} });
  for (const e of events) {
    const w = weeks.find((x) => x.start === weekStart(Date.parse(e.trigger_time)));
    if (w) w.counts[mission(e.instrument)] = (w.counts[mission(e.instrument)] || 0) + 1;
  }
  const W = 960, H = 260, L = 34, R = 10, T = 12, B = 30;
  const max = Math.max(1, ...weeks.map((w) => Object.values(w.counts).reduce((a, b) => a + b, 0)));
  const step = max > 12 ? 5 : max > 6 ? 2 : 1, top = Math.ceil(max / step) * step;
  const Y = (v) => H - B - (v / top) * (H - T - B);
  const slot = (W - L - R) / weeks.length, bw = Math.min(46, slot * 0.62);
  const parts = [];
  for (let v = 0; v <= top; v += step) parts.push(`<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`);
  weeks.forEach((w, i) => {
    const x = L + slot * i + (slot - bw) / 2;
    const total = Object.values(w.counts).reduce((a, b) => a + b, 0);
    const label = new Date(w.start).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    const tip = `<b>Week of ${esc(label)}</b>${total} trigger${total === 1 ? "" : "s"}<br>` + present.filter((m) => w.counts[m]).map((m) => `${esc(m)}: ${w.counts[m]}`).join("<br>");
    let base = 0;
    const segs = present.filter((m) => w.counts[m]);
    segs.forEach((m, k) => {
      const y0 = Y(base), y1 = Y(base + w.counts[m]);
      const h = Math.max(1, y0 - y1 - (k < segs.length - 1 ? 2 : 0));   // 2px surface gap between segments
      const topRound = k === segs.length - 1;
      parts.push(topRound
        ? `<path class="bar" data-group="w${i}" data-tip="${esc(tip)}" fill="${MISSION_COLOR[m]}" d="M${x},${y0} V${y0 - h + 4} q0,-4 4,-4 H${x + bw - 4} q4,0 4,4 V${y0} Z"/>`
        : `<rect class="bar" data-group="w${i}" data-tip="${esc(tip)}" fill="${MISSION_COLOR[m]}" x="${x}" y="${y0 - h}" width="${bw}" height="${h}"/>`);
      base += w.counts[m];
    });
    parts.push(`<rect class="hit" data-group="w${i}" data-tip="${esc(tip)}" x="${L + slot * i}" y="${T}" width="${slot}" height="${H - T - B}"/>`);
    if (weeks.length <= 16 || i % 2 === 0) parts.push(`<text class="axis" x="${x + bw / 2}" y="${H - 10}" text-anchor="middle">${esc(label)}</text>`);
  });
  document.getElementById("weeks").innerHTML = parts.join("");
  document.getElementById("weeks-hint").textContent = `${weeks.length} weeks from ${new Date(first).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} · weeks start on Monday (IST)`;
}

function renderRadius() {
  const counts = RADIUS_BINS.map(([a, b]) => events.filter((e) => e.radius_arcsec > a && e.radius_arcsec <= b).length);
  const W = 470, H = 280, L = 30, R = 8, T = 22, B = 44;
  const max = Math.max(1, ...counts), slot = (W - L - R) / counts.length, bw = slot * 0.64;
  const Y = (v) => H - B - (v / max) * (H - T - B);
  const parts = [`<line class="axis-line" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>`];
  // Shade the bins a single DOT pointing covers (ADFOSC 13.6′ field: radius up to ~5.4′).
  parts.push(`<rect class="fit-zone" x="${L}" y="${T - 14}" width="${slot * 3}" height="${H - B - T + 14}"/><text class="zone-label" x="${L + 6}" y="${T - 3}">One DOT pointing</text>`);
  counts.forEach((n, i) => {
    const x = L + slot * i + (slot - bw) / 2, y = Y(n), h = H - B - y;
    const tip = `<b>${esc(RADIUS_BINS[i][2])}</b>${n} trigger${n === 1 ? "" : "s"}`;
    if (n) parts.push(`<path class="bar one" data-group="r${i}" data-tip="${esc(tip)}" d="M${x},${H - B} V${y + 4} q0,-4 4,-4 H${x + bw - 4} q4,0 4,4 V${H - B} Z"/>`);
    parts.push(`<rect class="hit" data-group="r${i}" data-tip="${esc(tip)}" x="${L + slot * i}" y="${T}" width="${slot}" height="${H - B - T}"/>`);
    if (n) parts.push(`<text class="value-label" x="${x + bw / 2}" y="${y - 5}" text-anchor="middle">${n}</text>`);
    parts.push(`<text class="axis" x="${x + bw / 2}" y="${H - B + 16}" text-anchor="middle">${esc(RADIUS_BINS[i][2])}</text>`);
  });
  document.getElementById("radius").innerHTML = parts.join("");
  const fit = events.filter((e) => e.radius_arcsec > 0 && e.radius_arcsec <= 300).length;
  document.getElementById("radius-note").textContent = `${fit} of ${events.length} triggers had a best position within 5′, small enough for one ADFOSC pointing. Fermi/GBM circles of several degrees make up most of the rest.`;
}

function renderOutcome() {
  const present = MISSIONS.filter((m) => events.some((e) => mission(e.instrument) === m));
  const used = OUTCOMES.filter((o) => events.some((e) => outcomeOf(e) === o));
  document.getElementById("outcome-legend").innerHTML = legendHTML(used.map((o) => [o.label, o.color]));
  const W = 470, L = 112, R = 40, T = 8, rowH = 44, bh = 22;
  const H = T + present.length * rowH + 22;
  document.getElementById("outcome").setAttribute("viewBox", `0 0 ${W} ${H}`);
  const X = (f) => L + f * (W - L - R);
  const parts = [];
  for (const f of [0, 0.5, 1]) parts.push(`<line class="grid" x1="${X(f)}" x2="${X(f)}" y1="${T}" y2="${H - 22}"/><text class="axis" x="${X(f)}" y="${H - 6}" text-anchor="middle">${f * 100}%</text>`);
  present.forEach((m, i) => {
    const list = events.filter((e) => mission(e.instrument) === m);
    const y = T + i * rowH + (rowH - bh) / 2;
    parts.push(`<text class="row-label" x="${L - 10}" y="${y + bh / 2 + 4}" text-anchor="end">${esc(m)}</text><text class="axis" x="${W - R + 6}" y="${y + bh / 2 + 4}">${list.length}</text>`);
    let acc = 0;
    const segs = used.map((o) => [o, list.filter((e) => outcomeOf(e) === o).length]).filter(([, n]) => n);
    segs.forEach(([o, n], k) => {
      const x0 = X(acc / list.length), x1 = X((acc + n) / list.length) - (k < segs.length - 1 ? 2 : 0);
      const tip = `<b>${esc(m)}</b>${esc(o.label)}: ${n} of ${list.length} (${Math.round((n / list.length) * 100)}%)`;
      parts.push(`<rect class="bar" data-group="o${i}${k}" data-tip="${esc(tip)}" fill="${o.color}" x="${x0}" y="${y}" width="${Math.max(1, x1 - x0)}" height="${bh}" rx="${k === segs.length - 1 || k === 0 ? 4 : 0}"/>`);
      acc += n;
    });
  });
  document.getElementById("outcome").innerHTML = parts.join("");
}

function renderTable() {
  const present = MISSIONS.filter((m) => events.some((e) => mission(e.instrument) === m));
  const rows = present.map((m) => {
    const list = events.filter((e) => mission(e.instrument) === m);
    const reach = list.filter((e) => outcomeOf(e).key === "obs").length;
    const med = median(list.map((e) => e.radius_arcsec || 0));
    return `<tr><td><span class="m-dot" style="--mc:${MISSION_COLOR[m]}"></span>${esc(m)}</td><td>${list.length}</td><td>${reach} <span class="muted">(${Math.round((reach / list.length) * 100)}%)</span></td>
      <td>${list.filter((e) => e.counterpart).length}</td><td>${med ? esc(fmtRadius(med)) : "—"}</td><td>${list.reduce((s, e) => s + (e.circulars || 0), 0)}</td></tr>`;
  });
  document.getElementById("mission-table").innerHTML =
    `<thead><tr><th>Mission</th><th>Triggers</th><th>Reachable from DOT</th><th>With counterpart</th><th>Median error radius</th><th>Circulars</th></tr></thead><tbody>${rows.join("")}</tbody>`;
}

async function main() {
  let data;
  try { data = await fetchJSON("data/events.json"); } catch {
    document.getElementById("stats-lede").textContent = "The trigger list could not be loaded.";
    return;
  }
  events = data.events || [];
  if (!events.length) { document.getElementById("stats-lede").textContent = "No triggers recorded yet."; return; }
  const first = Math.min(...events.map((e) => Date.parse(e.trigger_time)));
  document.getElementById("stats-lede").textContent =
    `${events.length} gamma-ray burst and X-ray transient triggers since ${fmtIST(new Date(first).toISOString(), "date")}, checked for the 3.6 m DOT at Devasthal.`;
  renderKpis(); renderWeeks(); renderRadius(); renderOutcome(); renderTable();
  for (const id of ["weeks-wrap", "radius-wrap", "outcome-wrap"]) bindTips(id);
  setFooterUpdated(data.generated);
}
main();
