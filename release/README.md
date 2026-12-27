# Apex Fire offline build

This branch contains the full current source and produces a fresh self-contained HTML with `npm ci` and `npm run portable`. The committed `Apex-Fire-V2.html` is the earlier portable snapshot; the newest overnight portable artifact is generated locally from the current source (the GitHub connector has a 16 MiB payload limit). The website uses `npm run portable && node scripts/web-release.mjs` and deploys the generated split `release/web` files. It does not depend on the older committed HTML.
