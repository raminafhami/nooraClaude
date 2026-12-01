# Template CDN (self-hosted)

Static fonts and scripts for HTML/PDF templates under `assets/templates`.

- Served by Nest at `/cdn` (`ServeStaticModule` in `app.module.ts`).
- Templates reference `/backend/cdn/...` so browsers hit the gateway path.
- PDF rendering rewrites `/backend/cdn/` → `http://localhost:$APP_PORT/cdn/` via `localizeTemplateAssets`.

Layout mirrors the former external CDN:

- `fonts/<family>/...`
- `js/tailwindcss/...`
