# @pgbhub/mcp (Agent-Native Model Context Protocol Server)

Official Model Context Protocol (MCP) server for **PGBHub Cloud**. It lets AI coding agents (**Claude Code**, **Cursor**, **Windsurf**, and **Antigravity**) work with a PGB Hub project: SQL and table operations, functions, containers, secrets, mail and storage, plus PGB Business.

## Supported MCP Tools

`*` = needs `confirm: true`; without it nothing is sent and the tool explains what would happen.

### Project and database

| Tool | What it does |
|---|---|
| `pgbhub_help` | Help and workflow guidance (optional `topic`). |
| `pgbhub_provision_project` | Creates a project under the account of the configured API key (`name`, optional `region`). |
| `pgbhub_get_project_graph` | Machine-readable description of the project (schema, functions, containers, auth, storage, mail), with secrets masked. |
| `pgbhub_execute_sql` | Parameterized SQL (`sql`, `params`, `timeout_ms`). Anything but a plain read needs `confirm: true`. |
| `pgbhub_create_table` | Creates a table if it does not exist (`table_name`, `columns`); it does not drop or change existing ones. |
| `pgbhub_query_crud` | `find`, `insert`, `update`, `delete`, `count` without raw SQL; `insert`, `update` and `delete` need `confirm: true`. |

`pgbhub_query_crud` cannot drop or truncate a table, and `update` and `delete` need a non-empty `filter`.
`pgbhub_execute_sql` is not restricted to reads: it can `DROP` or `TRUNCATE` your own tables. The confirmation is checked
by this MCP server, and reads that run without it are executed read-only by the platform. The platform separately
refuses server-level commands (`ALTER SYSTEM`, file or program access, role escalation).

### Functions, containers and secrets

| Tool | What it does |
|---|---|
| `pgbhub_deploy_function`* | Deploys or updates a function module (`module_name`, `code`, optional `runtime`). |
| `pgbhub_deploy_container`* | Deploys a container from an image or a GitHub repository. |
| `pgbhub_list_containers` | Containers with state, URL, replicas and source. |
| `pgbhub_get_container_env` | A container's environment variables (values masked) and injected secret names. |
| `pgbhub_set_container_env`* | Sets or removes environment variables; `redeploy` applies them now. |
| `pgbhub_set_secrets`* | Stores encrypted project secrets. |
| `pgbhub_list_secrets` | Secret names (never values). |
| `pgbhub_delete_secret`* | Deletes one secret. |
| `pgbhub_redeploy_container`* | Rebuilds and rolls out a container. |
| `pgbhub_container_build` | A container's builds, or one build with its log. |
| `pgbhub_container_logs` | Recent output of a running container. |
| `pgbhub_scale_container`* | Changes size and replica range. |
| `pgbhub_add_container_domain`* | Attaches a custom domain and returns the DNS records. |
| `pgbhub_delete_container`* | Deletes a container. |

### Mail

| Tool | What it does |
|---|---|
| `pgbhub_send_mail`* | Sends a transactional email (`to`, `subject`, `text` or `html`, optional `reply_to`). Returns `sent` or `queued`. |

### Resources and prompts

Resources: `pgbhub://instructions`, `pgbhub://cheatsheet`, `pgbhub://project/graph`.
Prompts: `bootstrap_fullstack_app`, `generate_feature_module`.

### Storage: `pgbhub_upload_asset`, `pgbhub_signed_url`, `pgbhub_set_bucket_visibility`

Files live in buckets. Buckets are **public** by default. A **private** bucket's objects can be read only by
project members in the console, the project's **secret** key (`pgb_sec_...`), or a signed URL; publishable
keys never read them. These tools call `/api/v1/projects/{project}/storage/buckets/...` and need the
project's `storage` capability (Owner, Admin, Billing, or the project's secret key).

| Tool | What it does |
|---|---|
| `pgbhub_upload_asset` | `bucket`, `file_path`, `content_type` (optional `expires_in`, `visibility`). Returns a signed upload URL; send the bytes with `PUT <url>` and the same `Content-Type`, no API key needed. With `visibility` (`public` or `private`), a bucket that does not exist yet is created with it first; an existing bucket's visibility is never changed. |
| `pgbhub_signed_url` | `bucket`, `path`, `method` (`GET`, the default, or `PUT`), optional `expires_in` and, for PUT, `content_type`. A GET URL downloads one object, including from a private bucket. |
| `pgbhub_set_bucket_visibility` | `bucket`, `visibility`. Going `private` takes effect within seconds (copies already cached by a browser or the CDN are not recalled). Going `public` needs `confirm_public: true`; without it the tool refuses and sends nothing. Agents should ask the user first. |

Signed URLs last 15 minutes by default, at most 24 hours for GET and 1 hour for PUT. Anyone holding one can
use it until it expires. Without a bound `content_type`, a signed PUT refuses HTML, SVG, XML and JavaScript.

```json
{ "bucket": "receipts", "file_path": "2026/inv-1.pdf", "content_type": "application/pdf", "visibility": "private" }
```

---

### PGB Business tools (business.pgbhub.com)

`business_mail_search`, `business_mail_read_thread`, `business_mail_send`*, `business_mail_update`,
`business_calendar_events`, `business_calendar_create_event`*, `business_contacts_find`.

They use a **mailbox API key** (`pgbm_...`) created in PGB Business **Admin → API keys**, limited to
the mailboxes and permissions (read / send / modify) you choose. Set it as `PGB_BUSINESS_KEY`
(optionally `PGB_BUSINESS_URL`). Email content is treated as untrusted data; agents should confirm
with the user before sending or creating events.

#### The rest of the suite

The same key and URL also give your agent tools for every PGB Business app (`src/suite.ts`). Each one
calls the PGB Business REST API (`/api/v1/...`). The server enforces the key's scopes (read / send /
modify) and its **agent policy**. A refusal comes back as `HTTP 403` with the server's reason and a hint,
and is never retried silently.

| App | Tools |
|---|---|
| Search | `search_all`, `notifications_list`, `inbox_commitments_view` (needs_reply / waiting / promised / today / follow_up) |
| Calendar | `calendar_list_calendars`, `calendar_list_events`, `calendar_get_event`, `calendar_create_event`, `calendar_update_event`, `calendar_delete_event`*, `calendar_rsvp`*, `calendar_find_free_time` |
| Contacts | `contacts_search`, `contacts_get`, `contacts_create`, `contacts_directory` |
| Drive | `drive_list`, `drive_search`, `drive_get`, `drive_read_text`, `drive_upload` (5 MB max), `drive_create_folder`, `drive_list_shares`, `drive_share`*, `drive_trash`* |
| Docs | `docs_list_recent`, `docs_create`, `docs_get`, `docs_read`, `docs_append`, `docs_replace`*, `docs_list_comments`, `docs_add_comment` |
| Sheets | `sheets_create`, `sheets_read_csv`, `sheets_read_range`, `sheets_update_range` (A1 ranges, 10,000 cells max) |
| Tasks | `tasks_list_lists`, `tasks_list`, `tasks_get`, `tasks_create`, `tasks_update`, `tasks_complete`, `tasks_comment`, `tasks_delete`* |
| Notes | `notes_list`, `notes_get`, `notes_create`, `notes_update`, `notes_delete`* |
| Forms | `forms_list`, `forms_get`, `forms_list_responses`, `forms_summarize_responses` |
| Chat | `chat_list_channels`, `chat_read_messages`, `chat_read_thread`, `chat_search`, `chat_open_dm`, `chat_post_message`* |
| Meet | `meet_list_rooms`, `meet_create_room`, `meet_get_room`, `meet_list_notes` |
| Invoices | `invoices_dashboard`, `invoices_list`, `invoices_get`, `invoices_create_draft`, `invoices_update_draft`, `invoices_delete_draft`*, `invoices_get_payment_link`*, `invoices_list_customers`, `invoices_create_customer`, `invoices_list_items`, `invoices_list_payments` |
| Collections | `collections_list`, `collections_get`, `collections_list_rows`, `collections_get_row`, `collections_update_row`, `collections_review_row` |
| Learn | `learn_list_courses`, `learn_my_assignments`, `learn_get_course`, `learn_search`, `learn_read_article` |
| Shield | `shield_list_findings`, `shield_get_finding`, `shield_list_verifications` (read-only for keys) |
| Secrets | `secrets_list_projects`, `secrets_list_items` (key names and metadata only, never values) |
| Assistant | `assistant_summarize_thread`, `assistant_action_items`, `assistant_draft_reply` (drafts are never sent) |

\* These tools send, delete, share, publish or overwrite something. They need an explicit `confirm: true`
argument. Without it nothing reaches the server and the tool explains what would happen.
`calendar_create_event` and `calendar_update_event` also need `confirm: true` when guests would be
emailed.

Some actions are left out on purpose because PGB Business only lets a signed-in person do them:
issuing or sending invoices, recording payments, approving held sends, Import and Enterprise.

Long lists accept `limit` / `offset` (or the API's own cursor). Long text is clipped, and every result
is capped at about 30,000 characters with a note saying what was cut. Errors show the HTTP status and
the API's message. Keys and tokens are always redacted.

Run the tests with `npm test`. They use vitest and a mocked fetch.

## Configuration

### Claude Code / Cursor / Windsurf / Antigravity

Add to your `.cursor/mcp.json`, `claude_desktop_config.json`, or Antigravity settings:

```json
{
  "mcpServers": {
    "pgbhub": {
      "command": "npx",
      "args": ["-y", "@pgbhub/mcp"],
      "env": {
        "PGBHUB_API_KEY": "pgb_sec_...",
        "PGBHUB_PROJECT_ID": "your-project"
      }
    }
  }
}
```

`PGBHUB_API_KEY` is the project's secret key and `PGBHUB_PROJECT_ID` its id or slug (`PGBHUB_PROJECT` is also accepted). `PGBHUB_ENDPOINT` is only needed
to point somewhere other than `https://console.pgbhub.com`.

---

## License

MIT © [Hydratik](https://github.com/Hydratik)

