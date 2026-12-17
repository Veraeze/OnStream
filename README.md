# OnStream

Petroleum production engineering tool that analyses a well's recovery after shut-in and restart: recovery against pre-shut-in baseline, rate shortfall, pressure response and time to stabilisation.

> Work in progress. Milestone 1 (project setup) only: the analysis features are not built yet.

## Requirements

- Node.js 20 or later
- npm

## Setup

```bash
npm run install:all   # installs root, server and client dependencies
npm run dev           # starts the API on :3001 and the web app on :5173
npm test              # runs the server test suite
```

Open http://localhost:5173. The page shows whether it can reach the API.

## Project structure

```
server/   Express API (calculations, validation, reports)
client/   React + Vite web app
```

## Licence

MIT. See [LICENSE](LICENSE).
