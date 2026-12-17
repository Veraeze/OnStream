# OnStream

Petroleum production engineering tool that analyses a well's recovery after shut-in and restart: recovery against pre-shut-in baseline, rate shortfall, pressure response and time to stabilisation.

> Work in progress. Milestone 1 (project setup) only: the analysis features are not built yet.

## Requirements

- Node.js 22 or later
- npm

## Setup

```bash
npm run install:all   # installs root, server and client dependencies
npm run dev           # starts the API on :3001 and the web app on :5173
npm test              # runs the server test suite
```

Open http://localhost:5173. The page shows whether it can reach the API.

## Sample data

Synthetic data only (no real field data). Both files belong to this restart event:

| Field | Value |
| --- | --- |
| Well ID | OKN-07 |
| Shut-in | 2026-03-12T18:00:00+01:00 |
| Restart | 2026-03-14T06:00:00+01:00 (36 h shut-in) |
| Baseline oil rate | 1240 STB/d |
| Baseline water rate | 310 STB/d |
| Baseline gas rate | 1,850,000 scf/d |
| Baseline flowing pressure | 420 psig |

- `sample-data/restart_field_demo.csv`: 29 measurements over 72 h at irregular intervals (30 min, then hourly, 2-hourly, 4-hourly, 6-hourly). Liquids unload first, oil ramps up, briefly reaches baseline, then settles near 94% of baseline; pressure falls from 891 psig to about 428 psig.
- `sample-data/restart_field_demo_renamed.csv`: the same readings with field-style headers (`Date/Time`, `Oil (STB/d)`, `FTHP (psig)` …) and an extra `Choke (1/64 in)` column. Uploading it opens the column-mapping step.
- `sample-data/restart_with_issues.csv`: 15 rows that exercise every validation rule (5 valid, 1 warning, 9 invalid). The `remarks` column explains each row.

## Project structure

```
server/   Express API (calculations, validation, reports)
client/   React + Vite web app
```

## Licence

MIT. See [LICENSE](LICENSE).
