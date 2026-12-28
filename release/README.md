# Apex Fire offline build

This branch contains the full current source and produces a fresh self-contained HTML with `npm ci` and `npm run portable`. The committed `Apex-Fire-V2.html` is the earlier portable snapshot; the newest overnight portable artifact is generated locally from the current source (the GitHub connector has a 16 MiB payload limit). The website uses `npm run portable && node scripts/web-release.mjs` and deploys the generated split `release/web` files. It does not depend on the older committed HTML.

For an official release, after the exact source tree has been published and its source SHA verified, set `APEX_SOURCE_COMMIT` to that full 40-character SHA and run the packers against the tested production `dist`. Both `node scripts/portable.mjs` and `node scripts/web-release.mjs` then display the same content-derived build ID and genuine source commit. Without this optional value, the release deliberately says the published commit is not recorded.
