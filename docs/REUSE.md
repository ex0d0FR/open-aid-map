# Reusing the map for your territory

The map is built so that a church, a network of associations or a local authority can run it for another area — another French department, or elsewhere.

## 1. Copy the repository
Use **Use this template** or fork it on GitHub, then `npm install`.

## 2. Describe your territory in `data/territory.json`
- `name`, `languages`, `default_language`
- `home`: your own department/area code and town (highlighted in charts and suggestions)
- `map.bounds`: `[[west, south], [east, north]]` in degrees
- `indicators.poverty_rate`: year, regional average, source, `region_code`
- `contribute.repo`: your GitHub repository; `contribute.email` if you accept contributions by email
- `watch`: the open-data sources to watch (data.gouv.fr dataset ids)

## 3. Replace the data
- `departments.json`: your top-level areas (any code up to 5 characters)
- `communes.json`: towns with official code, position and poverty rate
- `places.json`: priority neighbourhoods (`qpv-…`) and seasonal centres (`asa-…`)
- `directory.json`: organisations and public services. Entries with `scope: "everywhere"` (emergency numbers, national services) appear on every sheet; `{commune}` and `{dept}` in a name are filled in.
- `geo/departments.geojson`: outlines with `properties.code` and `properties.name`

Run `npm run validate` after each step: it tells you exactly which file and field to fix.

## 4. Adapt the texts
Topic pages (housing, education, winter…) are written for Île-de-France in `site/index.html`. Keep, rewrite or remove them. The place sheets, map, directory, contributions and "Ask the map" all read from `data/` and need no change.

Outside France: the poverty-rate refresh script reads Insee files; replace `scripts/refresh-filosofi.mjs` with your own statistics source, or update the numbers by hand.

## 5. Languages
Texts in `data/` are objects keyed by language. The interface ships in French, English and Spanish; adding a language means adding its key to the data and its `<span class="xx">` text in the page.

## 6. Deploy
Follow [DEPLOY.md](DEPLOY.md). Please keep the rules in [DATA_POLICY.md](DATA_POLICY.md) — they protect the people the map is for.

If you run the map for a new territory, open an issue on the original repository: we'll link to you.
