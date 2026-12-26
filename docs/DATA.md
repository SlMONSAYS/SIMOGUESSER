# Data and maintenance

## Collection

GeoNames publishes the [cities5000 gazetteer](https://download.geonames.org/export/dump/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project selects, filters and groups places. The local copy of the text used to build the town centers had SHA-256 9aaa9f9b5b638ac3dfb6f8e08389a3432f6b9fc1de40a7ecde63eea016780f57. The upstream dump changes over time. Committed JSON snapshots are the release inputs.

After unpacking the public text file, rebuild the selected coordinates with npm run geo -- /path/to/cities5000.txt. Natural Earth boundaries via world-atlas are [public domain](https://www.naturalearthdata.com/about/terms-of-use/). The build script checks a ring of points around town centers against the 1:10m geometry. Run node scripts/bounds.mjs to regenerate the lighter 1:50m polygons used to classify live results. These are approximate and do not determine legal jurisdiction.

The [Panoramax STAC API](https://docs.panoramax.fr/web-viewer/05_Compatibility/) exposes photo metadata and previous and next links. Open contributors retain their rights. Each photo includes links to its source and applicable license, creator name and capture date. The linked images are displayed with a spherical projection. The bundle includes reference metadata only. Use the license on each source when reusing it. The [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and [Open License 2.0](https://alliance.numerique.gouv.fr/licence-ouverte-open-licence/) conditions remain applicable to the respective catalog contributions.

For occasional small additions, scripts/panoramas.mjs samples the gazetteer and verifies provider metadata, availability and browser access. scripts/enrich.mjs checks unresolved rows in src/scenes.json. Only entries accepted in src/catalog.json are eligible for the backup collection. Review changes and contributor attribution before release. Do not run sampling in CI. Use the provider's [export](https://docs.panoramax.fr/federated-catalog/data_export/) for large analyses. Run node scripts/notices.mjs after dependency changes.

## Storage and services

The game keeps preferences, progress and a bounded history in browser local storage. The settings menu exports or erases these records. Local records can be edited or cleared. Daily results use the device clock. The game requests street photos from contributor hosts and current tiles from OpenStreetMap. It does not upload guesses to a game backend. Like other websites, external services and GitHub receive web requests including the visitor's IP address.

Google Maps launches through the documented keyless panorama URL. A separate tab cannot expose a trustworthy exact camera position back to the game. The full [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/usage-and-billing) requires billing for production. The [Maps Embed API](https://developers.google.com/maps/documentation/embed/quickstart) offers free usage but also requires a billing account. Neither service is enabled here. No cloud key or server credential belongs in this repository.
