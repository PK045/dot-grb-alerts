/* Trigger page tools: a printable finding chart and a GCN Circular draft.
   Both run in the browser. The finding chart fetches one survey cutout from the
   CDS hips2fits service; the Circular draft sends nothing anywhere. */

function setupEventTools() {
  const finder = `finder.html?id=${encodeURIComponent(record.id)}`;
  for (const id of ["fc-finder", "aladin-finder"]) { const link = document.getElementById(id); if (link) link.href = finder; }
  setupFindingChart();
  setupDraft();
}

/* ---------------- finding chart ---------------- */
const FC = { inst: null, cache: new Map(), drawn: false, visible: false };
const FC_SIZE = 900, FC_TOP = 110, FC_LEFT = 50;

function fcSurvey(dec) {
  return dec > -29.5 ? { hips: "CDS/P/PanSTARRS/DR1/r", label: "Pan-STARRS1 r" } : { hips: "CDS/P/DSS2/red", label: "DSS2 red" };
}

/* Field of view in arcmin: the instrument field with some margin, and the error circle. */
function fcFov(inst, radiusArcsec) {
  return Math.min(30, Math.max(2.5, inst.fov * 1.3, ((radiusArcsec || 0) / 60) * 2.6));
}

function setupFindingChart() {
  const card = document.getElementById("fc-card");
  const best = bestPosition();
  if (best.ra === null || best.ra === undefined || (best.radius_arcsec || 0) > 15 * 60) { card.hidden = true; return; }
  card.hidden = false;
  FC.inst = (best.radius_arcsec || 0) <= 5 ? DOT_INSTRUMENTS[0] : DOT_INSTRUMENTS.find((i) => i.fov * 60 >= 2 * (best.radius_arcsec || 0)) || DOT_INSTRUMENTS[1];
  const seg = document.getElementById("fc-inst");
  seg.innerHTML = DOT_INSTRUMENTS.map((inst, i) => `<button type="button" data-i="${i}" aria-pressed="${inst === FC.inst}">${esc(inst.name.replace("4K×4K ", ""))}</button>`).join("");
  seg.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    FC.inst = DOT_INSTRUMENTS[+button.dataset.i];
    for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === button));
    drawFindingChart();
  });
  document.getElementById("fc-download").addEventListener("click", () => {
    document.getElementById("fc-canvas").toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${(record.event_name || record.name).replace(/\s+/g, "_")}_DOT_${FC.inst.name.replace(/\W+/g, "")}_finding_chart.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, "image/png");
  });
  const start = () => { if (!FC.visible) { FC.visible = true; drawFindingChart(); } };
  if ("IntersectionObserver" in window) {
    const watcher = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { watcher.disconnect(); start(); }
    }, { rootMargin: "200px" });
    watcher.observe(card);
  } else start();
}

function fcImage(url) {
  if (!FC.cache.has(url)) {
    FC.cache.set(url, new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => { FC.cache.delete(url); reject(new Error("image")); };
      img.src = url;
    }));
  }
  return FC.cache.get(url);
}

async function drawFindingChart() {
  const best = bestPosition(), inst = FC.inst;
  const fov = fcFov(inst, best.radius_arcsec), survey = fcSurvey(best.dec);
  const status = document.getElementById("fc-status"), download = document.getElementById("fc-download");
  const url = `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=${encodeURIComponent(survey.hips)}&width=${FC_SIZE}&height=${FC_SIZE}`
    + `&fov=${(fov / 60).toFixed(5)}&projection=TAN&coordsys=icrs&ra=${best.ra.toFixed(6)}&dec=${best.dec.toFixed(6)}&format=jpg`;
  document.getElementById("fc-hint").textContent = `${survey.label} · ${fov.toFixed(1)}′ field · north up, east left`;
  status.hidden = false;
  status.textContent = `Loading the ${survey.label} image from CDS…`;
  download.disabled = true;
  let img;
  try {
    img = await fcImage(url);
  } catch {
    status.textContent = "The survey image could not be loaded (CDS hips2fits). Try again later or use the Survey images tab.";
    return;
  }
  if (FC.inst !== inst) return;   // the user picked another instrument meanwhile

  const canvas = document.getElementById("fc-canvas"), g = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height, cx = FC_LEFT + FC_SIZE / 2, cy = FC_TOP + FC_SIZE / 2, pxPerArcmin = FC_SIZE / fov;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);

  // Survey image as a negative: dark stars on white, as finding charts are printed.
  const off = document.createElement("canvas");
  off.width = off.height = FC_SIZE;
  const og = off.getContext("2d");
  og.drawImage(img, 0, 0, FC_SIZE, FC_SIZE);
  const data = og.getImageData(0, 0, FC_SIZE, FC_SIZE), px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const v = 255 - Math.min(255, (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) * 1.15);
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  og.putImageData(data, 0, 0);
  g.drawImage(off, FC_LEFT, FC_TOP);
  g.strokeStyle = "#000"; g.lineWidth = 2;
  g.strokeRect(FC_LEFT, FC_TOP, FC_SIZE, FC_SIZE);

  g.save();
  g.beginPath(); g.rect(FC_LEFT, FC_TOP, FC_SIZE, FC_SIZE); g.clip();
  // Instrument field.
  const half = (inst.fov * pxPerArcmin) / 2;
  g.strokeStyle = "#d9480f"; g.lineWidth = 3; g.setLineDash([14, 8]);
  g.strokeRect(cx - half, cy - half, 2 * half, 2 * half);
  g.setLineDash([]);
  g.fillStyle = "#d9480f"; g.font = "600 20px system-ui, sans-serif"; g.textAlign = "left";
  g.fillText(`${inst.name}${inst.slit ? " slit-viewer" : ""} ${fmtArcmin(inst.fov)}`, Math.max(FC_LEFT + 8, cx - half + 6), Math.max(FC_TOP + 26, cy - half - 10 < FC_TOP + 26 ? cy - half + 26 : cy - half - 10));
  // Error circle.
  const r = best.radius_arcsec || 0, rPx = (r / 60) * pxPerArcmin;
  if (rPx >= 10) {
    g.strokeStyle = "#1c7ed6"; g.lineWidth = 2.5;
    g.beginPath(); g.arc(cx, cy, rPx, 0, 2 * Math.PI); g.stroke();
    g.fillStyle = "#1c7ed6"; g.font = "600 18px system-ui, sans-serif";
    g.fillText(`±${fmtRadius(r)}`, cx + rPx * 0.72 + 6, cy - rPx * 0.72 - 6);
  }
  // Target ticks (left and above, with a gap so the source stays visible).
  g.strokeStyle = "#e03131"; g.lineWidth = 4; g.lineCap = "round";
  const gap = Math.max(14, Math.min(rPx < 10 ? 14 : rPx * 0.25, 30)), len = 38;
  g.beginPath();
  g.moveTo(cx - gap - len, cy); g.lineTo(cx - gap, cy);
  g.moveTo(cx, cy - gap - len); g.lineTo(cx, cy - gap);
  g.stroke();
  g.restore();

  // Compass: north up, east left.
  const ax = FC_LEFT + FC_SIZE - 40, ay = FC_TOP + 90;
  g.strokeStyle = "#111"; g.fillStyle = "#111"; g.lineWidth = 3; g.lineCap = "round";
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay - 60); g.moveTo(ax, ay); g.lineTo(ax - 60, ay); g.stroke();
  g.font = "700 22px system-ui, sans-serif"; g.textAlign = "center";
  g.fillText("N", ax, ay - 68); g.textAlign = "right"; g.fillText("E", ax - 68, ay + 8);
  // Scale bar.
  const bar = fov < 5 ? 1 : fov < 12 ? 2 : fov < 25 ? 5 : 10;
  const bx = FC_LEFT + 30, by = FC_TOP + FC_SIZE - 34;
  g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(bx - 12, by - 34, bar * pxPerArcmin + 24, 50);
  g.strokeStyle = "#111"; g.lineWidth = 4; g.lineCap = "butt";
  g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bar * pxPerArcmin, by); g.stroke();
  g.fillStyle = "#111"; g.font = "600 20px system-ui, sans-serif"; g.textAlign = "left";
  g.fillText(`${bar}′`, bx, by - 12);

  // Title and caption.
  const name = record.event_name || record.name;
  g.fillStyle = "#111"; g.textAlign = "left";
  g.font = "700 32px system-ui, sans-serif";
  g.fillText(`${name} · DOT finding chart`, FC_LEFT, 50);
  g.font = "20px ui-monospace, Menlo, Consolas, monospace";
  const where = best.counterpart ? `${COUNTERPART_LABEL[best.counterpart.kind]}, GCN ${best.counterpart.circular}` : (best.instrument || "best position");
  g.fillText(`RA ${fmtRA(best.ra)}  Dec ${fmtDec(best.dec)} (J2000) · ±${fmtRadius(r)} · ${where}`.slice(0, 92), FC_LEFT, 88);
  g.font = "17px system-ui, sans-serif"; g.fillStyle = "#444";
  g.fillText(`${survey.label} via CDS hips2fits · ${fov.toFixed(1)}′ × ${fov.toFixed(1)}′ · north up, east left · red ticks: target · orange: ${inst.name} field`, FC_LEFT, FC_TOP + FC_SIZE + 32);
  g.fillText(`Made ${new Date().toISOString().slice(0, 16).replace("T", " ")} UT · ${location.host || "DOT GRB Alerts"}`, FC_LEFT, FC_TOP + FC_SIZE + 56);

  status.hidden = true;
  download.disabled = false;
}

/* ---------------- GCN Circular draft ---------------- */
const DRAFT_INST = {
  imager: { label: "4K×4K Imager", long: "4K×4K CCD Imager", band: "optical", filter: "r" },
  adfosc: { label: "ADFOSC", long: "ARIES Devasthal Faint Object Spectrograph and Camera (ADFOSC) in imaging mode", band: "optical", filter: "r" },
  tirc: { label: "TIRCAM2", long: "TIFR-ARIES Near Infrared Imaging Camera-II (TIRCAM2)", band: "near-infrared", filter: "J" },
  tanspec: { label: "TANSPEC", long: "TIFR-ARIES Near Infrared Spectrometer (TANSPEC) in imaging mode", band: "near-infrared", filter: "J" },
};
const draft = { rows: [], dirty: false };
const DRAFT_KEY = () => `dot-draft-${record.id}`;

function utNowInput() {
  return new Date(Math.floor(Date.now() / 60000) * 60000).toISOString().slice(0, 19);
}

function setupDraft() {
  const $ = (id) => document.getElementById(id);
  $("dr-inst").innerHTML = Object.entries(DRAFT_INST).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join("");
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(DRAFT_KEY()) || "{}"); } catch { /* none */ }
  try { $("dr-authors").value = localStorage.getItem("dot-draft-authors") || ""; } catch { /* none */ }
  if (saved.inst) $("dr-inst").value = saved.inst;
  if (saved.cal) $("dr-cal").value = saved.cal;
  if (saved.sys) $("dr-sys").value = saved.sys;
  if (typeof saved.more === "boolean") $("dr-more").checked = saved.more;
  if (record.best && record.best.dec !== undefined && record.best.dec < -30 && !saved.cal) $("dr-cal").value = "Legacy Survey";
  draft.rows = saved.rows && saved.rows.length ? saved.rows : [{ start: utNowInput(), filter: DRAFT_INST[$("dr-inst").value].filter, exp: "3x300", mag: "", err: "", upper: false }];
  renderDraftRows();
  const changed = () => { saveDraft(); if (!draft.dirty) buildDraft(); };
  for (const id of ["dr-inst", "dr-cal", "dr-sys", "dr-more"]) $(id).addEventListener("change", changed);
  $("dr-authors").addEventListener("input", () => {
    try { localStorage.setItem("dot-draft-authors", $("dr-authors").value); } catch { /* none */ }
    if (!draft.dirty) buildDraft();
  });
  $("dr-add").addEventListener("click", () => {
    const last = draft.rows[draft.rows.length - 1];
    draft.rows.push({ ...(last || {}), mag: "", err: "", upper: false, start: last ? nextStart(last) : utNowInput() });
    renderDraftRows(); changed();
  });
  $("dr-rows").addEventListener("input", (event) => {
    const input = event.target, row = draft.rows[+input.closest("tr").dataset.i];
    row[input.dataset.k] = input.type === "checkbox" ? input.checked : input.value;
    if (input.dataset.k === "upper") input.closest("tr").querySelector('[data-k="err"]').disabled = input.checked;
    changed();
  });
  $("dr-rows").addEventListener("click", (event) => {
    const button = event.target.closest(".dr-remove");
    if (!button || draft.rows.length < 2) return;
    draft.rows.splice(+button.closest("tr").dataset.i, 1);
    renderDraftRows(); changed();
  });
  $("dr-text").addEventListener("input", () => { draft.dirty = true; $("dr-rebuild").hidden = false; });
  $("dr-subject").addEventListener("input", () => { draft.dirty = true; $("dr-rebuild").hidden = false; });
  $("dr-rebuild").addEventListener("click", () => { draft.dirty = false; $("dr-rebuild").hidden = true; buildDraft(); });
  $("dr-copy-subject").addEventListener("click", (e) => copyText($("dr-subject").value, e.currentTarget));
  $("dr-copy-text").addEventListener("click", (e) => copyText($("dr-text").value, e.currentTarget));
  buildDraft();
}

/* Start of the next observation: right after the previous one's exposures. */
function nextStart(row) {
  const t = Date.parse(`${row.start}Z`), exp = parseExposure(row.exp);
  return Number.isFinite(t) && exp ? new Date(t + exp.n * exp.each * 1000 + 60000).toISOString().slice(0, 19) : row.start;
}

function parseExposure(text) {
  const m = /^\s*(?:(\d+)\s*[x×*]\s*)?(\d+(?:\.\d+)?)\s*s?\s*$/i.exec(text || "");
  return m ? { n: m[1] ? +m[1] : 1, each: +m[2] } : null;
}

function renderDraftRows() {
  document.getElementById("dr-rows").innerHTML = `<thead><tr><th>Start (UT)</th><th>Filter</th><th>Exposures</th><th>Magnitude</th><th>±</th><th>Limit</th><th></th></tr></thead><tbody>`
    + draft.rows.map((r, i) => `<tr data-i="${i}">
      <td><input type="datetime-local" step="1" data-k="start" value="${esc(r.start || "")}" aria-label="Start of exposures, UT"></td>
      <td><input type="text" list="dr-filters" data-k="filter" value="${esc(r.filter || "")}" size="4" aria-label="Filter"></td>
      <td><input type="text" data-k="exp" value="${esc(r.exp || "")}" size="7" placeholder="3x300" aria-label="Exposures, for example 3x300 seconds"></td>
      <td><input type="number" step="0.01" min="5" max="30" data-k="mag" value="${esc(r.mag || "")}" aria-label="Magnitude or 3-sigma limit"></td>
      <td><input type="number" step="0.01" min="0" max="2" data-k="err" value="${esc(r.err || "")}" aria-label="Magnitude error"${r.upper ? " disabled" : ""}></td>
      <td><input type="checkbox" data-k="upper"${r.upper ? " checked" : ""} aria-label="3-sigma upper limit, not a detection"></td>
      <td><button type="button" class="icon-btn dr-remove" title="Remove this observation" aria-label="Remove this observation"${draft.rows.length < 2 ? " disabled" : ""}>×</button></td>
    </tr>`).join("") + "</tbody>";
}

function saveDraft() {
  const $ = (id) => document.getElementById(id);
  try {
    localStorage.setItem(DRAFT_KEY(), JSON.stringify({ rows: draft.rows, inst: $("dr-inst").value, cal: $("dr-cal").value, sys: $("dr-sys").value, more: $("dr-more").checked }));
  } catch { /* none */ }
}

function fmtSince(seconds) {
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 48 * 3600) return `${(seconds / 3600).toFixed(1)} h`;
  return `${(seconds / 86400).toFixed(1)} days`;
}

function buildDraft() {
  const $ = (id) => document.getElementById(id);
  const inst = DRAFT_INST[$("dr-inst").value], cal = $("dr-cal").value, sys = $("dr-sys").value;
  const name = record.event_name || record.name, trig = Date.parse(record.trigger_time);
  const best = bestPosition(), cp = record.counterpart;
  const rows = draft.rows.map((r) => {
    const t0 = Date.parse(`${r.start}Z`), exp = parseExposure(r.exp);
    if (!Number.isFinite(t0)) return null;
    const mid = t0 + (exp ? exp.n * exp.each * 500 : 0);
    return { ...r, t0, mid, exp, dt: (mid - trig) / 1000, det: !r.upper && r.mag !== "" && r.mag !== undefined, lim: r.upper && r.mag !== "" };
  }).filter(Boolean).sort((a, b) => a.t0 - b.t0);
  const detected = rows.some((r) => r.det), limits = rows.some((r) => r.lim);
  const band = inst.band;

  const what = detected ? (cp && cp.kind === "optical" ? "afterglow detection" : "counterpart candidate")
    : rows.filter((r) => r.lim).length > 1 ? "upper limits" : "upper limit";
  const subject = `${name}: 3.6m DOT ${band} ${what}`;

  const mission = (record.instrument || "").replace(/\s*\/\s*/g, "/");
  const first = rows[0];
  const lines = [];
  lines.push(`${($("dr-authors").value || "[Authors]").trim()} report:`, "");
  let intro = `We observed the field of ${name} (${mission ? `${mission} trigger ${record.trigger_id}` : `trigger ${record.trigger_id}`}${cp ? `; GCN Circ. ${cp.circular}` : ""}) with the ${inst.long} mounted on the 3.6m Devasthal Optical Telescope (DOT), India.`;
  if (first) {
    const d = new Date(first.t0);
    const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    intro += ` Observations began at ${d.toISOString().slice(11, 19)} UT on ${day}, about ${fmtSince((first.t0 - trig) / 1000)} after the trigger.`;
  }
  lines.push(intro, "");

  const where = cp ? `the ${COUNTERPART_LABEL[cp.kind].toLowerCase().replace("x-ray position", "X-ray position")} reported in GCN Circ. ${cp.circular}`
    : `the ${fmtRadius(best.radius_arcsec)} ${best.instrument ? `${best.instrument.replace(/\s*\/\s*/g, "/")} ` : ""}error circle`;
  let result;
  if (detected) {
    result = cp && cp.kind === "optical" ? `We detect the optical counterpart reported in GCN Circ. ${cp.circular}.`
      : cp ? `We detect a ${band} source inside the X-ray error circle reported in GCN Circ. ${cp.circular}.`
      : `We detect a ${band} source inside ${where}.`;
  } else {
    result = cp && cp.kind === "optical" ? `We do not detect the optical counterpart reported in GCN Circ. ${cp.circular}.`
      : cp ? `We do not detect any ${band} source inside the X-ray error circle reported in GCN Circ. ${cp.circular}.`
      : `We do not detect any new source inside ${where} compared with ${cal} images.`;
  }
  lines.push(result, "");

  if (rows.length) {
    const kind = detected && limits ? "Preliminary photometry and 3-sigma upper limits" : detected ? "Preliminary photometry" : "Preliminary 3-sigma upper limits";
    lines.push(`${kind} (${sys} magnitudes, calibrated against nearby ${cal} stars, not corrected for Galactic extinction):`, "");
    const maxDt = Math.max(...rows.map((r) => r.dt));
    const [unit, div, digits] = maxDt < 2 * 3600 ? ["min", 60, 1] : maxDt < 3 * 86400 ? ["h", 3600, 2] : ["d", 86400, 2];
    const table = [[`Mid-time (UT)`, `T-T0 (${unit})`, "Filter", "Exposure", "Magnitude"]];
    for (const r of rows) {
      const mag = r.mag === "" || r.mag === undefined ? "[mag]" : (+r.mag).toFixed(2);
      table.push([
        new Date(r.mid).toISOString().slice(0, 19).replace("T", " "),
        (r.dt / div).toFixed(digits), r.filter || "", r.exp ? `${r.exp.n > 1 ? `${r.exp.n} x ` : ""}${r.exp.each} s` : "",
        r.upper ? `> ${mag}` : r.err !== "" && r.err !== undefined ? `${mag} +/- ${(+r.err).toFixed(2)}` : mag,
      ]);
    }
    const widths = table[0].map((_, c) => Math.max(...table.map((row) => row[c].length)));
    for (const row of table) lines.push(row.map((cell, c) => cell.padEnd(widths[c])).join("   ").trimEnd());
    lines.push("");
  }
  if ($("dr-more").checked) lines.push("Further observations are planned.", "");
  lines.push("We thank the staff of the 3.6m DOT for their support.");

  if (!draft.dirty) {
    $("dr-subject").value = subject;
    $("dr-text").value = lines.join("\n");
  }
}
