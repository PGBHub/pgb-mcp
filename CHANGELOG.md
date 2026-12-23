# Changelog

## 0.4.0

- **Renamed** to `@pgbhub/mcp`; the generated SDK snippet imports `@pgbhub/sdk`.

## 0.3.0

- `pgbhub_send_mail` accepts text or html (it required text); the description no longer names the mail vendor or quotes prices. The result status is `sent` or `queued`.
- Project URLs use the project domain `pgbhub.app` (they pointed at `pgbhub.dev`).
- README: the package is `@pgb/mcp` (the examples said `@pgbhub/mcp`), so `npx -y @pgb/mcp` matches the published name.
- Release builds run on pack.
- `pgbhub_query_crud` uses the platform's data API (`/v1/data/{find,insert,update,delete,count}`); the old `/crud` route never existed.
- `pgbhub_deploy_function` uses `POST /api/v1/databases/{project}/functions`.
- Removed `pgbhub_configure_auth` (no API route for it yet; sign-in settings live in the Console under Authentication).
- Removed the zero-config "ephemeral sandbox" mode (there is no anonymous provisioning): set `PGBHUB_API_KEY` and `PGBHUB_PROJECT`; a clear error says how.

## 0.2.0

Storage tools (upload, signed URLs, bucket visibility), PGB Business suite tools, safety annotations and `confirm: true` for destructive tools.
