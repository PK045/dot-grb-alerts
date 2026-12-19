# DOT GRB Alerts

A live dashboard of gamma-ray burst triggers from [NASA GCN](https://gcn.nasa.gov/), checked against the night sky of the **3.6 m Devasthal Optical Telescope (DOT)**, ARIES, Nainital (29.36° N, 79.68° E, 2424 m).

**Live site:** https://pk045.github.io/dot-grb-alerts/

## What it shows

**Home page**
- **Devasthal right now:** sky phase (day, twilight or night), local and sidereal time, and when dark time starts or ends.
- **Tonight at Devasthal:** a night bar from sunset to sunrise, civil, nautical and astronomical twilight times, dark and Moon-free hours, and the Moon's phase, rise and set. Below it, an hourly cloud forecast for Devasthal from [Open-Meteo](https://open-meteo.com/) (a free weather model, not a measurement), with humidity and wind.
- **Tonight's plan:** every recent trigger DOT can reach tonight, in order of rising, with its window, best time and altitude, Moon distance, forecast cloud during the window and DOT imaging verdict. You can download it as CSV or print it for the night observer.
- **Sky map:** the whole sky with the region DOT can reach (Sun below −18°, target above 20°). Every trigger is plotted, and a slider moves through the night.
- **Trigger list:** every GRB the observer classified, with its status (observable now, later, next night, or out of reach), error radius and DOT window. You can search by GRB name, trigger ID, alias or date (`/` focuses the search), filter the list and scroll through it. The search and filters are kept in the address, so a filtered list can be shared. Each row shows a mission badge, a tag when a counterpart is known and the redshift when a Circular reports one; triggers that are new or changed since your last visit are marked.
- **Sky map colours:** colour the points by DOT status or by mission.
- **Finder** (`finder.html`): a full page for planning a pointing on any trigger, position or object name (names are resolved by CDS Sesame).
  - Survey images through Aladin Lite: DESI Legacy Surveys DR10/DR11 (colour and g, r, i, z), Pan-STARRS1, SDSS, DES, DECaPS, SkyMapper, ZTF, DSS2, 2MASS, VISTA VVV, unWISE, AllWISE, GALEX, ROSAT and Mellinger. Surveys that do not cover the position are marked, and the default is the deepest one that does (Legacy Surveys first).
  - Every instrument field drawn to scale at the same pointing and position angle: DOT SPIM, the 4K×4K side-port imager (6.5′), ADFOSC with its 4K×4K CCD (13.6′), TIRCAM2, the 512×512 near-infrared imager (1.44′), TANSPEC imaging (1′, optical and near-infrared), and the 1.3 m DFOT 2K×2K imager (18′). Click the sky to move the pointing (for example to keep a bright star out), and turn on a mosaic of the best DOT field when the error circle needs one.
  - A *Negative* look (a single band in reversed grey scale, with a depth slider) for printing, and *Blend* to fade a second survey over the first.
  - Catalogues on the image (none is ticked by default; the choice is kept in the link): Legacy Surveys DR10 and DR11 Tractor sources (g, r, i, z) within 8′ of each trigger whose error circle is under 10′ (the observer fetches them from the Legacy Survey viewer into `data/lscat/<id>.json`, since the viewer does not let other sites read its catalogues; north of about +32° only DR9 exists, so the lists say "Not covered here"), and, queried from your browser, Legacy Surveys DR8 photometric redshifts (VizieR VII/292), Gaia DR3, Pan-STARRS1 DR2, SDSS DR16, SkyMapper DR4, 2MASS, GLADE+ galaxies, Milliquas quasars, SIMBAD and NED. The main CDS servers refuse some networks, so the page races CDS against its VizieR mirrors (IDIA in South Africa, CfA) and SIMBAD's CfA mirror, and uses whichever answers first; SkyMapper comes from its own TAP service. NED answers only its own pages, so where it cannot be reached the list says so and links out. The map shows only the latest refined position and its error circle (a Circular's counterpart when there is one). A table lists the sources closest to the target with separation, magnitude, redshift and type; click a row to show it. The page warns about stars brighter than 11 mag in the DOT field and names the nearest object with a redshift.
  - Postage stamps from the Legacy Surveys to ROSAT, a "Download chart PNG" (title, legend, compass, scale bar), a DS9 region file of every field and error circle, Legacy Survey FITS and JPEG cutouts, links to other viewers, and the dashboard's usual **Copy link**.
- **Statistics** (`stats.html`): triggers per week by mission, the spread of error radii against what one DOT pointing covers, the DOT outcome for each mission, and a table of the numbers.

**Trigger pages** (click any trigger)
- The best position, error radius, trigger time and detecting missions, plus quick links to Aladin Lite, Legacy Survey, Pan-STARRS1, SIMBAD, NED and GCN.
- **Counterpart and brightness:** when a Circular reports an optical counterpart or a refined X-ray position (for example SVOM/VT, MASTER OT, NOT, Swift/XRT, EP/FXT), the page uses it as the best position, shows it on the survey images and rates the instruments for it. Magnitudes quoted in the Circulars are plotted against time and a power-law fade is fitted (measurements from the first 15 minutes, which can be an early rise or a reverse-shock flash, are left out when later ones exist). The estimate is for r, the band DOT usually starts in, so the fit uses r or R when there are enough points, then the other red bands (SVOM VT_R, clear, …), and blue or infrared bands such as VT_B only when there is nothing redder. The expected brightness in the next DOT window is given as a range: the bright end keeps the fitted fade, the faint end assumes it steepened to α = 2.2 after the last measurement, as after a jet break. Rough exposure times for SPIM, ADFOSC and TANSPEC (r, and J for TANSPEC), and whether an ADFOSC spectrum is realistic, are worked out for the faint end.
- **Next nights:** for each night until a week after the trigger (two weeks when the redshift is below 0.3, since a supernova may follow; older triggers fold this away behind a button), hours above the limit in the dark, with the Moon's phase and distance, the expected magnitude and, for the nights the forecast reaches (about three), the cloud cover during the window. Click a night to open its sky view.
- **Burst timeline:** notices, sharper positions, the DOT alert, Circulars and DOT windows on one log-time axis from T0. Click a Circular's dot to open it.
- **Which DOT instrument?** For the current error circle, each instrument (SPIM, ADFOSC, TANSPEC, TIRCAM2) is rated as one pointing, tight fit, mosaic or too large. TANSPEC is rated for imaging (its 1′ camera, r′ i′ Y J H Ks); a TANSPEC slit spectrum needs a position good to a few arcsec.
- **Finding chart:** a negative survey image (Pan-STARRS1 r north of −29.5°, DSS2 red further south, from the CDS hips2fits service) with the target, the error circle, the chosen DOT instrument's field, a compass and a scale bar. Download it as a PNG for the telescope, or open the trigger in the Finder for every DOT and DFOT field and the catalogues.
- **Visibility from DOT:** pick any night with the date control (or step night by night, jump to the trigger night or tonight); the Sky context follows the same night.
  - altitude and airmass through the night, with the DOT 20° limit, the DFOT 30° limit and the 86° zenith limit;
  - a Moon-distance strip;
  - transit, current altitude, highest point while dark and closest Moon.
- **Sky view:**
  - *Sky context* shows the error region against the sky DOT can reach, on any night you pick. It is useful for large Fermi/GBM circles.
  - *Survey images* shows DSS, Pan-STARRS, Legacy Survey and 2MASS through Aladin Lite. The chosen instrument's field (or the mosaic from the triage card) is drawn on the images at any position angle.
- **Copy link** saves the view in the address: night, time, sky tab, zoom and instrument field. For example, `event.html?id=…&view=context&night=2026-12-12&t=0215` opens that trigger at 02:15 IST on the night of 12 Dec.
- **Position history:** every notice and refinement, with how much sharper each position became.
- **GCN Circulars:** Circulars that quote the trigger or its GRB/EP name, with the full text. Tags mark counterparts, redshifts, upper limits, X-ray and radio results, and the facilities involved. A redshift read from them (spectroscopic first, then photometric, then a catalogued galaxy nearby) is shown next to the trigger name.
- **Draft a GCN Circular:** enter your DOT observations (start time, filter, exposures, magnitude or 3σ limit) and the page writes a Circular in the usual style: subject, the trigger and counterpart references, time since the trigger and a photometry table. Copy it into the [GCN submission form](https://gcn.nasa.gov/circulars/new). Nothing is sent; authors and observations are kept in your browser.

Positions and magnitudes are read from the Circular text by simple rules, so check the linked Circular before acting on them. Coordinates are taken only when written as an explicit RA/Dec or a J-name, positions with errors above 3′ are ignored, and a source labelled "candidate" does not replace the notice position. The exposure times come from a signal-to-noise model with assumed DOT values (collecting area, throughput, sky brightness, seeing) set in `DOT_PHOT` in `assets/common.js`: use them to tell "go" from "too faint", not to set exposures.

Links copied with **Copy link** point to `t/<id>.html`, a small page that chat apps and social sites read for a preview card (`cards/<id>.jpg`) and that forwards visitors to the trigger page.

All sky calculations on the page run in your browser. The trigger night's numbers come from the observer (astropy/astroplan), and the browser's figures agree with them to about a minute.

Open pages check for new data every minute. A banner announces a new trigger, position or Circular, and the tab title shows a count.

## How it updates

This repository is written by a GCN Kafka listener running at ARIES. On each new trigger, refined position or matching Circular it updates the files in `data/` and `images/`, commits them and pushes. GitHub Pages republishes within a minute or two. Nobody edits this repository by hand: changes to the pages are made in the observer's source and copied here.

## Files

| Path | Contents |
|---|---|
| `index.html`, `event.html`, `finder.html`, `stats.html`, `404.html` | The pages (plain HTML, CSS and JavaScript, no build step) |
| `data/lscat/<id>.json` | Legacy Surveys DR10/DR11 sources within 8′ of the trigger, for the Finder (written by `dot_lscat.py`) |
| `assets/` | `common.js` (Sun and Moon positions, twilight, projections, fade fit, exposure model), `list.js` (home page), `event.js` (trigger page), `tools.js` (finding chart, Circular draft), `finder.js` (Finder page), `stats.js`, `style.css`, `og-home.png` |
| `t/<id>.html`, `cards/<id>.jpg` | Share page and 1200×630 preview card for each trigger |
| `data/events.json` | Summary of every trigger: position, status, windows, Circular count, redshift |
| `data/events/<id>.json` | Full record of one trigger: positions, detections, visibility curves, Circulars, counterparts and photometry read from them |
| `images/<id>/` | The visibility plot and finder chart sent with the alert |

The JSON files are public and can be used directly, e.g. `data/events.json`.

## Notes

- The DOT window needs the Sun below −18° and the target at least 20° above the horizon (`OBSERVABILITY.MIN_ALTITUDE`). The 1.3 m DFOT needs 30° (`DFOT_MIN_ALTITUDE`); it is drawn on the altitude chart and the Finder gives its window, but statuses and alerts use the DOT limit. The 86° zenith limit is shown as a warning, not a rule.
- One burst seen by several missions (or one mission triggering twice) gets one page. Two triggers count as the same source when they are within a minute and within 10° (or 3× their combined error radii, since Fermi/GBM radii leave out its systematic error), within 10 minutes and their error circles touch (at least 2° apart allowed), or when both are localised to better than 1°, within 12 hours and consistent at 1.5× their combined error radii. The later trigger is listed under "Detected by" and its positions join the timeline; its old link redirects. Its alert carries the GRB's name and a "Same GRB, new trigger" line, and follows the key-alert rule below; otherwise it is a line in the GRB's Updates message. Each trigger is matched on every position it receives, again just before its first alert, and every 5 minutes the dashboard also merges records that the Circulars show are one burst (the same GRB or EP name, one record citing the other's trigger ID, or the same counterpart); a line in the GRB's Updates message says so.
- Instrument fields of view and the triage rules are approximate planning aids. Check the instrument pages before observing.
- Positions and Circulars come from GCN as published. Always check the original Circular before acting on it.
- When a Circular gives a counterpart at least twice as sharp as any position alerted so far, and DOT can reach it in the next two nights, the observer sends a "Now actionable from DOT" alert by Telegram and email with the window, the expected brightness range and the redshift if known.
- Only key events notify, by Telegram and email at once: a GRB's first alert, "Now actionable from DOT", and the first position SPIM can cover in one pointing (radius ≤ 2.6′, a circle filling 80% of its 6.5′ field). Its plots follow silently. Everything else for that GRB (Circulars, other position updates, same-GRB notes) is added to one silent "Updates" Telegram message per GRB, posted as a reply to its first alert and edited in place, and collected into a digest email (with the Circulars' full text) one hour after the first new item and at most every 3 hours. Digests are replies to the GRB's first email, so mail clients keep them in one conversation.
- When a Circular's subject says a trigger is not a GRB (a stellar flare, a cataclysmic variable, an X-ray binary, an AGN flare, or a retraction such as "SVOM trigger sb26121801 is not a GRB"), the trigger is badged that way, left out of the "observable" counts, and gets no "Now actionable" alerts or nightly plans. Einstein Probe triggers without an EP name are titled "EP-WXT <trigger ID>".
- About an hour before astronomical dusk, a "Tonight at DOT" message lists the triggers of the last 3 days that DOT can observe that night (error circles up to 30′), with windows, highest altitude, expected magnitude and the Moon. Nothing is sent on nights without a target.
- Messages that fail because the network is down are retried, then kept in an outbox and resent (marked as delayed) once it is back. At start-up the observer waits for the network first.
- Each trigger page has a ToO request draft: an email asking for DOT time, filled in with the night's window, a preferred slot around the highest point, the expected magnitude, the position and its source. Your name and proposal ID stay in your browser.

## Credits

- Alert data: [NASA GCN](https://gcn.nasa.gov/) notices (Fermi, Swift, SVOM, Einstein Probe, INTEGRAL) and GCN Circulars.
- Sky images: [Aladin Lite](https://aladin.cds.unistra.fr/) (CDS), DSS, Pan-STARRS, DESI Legacy Surveys, 2MASS.
- Yash's [DOT Transient Monitor](https://github.com/Yashandyash30/dot-transient-monitor) (MIT licence) inspired the instrument triage, the zenith limit, the Moon-distance panel, the quick links, the Circular tags and the instrument field overlay.
