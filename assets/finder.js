/* Finder: survey images with every DOT and DFOT field drawn to scale, catalogue
   sources around the target, multi-wavelength stamps and an exportable chart.
   Everything runs in the browser. Images come from CDS (Aladin Lite, hips2fits)
   and the Legacy Surveys; catalogues from VizieR, SIMBAD and NED. */
"use strict";

/* ---------------- instruments ---------------- */
// Square fields, side in arcmin.
const FIELDS = [
  { key: "dfot", name: "DFOT 2K×2K Imager", short: "DFOT", tel: "1.3 m DFOT", size: 18, color: "#fb923c", dark: "#c2410c" },
  { key: "adfosc", name: "ADFOSC imaging (4K×4K CCD)", short: "ADFOSC", tel: "3.6 m DOT", size: 13.6, color: "#2dd4bf", dark: "#0f766e", dot: "ADFOSC" },
  { key: "imager", name: "SPIM (4K×4K side-port imager)", short: "SPIM", tel: "3.6 m DOT", size: 6.5, color: "#ffd166", dark: "#a16207", dot: "SPIM" },
  { key: "tircam2", name: "TIRCAM2 (512×512 NIR imager)", short: "TIRCAM2", tel: "3.6 m DOT", size: 1.44, color: "#f87171", dark: "#b91c1c", dot: "TIRCAM2" },
  { key: "tanspec", name: "TANSPEC imaging (1′ optical–NIR camera)", short: "TANSPEC", tel: "3.6 m DOT", size: 1.0, color: "#c084fc", dark: "#7e22ce", dot: "TANSPEC" },
];
const LIGHT = { error: "#93c5fd", old: "#94a3b8", cp: "#ff6fae", target: "#ffffff", halo: "rgba(0,0,0,.65)", label: "#ffffff" };
const DARK = { error: "#1d4ed8", old: "#64748b", cp: "#be185d", target: "#111111", halo: "rgba(255,255,255,.85)", label: "#111111" };
const ink = () => (S.look === "negative" ? DARK : LIGHT);
const fcol = (f) => (S.look === "negative" ? f.dark : f.color);

/* ---------------- surveys ---------------- */
// neg: the single-band survey used for the negative (printable) look.
const SURVEYS = [
  { group: "Optical, deep", id: "CDS/P/DESI-Legacy-Surveys/DR10/color", label: "Legacy Surveys DR10 · colour", neg: "CDS/P/DESI-Legacy-Surveys/DR10/r" },
  { group: "Optical, deep", id: "CDS/P/DESI-Legacy-Surveys/DR11/color", label: "Legacy Surveys DR11 · colour", neg: "CDS/P/DESI-Legacy-Surveys/DR10/r" },
  { group: "Optical, deep", id: "CDS/P/DESI-Legacy-Surveys/DR10/g", label: "Legacy Surveys DR10 · g", mono: true },
  { group: "Optical, deep", id: "CDS/P/DESI-Legacy-Surveys/DR10/r", label: "Legacy Surveys DR10 · r", mono: true },
  { group: "Optical, deep", id: "CDS/P/DESI-Legacy-Surveys/DR10/i", label: "Legacy Surveys DR10 · i", mono: true },
  { group: "Optical, deep", id: "CDS/P/DESI-Legacy-Surveys/DR10/z", label: "Legacy Surveys DR10 · z", mono: true },
  { group: "Optical, deep", id: "CDS/P/DES-DR2/ColorIRG", label: "DES DR2 · colour", neg: "CDS/P/DES-DR2/r" },
  { group: "Optical, deep", id: "CDS/P/DECaPS/DR2/color", label: "DECaPS DR2 · colour (Galactic plane)", neg: "CDS/P/DECaPS/DR2/r" },
  { group: "Optical, all-sky", id: "CDS/P/PanSTARRS/DR1/color-z-zg-g", label: "Pan-STARRS1 · colour", neg: "CDS/P/PanSTARRS/DR1/r" },
  { group: "Optical, all-sky", id: "CDS/P/PanSTARRS/DR1/g", label: "Pan-STARRS1 · g", mono: true },
  { group: "Optical, all-sky", id: "CDS/P/PanSTARRS/DR1/r", label: "Pan-STARRS1 · r", mono: true },
  { group: "Optical, all-sky", id: "CDS/P/PanSTARRS/DR1/i", label: "Pan-STARRS1 · i", mono: true },
  { group: "Optical, all-sky", id: "CDS/P/PanSTARRS/DR1/z", label: "Pan-STARRS1 · z", mono: true },
  { group: "Optical, all-sky", id: "CDS/P/SDSS9/color", label: "SDSS DR9 · colour", neg: "CDS/P/SDSS9/r" },
  { group: "Optical, all-sky", id: "CDS/P/Skymapper/DR4/color", label: "SkyMapper DR4 · colour", neg: "CDS/P/Skymapper/DR4/r" },
  { group: "Optical, all-sky", id: "CDS/P/ZTF/DR7/color", label: "ZTF DR7 · colour", neg: "CDS/P/ZTF/DR7/r" },
  { group: "Optical, all-sky", id: "CDS/P/DSS2/color", label: "DSS2 · colour", neg: "CDS/P/DSS2/red" },
  { group: "Optical, all-sky", id: "CDS/P/DSS2/red", label: "DSS2 · red", mono: true },
  { group: "Optical, all-sky", id: "CDS/P/DSS2/blue", label: "DSS2 · blue", mono: true },
  { group: "Infrared", id: "CDS/P/2MASS/color", label: "2MASS · J H K colour", neg: "CDS/P/2MASS/K" },
  { group: "Infrared", id: "CDS/P/2MASS/J", label: "2MASS · J", mono: true },
  { group: "Infrared", id: "CDS/P/2MASS/K", label: "2MASS · Ks", mono: true },
  { group: "Infrared", id: "CDS/P/VISTA/VVV/DR4/ColorJYZ", label: "VISTA VVV · colour (bulge and plane)" },
  { group: "Infrared", id: "CDS/P/unWISE/color-W2-W1W2-W1", label: "unWISE · W1 W2 colour", neg: "CDS/P/unWISE/W1" },
  { group: "Infrared", id: "CDS/P/allWISE/color", label: "AllWISE · W1 W2 W4 colour" },
  { group: "Ultraviolet and X-ray", id: "CDS/P/GALEXGR6_7/color", label: "GALEX · FUV NUV colour", neg: "CDS/P/GALEXGR6_7/NUV" },
  { group: "Ultraviolet and X-ray", id: "CDS/P/RASS", label: "ROSAT all-sky survey · X-ray", mono: true },
  { group: "Wide field", id: "CDS/P/Mellinger/color", label: "Mellinger · whole-sky colour" },
];
const SURVEY_BY_ID = new Map(SURVEYS.map((s) => [s.id, s]));
// First choice that covers the target. Pan-STARRS1 leads: its tiles load about four times faster than Legacy's.
const DEFAULT_SURVEYS = ["CDS/P/PanSTARRS/DR1/color-z-zg-g", "CDS/P/DESI-Legacy-Surveys/DR10/color", "CDS/P/DESI-Legacy-Surveys/DR11/color",
  "CDS/P/DECaPS/DR2/color", "CDS/P/Skymapper/DR4/color", "CDS/P/DSS2/color"];

/* Where CDS keeps each survey's tiles (hips_service_url). Given only a name, Aladin first asks the CDS
   registry for this, which can take 10 s when the registry is slow. */
const HIPS_PATHS = {
  "2MASS/J": "2MASS/J",
  "2MASS/K": "2MASS/K",
  "2MASS/color": "2MASS/Color",
  "DECaPS/DR2/color": "DECaPS/DR2/CDS_P_DECaPS_DR2_color",
  "DECaPS/DR2/r": "DECaPS/DR2/CDS_P_DECaPS_DR2_r",
  "DES-DR2/ColorIRG": "DES/DR2/CDS_P_DES-DR2_ColorIRG",
  "DES-DR2/r": "DES/DR2/CDS_P_DES-DR2_r",
  "DESI-Legacy-Surveys/DR10/color": "DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_color",
  "DESI-Legacy-Surveys/DR10/g": "DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_g",
  "DESI-Legacy-Surveys/DR10/r": "DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_r",
  "DESI-Legacy-Surveys/DR10/i": "DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_i",
  "DESI-Legacy-Surveys/DR10/z": "DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_z",
  "DESI-Legacy-Surveys/DR11/color": "DESI-legacy-surveys/DR11/CDS_P_DESI-Legacy-Surveys_DR11_color",
  "DSS2/blue": "DSS/DSS2-blue-XJ-S",
  "DSS2/color": "DSS/DSSColor",
  "DSS2/red": "DSS/DSS2Merged",
  "GALEXGR6_7/NUV": "GALEX/GALEXGR6_7_NUV",
  "GALEXGR6_7/color": "GALEX/GALEXGR6_7_color",
  "Mellinger/color": "MellingerRGB",
  "PanSTARRS/DR1/color-z-zg-g": "Pan-STARRS/DR1/color-z-zg-g",
  "PanSTARRS/DR1/g": "Pan-STARRS/DR1/g",
  "PanSTARRS/DR1/r": "Pan-STARRS/DR1/r",
  "PanSTARRS/DR1/i": "Pan-STARRS/DR1/i",
  "PanSTARRS/DR1/z": "Pan-STARRS/DR1/z",
  "RASS": "RASS",
  "SDSS9/color": "SDSS/DR9/color",
  "SDSS9/r": "SDSS/DR9/band-r",
  "Skymapper/DR4/color": "Skymapper/DR4/CDS_P_Skymapper_DR4_color",
  "Skymapper/DR4/r": "Skymapper/DR4/CDS_P_Skymapper_DR4_r",
  "VISTA/VVV/DR4/ColorJYZ": "VISTA/VVV_DR4/VISTA-VVV-DR4-ColorJYZ",
  "ZTF/DR7/color": "ZTF/DR7/CDS_P_ZTF_DR7_color",
  "ZTF/DR7/r": "ZTF/DR7/CDS_P_ZTF_DR7_r",
  "allWISE/color": "AllWISE/RGB-W4-W2-W1",
  "unWISE/W1": "unWISE/W1",
  "unWISE/color-W2-W1W2-W1": "unWISE/color-W2-W1W2-W1",
};
function hipsAddress(id) {
  const path = HIPS_PATHS[id.replace("CDS/P/", "")];
  return path ? `https://alasky.cds.unistra.fr/${path}` : id;
}

const STAMPS = [
  { id: "CDS/P/DESI-Legacy-Surveys/DR10/color", label: "Legacy DR10", band: "g r i z" },
  { id: "CDS/P/PanSTARRS/DR1/color-z-zg-g", label: "Pan-STARRS1", band: "g z" },
  { id: "CDS/P/SDSS9/color", label: "SDSS", band: "g r i" },
  { id: "CDS/P/DSS2/color", label: "DSS2", band: "B R" },
  { id: "CDS/P/2MASS/color", label: "2MASS", band: "J H Ks" },
  { id: "CDS/P/unWISE/color-W2-W1W2-W1", label: "unWISE", band: "3.4 4.6 µm" },
  { id: "CDS/P/GALEXGR6_7/color", label: "GALEX", band: "FUV NUV" },
  { id: "CDS/P/RASS", label: "ROSAT", band: "0.1–2.4 keV" },
];

/* ---------------- catalogues ---------------- */
// maxR: largest cone (arcmin) asked for, so dense catalogues stay quick.
const CATS = [
  { key: "ls10", name: "Legacy Surveys DR10", note: "Tractor sources with g r i z, 8′ around a trigger", lsfile: "dr10", layer: "ls-dr10",
    color: "#38bdf8", shape: "circle", size: 6, maxR: 8, mag: ["rmag", "gmag", "zmag", "imag"], type: ["type"], id: ["id"] },
  { key: "ls11", name: "Legacy Surveys DR11", note: "Tractor sources with g r i z, 8′ around a trigger", lsfile: "dr11", layer: "ls-dr11",
    color: "#818cf8", shape: "square", size: 6, maxR: 8, mag: ["rmag", "gmag", "zmag", "imag"], type: ["type"], id: ["id"] },
  { key: "ls", name: "Legacy Surveys DR8 photo-z", note: "Photometric redshifts (Duncan 2022)", viz: ["VII/292/south", "VII/292/north"],
    color: "#38bdf8", shape: "circle", size: 6, maxR: 8, mag: ["rmag", "rMag", "gmag", "zmag", "mag_r"], z: ["zphot", "z_phot", "zph", "photz", "zphotmean"], type: ["Type", "type", "Morph"], id: ["ID", "Seq", "objid"] },
  { key: "gaia", name: "Gaia DR3", note: "Stars: parallax and proper motion", viz: ["I/355/gaiadr3"],
    color: "#e5e7eb", shape: "square", size: 9, maxR: 12, mag: ["Gmag"], id: ["Source", "DR3Name"] },
  { key: "ps2", name: "Pan-STARRS1 DR2", note: "grizy photometry, north of −30°", viz: ["II/389/ps1_dr2"], decMin: -31,
    color: "#a78bfa", shape: "circle", size: 6, maxR: 8, mag: ["rmag", "gmag", "imag", "zmag"], id: ["objID"] },
  { key: "sdss", name: "SDSS DR16", note: "ugriz photometry, spectroscopic redshifts", viz: ["V/154/sdss16"],
    color: "#34d399", shape: "circle", size: 6, maxR: 8, mag: ["rpmag", "rmag", "gpmag"], z: ["zsp", "zph", "z"], type: ["class", "Class", "cl"], id: ["objID", "SDSS16"] },
  { key: "smss", name: "SkyMapper DR4", note: "Southern sky photometry", viz: ["II/379/smssdr4"], skymapper: true, decMax: 16,
    color: "#fbbf24", shape: "circle", size: 9, maxR: 8, mag: ["rPSF", "r_psf", "rmag", "gPSF"], id: ["ObjectId", "object_id"] },
  { key: "tmass", name: "2MASS PSC", note: "J H Ks: TIRCAM2 and TANSPEC planning", viz: ["II/246/out"],
    color: "#f87171", shape: "triangle", size: 10, maxR: 12, mag: ["Jmag", "Hmag", "Kmag"], id: ["2MASS"] },
  { key: "glade", name: "GLADE+ galaxies", note: "Galaxies with distances (Dálya 2022)", viz: ["VII/291/gladep"],
    color: "#fde047", shape: "plus", size: 14, maxR: 60, mag: ["Bmag", "BMAG", "Kmag", "W1mag"], z: ["zhelio", "zcmb", "z", "zCMB"], type: ["type", "Type"], id: ["GWGC", "HyperLEDA", "2MASS", "WISExSCOS", "SDSS-DR16Q", "GLADE+", "GLADE"], dist: ["dL", "Dist"] },
  { key: "mq", name: "Milliquas", note: "Known quasars and AGN (Flesch 2023)", viz: ["VII/294/catalog"],
    color: "#f472b6", shape: "rhomb", size: 13, maxR: 60, mag: ["Rmag", "Bmag"], z: ["z"], type: ["Type", "Descr"], id: ["Name"] },
  { key: "simbad", name: "SIMBAD", note: "Named objects of every kind", simbad: true,
    color: "#fef08a", shape: "cross", size: 12, maxR: 30, type: ["main_type", "otype", "other_types"], id: ["main_id", "MAIN_ID"], z: ["rvz_redshift", "redshift", "z_value"], mag: ["V", "R", "G"] },
  { key: "ned", name: "NED", note: "Extragalactic objects and redshifts", ned: true,
    color: "#67e8f9", shape: "cross", size: 12, maxR: 30, type: ["prefname_type", "Type", "type"], id: ["prefname", "Object Name", "Object_Name"], z: ["z", "Redshift"] },
];
const DEFAULT_CATS = []; // nothing ticked until the user picks a catalogue

/* ---------------- state ---------------- */
const S = {
  aladin: null, index: [], minAlt: 20, dfotAlt: 30, target: null, coverage: null,
  dx: 0, dy: 0, pa: 0, on: new Set(),
  survey: "", look: "colour", blend: "", mix: 50, depth: 43, grid: false, mosaic: false, moving: false,
  cats: new Set(DEFAULT_CATS), catLayers: new Map(), first: true, touched: false, hosts: {}, lsMag: 23,
  layers: {},
};
const fieldSize = (f) => f.size;
const fmtSide = (arcmin) => `${Number(arcmin.toFixed(2))}′`;

/* ---------------- geometry ---------------- */
// Inverse of tangentToSky: (xi east, eta north) in degrees of (ra, dec) seen from (ra0, dec0).
function skyToTangent(ra0, dec0, ra, dec) {
  const a = ra * DEG, d = dec * DEG, a0 = ra0 * DEG, d0 = dec0 * DEG;
  const cosc = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0);
  return [Math.cos(d) * Math.sin(a - a0) / cosc / DEG, (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0)) / cosc / DEG];
}

function toGalactic(ra, dec) {
  const raN = 192.85948 * DEG, decN = 27.12825 * DEG, lN = 122.93192;
  const a = ra * DEG, d = dec * DEG;
  const b = Math.asin(Math.sin(d) * Math.sin(decN) + Math.cos(d) * Math.cos(decN) * Math.cos(a - raN));
  const l = lN - Math.atan2(Math.cos(d) * Math.sin(a - raN), Math.sin(d) * Math.cos(decN) - Math.cos(d) * Math.sin(decN) * Math.cos(a - raN)) / DEG;
  return { l: wrap360(l), b: b / DEG };
}

function pointing() {
  const t = S.target;
  const [ra, dec] = tangentToSky(t.ra, t.dec, S.dx / 3600, S.dy / 3600);
  return { ra, dec };
}

/* Square field corners: side in arcmin, centred (cx, cy) arcmin east/north of the pointing, rotated by PA. */
function fieldCorners(centre, side, pa, cx = 0, cy = 0) {
  const h = side / 2;
  return [[-h, -h], [h, -h], [h, h], [-h, h]].map(([e, n]) => {
    const [x, y] = rotatePA(cx + e, cy + n, pa);
    return tangentToSky(centre.ra, centre.dec, x / 60, y / 60);
  });
}

/* Mosaic of the DOT imaging field that best covers the error circle (null when one pointing does). */
function mosaicPlan() {
  const r = S.target && S.target.radius;
  if (!r) return null;
  const pick = bestImagingVerdict(r);
  if (!pick || pick.t.cls !== "mosaic") return null;
  const field = FIELDS.find((f) => f.dot === pick.inst.name);
  const n = Math.ceil((2 * r / 60) / (0.9 * pick.inst.fov));
  return field ? { field, n } : null;
}

/* ---------------- coordinates in, names out ---------------- */
function parseCoords(text) {
  const raw = text.trim();
  if (!raw) return null;
  const sexa = /[:hms]/i.test(raw) || raw.split(/[\s,]+/).length >= 6;
  const parts = raw.replace(/[−–]/g, "-").replace(/[hdms°′″'":,]/gi, " ").trim().split(/\s+/);
  if (!parts.every((p) => /^[+-]?\d+(\.\d+)?$/.test(p))) return null;
  let ra, dec;
  if (parts.length === 2 && !sexa) { ra = Number(parts[0]); dec = Number(parts[1]); }
  else if (parts.length === 6) {
    ra = 15 * (Number(parts[0]) + Number(parts[1]) / 60 + Number(parts[2]) / 3600);
    const sign = parts[3].startsWith("-") ? -1 : 1;
    dec = sign * (Math.abs(Number(parts[3])) + Number(parts[4]) / 60 + Number(parts[5]) / 3600);
  } else if (parts.length === 4) {
    ra = 15 * (Number(parts[0]) + Number(parts[1]) / 60);
    const sign = parts[2].startsWith("-") ? -1 : 1;
    dec = sign * (Math.abs(Number(parts[2])) + Number(parts[3]) / 60);
  } else return null;
  if (!(ra >= 0 && ra < 360 && dec >= -90 && dec <= 90)) return null;
  return { ra, dec };
}

/* Object name to position with the CDS Sesame resolver (SIMBAD, NED, VizieR). */
async function resolveName(name) {
  const response = await fetch(`https://cds.unistra.fr/cgi-bin/nph-sesame/-ox/SNV?${encodeURIComponent(name)}`);
  if (!response.ok) throw new Error("resolver");
  const xml = new DOMParser().parseFromString(await response.text(), "text/xml");
  const ra = xml.querySelector("jradeg"), dec = xml.querySelector("jdedeg");
  if (!ra || !dec) return null;
  const oname = xml.querySelector("oname");
  return { ra: Number(ra.textContent), dec: Number(dec.textContent), name: oname ? oname.textContent.trim().replace(/\s+/g, " ") : name };
}

function findTrigger(text) {
  const key = text.trim().toLowerCase().replace(/\s+/g, "");
  if (!key) return null;
  return S.index.find((e) => [e.id, e.name, e.event_name, e.trigger_id].some((v) => v && String(v).toLowerCase().replace(/\s+/g, "") === key)) || null;
}

/* ---------------- targets ---------------- */
async function triggerTarget(id) {
  const record = await fetchJSON(`data/events/${encodeURIComponent(id)}.json`);
  const c = record.counterpart, best = record.best || {};
  const main = c ? { ra: c.ra, dec: c.dec, radius_arcsec: c.radius_arcsec } : best;
  if (main.ra === null || main.ra === undefined) throw new Error("no position");
  // Only the latest refined position and its error circle: earlier notices and other Circulars are left out.
  const circles = main.radius_arcsec ? [{ ra: main.ra, dec: main.dec, r: main.radius_arcsec, label: c ? cpSource(c) : best.instrument || "", best: true }] : [];
  const cps = [];
  return {
    kind: "trigger", id: record.id, name: record.event_name || record.name, alias: record.event_name ? record.name : "",
    ra: main.ra, dec: main.dec, radius: main.radius_arcsec || 0, instrument: record.instrument || "",
    basis: c ? `${cpLabel(c)} · ${cpSource(c)}` : best.instrument || "",
    trigger_time: record.trigger_time, redshift: record.redshift || null, circles, cps,
  };
}

function customTarget(ra, dec, name) {
  return { kind: "custom", id: "", name: name || `${fmtRA(ra)} ${fmtDec(dec)}`, ra, dec, radius: 0, circles: [], cps: [], basis: "" };
}

/* ---------------- Aladin ---------------- */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src; script.charset = "utf-8"; script.onload = resolve; script.onerror = reject;
    document.head.appendChild(script);
  });
}

/* start: {ra, dec, radius} of the first target, so that no other field is downloaded first. */
async function startAladin(script, start) {
  await script;
  await A.init;
  const node = document.getElementById("fd-aladin");
  node.innerHTML = "";
  const survey = S.survey || (start ? guessSurvey(start) : DEFAULT_SURVEYS[0]);
  const first = baseLayerId(SURVEY_BY_ID.get(survey));
  if (S.look !== "negative") S.baseKey = `${first}|colour`;
  const aladin = A.aladin("#fd-aladin", {
    survey: hipsAddress(first), ...(start ? { target: `${start.ra} ${start.dec}` } : {}), fov: 0.3, cooFrame: "ICRSd", showReticle: false, showLayersControl: false,
    showGotoControl: false, showFrame: true, showCooGridControl: false, showSimbadPointerControl: true,
    showFullscreenControl: true, showProjectionControl: false, showZoomControl: true, showContextMenu: true,
  });
  S.aladin = aladin;
  S.layers.circles = A.graphicOverlay({ lineWidth: 2 });
  S.layers.fields = A.graphicOverlay({ lineWidth: 2 });
  aladin.addOverlay(S.layers.circles);
  aladin.addOverlay(S.layers.fields);
  S.layers.labels = makeLabelLayer();
  S.layers.target = A.catalog({ name: "Target", shape: drawTargetTicks, color: ink().target, onClick: "showPopup" });
  S.layers.cps = A.catalog({ name: "Counterparts from Circulars", shape: "circle", sourceSize: 18, color: ink().cp, onClick: "showPopup" });
  S.layers.flash = A.catalog({ name: "Selected", shape: drawFlash, color: "#fff" });
  for (const layer of [S.layers.labels, S.layers.target, S.layers.cps, S.layers.flash]) aladin.addCatalog(layer);
  for (const type of ["pointerdown", "wheel", "touchstart"]) node.addEventListener(type, () => { S.touched = true; S.userView = true; }, { passive: true });
  aladin.on("click", (e) => {
    if (!S.moving || !e || e.isDragging || !S.target) return;
    const [x, y] = skyToTangent(S.target.ra, S.target.dec, e.ra, e.dec);
    S.dx = Math.round(x * 3600); S.dy = Math.round(y * 3600);
    drawFields(); rememberState();
  });
  let readoutTimer = null;
  let lastFov = 0;
  const changed = () => {
    clearTimeout(readoutTimer);
    readoutTimer = setTimeout(() => {
      updateReadout(); rememberState();
      const fov = aladin.getFov()[0];
      if (Math.abs(fov - lastFov) > lastFov * 0.15) { lastFov = fov; drawFields(); }
    }, 200);
  };
  aladin.on("positionChanged", changed);
  aladin.on("zoomChanged", changed);
}

function makeLabelLayer() {
  return A.catalog({ name: "Field labels", shape: drawNothing, displayLabel: true, labelColumn: "label", labelColor: ink().label, labelFont: "600 12px Inter, system-ui, sans-serif", color: ink().label });
}

function drawNothing(source, ctx) { return source && ctx ? undefined : undefined; }

function drawTargetTicks(source, ctx) {
  const x = source.x, y = source.y, a = 7, b = 19;
  ctx.save();
  ctx.lineCap = "round";
  for (const [w, color] of [[4.5, ink().halo], [2, ink().target]]) {
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x - b, y); ctx.lineTo(x - a, y); ctx.moveTo(x + a, y); ctx.lineTo(x + b, y);
    ctx.moveTo(x, y - b); ctx.lineTo(x, y - a); ctx.moveTo(x, y + a); ctx.lineTo(x, y + b);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlash(source, ctx) {
  ctx.save();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.arc(source.x, source.y, 14, 0, 2 * Math.PI); ctx.stroke();
  ctx.restore();
}

/* A survey applies its own starting field of view once it loads: re-apply ours until the user zooms. */
function holdFov(value) {
  S.touched = false;
  for (const delay of [0, 150, 400, 1000, 2500]) {
    setTimeout(() => { if (!S.touched && S.aladin && Math.abs(S.aladin.getFov()[0] - value) > value * 0.02) S.aladin.setFoV(value); }, delay);
  }
}

/* Width over height of the map: a field of view is set by its width, so a square must fit the height too. */
function viewAspect() {
  try { const [w, h] = S.aladin.getSize(); return w > h && h > 0 ? w / h : 1; } catch { return 1; }
}

function defaultFov() {
  const t = S.target;
  const errDiam = (t.radius || 0) * 2 / 60;
  if (errDiam > 60) return Math.min(180, errDiam / 60 * 1.3);
  const plan = S.mosaic ? mosaicPlan() : null;
  const mosaic = plan ? ((plan.n - 1) * 0.9 * fieldSize(plan.field) + fieldSize(plan.field)) * 1.15 : 0;
  return Math.min(180 * 60, Math.max(16, errDiam * 1.35, mosaic) * viewAspect()) / 60;
}

/* ---------------- drawing ---------------- */
function drawCircles() {
  const t = S.target, L = S.layers;
  L.circles.removeAll(); L.target.removeAll(); L.cps.removeAll();
  for (const c of [...t.circles].sort((a, b) => (a.best ? 1 : 0) - (b.best ? 1 : 0))) {
    L.circles.add(A.circle(c.ra, c.dec, c.r / 3600, { color: ink().error, lineWidth: 2.5 }));
  }
  for (const c of t.cps) {
    if (c.r >= 2) L.circles.add(A.circle(c.ra, c.dec, c.r / 3600, { color: ink().cp, lineWidth: 2 }));
    L.cps.addSources([A.source(c.ra, c.dec, { name: `${({ optical: "Optical counterpart", xray: "X-ray position", radio: "Radio counterpart" })[c.kind] || "Counterpart"}`, circular: `GCN ${c.circular}`, radius: fmtRadius(c.r) })]);
  }
  L.target.addSources([A.source(t.ra, t.dec, { name: t.name, ra: fmtRA(t.ra), dec: fmtDec(t.dec) })]);
}

function drawFields() {
  if (!S.aladin || !S.target) return;
  const L = S.layers, p = pointing(), viewFov = S.aladin.getFov()[0];
  L.fields.removeAll(); L.labels.removeAll();
  const plan = S.mosaic ? mosaicPlan() : null;
  for (const f of FIELDS) {
    if (!S.on.has(f.key)) continue;
    const side = fieldSize(f);
    if (plan && plan.field === f) {
      const step = 0.9 * side, n = plan.n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const cx = (i - (n - 1) / 2) * step, cy = (j - (n - 1) / 2) * step;
        L.fields.add(A.polygon(fieldCorners(p, side, S.pa, cx, cy), { color: fcol(f), lineWidth: 1.4 }));
      }
    } else {
      L.fields.add(A.polygon(fieldCorners(p, side, S.pa), { color: fcol(f), lineWidth: 2 }));
    }
    // Label just inside the north-east (top-left) corner, when the field is big enough on screen to carry one.
    const span = plan && plan.field === f ? ((plan.n - 1) * 0.9 * side + side) : side;
    if (span / 60 < viewFov * 0.09) continue;
    const [x, y] = rotatePA(span / 2 - span * 0.025, span / 2 - span * 0.03, S.pa);
    const [lra, ldec] = tangentToSky(p.ra, p.dec, x / 60, y / 60);
    L.labels.addSources([A.source(lra, ldec, { label: f.short })]);
  }
  if (S.mosaic && !plan) S.mosaic = false;
  renderFieldList();
  renderLegend();
  updateOffsetText();
}

function circleLegend() {
  const t = S.target, items = [], best = t.circles.find((c) => c.best);
  if (best) items.push({ label: `Error circle ${fmtRadius(best.r)}${t.basis ? ` · ${t.basis}` : ""}`, color: ink().error });
  return items;
}

function renderLegend() {
  const t = S.target, items = [];
  items.push(`<span><i class="fd-tick"></i>Target</span>`);
  for (const item of circleLegend()) items.push(`<span><i style="background:${item.color}"></i>${esc(item.label)}</span>`);
  for (const f of FIELDS) if (S.on.has(f.key)) items.push(`<span><i class="sq" style="border-color:${fcol(f)}"></i>${esc(f.short)} ${esc(fmtSide(fieldSize(f)))}</span>`);
  for (const spec of CATS) if (S.cats.has(spec.key)) items.push(`<span><i style="background:${spec.color}"></i>${esc(spec.name)}</span>`);
  document.getElementById("fd-legend").innerHTML = items.join("");
}

/* ---------------- panel: fields ---------------- */
function renderFieldList() {
  const list = document.getElementById("fd-fields");
  if (!list.dataset.ready) {
    list.innerHTML = FIELDS.map((f) => `
      <li>
        <label class="fd-field"><input type="checkbox" data-field="${f.key}"><i class="sq" style="border-color:${f.color}"></i>
          <span class="fd-field-name">${esc(f.name)}<small>${esc(f.tel)}</small></span></label>
        <span class="fd-size">${esc(fmtSide(f.size))}</span>
      </li>`).join("");
    list.addEventListener("change", (event) => {
      const box = event.target.closest("[data-field]");
      if (box) { if (box.checked) S.on.add(box.dataset.field); else S.on.delete(box.dataset.field); drawFields(); renderZoom(); rememberState(); }
    });
    list.dataset.ready = "1";
  }
  for (const box of list.querySelectorAll("[data-field]")) {
    box.checked = S.on.has(box.dataset.field);
    box.nextElementSibling.style.borderColor = fcol(FIELDS.find((f) => f.key === box.dataset.field));
  }
  const plan = mosaicPlan(), wrap = document.getElementById("fd-mosaic-wrap");
  wrap.hidden = !plan;
  if (plan) {
    document.getElementById("fd-mosaic-label").textContent = `${plan.n}×${plan.n} ${plan.field.short} mosaic over the error circle`;
    document.getElementById("fd-mosaic").checked = S.mosaic;
  }
}

function renderZoom() {
  const seg = document.getElementById("fd-zoom"), t = S.target;
  const options = FIELDS.filter((f) => S.on.has(f.key)).sort((a, b) => fieldSize(a) - fieldSize(b))
    .map((f) => ({ key: f.key, label: f.short, fov: fieldSize(f) * 1.3 / 60 }));
  if (t && t.radius >= 3) options.push({ key: "error", label: "Error circle", fov: Math.min(180, t.radius * 2 * 1.35 / 3600) });
  seg.hidden = !options.length;
  seg.innerHTML = options.map((o) => `<button type="button" data-fov="${o.fov}" title="Zoom to the ${esc(o.label)}${o.key === "error" ? "" : " field"}">${esc(o.label)}</button>`).join("");
}

function updateOffsetText() {
  const node = document.getElementById("fd-offset");
  if (!S.target) { node.textContent = ""; return; }
  const p = pointing();
  const off = S.dx || S.dy ? `Pointing moved ${Math.abs(S.dx)}″ ${S.dx >= 0 ? "E" : "W"}, ${Math.abs(S.dy)}″ ${S.dy >= 0 ? "N" : "S"} of the target: ` : "Pointing on the target: ";
  node.innerHTML = `${esc(off)}<span class="mono">${fmtRA(p.ra)} ${fmtDec(p.dec)}</span>${S.pa ? ` · PA ${S.pa}°` : ""}`;
}

function updateReadout() {
  if (!S.aladin) return;
  const [ra, dec] = S.aladin.getRaDec(), fov = S.aladin.getFov()[0];
  document.getElementById("fd-readout").textContent = `View ${fmtRA(ra)} ${fmtDec(dec)} · ${fmtArcmin(fov * 60)} wide`;
}

/* ---------------- panel: image ---------------- */
function fillSurveySelects() {
  const groups = [...new Set(SURVEYS.map((s) => s.group))];
  const options = (blank) => (blank ? `<option value="">Nothing</option>` : "") + groups.map((g) => `<optgroup label="${esc(g)}">${SURVEYS.filter((s) => s.group === g)
    .map((s) => `<option value="${esc(s.id)}"${S.coverage && !S.coverage.has(s.id) ? " data-nocover" : ""}>${esc(s.label)}${S.coverage && !S.coverage.has(s.id) ? " · no coverage here" : ""}</option>`).join("")}</optgroup>`).join("");
  const survey = document.getElementById("fd-survey"), blend = document.getElementById("fd-blend");
  survey.innerHTML = options(false);
  blend.innerHTML = options(true);
  survey.value = S.survey;
  blend.value = S.blend;
  const n = S.coverage ? SURVEYS.filter((s) => S.coverage.has(s.id)).length : null;
  document.getElementById("fd-cover-hint").textContent = n === null ? "" : `${n} of ${SURVEYS.length} surveys cover this position`;
}

async function checkCoverage(ra, dec) {
  const ids = [...new Set(SURVEYS.map((s) => s.id).concat(STAMPS.map((s) => s.id)))];
  try {
    const url = `https://alasky.cds.unistra.fr/MocServer/query?RA=${ra.toFixed(5)}&DEC=${dec.toFixed(5)}&SR=0.002&intersect=overlaps&fmt=json&get=id&ID=${encodeURIComponent(ids.join(","))}`;
    return new Set(JSON.parse(await fetchText(url, 10000)));
  } catch { return null; }
}

/* The default before the coverage check answers: Pan-STARRS1 covers everything north of −30°. */
function guessSurvey({ dec, radius }) {
  if (radius > 3600) return "CDS/P/Mellinger/color";
  return dec > -29.5 ? DEFAULT_SURVEYS[0] : DEFAULT_SURVEYS[1];
}

function pickDefaultSurvey() {
  if (S.target.radius > 3600) return "CDS/P/Mellinger/color";
  if (!S.coverage) return S.target.dec > -29.5 ? DEFAULT_SURVEYS[0] : "CDS/P/DSS2/color";
  return DEFAULT_SURVEYS.find((id) => S.coverage.has(id)) || "CDS/P/DSS2/color";
}

/* The image layer for a survey: its single band when the negative look is on. Legacy's r images
   stop short of the northern sky its colour images cover, so Pan-STARRS1 r stands in there. */
function baseLayerId(s) {
  if (S.look !== "negative" || s.mono || !s.neg) return s.id;
  const missing = S.coverage && SURVEY_BY_ID.has(s.neg) && !S.coverage.has(s.neg), ps1 = "CDS/P/PanSTARRS/DR1/r";
  return missing && S.coverage.has(ps1) ? ps1 : s.neg;
}

function applySurvey(keepFov = true) {
  if (!S.aladin) return;
  const s = SURVEY_BY_ID.get(S.survey) || SURVEY_BY_ID.get("CDS/P/DSS2/color");
  const negative = S.look === "negative";
  const id = baseLayerId(s), key = `${id}|${S.look}`;
  const fov = S.aladin.getFov()[0];
  if (key !== S.baseKey) {          // the same survey again: keep its layer and the tiles it has
    try { S.aladin.setBaseImageLayer(hipsAddress(id)); } catch { S.aladin.setImageSurvey(id); }
    S.baseKey = key;
  }
  S.negativeLayer = negative ? id : "";
  if (negative) for (const delay of [250, 900, 2200]) setTimeout(() => styleNegative(id), delay);
  document.getElementById("fd-map-title").textContent = negative && id !== s.id ? `${(SURVEY_BY_ID.get(id) || s).label.split(" · ")[0]} · ${id.split("/").pop()} band, negative` : negative ? `${s.label}, negative` : s.label;
  document.getElementById("fd-contrast-row").hidden = !negative;
  // Overlays switch to darker inks on the white negative.
  const L = S.layers;
  if (L.labels) { try { S.aladin.removeLayer(L.labels); } catch { /* gone */ } L.labels = makeLabelLayer(); S.aladin.addCatalog(L.labels); }
  if (S.target) { drawCircles(); drawFields(); }
  if (keepFov) holdFov(fov);
  applyBlend();
}

/* Negative: FITS tiles, reversed grey scale, cuts set from the survey's own defaults. */
function styleNegative(id) {
  const layer = S.aladin && S.aladin.getBaseImageLayer();
  if (!layer || layer.id !== hipsAddress(id) || S.look !== "negative") return;
  try {
    const formats = layer.getAvailableFormats ? layer.getAvailableFormats() : [];
    if (formats.includes("fits") && layer.imgFormat !== "fits") layer.setImageFormat("fits");
    const linear = id.includes("/PanSTARRS/");       // its sky noise swamps the asinh stretch used for the others
    layer.setColormap("grayscale", { stretch: linear ? "linear" : "asinh", reversed: true });
    const lo = layer.defaultFitsMinCut, hi = layer.defaultFitsMaxCut;
    if (isFinite(lo) && isFinite(hi) && hi > lo) {
      const d = hi - lo;
      if (linear) layer.setCuts(lo, lo + Math.max(0.05, (63 - S.depth) / 33) * d);
      else layer.setCuts(lo + 0.02 * d, lo + Math.max(0.03, (63 - S.depth) / 100) * d);
    }
  } catch { /* colour-only survey */ }
}

function applyBlend() {
  if (!S.aladin) return;
  try { S.aladin.removeImageLayer("blend"); } catch { /* none yet */ }
  document.getElementById("fd-blend-row").hidden = !S.blend;
  if (!S.blend) return;
  try {
    const layer = S.aladin.setOverlayImageLayer(hipsAddress(S.blend), "blend");
    const set = (l) => { try { l.setOpacity(S.mix / 100); } catch { /* not ready */ } };
    if (layer && layer.setOpacity) set(layer);
    setTimeout(() => { const l = S.aladin.getOverlayImageLayer("blend"); if (l) set(l); }, 300);
  } catch { /* blending unavailable */ }
}

/* ---------------- catalogues ---------------- */
function renderCatList() {
  const list = document.getElementById("fd-cats");
  if (!list.dataset.ready) {
    list.innerHTML = CATS.map((c) => `
      <li><label class="fd-cat"><input type="checkbox" data-cat="${c.key}"><i style="background:${c.color}"></i>
        <span class="fd-cat-name">${esc(c.name)}<small>${esc(c.note)}</small></span></label><span class="fd-cat-state" id="fd-cat-${c.key}"></span></li>`).join("");
    list.addEventListener("change", (event) => {
      const box = event.target.closest("[data-cat]");
      if (!box) return;
      const spec = CATS.find((c) => c.key === box.dataset.cat);
      if (box.checked) { S.cats.add(spec.key); loadCatalog(spec); } else { S.cats.delete(spec.key); dropCatalog(spec.key); renderNear(); }
      renderLegend(); rememberState();
    });
    list.dataset.ready = "1";
  }
  for (const box of list.querySelectorAll("[data-cat]")) box.checked = S.cats.has(box.dataset.cat);
}

function setCatState(key, html, cls = "") {
  const node = document.getElementById(`fd-cat-${key}`);
  if (node) { node.innerHTML = html; node.className = `fd-cat-state ${cls}`; }
}

function dropCatalog(key) {
  const entry = S.catLayers.get(key);
  if (entry) for (const layer of entry.layers) { try { S.aladin.removeLayer(layer); } catch { /* gone */ } }
  S.catLayers.delete(key);
  setCatState(key, "");
}

/* ---------------- catalogue servers ----------------
   The main CDS servers refuse some networks (and Aladin's own loaders only use them), so race CDS
   against its mirrors once per visit and send every query to the first one that answers. */
const SERVERS = {
  vizier: { hosts: ["https://vizier.cds.unistra.fr", "https://vizier.idia.ac.za", "https://vizier.cfa.harvard.edu"],
    probe: (h) => `${h}/viz-bin/votable?-source=I/355/gaiadr3&-c=${encodeURIComponent("0 0")}&-c.rm=1&-out.max=1&-out=Source`,
    // A mirror without its own copy of a table passes the query on to CDS and reports an error when that fails.
    ok: (text) => /<VOTABLE/i.test(text) && !/<html/i.test(text.slice(0, 300)) && !/QUERY_STATUS"\s+value="ERROR"/.test(text) },
  simbad: { hosts: ["https://simbad.cds.unistra.fr", "https://simbad.cfa.harvard.edu"],
    probe: (h) => `${h}/simbad/sim-tap/sync?request=doQuery&lang=adql&format=json&query=${encodeURIComponent("SELECT TOP 1 main_id FROM basic")}`,
    ok: (text) => /"metadata"/.test(text) },
};
const serverChoice = {};

function fetchText(url, ms) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); }).finally(() => clearTimeout(timer));
}

function pickServer(kind) {
  if (!serverChoice[kind]) {
    const def = SERVERS[kind];
    serverChoice[kind] = Promise.any(def.hosts.map((h) => fetchText(def.probe(h), 20000).then((t) => { if (!def.ok(t)) throw new Error("bad reply"); return h; })))
      .then((host) => { S.hosts[kind] = host; renderLinks(); return host; })
      .catch(() => { serverChoice[kind] = null; throw new Error(`no ${kind} server answered`); });
  }
  return serverChoice[kind];
}

/* Try the chosen server first, then the others. */
async function queryServers(kind, makeUrl, check, ms = 45000) {
  let first = null;
  try { first = await pickServer(kind); } catch { /* try them all below */ }
  const hosts = [first, ...SERVERS[kind].hosts.filter((h) => h !== first)].filter(Boolean);
  let lastError = null;
  for (const host of hosts) {
    try {
      const text = await fetchText(makeUrl(host), ms);
      if (!check(text)) throw new Error("bad reply");
      if (host !== S.hosts[kind]) { S.hosts[kind] = host; serverChoice[kind] = Promise.resolve(host); renderLinks(); }
      return text;
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error("no server");
}

const vizierHost = () => S.hosts.vizier || SERVERS.vizier.hosts[0];
const simbadHost = () => S.hosts.simbad || SERVERS.simbad.hosts[0];

/* Rows of the first table in a VOTable (TABLEDATA), as objects keyed by column name. */
function parseVOTable(text) {
  const doc = new DOMParser().parseFromString(text, "text/xml");
  const table = doc.getElementsByTagName("TABLE")[0];
  if (!table) return [];
  const names = [...table.getElementsByTagName("FIELD")].map((f) => f.getAttribute("name"));
  return [...table.getElementsByTagName("TR")].map((tr) => {
    const row = {};
    [...tr.getElementsByTagName("TD")].forEach((td, i) => { row[names[i]] = td.textContent.trim(); });
    return row;
  });
}

/* cdsOnly: the table is on the main CDS server only. The mirrors answer such a query
   with an empty table instead of an error, so they are not asked. */
async function fetchVizier(table, ra, dec, radiusArcmin, cdsOnly = false) {
  const params = `-source=${encodeURIComponent(table)}&-c=${encodeURIComponent(`${ra.toFixed(6)} ${dec >= 0 ? "+" : ""}${dec.toFixed(6)}`)}` +
    `&-c.rm=${radiusArcmin.toFixed(3)}&-out.max=5000&-out.add=_RAJ2000,_DEJ2000&-sort=_r&-oc.form=dec`;
  const url = (h) => `${h}/viz-bin/votable?${params}`;
  let text;
  if (cdsOnly) {
    text = await fetchText(url(SERVERS.vizier.hosts[0]), 45000);
    if (!SERVERS.vizier.ok(text)) throw new Error("CDS did not answer");
  } else text = await queryServers("vizier", url, SERVERS.vizier.ok);
  return parseVOTable(text).map((row) => {
    const sra = num(row._RAJ2000), sdec = num(row._DEJ2000);
    delete row._RAJ2000; delete row._DEJ2000; delete row._r;
    return sra === null || sdec === null ? null : { ra: sra, dec: sdec, data: row };
  }).filter(Boolean);
}

/* SkyMapper's own TAP service: quicker than VizieR and open to other sites. */
async function fetchSkyMapper(ra, dec, radiusArcmin) {
  const q = `SELECT TOP 5000 object_id, raj2000, dej2000, g_psf, r_psf, i_psf, z_psf, class_star, flags FROM dr4.master
    WHERE 1 = CONTAINS(POINT('ICRS', raj2000, dej2000), CIRCLE('ICRS', ${ra}, ${dec}, ${radiusArcmin / 60}))`;
  const text = await fetchText(`https://api.skymapper.nci.org.au/public/tap/sync?request=doQuery&lang=ADQL&query=${encodeURIComponent(q)}`, 45000);
  if (!SERVERS.vizier.ok(text)) throw new Error("SkyMapper error");
  return parseVOTable(text).map((row) => {
    const sra = num(row.raj2000), sdec = num(row.dej2000);
    delete row.raj2000; delete row.dej2000;
    return sra === null || sdec === null ? null : { ra: sra, dec: sdec, data: row };
  }).filter(Boolean);
}

async function fetchSimbad(ra, dec, radiusArcmin) {
  const q = `SELECT TOP 3000 b.main_id, b.ra, b.dec, b.otype AS main_type, b.rvz_redshift, f.V, f.R, f.G,
    DISTANCE(POINT('ICRS', b.ra, b.dec), POINT('ICRS', ${ra}, ${dec})) AS dist
    FROM basic AS b LEFT JOIN allfluxes AS f ON f.oidref = b.oid
    WHERE CONTAINS(POINT('ICRS', b.ra, b.dec), CIRCLE('ICRS', ${ra}, ${dec}, ${radiusArcmin / 60})) = 1 ORDER BY dist`;
  const text = await queryServers("simbad", (h) => `${h}/simbad/sim-tap/sync?request=doQuery&lang=adql&format=json&query=${encodeURIComponent(q)}`, SERVERS.simbad.ok);
  const json = JSON.parse(text), names = json.metadata.map((m) => m.name);
  return json.data.map((values) => {
    const row = {};
    names.forEach((n, i) => { if (n !== "dist" && values[i] !== null) row[n] = values[i]; });
    const sra = num(row.ra), sdec = num(row.dec);
    delete row.ra; delete row.dec;
    return sra === null || sdec === null ? null : { ra: sra, dec: sdec, data: row };
  }).filter(Boolean);
}

/* DR10/DR11 sources: the observer fetches them for each well-localised trigger (data/lscat/<id>.json),
   because the Legacy Survey viewer does not let other sites read its catalogues. */
const lsFiles = new Map();
function lsFile(id) {
  if (!lsFiles.has(id)) {
    lsFiles.set(id, fetch(`data/lscat/${encodeURIComponent(id)}.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return lsFiles.get(id);
}

function lsRows(file, layer) {
  const cols = file.columns, at = (name) => cols.indexOf(name);
  const [iRa, iDec, iType, iG, iR, iI, iZ, iBrick, iObj] = ["ra", "dec", "type", "g", "r", "i", "z", "brick", "objid"].map(at);
  return (file.layers[layer] || []).map((row) => {
    const data = { id: `${row[iBrick]}-${row[iObj]}`, type: row[iType] };
    for (const [band, i] of [["g", iG], ["r", iR], ["i", iI], ["z", iZ]]) if (row[i] !== null && row[i] !== undefined) data[`${band}mag`] = row[i];
    return { ra: row[iRa], dec: row[iDec], data };
  });
}

function lsViewerLink(spec, ra, dec) {
  return `https://www.legacysurvey.org/viewer?ra=${ra.toFixed(5)}&dec=${dec.toFixed(5)}&layer=${spec.layer}&zoom=15&sources-${spec.lsfile}`;
}

function loadLsFile(spec) {
  const t = S.target, link = lsViewerLink(spec, t.ra, t.dec);
  const entry = { layers: [], spec, done: false, count: 0, failed: 0, radius: 8, ra: t.ra, dec: t.dec };
  S.catLayers.set(spec.key, entry);
  const end = (html, cls = "") => { entry.done = true; setCatState(spec.key, html, cls); renderNear(); };
  if (t.kind !== "trigger") { end(`<span title="Sources are fetched only for triggers; for any position, DR8 photo-z queries VizieR">Triggers only</span> · <a href="${esc(link)}" target="_blank" rel="noopener">open viewer ↗</a>`, "muted"); return; }
  setCatState(spec.key, `<span class="spin" aria-hidden="true"></span>Loading`, "muted");
  lsFile(t.id).then((file) => {
    if (S.catLayers.get(spec.key) !== entry) return;
    if (!file || !file.layers[spec.lsfile]) {
      const why = (t.radius || 0) > 600 ? "Error circle too wide for a source list" : "Not fetched yet for this trigger";
      end(`<span title="${esc(why)}">Not available</span> · <a href="${esc(link)}" target="_blank" rel="noopener">open viewer ↗</a>`, "muted");
      return;
    }
    if (!file.layers[spec.lsfile].length) { end(`<span title="The survey has no sources within ${file.radius_arcmin}′ of the target">Not covered here</span>`, "muted"); return; }
    const layer = A.catalog({ name: spec.name, color: spec.color, sourceSize: spec.size, shape: spec.shape, onClick: "showPopup" });
    S.aladin.addCatalog(layer);
    // The deep DR10/DR11 lists bury the image, so markers stop at the chosen r magnitude.
    const all = lsRows(file, spec.lsfile);
    const magOf = (d) => d.rmag ?? Math.min(d.gmag ?? 99, d.imag ?? 99, d.zmag ?? 99);
    const shown = S.lsMag >= 99 ? all : all.filter((r) => magOf(r.data) <= S.lsMag);
    layer.addSources(shown.map((r) => A.source(r.ra, r.dec, r.data)));
    entry.layers.push(layer);
    entry.count = shown.length;
    entry.radius = file.radius_arcmin;
    const n = (v) => v.toLocaleString("en-GB");
    end(`<a href="${esc(link)}" target="_blank" rel="noopener" title="Within ${file.radius_arcmin}′ of the target, fetched ${esc(file.fetched.slice(0, 10))}">${S.lsMag >= 99 ? n(all.length) : `${n(shown.length)} of ${n(all.length)}`} in ${file.radius_arcmin}′</a>`);
  });
}

function vizierLink(spec, ra, dec, radiusArcmin) {
  if (spec.simbad) return `${simbadHost()}/simbad/sim-coo?Coord=${ra.toFixed(5)}+${dec >= 0 ? "%2B" : ""}${dec.toFixed(5)}&Radius=${radiusArcmin.toFixed(2)}&Radius.unit=arcmin`;
  if (spec.ned) return `https://ned.ipac.caltech.edu/conesearch?search_type=Near%20Position%20Search&in_csys=Equatorial&in_equinox=J2000&ra=${ra.toFixed(5)}&dec=${dec.toFixed(5)}&radius=${radiusArcmin.toFixed(2)}`;
  return `${spec.cdsOnly ? SERVERS.vizier.hosts[0] : vizierHost()}/viz-bin/VizieR-4?-source=${encodeURIComponent(spec.viz.join(" "))}&-c=${ra.toFixed(5)}%20${dec >= 0 ? "%2B" : ""}${dec.toFixed(5)}&-c.rm=${radiusArcmin.toFixed(2)}`;
}

function loadCatalog(spec) {
  if (!S.aladin || !S.target) return;
  dropCatalog(spec.key);
  if (spec.lsfile) { loadLsFile(spec); return; }
  const [ra, dec] = S.aladin.getRaDec();
  if ((spec.decMin !== undefined && dec < spec.decMin) || (spec.decMax !== undefined && dec > spec.decMax)) {
    setCatState(spec.key, "Not covered here", "muted");
    S.catLayers.set(spec.key, { layers: [], spec, done: true, count: 0 });
    renderNear();
    return;
  }
  const radius = Math.min(spec.maxR, Math.max(1, S.aladin.getFov()[0] * 60 * 0.75));
  const target = `${ra.toFixed(6)} ${dec.toFixed(6)}`;
  const entry = { layers: [], spec, done: false, count: 0, failed: 0, radius, ra, dec };
  S.catLayers.set(spec.key, entry);
  setCatState(spec.key, `<span class="spin" aria-hidden="true"></span>Loading`, "muted");
  const tables = spec.simbad || spec.ned ? [null] : spec.viz;
  entry.tables = tables.length;
  let pending = tables.length;
  const opts = { name: spec.name, color: spec.color, sourceSize: spec.size, shape: spec.shape, onClick: "showPopup" };
  const finish = () => {
    if (S.catLayers.get(spec.key) !== entry) return;
    pending -= 1;
    if (pending > 0) return;
    entry.done = true;
    entry.count = entry.layers.reduce((sum, layer) => sum + ((layer.getSources && layer.getSources().length) || 0), 0);
    const link = vizierLink(spec, ra, dec, radius);
    if (entry.failed === tables.length) setCatState(spec.key, `<span title="${esc(spec.ned ? "NED answers only its own web pages" : "Only the main CDS server holds this table, and it did not answer")}">Not reachable from this page</span> · <a href="${esc(link)}" target="_blank" rel="noopener">open ↗</a>`, "bad");
    else setCatState(spec.key, `<a href="${esc(link)}" target="_blank" rel="noopener" title="Within ${radius.toFixed(1)}′ of the view centre">${entry.count.toLocaleString("en-GB")}${entry.count >= 9999 ? "+" : ""} in ${radius < 10 ? radius.toFixed(1) : radius.toFixed(0)}′</a>`);
    renderNear();
  };
  const fail = () => { entry.failed += 1; finish(); };
  for (const table of tables) {
    if (spec.ned) {
      // NED answers only its own pages, so this works only where Aladin's NED route is reachable.
      let layer;
      try { layer = A.catalogFromNED(target, radius / 60, { ...opts }, finish, fail); } catch { fail(); continue; }
      if (layer) { entry.layers.push(layer); S.aladin.addCatalog(layer); }
      continue;
    }
    const query = spec.simbad ? fetchSimbad(ra, dec, radius)
      : spec.skymapper ? fetchSkyMapper(ra, dec, radius).catch(() => fetchVizier(table, ra, dec, radius))
      : fetchVizier(table, ra, dec, radius, spec.cdsOnly);
    query.then((rows) => {
      if (S.catLayers.get(spec.key) !== entry) return;
      const layer = A.catalog({ ...opts });
      S.aladin.addCatalog(layer);
      layer.addSources(rows.map((r) => A.source(r.ra, r.dec, r.data)));
      entry.layers.push(layer);
      finish();
    }).catch(fail);
  }
}

function reloadCatalogs() {
  for (const spec of CATS) if (S.cats.has(spec.key)) loadCatalog(spec);
  renderNear();
}

/* Pick a column by preferred names, then by pattern. */
function pickKey(data, names, pattern) {
  const keys = Object.keys(data || {});
  for (const name of names || []) {
    const key = keys.find((k) => k === name) || keys.find((k) => k.toLowerCase() === name.toLowerCase());
    if (key && data[key] !== "" && data[key] !== null && data[key] !== undefined) return key;
  }
  if (pattern) return keys.find((k) => pattern.test(k) && data[k] !== "" && data[k] !== null && data[k] !== undefined && !/^e_|_err|err$/i.test(k)) || null;
  return null;
}

function num(v) { const n = Number(v); return v === "" || v === null || v === undefined || !isFinite(n) ? null : n; }

function describeSource(spec, s) {
  const d = s.data || {};
  const magKey = pickKey(d, spec.mag, /^[a-zA-Z]{1,3}mag$|^[a-zA-Z]{1,2}PSF$/);
  const zKey = pickKey(d, spec.z, /^(z|zph|zphot|z_phot|zsp|zspec|redshift|photo_z)$/i);
  const typeKey = pickKey(d, spec.type, /^(type|class|cl|otype|main_type)$/i);
  const idKey = pickKey(d, spec.id, /name|^id$|objid|source/i);
  const distKey = spec.dist ? pickKey(d, spec.dist) : null;
  const mag = magKey ? num(d[magKey]) : null, z = zKey ? num(d[zKey]) : null;
  return {
    id: idKey ? String(d[idKey]) : "", mag, magLabel: magKey ? magKey.replace(/mag$/i, "").replace(/PSF$/, "") || magKey : "",
    z: z !== null && z > -0.01 && z < 15 ? z : null, zKey: zKey || "", type: typeKey ? String(d[typeKey]).trim() : "",
    dist: distKey ? num(d[distKey]) : null,
  };
}

function nearRadiusArcsec() {
  const r = S.target.radius || 0;
  return Math.min(300, Math.max(30, r * 1.5));
}

function collectSources() {
  const t = S.target, rows = [];
  for (const [key, entry] of S.catLayers) {
    if (!entry.done) continue;
    for (const layer of entry.layers) {
      for (const s of (layer.getSources && layer.getSources()) || []) {
        const sep = angularDistance(t.ra, t.dec, s.ra, s.dec) * 3600;
        rows.push({ key, spec: entry.spec, ra: s.ra, dec: s.dec, sep, info: describeSource(entry.spec, s) });
      }
    }
  }
  return rows.sort((a, b) => a.sep - b.sep);
}

function renderNear() {
  const table = document.getElementById("fd-near"), hint = document.getElementById("fd-near-hint");
  if (!S.target) return;
  const all = collectSources(), limit = nearRadiusArcsec();
  const loading = [...S.catLayers.values()].some((e) => !e.done);
  let rows = all.filter((r) => r.sep <= limit);
  if (rows.length < 8) rows = all.slice(0, 12);
  rows = rows.slice(0, 80);
  if (!S.catLayers.size) { hint.textContent = "Turn on a catalogue to list sources"; table.innerHTML = ""; renderAlerts([]); return; }
  const entries = [...S.catLayers.values()];
  const failed = entries.length && entries.every((e) => e.done && e.failed && e.failed >= e.tables);
  hint.textContent = loading ? "Loading catalogues…" : failed ? "The catalogue services could not be reached from this browser; use the links in the Catalogues panel" : all.length ? `${rows.length} closest of ${all.length.toLocaleString("en-GB")} loaded · within ${fmtRadius(limit)} where there are enough` : "No sources returned";
  table.innerHTML = rows.length ? `<thead><tr><th>Catalogue</th><th>Separation</th><th>Name or ID</th><th>Magnitude</th><th>Redshift</th><th>Type</th><th></th></tr></thead><tbody>${rows.map((r, i) => `
    <tr data-i="${i}" tabindex="0" title="Show on the map">
      <td><i class="dot" style="background:${r.spec.color}"></i>${esc(r.spec.name)}</td>
      <td class="num">${r.sep < 100 ? r.sep.toFixed(1) : (r.sep / 60).toFixed(2) + "′"}${r.sep < 100 ? "″" : ""}${t_inCircle(r) ? ` <span class="in" title="Inside the error circle">in</span>` : ""}</td>
      <td class="mono small">${esc(r.info.id.slice(0, 28))}</td>
      <td class="num">${r.info.mag !== null ? `${r.info.mag.toFixed(2)} <small>${esc(r.info.magLabel)}</small>` : "—"}</td>
      <td class="num">${r.info.z !== null ? `${r.info.z < 0.1 ? r.info.z.toFixed(4) : r.info.z.toFixed(3)}${/ph|photo/i.test(r.info.zKey) ? " <small>phot</small>" : ""}` : "—"}${r.info.dist ? ` <small>${r.info.dist.toFixed(0)} Mpc</small>` : ""}</td>
      <td class="small">${esc(r.info.type.slice(0, 22)) || "—"}</td>
      <td><button class="btn small" type="button" data-copy="${esc(`${fmtRA(r.ra)} ${fmtDec(r.dec)}`)}" title="Copy coordinates">Copy</button></td>
    </tr>`).join("")}</tbody>` : "";
  table._rows = rows;
  renderAlerts(all);
}

function t_inCircle(r) { return S.target.radius && r.sep <= S.target.radius; }

/* Field notes: bright stars that may saturate, and the nearest galaxy with a redshift. */
function renderAlerts(all) {
  const notes = [], t = S.target, p = pointing();
  // With no DOT field ticked, look over the widest one, so that the warning does not depend on the drawing.
  const dot = FIELDS.filter((f) => f.dot), ticked = dot.filter((f) => S.on.has(f.key)), dotFields = ticked.length ? ticked : dot;
  const widest = dotFields.length ? Math.max(...dotFields.map(fieldSize)) : 0;
  if (widest) {
    const bright = all.filter((r) => r.info.mag !== null && r.info.mag < 11 && ["gaia", "ps2", "tmass", "smss", "ls", "ls10", "ls11"].includes(r.key)
      && angularDistance(p.ra, p.dec, r.ra, r.dec) * 60 <= widest * 0.71)
      .sort((a, b) => a.info.mag - b.info.mag);
    if (bright.length) {
      const b = bright[0];
      notes.push(`<p class="fd-alert warn"><b>Bright star in the DOT field.</b> ${esc(b.spec.name)} ${esc(b.info.magLabel)} = ${b.info.mag.toFixed(1)} at ${(angularDistance(p.ra, p.dec, b.ra, b.dec) * 60).toFixed(1)}′ from the pointing${bright.length > 1 ? `, and ${bright.length - 1} more brighter than 11 mag` : ""}. Expect saturation and ghosts in long exposures; consider moving the pointing or rotating the field.</p>`);
    }
  }
  const galaxies = all.filter((r) => r.info.z !== null && r.info.z > 0.001 && ["ls", "glade", "sdss", "ned", "simbad", "mq"].includes(r.key)
    && !/star|^\*|^PSF$/i.test(r.info.type));
  if (galaxies.length) {
    const g = galaxies[0];
    notes.push(`<p class="fd-alert"><b>Nearest object with a redshift:</b> ${esc(g.info.id || g.spec.name)} (${esc(g.spec.name)}) at ${g.sep < 120 ? `${g.sep.toFixed(1)}″` : `${(g.sep / 60).toFixed(1)}′`} from the target, z = ${g.info.z < 0.1 ? g.info.z.toFixed(4) : g.info.z.toFixed(3)}${/ph|photo/i.test(g.info.zKey) ? " (photometric)" : ""}${g.info.dist ? `, ${g.info.dist.toFixed(0)} Mpc` : ""}${t.radius && g.sep <= t.radius ? ", inside the error circle" : ""}.</p>`);
  }
  document.getElementById("fd-alerts").innerHTML = notes.join("");
}

/* ---------------- summary, stamps, links ---------------- */
function renderSummary() {
  const t = S.target, g = toGalactic(t.ra, t.dec);
  const coord = `${fmtRA(t.ra)} ${fmtDec(t.dec)}`;
  const parts = [];
  parts.push(`<div class="fd-sum-main"><div class="eyebrow">${t.kind === "trigger" ? `${missionBadge(t.instrument)} ${esc(t.alias || "Trigger")}` : "Custom target"}</div>
    <h2>${esc(t.name)}</h2>${t.basis ? `<p class="muted">${esc(t.basis)}</p>` : ""}</div>`);
  parts.push(`<div class="fd-sum-item"><span class="k">RA, Dec (J2000)</span><span class="v mono">${coord} <button class="icon-btn copy" type="button" data-copy="${esc(coord)}" title="Copy coordinates" aria-label="Copy coordinates"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="2"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg></button></span><span class="s mono">${t.ra.toFixed(5)}° ${t.dec >= 0 ? "+" : ""}${t.dec.toFixed(5)}°</span></div>`);
  parts.push(`<div class="fd-sum-item"><span class="k">Galactic</span><span class="v mono">l ${g.l.toFixed(2)}° · b ${g.b >= 0 ? "+" : ""}${g.b.toFixed(2)}°</span><span class="s">${Math.abs(g.b) < 10 ? "Close to the Galactic plane: crowded, high extinction" : Math.abs(g.b) < 20 ? "Moderate Galactic latitude" : "High Galactic latitude"}</span></div>`);
  if (t.kind === "trigger") parts.push(`<div class="fd-sum-item"><span class="k">Error radius</span><span class="v">${esc(fmtRadius(t.radius))}</span><span class="s">${t.redshift && t.redshift.z !== undefined ? `z = ${esc(t.redshift.z)}${t.redshift.tentative ? " (tentative)" : ""} · ` : ""}<a href="event.html?id=${encodeURIComponent(t.id)}">Trigger page →</a></span></div>`);
  parts.push(`<div class="fd-sum-item"><span class="k">Tonight from Devasthal</span>${tonightText(t.ra, t.dec)}</div>`);
  document.getElementById("fd-summary").innerHTML = parts.join("");
}

function tonightText(ra, dec) {
  const report = currentNight();
  const { evening, morning } = report.twilight.astronomical;
  if (!evening || !morning) return `<span class="v">—</span>`;
  const track = darkTrack(ra, dec, evening.getTime(), morning.getTime(), S.minAlt);
  const spans = (t) => t.windows.map(([a, b]) => `${fmtIST(new Date(a), "time")}–${fmtIST(new Date(b), "time")}`).join(", ");
  if (!track.windows.length) {
    const peak = track.best ? track.best.alt : null;
    return `<span class="v bad">Not above ${S.minAlt}° (DOT) in dark time</span><span class="s">${peak !== null ? `Highest ${peak.toFixed(0)}° tonight` : ""}</span>`;
  }
  // DFOT needs a higher altitude than DOT; give its own window when it differs.
  let dfot = "";
  if (S.dfotAlt > S.minAlt) {
    const t2 = darkTrack(ra, dec, evening.getTime(), morning.getTime(), S.dfotAlt);
    dfot = t2.windows.length ? ` · DFOT (≥ ${S.dfotAlt}°) ${spans(t2)}` : ` · DFOT: never above ${S.dfotAlt}°`;
  }
  return `<span class="v good">DOT ${spans(track)} IST</span><span class="s">Highest ${track.best.alt.toFixed(0)}° at ${fmtIST(new Date(track.best.t), "time")} · Moon ${track.moonSep.toFixed(0)}° away${track.moonUp ? "" : " (set)"}${dfot}</span>`;
}

function stampFovArcmin() {
  const r = (S.target.radius || 0) / 60;
  return Math.min(15, Math.max(1.5, r * 2.8));
}

function renderStamps() {
  const t = S.target, fov = stampFovArcmin(), size = 220;
  const ring = t.radius && t.radius / 60 * 2 < fov * 0.95 ? (t.radius / 60) / fov * 100 : 0;
  document.getElementById("fd-stamps-hint").textContent = `${fov < 10 ? fov.toFixed(1) : fov.toFixed(0)}′ around the target · north up, east left · click to show it above`;
  document.getElementById("fd-stamps").innerHTML = STAMPS.map((s) => {
    const covered = !S.coverage || S.coverage.has(s.id);
    const url = `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=${encodeURIComponent(s.id)}&width=${size}&height=${size}&fov=${(fov / 60).toFixed(5)}&projection=TAN&coordsys=icrs&ra=${t.ra.toFixed(6)}&dec=${t.dec.toFixed(6)}&format=jpg`;
    return `<button type="button" class="fd-stamp${covered ? "" : " empty"}" data-survey="${esc(SURVEY_BY_ID.has(s.id) ? s.id : "")}" ${covered ? "" : "disabled"}>
      <span class="img">${covered ? `<img src="${url}" alt="${esc(s.label)} image" loading="lazy" onerror="this.parentNode.classList.add('err')">` : ""}
        ${covered ? `<svg viewBox="0 0 100 100" aria-hidden="true">${ring ? `<circle cx="50" cy="50" r="${ring.toFixed(2)}" fill="none" stroke="${ink().error}" stroke-width="1"/>` : ""}<path d="M50 38v-8M50 62v8M38 50h-8M62 50h8" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></svg>` : `<span class="none">Not covered</span>`}</span>
      <span class="cap"><b>${esc(s.label)}</b><small>${esc(s.band)}</small></span></button>`;
  }).join("");
}

function renderLinks() {
  const t = S.target, ra = t.ra.toFixed(6), dec = t.dec.toFixed(6), sd = `${t.dec >= 0 ? "%2B" : ""}${dec}`;
  const imgSide = Math.min(3000, Math.ceil(6.5 * 60 / 0.262));
  const lsLayer = S.coverage && !S.coverage.has("CDS/P/DESI-Legacy-Surveys/DR10/color") ? "ls-dr9" : "ls-dr10";
  const groups = [
    ["Legacy Surveys", [
      ["Legacy Survey Viewer", `https://www.legacysurvey.org/viewer?ra=${ra}&dec=${dec}&layer=${lsLayer}&zoom=15&mark=${ra},${dec}`],
      [`FITS cutout g r z · 6.5′`, `https://www.legacysurvey.org/viewer/cutout.fits?ra=${ra}&dec=${dec}&layer=${lsLayer}&pixscale=0.262&size=${imgSide}&bands=grz`],
      [`JPEG cutout · 6.5′`, `https://www.legacysurvey.org/viewer/cutout.jpg?ra=${ra}&dec=${dec}&layer=${lsLayer}&pixscale=0.262&size=${imgSide}`],
      ["Sources and photo-z (VizieR)", `${vizierHost()}/viz-bin/VizieR-4?-source=VII/292&-c=${ra}%20${sd}&-c.rs=60`],
    ]],
    ["Other surveys", [
      ["Pan-STARRS1 cutouts", `https://ps1images.stsci.edu/cgi-bin/ps1cutouts?pos=${ra}+${dec}&filter=color&filter=g&filter=r&filter=i&filter=z&filetypes=stack&size=1560&output_size=0&verbose=0&autoscale=99.5`],
      ["SDSS SkyServer", `https://skyserver.sdss.org/dr18/VisualTools/navi?ra=${ra}&dec=${dec}&scale=0.3`],
      ["ESASky (multi-mission)", `https://sky.esa.int/esasky/?target=${ra}%20${dec}&hips=DSS2%20color&fov=0.25&cooframe=J2000&sci=true`],
      ["Aladin Lite", `https://aladin.cds.unistra.fr/AladinLite/?target=${ra}%20${dec}&fov=0.25&survey=${encodeURIComponent(S.survey || "CDS/P/DSS2/color")}`],
      ["IRSA Finder Chart", `https://irsa.ipac.caltech.edu/applications/finderchart/?__action=table.search&request=${encodeURIComponent(JSON.stringify({ id: "FinderChartQuery", UserTargetWorldPt: `${ra};${dec};EQ_J2000`, imageSizeAndUnit: "0.1" }))}`],
    ]],
    ["Objects and transients", [
      ["SIMBAD, 2′", `${simbadHost()}/simbad/sim-coo?Coord=${ra}+${sd}&Radius=2&Radius.unit=arcmin`],
      ["NED, 2′", `https://ned.ipac.caltech.edu/conesearch?search_type=Near%20Position%20Search&in_csys=Equatorial&in_equinox=J2000&ra=${ra}&dec=${dec}&radius=2`],
      ["VizieR, 1′", `${vizierHost()}/viz-bin/VizieR-4?-c=${ra}%20${sd}&-c.rm=1`],
      ["TNS, 30″", `https://www.wis-tns.org/search?ra=${ra}&decl=${dec}&radius=30&coords_unit=arcsec`],
      ["ALeRCE (ZTF)", `https://alerce.online/?ra=${ra}&dec=${dec}&radius=30`],
    ]],
  ];
  document.getElementById("fd-links").innerHTML = groups.map(([title, links]) => `<div><h3>${esc(title)}</h3><ul>${links.map(([label, url]) =>
    `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a></li>`).join("")}</ul></div>`).join("");
}

/* ---------------- exports ---------------- */
function niceScale(arcminAcross) {
  const target = arcminAcross / 5;
  const steps = [5 / 60, 10 / 60, 15 / 60, 30 / 60, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  return steps.reduce((best, s) => (Math.abs(s - target) < Math.abs(best - target) ? s : best), steps[0]);
}

async function exportPNG(button) {
  if (!S.aladin) return;
  button.disabled = true;
  try {
    const withCats = document.getElementById("fd-png-cats").checked;
    const catLayers = withCats ? [] : [...S.catLayers.values()].flatMap((e) => e.layers);
    for (const layer of catLayers) try { layer.hide(); } catch { /* gone */ }
    let url;
    try {
      if (catLayers.length) await new Promise((r) => setTimeout(r, 120));
      url = await S.aladin.getViewDataURL({ format: "image/png", logo: false });
    } finally { for (const layer of catLayers) try { layer.show(); } catch { /* gone */ } }
    const img = new Image();
    img.src = url;
    await img.decode();
    const [vw] = S.aladin.getSize(), k = img.width / vw;
    const t = S.target, fovX = S.aladin.getFov()[0] * 60, light = S.look === "negative";
    const pad = Math.round(20 * k), p = pointing();
    const font = (size, weight = 400) => `${weight} ${Math.round(size * k)}px Inter, system-ui, sans-serif`;
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    // Everything is measured first: on a phone the heading and the legend need more lines than on a wide screen.
    const ink = light ? "#111318" : "#f3f4f7", muted = light ? "#555b68" : "#9aa0ae";
    const heading = [];
    let head = 8 * k;
    const addHeading = (text, size, weight, color, step) => {
      ctx.font = font(size, weight);
      for (const line of canvasLines(ctx, text, img.width)) { head += step * k; heading.push({ line, y: Math.round(head), font: ctx.font, color }); }
    };
    addHeading(`${t.name} · DOT / DFOT finding chart`, 22, 700, ink, 25);
    head += 3 * k;
    addHeading(`Target ${fmtRA(t.ra)} ${fmtDec(t.dec)} (J2000)${t.radius ? ` · error radius ${fmtRadius(t.radius)}` : ""}${S.dx || S.dy || S.pa ? ` · pointing ${fmtRA(p.ra)} ${fmtDec(p.dec)}${S.pa ? `, PA ${S.pa}°` : ""}` : ""}`, 13.5, 400, muted, 18);
    addHeading(`${document.getElementById("fd-map-title").textContent} · ${fmtArcmin(fovX)} across · north up, east left · made ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, 13.5, 400, muted, 18);
    head = Math.round(head + 8 * k);
    ctx.font = font(13);
    const legend = [];
    let lx = 0, ly = 24 * k;
    for (const item of legendItems()) {
      const lines = canvasLines(ctx, item.label, img.width - 18 * k);
      const width = 18 * k + Math.max(...lines.map((line) => ctx.measureText(line).width));
      if (lx && lx + width > img.width) { lx = 0; ly += 22 * k; }
      legend.push({ ...item, lines, x: pad + lx, y: ly });
      lx += width + 20 * k;
      ly += (lines.length - 1) * 17 * k;
    }
    ctx.font = font(11.5);
    const credit = canvasLines(ctx, "DOT GRB Alerts · images via CDS Aladin Lite / HiPS", img.width);
    const foot = Math.round(ly + (credit.length * 16 + 28) * k);
    canvas.width = img.width + 2 * pad;
    canvas.height = img.height + head + foot;
    ctx.fillStyle = light ? "#ffffff" : "#0c0d11";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const row of heading) { ctx.font = row.font; ctx.fillStyle = row.color; ctx.fillText(row.line, pad, row.y); }
    ctx.drawImage(img, pad, head);
    // Compass (top right) and scale bar (bottom left) on the image.
    const cx = pad + img.width - 46 * k, cy = head + 50 * k, len = 30 * k;
    ctx.strokeStyle = ctx.fillStyle = light ? "#111318" : "#ffffff"; ctx.lineWidth = 2 * k;
    ctx.shadowColor = light ? "rgba(255,255,255,.9)" : "rgba(0,0,0,.8)"; ctx.shadowBlur = 4 * k;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - len); ctx.moveTo(cx, cy); ctx.lineTo(cx - len, cy); ctx.stroke();
    ctx.font = font(13, 700);
    ctx.textAlign = "center"; ctx.fillText("N", cx, cy - len - 6 * k);
    ctx.textAlign = "right"; ctx.fillText("E", cx - len - 5 * k, cy + 5 * k);
    const scale = niceScale(fovX), px = scale / fovX * img.width;
    const sx = pad + 18 * k, sy = head + img.height - 22 * k;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + px, sy); ctx.moveTo(sx, sy - 5 * k); ctx.lineTo(sx, sy + 5 * k); ctx.moveTo(sx + px, sy - 5 * k); ctx.lineTo(sx + px, sy + 5 * k); ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillText(scale >= 1 ? `${scale}′` : `${Math.round(scale * 60)}″`, sx + px / 2, sy - 9 * k);
    ctx.shadowBlur = 0; ctx.textAlign = "left";
    // Legend under the image.
    ctx.font = font(13);
    for (const item of legend) {
      const x = item.x, y = head + img.height + item.y;
      ctx.strokeStyle = item.color; ctx.fillStyle = item.color; ctx.lineWidth = 2 * k;
      if (item.square) ctx.strokeRect(x, y - 9 * k, 11 * k, 11 * k); else { ctx.beginPath(); ctx.arc(x + 5.5 * k, y - 3.5 * k, 5 * k, 0, 2 * Math.PI); ctx.fill(); }
      ctx.fillStyle = ink;
      item.lines.forEach((line, i) => ctx.fillText(line, x + 18 * k, y + i * 17 * k));
    }
    ctx.fillStyle = muted;
    ctx.font = font(11.5);
    credit.forEach((line, i) => ctx.fillText(line, pad, canvas.height - (14 + (credit.length - 1 - i) * 16) * k));
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${t.name.replace(/[^\w.+-]+/g, "_")}_finding_chart.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    }, "image/png");
  } catch {
    button.textContent = "Could not capture the view";
    setTimeout(() => { button.textContent = "Download chart PNG"; }, 2500);
  } finally { button.disabled = false; }
}

function legendItems() {
  const items = [{ label: "Target", color: ink().target }, ...circleLegend()];
  for (const f of FIELDS) if (S.on.has(f.key)) items.push({ label: `${f.short} ${fmtSide(fieldSize(f))}`, color: fcol(f), square: true });
  if (document.getElementById("fd-png-cats").checked) for (const spec of CATS) if (S.cats.has(spec.key)) items.push({ label: spec.name, color: spec.color });
  return items;
}

function exportRegions() {
  const t = S.target, p = pointing(), lines = [
    "# Region file format: DS9 version 4.1",
    `# ${t.name} · DOT GRB Alerts finder · ${new Date().toISOString()}`,
    'global width=2 font="helvetica 11 bold roman"',
    "fk5",
    `point(${t.ra.toFixed(6)},${t.dec.toFixed(6)}) # point=cross 20 color=white text={${t.name.replace(/[{}]/g, "")}}`,
  ];
  for (const c of t.circles) lines.push(`circle(${c.ra.toFixed(6)},${c.dec.toFixed(6)},${c.r.toFixed(2)}") # color=${c.best ? "cyan" : "gray"} text={${(c.label || "position").replace(/[{}]/g, "")}}`);
  for (const c of t.cps) lines.push(`circle(${c.ra.toFixed(6)},${c.dec.toFixed(6)},${Math.max(c.r || 0, 1).toFixed(2)}") # color=magenta text={GCN ${c.circular}}`);
  const plan = S.mosaic ? mosaicPlan() : null;
  for (const f of FIELDS) {
    if (!S.on.has(f.key)) continue;
    const side = fieldSize(f), name = f.name.replace("×", "x");
    const tiles = [];
    if (plan && plan.field === f) {
      for (let i = 0; i < plan.n; i++) for (let j = 0; j < plan.n; j++) tiles.push([(i - (plan.n - 1) / 2) * 0.9 * side, (j - (plan.n - 1) / 2) * 0.9 * side]);
    } else tiles.push([0, 0]);
    tiles.forEach(([cx, cy], i) => {
      const pts = fieldCorners(p, side, S.pa, cx, cy).map(([a, b]) => `${a.toFixed(6)},${b.toFixed(6)}`).join(",");
      lines.push(`polygon(${pts}) # color=${f.color} text={${name}${tiles.length > 1 ? ` ${i + 1}` : ""}}`);
    });
  }
  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${t.name.replace(/[^\w.+-]+/g, "_")}_DOT_fields.reg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

/* ---------------- URL state ---------------- */
let stateTimer = null;
function rememberState() {
  clearTimeout(stateTimer);
  stateTimer = setTimeout(() => {
    if (!S.target) return;
    const t = S.target, fov = S.aladin && S.userView ? S.aladin.getFov()[0] : null;
    const fields = FIELDS.filter((f) => S.on.has(f.key)).map((f) => f.key).join(",");
    setUrlParams({
      id: t.kind === "trigger" ? t.id : "",
      ra: t.kind === "custom" ? t.ra.toFixed(6) : "", dec: t.kind === "custom" ? t.dec.toFixed(6) : "",
      name: t.kind === "custom" && !/^\d\d:\d\d/.test(t.name) ? t.name : "",
      survey: S.survey && S.survey !== S.defaultSurvey ? S.survey : "", look: S.look === "negative" ? "neg" : "",
      blend: S.blend, mix: S.blend && S.mix !== 50 ? S.mix : "",
      fields: fields || (S.mosaic ? "none" : ""), pa: S.pa || "", dx: S.dx || "", dy: S.dy || "",
      mosaic: S.mosaic ? "1" : "",
      cat: [...S.cats].sort().join(",") === [...DEFAULT_CATS].sort().join(",") ? "" : [...S.cats].join(",") || "none",
      lsmag: S.lsMag === 23 ? "" : String(S.lsMag),
      fov: fov ? (fov * 60).toFixed(2) : "",
    });
  }, 300);
}

function readState() {
  const q = urlParams();
  const fields = q.get("fields");
  if (fields) S.on = new Set(fields === "none" ? [] : fields.split(",").filter((k) => FIELDS.some((f) => f.key === k)));
  const cats = q.get("cat");
  const lsmag = Number(q.get("lsmag"));
  if ([21, 22, 23, 24, 99].includes(lsmag)) S.lsMag = lsmag;
  if (cats) S.cats = new Set(cats === "none" ? [] : cats.split(",").map((k) => (k === "ps1" ? "ps2" : k)).filter((k) => CATS.some((c) => c.key === k)));  // old links: DR1 → DR2
  S.pa = ((Math.round(Number(q.get("pa")) || 0) % 360) + 360) % 360;
  S.dx = Math.round(Number(q.get("dx")) || 0); S.dy = Math.round(Number(q.get("dy")) || 0);
  if (SURVEY_BY_ID.has(q.get("survey"))) S.survey = q.get("survey");
  if (q.get("look") === "neg") S.look = "negative";
  if (SURVEY_BY_ID.has(q.get("blend"))) S.blend = q.get("blend");
  const mix = Number(q.get("mix"));
  if (mix >= 0 && mix <= 100 && q.has("mix")) S.mix = mix;
  S.mosaic = q.get("mosaic") === "1";
  if (S.mosaic && !fields) S.on = new Set(FIELDS.map((f) => f.key));   // links from when every field was on by default
  const fov = Number(q.get("fov"));
  S.urlFov = fov > 0 && fov <= 10800 ? fov / 60 : null;
  return { id: q.get("id"), ra: q.get("ra"), dec: q.get("dec"), name: q.get("name"), q: q.get("q") };
}

/* ---------------- choosing a target ---------------- */
function message(text, bad = false) {
  const node = document.getElementById("fd-msg");
  node.textContent = text;
  node.classList.toggle("bad", bad);
}

async function setTarget(target, { keepView = false } = {}) {
  S.target = target;
  if (!keepView) { S.dx = 0; S.dy = 0; S.mosaic = false; S.survey = ""; S.urlFov = null; }
  S.userView = Boolean(S.urlFov);
  document.getElementById("fd-trigger").value = target.kind === "trigger" ? target.id : "";
  if (target.kind === "custom") document.getElementById("fd-query").value = target.name;
  document.title = `${target.name} · Finder · DOT GRB Alerts`;
  renderSummary();
  // Show the image at once; which surveys cover the position is filled in when CDS answers.
  S.coverage = null;
  S.defaultSurvey = guessSurvey(target);
  if (!S.survey) S.survey = S.defaultSurvey;
  fillSurveySelects();
  renderLinks();
  showTarget(target);
  const coverage = await checkCoverage(target.ra, target.dec);
  if (S.target !== target) return;                       // another target was chosen meanwhile
  S.coverage = coverage;
  const guessed = S.defaultSurvey;
  S.defaultSurvey = pickDefaultSurvey();
  if (S.survey === guessed && guessed !== S.defaultSurvey) S.survey = S.defaultSurvey;
  const survey = SURVEY_BY_ID.get(S.survey);
  if (S.aladin && survey && `${baseLayerId(survey)}|${S.look}` !== S.baseKey) applySurvey();
  fillSurveySelects();
  renderStamps();
  renderLinks();
  rememberState();
}

function showTarget(target) {
  if (!S.aladin) return;
  S.aladin.gotoRaDec(target.ra, target.dec);
  const fov = S.urlFov || defaultFov();
  S.urlFov = null;
  applySurvey(false);
  S.aladin.setFoV(fov);
  holdFov(fov);
  drawCircles();
  drawFields();
  renderZoom();
  updateReadout();
  // Catalogue cones follow the view: wait for the field of view to settle.
  setTimeout(reloadCatalogs, 600);
  rememberState();
}

function fillTriggerSelect() {
  const select = document.getElementById("fd-trigger");
  const usable = S.index.filter((e) => e.ra !== null && e.ra !== undefined);
  const fine = usable.filter((e) => (e.radius_arcsec || 0) <= 3600), coarse = usable.filter((e) => (e.radius_arcsec || 0) > 3600);
  const option = (e) => `<option value="${esc(e.id)}">${esc(e.event_name || e.name)} · ${esc(MISSION_SHORT[mission(e.instrument)])} · ±${esc(fmtRadius(e.radius_arcsec))}${e.counterpart ? (e.counterpart.candidate ? " · candidate" : " · counterpart") : ""}</option>`;
  select.innerHTML = `<option value="">Custom position</option><optgroup label="Positions under 1°">${fine.map(option).join("")}</optgroup>`
    + (coarse.length ? `<optgroup label="Large error regions">${coarse.map(option).join("")}</optgroup>` : "");
}

async function chooseTrigger(id, opts) {
  message("");
  try { await setTarget(await triggerTarget(id), opts); }
  catch { message("Could not load that trigger's position.", true); }
}

async function submitQuery(text) {
  const raw = text.trim();
  if (!raw) return;
  const trigger = findTrigger(raw);
  if (trigger) { await chooseTrigger(trigger.id); return; }
  const pos = parseCoords(raw);
  if (pos) { message(""); await setTarget(customTarget(pos.ra, pos.dec)); return; }
  message(`Looking up “${raw}”…`);
  try {
    const found = await resolveName(raw);
    if (!found) { message(`No object called “${raw}” was found by SIMBAD, NED or VizieR.`, true); return; }
    message(`${found.name}: resolved by CDS Sesame.`);
    await setTarget(customTarget(found.ra, found.dec, found.name));
  } catch { message("The name resolver could not be reached. Try coordinates instead.", true); }
}

/* ---------------- wiring ---------------- */
function wire() {
  document.getElementById("fd-form").addEventListener("submit", (event) => { event.preventDefault(); submitQuery(document.getElementById("fd-query").value); });
  document.getElementById("fd-trigger").addEventListener("change", (event) => { if (event.target.value) chooseTrigger(event.target.value); });
  document.getElementById("fd-zoom").addEventListener("click", (event) => {
    const b = event.target.closest("[data-fov]");
    if (!b || !S.aladin) return;
    const p = pointing();
    S.aladin.gotoRaDec(p.ra, p.dec);
    holdFov(Math.min(180, Number(b.dataset.fov) * viewAspect()));
    S.userView = true;
  });
  const pa = document.getElementById("fd-pa"), paOut = document.getElementById("fd-pa-out");
  pa.addEventListener("input", () => { S.pa = Number(pa.value); paOut.textContent = `${S.pa}°`; drawFields(); rememberState(); });
  const move = document.getElementById("fd-move"), note = document.getElementById("fd-move-note");
  const setMoving = (on) => { S.moving = on; move.setAttribute("aria-pressed", String(on)); note.hidden = !on; document.getElementById("fd-aladin").classList.toggle("moving", on); };
  move.addEventListener("click", () => setMoving(!S.moving));
  document.getElementById("fd-move-done").addEventListener("click", () => setMoving(false));
  document.getElementById("fd-reset").addEventListener("click", () => {
    S.dx = 0; S.dy = 0; drawFields(); rememberState();
    if (S.aladin) S.aladin.gotoRaDec(S.target.ra, S.target.dec);
  });
  document.getElementById("fd-mosaic").addEventListener("change", (event) => {
    S.mosaic = event.target.checked;
    const plan = mosaicPlan();
    if (S.mosaic && plan) S.on.add(plan.field.key);   // a mosaic of a hidden field would draw nothing
    renderFieldList(); renderZoom(); drawFields(); rememberState();
    if (S.mosaic) holdFov(defaultFov());
  });
  document.getElementById("fd-survey").addEventListener("change", (event) => { S.survey = event.target.value; applySurvey(); renderLinks(); rememberState(); });
  document.getElementById("fd-blend").addEventListener("change", (event) => { S.blend = event.target.value; applyBlend(); rememberState(); });
  const mix = document.getElementById("fd-blend-mix"), mixOut = document.getElementById("fd-blend-out");
  mix.addEventListener("input", () => {
    S.mix = Number(mix.value); mixOut.textContent = `${S.mix}%`;
    const layer = S.aladin && S.aladin.getOverlayImageLayer("blend");
    if (layer) try { layer.setOpacity(S.mix / 100); } catch { /* not ready */ }
    rememberState();
  });
  document.getElementById("fd-look").addEventListener("click", (event) => {
    const b = event.target.closest("[data-look]");
    if (!b) return;
    S.look = b.dataset.look;
    for (const x of document.querySelectorAll("#fd-look button")) x.setAttribute("aria-pressed", String(x === b));
    applySurvey(); rememberState();
  });
  const depth = document.getElementById("fd-contrast"), depthOut = document.getElementById("fd-contrast-out");
  depth.addEventListener("input", () => { S.depth = Number(depth.value); depthOut.textContent = String(S.depth); styleNegative(S.negativeLayer); });
  document.getElementById("fd-grid").addEventListener("change", (event) => {
    S.grid = event.target.checked;
    if (!S.aladin) return;
    try { if (S.grid) S.aladin.showCooGrid(); else S.aladin.hideCooGrid(); } catch { /* old API */ }
  });
  document.getElementById("fd-cat-reload").addEventListener("click", reloadCatalogs);
  const lsMag = document.getElementById("fd-lsmag");
  lsMag.value = String(S.lsMag);
  lsMag.addEventListener("change", () => {
    S.lsMag = Number(lsMag.value);
    for (const spec of CATS) if (spec.lsfile && S.cats.has(spec.key)) loadCatalog(spec);
    rememberState();
  });
  document.getElementById("fd-png").addEventListener("click", (event) => exportPNG(event.currentTarget));
  document.getElementById("fd-reg").addEventListener("click", exportRegions);
  document.getElementById("fd-link").addEventListener("click", (event) => {
    const button = event.currentTarget;
    clearTimeout(stateTimer);
    rememberState();
    setTimeout(async () => {
      await copyText(location.href, null);
      button.textContent = "Link copied";
      setTimeout(() => { button.textContent = "Copy link"; }, 1600);
    }, 350);
  });
  document.getElementById("fd-stamps").addEventListener("click", (event) => {
    const b = event.target.closest("[data-survey]");
    if (!b || !b.dataset.survey) return;
    S.survey = b.dataset.survey; S.look = "colour";
    for (const x of document.querySelectorAll("#fd-look button")) x.setAttribute("aria-pressed", String(x.dataset.look === "colour"));
    document.getElementById("fd-survey").value = S.survey;
    applySurvey(); rememberState();
    document.querySelector(".fd-map-card").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  const near = document.getElementById("fd-near");
  const focusRow = (tr) => {
    const row = near._rows && near._rows[Number(tr.dataset.i)];
    if (!row || !S.aladin) return;
    S.layers.flash.removeAll();
    S.layers.flash.addSources([A.source(row.ra, row.dec, {})]);
    S.aladin.gotoRaDec(row.ra, row.dec);
    if (S.aladin.getFov()[0] > 0.1) holdFov(4 / 60);
    document.querySelector(".fd-map-card").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  near.addEventListener("click", (event) => {
    const copy = event.target.closest("[data-copy]");
    if (copy) { copyText(copy.dataset.copy, copy); copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy"; }, 1200); return; }
    const tr = event.target.closest("tr[data-i]");
    if (tr) focusRow(tr);
  });
  near.addEventListener("keydown", (event) => { const tr = event.target.closest("tr[data-i]"); if (tr && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); focusRow(tr); } });
  document.getElementById("fd-summary").addEventListener("click", (event) => { const b = event.target.closest("[data-copy]"); if (b) copyText(b.dataset.copy, b); });
}

async function main() {
  const want = readState();
  const script = loadScript("https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js");
  script.catch(() => {});                                // reported by startAladin below
  wire();
  renderCatList();
  renderFieldList();
  fillSurveySelects();
  document.getElementById("fd-pa").value = S.pa;
  document.getElementById("fd-pa-out").textContent = `${S.pa}°`;
  for (const x of document.querySelectorAll("#fd-look button")) x.setAttribute("aria-pressed", String(x.dataset.look === S.look));
  document.getElementById("fd-blend-mix").value = S.mix;
  document.getElementById("fd-blend-out").textContent = `${S.mix}%`;
  try {
    const index = await fetchJSON("data/events.json");
    S.index = index.events || [];
    S.minAlt = index.min_alt || 20; S.dfotAlt = index.min_alt_dfot || 30;
    setFooterUpdated(index.generated);
  } catch { S.index = []; }
  fillTriggerSelect();
  const ra = Number(want.ra), dec = Number(want.dec);
  const position = want.ra && want.dec && ra >= 0 && ra < 360 && Math.abs(dec) <= 90;
  // Default: the newest trigger with a usable position, preferring one with a counterpart or a small error circle.
  const pick = S.index.find((e) => e.ra !== null && e.ra !== undefined && (e.counterpart || (e.radius_arcsec || 1e9) <= 900))
    || S.index.find((e) => e.ra !== null && e.ra !== undefined);
  const entry = want.id ? S.index.find((e) => e.id === want.id && e.ra !== null && e.ra !== undefined) : position || want.q ? null : pick;
  const start = entry ? { ra: entry.ra, dec: entry.dec, radius: entry.radius_arcsec || 0 } : position && !want.id ? { ra, dec, radius: 0 } : null;
  try { await startAladin(script, start); }
  catch {
    document.getElementById("fd-aladin").innerHTML = `<div class="aladin-fallback">Aladin Lite could not load. The stamps, links and catalogue links below still work.</div>`;
  }
  const keep = { keepView: true };
  if (want.id) { await chooseTrigger(want.id, keep); return; }
  if (position) { await setTarget(customTarget(ra, dec, want.name || ""), keep); return; }
  if (want.q) { document.getElementById("fd-query").value = want.q; await submitQuery(want.q); return; }
  if (pick) await chooseTrigger(pick.id, keep);
  else await setTarget(customTarget(0, 0, ""), keep);
}

main();
