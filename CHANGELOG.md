# Changelog

## 0.3.0

- `pgbhub_send_mail` accepts text or html (it required text); the description no longer names the mail vendor or quotes prices. The result status is `sent` or `queued`.
- Project URLs use the project domain `pgbhub.app` (they pointed at `pgbhub.dev`).
- README: the package is `@pgb/mcp` (the examples said `@pgbhub/mcp`), so `npx -y @pgb/mcp` matches the published name.
- Release builds run on pack.

## 0.2.0

Storage tools (upload, signed URLs, bucket visibility), PGB Business suite tools, safety annotations and `confirm: true` for destructive tools.
