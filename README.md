# OnStream

Petroleum production engineering tool that analyses a well's recovery after shut-in and restart: recovery against pre-shut-in baseline, rate shortfall, pressure response and time to stabilisation.

![OnStream results for a synthetic well restart](docs/screenshots/desktop-results.png)

OnStream answers the questions a production engineer asks after a well is brought back on stream:

- How much production has the well recovered compared with its pre-shut-in baseline?
- How quickly did oil, water and gas rates come back, and how did flowing pressure behave?
- Did the oil rate settle, and how long after restart did it meet the chosen stability criterion?
- What rate shortfall remains against the baseline?

It is an analysis aid. It does not diagnose why a well under-recovered, forecast production or recommend interventions.

## Contents

1. [Workflow](#workflow)
2. [Inputs](#inputs)
3. [Data validation](#data-validation)
4. [Calculations](#calculations)
5. [Stability assessment](#stability-assessment)
6. [Column mapping](#column-mapping)
7. [Report](#report)
8. [Setup](#setup)
9. [Sample data](#sample-data)
10. [Tests](#tests)
11. [Architecture](#architecture)
12. [API](#api)
13. [Assumptions and limitations](#assumptions-and-limitations)
14. [Future possibilities](#future-possibilities)

## Workflow

1. Enter the restart event: well ID, shut-in and restart times, and the UTC offset those times are recorded in.
2. Enter the pre-shut-in baseline rates (and, optionally, baseline flowing pressure).
3. Adjust the stability criterion if needed (defaults: ±5%, 4 consecutive readings).
4. Upload the post-restart measurements CSV.
5. If the file's headers differ from the required names, confirm the column mapping.
6. Review the results: latest recovery per phase, stability assessment, trend charts and every measurement with its validation status.
7. Download the CSV report.

| Start | Validation results | Column mapping |
| --- | --- | --- |
| ![Start screen](docs/screenshots/desktop-start.png) | ![Invalid rows with reasons](docs/screenshots/desktop-validation.png) | ![Column mapping](docs/screenshots/desktop-column-mapping.png) |

| Mobile: start | Mobile: results | Mobile: charts |
| --- | --- | --- |
| ![Mobile start](docs/screenshots/mobile-start.png) | ![Mobile results](docs/screenshots/mobile-results.png) | ![Mobile charts](docs/screenshots/mobile-charts.png) |

## Inputs

### Restart event

| Field | Unit | Rules |
| --- | --- | --- |
| `well_id` | text | Required, 64 characters or fewer |
| `shut_in_at` | ISO 8601 with offset | Required |
| `restart_at` | ISO 8601 with offset | Required, later than `shut_in_at` |
| `baseline_oil_rate` | STB/d | Required, 0 or greater |
| `baseline_water_rate` | STB/d | Required, 0 or greater |
| `baseline_gas_rate` | scf/d | Required, 0 or greater |
| `baseline_flowing_pressure` | psig | Optional, 0 or greater |

The baseline should be a representative stabilised pre-shut-in rate, such as the last accepted well test, not a single noisy reading. Baseline and measured pressure must come from the same gauge point (typically tubing head).

### Timestamps

Every timestamp must be ISO 8601 with an explicit UTC offset: `YYYY-MM-DDTHH:mm[:ss[.sss]]` followed by `Z` or `±HH:mm`, for example `2026-03-14T06:00:00+01:00`. Values without an offset are rejected rather than guessed as local time or UTC, so the same file gives the same elapsed times on any computer. Impossible dates such as `2026-02-30` are rejected.

In the form, both event times share one UTC offset field. Results are displayed in that offset.

### Measurements CSV

| Column | Unit | Notes |
| --- | --- | --- |
| `timestamp` | ISO 8601 with offset | Must be at or after the restart |
| `oil_rate` | STB/d | |
| `water_rate` | STB/d | |
| `gas_rate` | scf/d | |
| `flowing_pressure` | psig | May be blank (not measured) |

Extra columns are allowed. They are kept in the report but never validated or used. Header names must match exactly (surrounding spaces and Excel's byte-order mark are ignored), unless a column mapping is confirmed. Maximum file size is 5 MB.

## Data validation

File-level problems reject the whole upload: not a UTF-8 CSV, empty file, header only, repeated column names, rows with the wrong number of fields, missing required columns (which opens column mapping), or no usable measurements at all.

Row-level problems never reject the file. Each row gets a status:

| Status | Used in calculations | Shown and reported |
| --- | --- | --- |
| VALID | Yes | Yes |
| WARNING | Yes | Yes, with the reason |
| INVALID | No | Yes, with the reason and original values |

| Check | Result |
| --- | --- |
| Blank, invalid or offset-less timestamp | INVALID |
| Timestamp before the restart | INVALID (exactly at restart is valid, elapsed 0 h) |
| Two or more rows at the same instant (also across offsets, e.g. `14:00+01:00` and `13:00Z`) | Every copy INVALID |
| Blank rate | INVALID |
| Rate that is not a finite number (`abc`, `1,850`, `850 bbl`, `NaN`, `Infinity`, `1e400`) | INVALID |
| Negative oil, water or gas rate | INVALID (physically impossible; one bad rate makes the test row suspect) |
| Zero rate | Valid observation |
| Blank flowing pressure | Valid, pressure not measured |
| Non-numeric flowing pressure | INVALID |
| Negative flowing pressure | WARNING: rates are used, that pressure value is not (psig gauges can drift slightly below zero) |

Valid and warning rows are sorted chronologically before analysis. Original values are never modified.

## Calculations

All calculations run on the server, on VALID and WARNING rows only, in plain functions in `server/src/calculations/`.

**Elapsed time**

```
elapsed_hours = (measurement instant − restart instant) / 3,600,000 ms
```

Each reading is measured from the restart, so irregular intervals need no special handling. Charts plot against true elapsed hours.

**Recovery percentage** (oil, water and gas separately)

```
recovery_% = measured rate / baseline rate × 100
```

When the baseline is 0 the result is not available (`n/a`, reason `BASELINE_ZERO`), never Infinity or 0%. Values above 100% are kept; flush production after a shut-in can exceed baseline.

**Rate shortfall**

```
rate_shortfall = baseline rate − measured rate      (STB/d or scf/d)
```

Positive means below baseline, negative means above baseline. It is never clamped to zero. It is a rate, not a deferred volume.

**Latest values** in the summary come from the last usable reading in time, not the last line of the file.

## Stability assessment

A configurable consecutive-observation criterion on oil rate:

1. Take usable oil-rate readings in time order. "Consecutive" means consecutive usable readings; invalid rows are skipped.
2. Slide a window of N readings along the series.
3. For each window, calculate the mean oil rate m.
4. The window qualifies when m > 0 and every rate in it lies within ±T% of m:

   ```
   max(q) ≤ m × (1 + T/100)   and   min(q) ≥ m × (1 − T/100)
   ```

5. The first qualifying window is reported:
   - **Time to stability** is the elapsed time of the window's first reading (when steady production began).
   - **Confirmed at** is the elapsed time of its last reading (when it could first be demonstrated).
   - Window span, the rows involved and the stabilised mean oil rate (and its % of baseline) are also shown.

| Result | When |
| --- | --- |
| Criterion met | A window qualified |
| Criterion not met | At least N usable readings, none qualified (including when the oil rate was zero throughout) |
| Insufficient data | Fewer than N usable readings |

Defaults are T = 5% and N = 4. Allowed ranges are T from 0.5% to 50% and N from 3 to 50; two points cannot show scatter. These are analytical settings, not petroleum engineering standards.

A zero window mean never qualifies: a well producing no oil is not stable production.

**Example (demo well).** Readings at 8, 9, 10 and 12 h are 1172, 1196, 1201 and 1245 STB/d. Mean 1203.5, band 1143 to 1264, all inside: criterion met at 8 h, confirmed at 12 h, stabilised at 97.1% of baseline.

**This is a mathematical criterion on the measured oil rate, not an operational judgement that the well is stable.** Known limitations:

- A ±T% band allows a total spread of up to about 2T% of the mean.
- A slow, steady decline can stay inside the band (a test demonstrates this). A trend test would catch it.
- The window is a count of readings, so its duration depends on test frequency. The window span is reported so this can be judged.
- Only the first qualifying window is reported; a later loss of stability is not detected.
- Water, gas and pressure are not part of the criterion.

## Column mapping

If required columns are missing, OnStream shows the columns it found and suggests a mapping based on common field names (for example `Date/Time`, `qo`, `Oil (STB/d)`, `FTHP`, `whp`). The user must confirm every field; nothing is applied silently.

- A column can be used for only one field.
- Mapping changes where values are read from. It does not convert units: mapped columns must already be in STB/d, scf/d and psig.
- Liquid rate (oil + water) is never suggested as oil rate.
- The file is not changed; the report keeps the original headers and records the mapping used.

## Report

`Download report (CSV)` returns a UTF-8 CSV built by the server from the same inputs as the results on screen:

1. Metadata lines starting with `#`: well, shut-in and restart times, shut-in duration, baselines, stability settings, result and caveat, column mapping, row counts, calculation notes and generation time.
2. A blank line.
3. One row per row of the uploaded file, in file order: every original column unchanged, then `source_row`, `validation_status`, `issues`, `elapsed_hours`, and `*_recovery_percent` and `*_rate_shortfall_*` for oil, water and gas.

Unavailable values are written as `n/a`. Text cells starting with `=`, `+`, `-` or `@` that are not numbers are prefixed with `'` so spreadsheets do not run them as formulas; numbers such as `-578` are unchanged. If the file already has a column with one of the calculated names, the calculated column is prefixed `onstream_`.

## Setup

Requirements: Node.js 22 or later, npm.

```bash
git clone https://github.com/Veraeze/onstream.git
cd onstream
npm run install:all
npm run dev
```

`npm run install:all` installs the root, server and client dependencies. `npm run dev` starts the API on http://localhost:3001 and the web app on http://localhost:5173. Open the web app; Vite forwards `/api` requests to the API.

| Command | What it does |
| --- | --- |
| `npm test` | Server tests (Node test runner), then client tests (Vitest) |
| `npm run lint` | Lints the client (oxlint) |
| `npm run build` | Production build of the client into `client/dist` |

To open the app on a phone on the same Wi-Fi, run the server and expose Vite with `--host`, then open the Network address Vite prints:

```bash
npx concurrently "npm run dev --prefix server" "npm run dev --prefix client -- --host"
```

## Sample data

Synthetic data only; no real field data. All files belong to this restart event:

| Field | Value |
| --- | --- |
| Well ID | OKN-07 |
| Shut-in | 2026-03-12T18:00:00+01:00 |
| Restart | 2026-03-14T06:00:00+01:00 (36 h shut-in) |
| UTC offset | +01:00 |
| Baseline oil rate | 1240 STB/d |
| Baseline water rate | 310 STB/d |
| Baseline gas rate | 1,850,000 scf/d |
| Baseline flowing pressure | 420 psig |

- `sample-data/restart_field_demo.csv`: 29 readings over 72 h at irregular intervals (30 min, then hourly, 2-hourly, 4-hourly and 6-hourly). Liquids unload first, oil ramps up, briefly reaches baseline, then settles near 94% of baseline; flowing pressure falls from 891 psig to about 428 psig.
- `sample-data/restart_field_demo_renamed.csv`: the same readings with field-style headers (`Date/Time`, `Oil (STB/d)`, `FTHP (psig)` …) and an extra `Choke (1/64 in)` column. Uploading it opens column mapping.
- `sample-data/restart_with_issues.csv`: 15 rows that exercise every validation rule (5 valid, 1 warning, 9 invalid). The `remarks` column explains each row.

## Tests

122 automated tests: 102 server tests (`node --test`) and 20 client tests (Vitest). The engineering calculations are tested on their own, without the API or the browser.

| Requirement | Test file(s) |
| --- | --- |
| Valid restart event | `server/test/restartEvent.test.js` |
| Restart earlier than shut-in | `restartEvent.test.js`, `client/test/eventForm.test.js` |
| Missing CSV columns | `productionCsv.test.js`, `columnMapping.test.js`, `analysisRoute.test.js` |
| Invalid timestamps | `timestamps.test.js`, `measurements.test.js` |
| Duplicate timestamps | `measurements.test.js` |
| Negative production rates | `measurements.test.js`, `recoveryReport.test.js` |
| Negative flowing pressure | `measurements.test.js`, `restartAnalysis.test.js` |
| Zero production rates | `measurements.test.js`, `numbers.test.js` |
| Zero baseline production rates | `restartEvent.test.js`, `recovery.test.js`, `restartAnalysis.test.js`, `recoveryReport.test.js` |
| Measurements before restart | `measurements.test.js` |
| Chronological sorting | `measurements.test.js`, `restartAnalysis.test.js` |
| Recovery percentage | `recovery.test.js` |
| Production shortfall | `recovery.test.js` |
| Rates exceeding baseline | `recovery.test.js` |
| Insufficient observations for stability | `stability.test.js`, `restartAnalysis.test.js` |
| Stability detection | `stability.test.js`, `restartAnalysis.test.js` |
| Zero mean in stability | `stability.test.js` |
| Irregular measurement intervals | `recovery.test.js`, `measurements.test.js`, `stability.test.js` |
| Invalid and non-finite numbers | `numbers.test.js`, `measurements.test.js`, `restartEvent.test.js` |
| Report generation | `recoveryReport.test.js`, `reportRoute.test.js` |
| Display of unavailable values | `client/test/format.test.js` |

## Architecture

```
onstream/
  package.json              root scripts (concurrently)
  sample-data/              synthetic CSVs
  docs/screenshots/
  server/                   Express 5 API (ES modules)
    src/
      app.js                createApp(): routes and JSON error handler
      server.js             starts the HTTP server
      routes/               health, analyses, reports
      controllers/          request handling; runAnalysisFromRequest is shared
      middleware/upload.js  Multer in-memory upload, 5 MB, one file
      config/               required columns, aliases, stability defaults
      ingestion/            CSV parsing and column mapping
      validation/           timestamps, numbers, restart event, settings, rows
      calculations/         recovery.js, stability.js
      services/             restartAnalysis.js runs the steps in order
      reports/              recoveryReport.js builds the CSV
      utils/httpError.js
    test/
  client/                   React 19 + Vite
    src/
      App.jsx               page state
      api/onStreamApi.js    all requests to the API
      components/           form, column mapping, summary, stability, table, states
      charts/               one reusable TrendChart (Recharts), used four times
      eventForm.js, columnMapping.js, format.js, phases.js
    test/
```

No database: each request is analysed in memory and nothing is stored. The report endpoint re-runs the analysis from the uploaded inputs rather than trusting numbers sent by the browser.

## API

| Endpoint | Input | Output |
| --- | --- | --- |
| `GET /api/health` | none | `{ status: "ok" }` |
| `POST /api/analyses` | multipart: `file`, the restart event fields, optional `tolerance_percent`, `consecutive_observations`, `column_mapping` (JSON) | JSON analysis result |
| `POST /api/reports` | same as `/api/analyses` | CSV file download |

Errors use `{ success: false, error: { code, message, fields?, details? } }`. `fields` maps form inputs to messages; `details` carries the columns found and the suggested mapping for `MISSING_COLUMNS`.

## Assumptions and limitations

- Rates are treated as the rate at the reading's timestamp, in the stated units. No unit conversion is performed.
- The baseline is a single entered value per phase.
- Shortfall is a rate. Cumulative deferred volume is not calculated.
- Stability is assessed on oil rate only, with the limitations listed under [Stability assessment](#stability-assessment).
- The analysis is not an operational judgement and does not diagnose under-recovery.
- One well and one restart event per analysis. Nothing is saved between sessions.

## Future possibilities

Not part of this version:

- Cumulative deferred volume (integrating the rate shortfall over time).
- Water cut and gas-oil ratio trends after restart.
- Unit conversion on import (m³/d, Mscf/d, bar, kPa).
- Optional stability refinements: a minimum window duration or a trend (slope) test.

## Licence

MIT. See [LICENSE](LICENSE).
