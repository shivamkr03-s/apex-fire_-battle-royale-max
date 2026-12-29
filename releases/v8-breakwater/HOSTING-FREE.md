# Apex Fire V8.3: free internet multiplayer deployment

**Status:** this package is prepared for a single-process HTTPS/WebSocket host with persistent SQLite. Local host tests do not constitute a public deployment. The existing Vercel site remains the offline/bot version and must not advertise real internet rooms until a separate verified online URL exists.

## Railway Free (recommended)

Railway's current [Free plan](https://docs.railway.com/pricing/free-plan) has no subscription fee or credit card, $5/month resource credit, one project/three services and one 0.5 GB persistent volume. Services sleep after roughly 5–10 minutes of outbound inactivity and stop if all included resources are spent. Actual match latency/throughput and simultaneous player capacity depend on available compute; this is a limited prototype, not an always-on production service.

1. Sign in at https://railway.com/dashboard with your own account. Confirm the workspace shows **Free** (not Hobby/Pro); don't add a payment method. New accounts may start on a limited $5 trial. Choose Free after trial ends, check usage.
2. Create a single project/service using the existing GitHub source repo shivamkr03-s/apex-fire_-battle-royale-max and the exact branch containing this package.
3. Set **Root Directory** to `/releases/v8-breakwater`; Railway detects its Dockerfile. Set Config File Path to `/releases/v8-breakwater/railway.toml` (config path is repo-relative, not relative to the root directory).
4. Attach the **one 0.5 GB Volume** to the service; mount it at `/data`. Use just one replica. Generate a public Railway domain via Settings → Networking → Public Networking. This exposes HTTPS and WebSocket upgrades. No bought domain.
5. Railway provides PORT, RAILWAY_PUBLIC_DOMAIN, RAILWAY_ENVIRONMENT_ID, RAILWAY_VOLUME_MOUNT_PATH. The host refuses startup without a generated HTTPS domain or attached persistent volume, uses the attached volume's apex/ subfolder for account data and binds to 0.0.0.0 only on HTTPS origin. Health checks use /api/health. If an attached volume is not writable by NODE's normal UID, see Railway's [volume UID guidance](https://docs.railway.com/volumes) before adjusting permissions; don't silently fall back to ephemeral storage.
6. Deploy once; verify successful public GET /api/health, root HTML and selected asset loads. Open the new HTTPS domain in two separate modern browser profiles; select Play online twice, register two fresh test handles or guests, create a private room, join using its code, ready and start. Both clients must use the new host (not the old Vercel domain). Verify reconnect and secure cookie, restart the service and verify a test account still signs in. Only advertise the URL after these checks.
7. Back up SQLite using provider backup support (stop server before copying full live directory). Live rooms are memory-only and terminate on server restart; account/session data persists. Pause deployment if free resources run out.

This package has **no new paid dependencies** and no credentials. User accounts exist on the owner-controlled game host; no Google OAuth is configured. Game handles/passwords are separate from your Google/GitHub login. Never reuse important passwords. Owner remains responsible for production security/accessibility/load testing and lawful public use.

## Why not Vercel/Render for this exact service?

[Vercel Functions now support WebSockets](https://vercel.com/docs/functions/websockets), but their invocation limits and multiple instances require external shared database/state. The current authoritative rooms and SQLite live in one process. A static Vercel frontend alone cannot provide those. [Render Free](https://render.com/docs/free) can run WebSockets but its filesystem is ephemeral; SQLite would disappear on sleep/restart and free Postgres expires. Railway's single persistent small volume fits this prototype.

## Local validation

Python 3.10+ and Node 24+ from this folder:
```
python build.py && python validate.py
python server/prepare-host.py
node server/host-test.mjs
node server/test.mjs
node server/reconnect-test.mjs
node server/modes-test.mjs
```

For local-only use `node server/start.mjs` (defaults to 127.0.0.1:3077). No publicly accessible server is created by these commands. The hardened managed-host path uses exact host/origin validation, Secure/HttpOnly/SameSite=Strict cookie, health-only provider Host exception, copied static assets, and no served SQLite or source files. The compact hosted shell references separate files and preserves the full offline HTML build. 
