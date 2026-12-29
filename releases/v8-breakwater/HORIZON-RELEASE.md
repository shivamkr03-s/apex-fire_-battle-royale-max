# Apex Fire V8.6 Horizon
V8.5 mobile polish is retained. V8.6 adds slope-aware foot placement for grounded nearby players and bots on the local hilly maps, with safe fallback for invalid, steep, raised-platform and airborne poses. The character-root/gameplay collision is unchanged. Original account backend now supports optional secure Google OpenID Connect via a pinned official Google Auth Library. It is disabled until the owner configures their own web OAuth client. No Gmail or email permission is requested, and Google tokens are not persisted.

## Enable Google login
1. In the owner's Google Cloud project, set up Google Auth Platform branding/consent, select the intended audience (test users if in testing), and create a **Web application** OAuth client. Use the game's public homepage and privacy notice as appropriate. Google may require domain ownership/branding review before public use. No payment should be added.
2. Authorized redirect URI (exact): `https://apex-fire-online-production.up.railway.app/api/auth/google/callback`.
3. In the existing Railway Apex Fire Online service, set secret environment variables `APEX_GOOGLE_CLIENT_ID` and `APEX_GOOGLE_CLIENT_SECRET` to the owner-created values. Optional exact `APEX_GOOGLE_REDIRECT_URI` can match the above URI. Never commit the secret or paste it into chat. The server uses the exact configured HTTPS origin.
4. On the updated online game, open Play Online; Continue with Google appears after config is active. Use your own Google account through Google's genuine page. Verify a real sign-in before announcing general availability. Google accounts use unique generated game handles, separate from username/password accounts.
5. If no credentials are configured, guest and game username/password continue to work; the Google button stays unavailable.

Official documentation: https://developers.google.com/identity/openid-connect/openid-connect
Privacy notice: https://apex-fire-online-production.up.railway.app/privacy.html
