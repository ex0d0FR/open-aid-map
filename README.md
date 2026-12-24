# open-aid-map

An open, multilingual map of **humanitarian needs, existing aid and the gaps between them** — for churches, associations and public services that want to act where help is missing, without duplicating what already exists.

First territory: **Île-de-France** (live at [idf.engadi.org](https://idf.engadi.org)), in French, English and Spanish.

*En français : une carte ouverte des besoins, de l'aide existante et des manques, pour les Églises, les associations et les services publics. Le guide de contribution est en français et en anglais : [CONTRIBUTING.md](CONTRIBUTING.md).*

## What it does

- **Map & place sheets** — departments, towns, priority neighbourhoods and summer food centres; every place has a sheet with key figures, needs, what exists, what's missing, suggested actions and **who can help** (associations and public services).
- **Ask the map** — a question in FR/EN/ES, answered only from this repository's data, with links to the place sheets. Runs on Cloudflare Workers AI through **AI Gateway** (cache, rate limits, spend limits, logs).
- **Contributions without an account** — a form on the site. Plain checks block personal numbers; an AI review checks completeness, spots duplicates and translates; then a **GitHub issue** is opened for a person to review. Nothing is published automatically.
- **Data-release watch** — a weekly job notices when a source (Insee Filosofi on data.gouv.fr) publishes new figures and opens an issue; a GitHub Action opens a pull request with the new numbers and a table of changes.
- **Reusable** — the territory lives in `data/`. See [docs/REUSE.md](docs/REUSE.md) to run it for your own area.

## Repository layout

```
data/                 the source of truth — edit these
  territory.json      settings for the territory (languages, home area, indicators, sources to watch)
  departments.json    top-level areas: poverty rate, summer centres, needs, what exists, what's missing
  communes.json       towns: official code, position, poverty rate, rough-sleeper count, local notes
  places.json         map points: priority neighbourhoods and summer centres
  directory.json      who can help: associations and public services (with the date each was checked)
  geo/                outlines (GeoJSON)
schema/               JSON Schemas for every data file
scripts/              build, validate, refresh-filosofi
site/                 the website (index.html + generated data/)
dist/index.html       the same site as one self-contained file (generated)
worker/src/           the Cloudflare Worker: /api/health, /api/ask, /api/contribute, weekly watch
test/                 node:test suites (data, refresh, Worker)
```

## Quick start

```bash
npm install
npm run validate     # check the data
npm test             # run the tests
npm run build        # write site/data/ and dist/index.html
```

Open `dist/index.html` in a browser: the map, sheets and contribution links work without any server. "Ask the map" and the no-account form need the Worker — see [docs/DEPLOY.md](docs/DEPLOY.md).

## Data and sources

Poverty rates: Insee, *Filosofi 2023* (published 6 August 2026), via data.gouv.fr. Insee redesigned the system for this edition ("Filosofi 2"), so compare with earlier years carefully. Other sources are listed on the site. Directory records show where they come from and when they were last checked; please **call before going**.

## Licences

- Code: [MIT](LICENSE)
- Data in `data/`: [Licence Ouverte / Open Licence 2.0](DATA_LICENSE.md) — reuse freely, credit "open-aid-map contributors" and the original sources.

## Rules for the map

Only organisations and public services, never private individuals. Never the location of people sleeping rough. A church-run service is listed when it is open to everyone, with no religious condition. See [docs/DATA_POLICY.md](docs/DATA_POLICY.md).
