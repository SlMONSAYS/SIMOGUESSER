# SIMOGUESSER

[Play SIMOGUESSER on GitHub Pages](https://slmonsays.github.io/SIMOGUESSER/)

A solo geography game set in a moonlit forest. Find your bearings in a 360° photograph, pin your guess and see the distance and direction to the original camera. No login, API key or billing setup is needed.

## Playing

**Play Endless** starts an open-ended trip. Choose **Finish Trip** after any guess. The total includes all your guesses. Review keeps details for the latest 80 rounds in a long trip. Unlimited rounds can include familiar locations.

- **Expedition** offers a custom region, clock, trip length and observation rule. Roam follows the photographer's path. Look Around locks travel. Fixed View also locks rotation and zoom.
- **Daily Traverse** gives five 90-second rounds based on the UTC date. Practice replays are marked separately.
- **Country Streak** lasts until the first incorrect country.
- **Short Fuse** gives six 25-second rounds. A placed pin counts when time expires. An empty map scores zero.
- **Confidence Rings** rewards correct calls at smaller radii. 25, 100, 400 and 1,600 km pay 8, 5, 3 and 1 points.
- **Field Practice** lets you reveal the start at any time and save your own notes.
- **Google Street View** opens a separate Google Maps tab via [Maps URLs](https://developers.google.com/maps/documentation/urls/get-started). Return to the game to guess the requested town center. The closest camera can differ from that center, labels can reveal clues and some places lack coverage. Choose another location for free if needed.

Drag to look around. Use the wheel, pinch or zoom buttons for detail. HD loads a larger photo on request. Use R to return to the starting point and M to switch between street and map. Tap the map to move your pin or use the map's arrow keys and Pin Center. Timers continue in the background.

A distance guess earns up to 1,000 points using round(1000 / (1 + (km / 250)^1.25)). Ordinary pins are measured using the shortest spherical distance. Walking never changes the target.

## How locations work

The built-in viewer uses [Panoramax](https://panoramax.xyz/) photos rendered with [Pannellum](https://pannellum.org/). Unlimited, expedition, short, practice and ring rounds can discover new photos at runtime using randomized geographic search areas. The current catalog and photo hosts determine availability. After two searches or a short timeout, the game can use one of 56 checked starting images in 24 countries. Daily and streak routes use that collection for consistency. The separate Google Maps itinerary samples 1,362 town centers across 58 countries. The game has no paid fallback.

Map credit belongs to [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). This small, non-commercial project loads visible tiles on demand under the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Public imagery and map services are best-effort. Revisit provider capacity and terms before a high-traffic rollout.

## Build and verify

Use Node 24, npm and Chrome. From a clean checkout run:

```sh
npm ci
npm run check
npm run dev
```

The check command runs Vitest, strict TypeScript checks, a production Vite build and the Playwright suite with local test imagery. For an optional live test, start npm run preview in a separate terminal and run one of the following. Live runs contact the public photo and tile hosts.

```sh
ROUNDS=5 node tests/live.mjs
MOBILE=1 ROUNDS=5 node tests/live.mjs
ENDLESS=1 ROUNDS=6 node tests/live.mjs
```

GitHub Actions checks pull requests and publishes the dist folder from passing builds on main. Pages must use GitHub Actions as its source. Relative asset paths support project subfolders. Revert a bad commit through normal Git review and rerun the workflow to roll back.

See [Data and maintenance](docs/DATA.md), [Testing](docs/QA.md) and [third-party licenses](public/NOTICE.txt).
