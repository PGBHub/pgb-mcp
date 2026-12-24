import { describe, expect, it } from "vitest";
import { SUITE_TOOLS } from "../src/suite";
import { STORAGE_TOOLS } from "../src/storage";
import { annotationsFor, confirmEffect, connectionString, decorate, isReadOnlySql, maskKey, maskSecrets, requireConfirmed, sqlRequest, sqlStatements, UNTRUSTED_NOTICE } from "../src/safety";

const tool = (name: string) => ({ name, description: "x", inputSchema: { type: "object" as const, properties: {} } });

describe("annotations", () => {
  it("every suite and storage tool gets all four hints", () => {
    for (const t of [...SUITE_TOOLS, ...STORAGE_TOOLS]) {
      const a = decorate(t as never).annotations!;
      expect(Object.keys(a).sort(), t.name).toEqual(["destructiveHint", "idempotentHint", "openWorldHint", "readOnlyHint"]);
    }
  });

  it("marks read tools read-only and never destructive", () => {
    for (const n of ["pgbhub_list_containers", "pgbhub_container_logs", "business_mail_search", "business_mail_read_thread", "tasks_list", "drive_read_text"]) {
      expect(annotationsFor(n), n).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    }
  });

  it("marks the high-impact tools destructive and not read-only", () => {
    for (const n of ["pgbhub_deploy_container", "pgbhub_deploy_function", "pgbhub_execute_sql", "pgbhub_set_secrets", "pgbhub_delete_container", "pgbhub_send_mail", "business_mail_send", "tasks_delete"]) {
      expect(annotationsFor(n), n).toMatchObject({ readOnlyHint: false, destructiveHint: true });
    }
    expect(annotationsFor("business_mail_send").openWorldHint).toBe(true);
    expect(annotationsFor("pgbhub_delete_container").idempotentHint).toBe(true);
    expect(annotationsFor("pgbhub_send_mail").idempotentHint).toBe(false);
  });
});

describe("confirm: true", () => {
  const needing = ["pgbhub_deploy_container", "pgbhub_deploy_function", "pgbhub_set_secrets", "pgbhub_delete_container", "pgbhub_send_mail", "business_mail_send",
    "pgbhub_delete_secret", "pgbhub_scale_container", "pgbhub_set_container_env", "pgbhub_configure_auth", "business_calendar_create_event"];

  it("refuses each without confirm and says what would happen", () => {
    for (const n of needing) {
      expect(() => requireConfirmed(n, {}), n).toThrow(/Not done: .*confirm: true/);
      expect(() => requireConfirmed(n, { confirm: "true" }), n).toThrow();
      expect(() => requireConfirmed(n, { confirm: true }), n).not.toThrow();
    }
  });

  it("adds a confirm argument and a note to those tools' definitions", () => {
    for (const n of needing) {
      const d = decorate(tool(n));
      expect(d.inputSchema.properties!.confirm, n).toMatchObject({ type: "boolean" });
      expect(d.description).toContain("confirm: true");
    }
  });

  it("only a plain SELECT runs without confirm", () => {
    expect(() => requireConfirmed("pgbhub_execute_sql", { sql: "SELECT * FROM users WHERE id = $1" })).not.toThrow();
    expect(() => requireConfirmed("pgbhub_execute_sql", { sql: "with a as (select 1) select * from a;" })).not.toThrow();
    for (const sql of ["DELETE FROM users", "drop table x", "SELECT 1; DROP TABLE x", "WITH d AS (DELETE FROM t RETURNING *) SELECT * FROM d",
      "SELECT * INTO copy FROM t", "SELECT * FROM t FOR UPDATE", "select pg_sleep(1) /* ; */ ; update t set a=1", "UPDATE t SET a = 1", ""]) {
      expect(isReadOnlySql(sql), sql).toBe(false);
      expect(() => requireConfirmed("pgbhub_execute_sql", { sql }), sql).toThrow(/confirm: true/);
      expect(() => requireConfirmed("pgbhub_execute_sql", { sql, confirm: true })).not.toThrow();
    }
  });

  it("CRUD writes need confirm, reads do not", () => {
    expect(confirmEffect("pgbhub_query_crud", { operation: "find" })).toBeNull();
    expect(confirmEffect("pgbhub_query_crud", { operation: "count" })).toBeNull();
    for (const operation of ["insert", "update", "delete"]) expect(confirmEffect("pgbhub_query_crud", { operation })).toBeTruthy();
  });

  it("read tools need none", () => {
    for (const n of ["pgbhub_list_containers", "business_mail_search", "pgbhub_help"]) expect(confirmEffect(n, {})).toBeNull();
  });
});

describe("untrusted data notice", () => {
  it("is on tools that return rows, logs, mail and files", () => {
    for (const n of ["pgbhub_execute_sql", "pgbhub_container_logs", "business_mail_read_thread", "business_mail_search", "drive_read_text", "chat_read_messages"]) {
      expect(decorate(tool(n)).description, n).toContain("untrusted");
    }
    expect(decorate(tool("business_mail_search")).description).toContain(UNTRUSTED_NOTICE);
  });
});

describe("secrets", () => {
  it("masks keys to a hint", () => {
    expect(maskKey("pgb_sec_abcdefghijklmnop")).toBe("pgb_…mnop");
    expect(maskKey("short")).toBe("****");
    expect(maskKey("pgb_sec_abcdefghijklmnop")).not.toContain("abcdefgh");
  });

  it("masks secret-looking fields anywhere in a response", () => {
    const out = JSON.stringify(maskSecrets({ id: "p1", api_key: "pgb_sec_abcdefghijklmnop", nested: { secret_key: "pgb_sec_zzzzzzzzzzzzzzzz" }, list: [{ token: "tok_123456789012345" }] }));
    expect(out).not.toContain("abcdefghijkl");
    expect(out).not.toContain("zzzzzzzz");
    expect(out).not.toContain("tok_1234567");
    expect(out).toContain("p1");
  });
});

describe("read-only classifier (audit L-5)", () => {
  it("is not fooled by comment markers, quotes or comments that hide a second statement", () => {
    for (const sql of [
      "SELECT '--'; DELETE FROM users",
      "SELECT '/*'; DELETE FROM users; SELECT '*/'",
      'SELECT 1 AS "--"; DROP TABLE t',
      "SELECT $$--$$; DELETE FROM users",
      "SELECT $a$ ' $a$; DELETE FROM users; --'",
      "SELECT E'\\''; DELETE FROM users; --'",
      "SELECT '\\'; DELETE FROM users; --'",
      "SELECT 1 /* /* */ ' */; DELETE FROM users; --'",
      "SELECT 1 --x\rDELETE FROM users",
      "SELECT 'unterminated",
      "SELECT 1 /* open",
      "SELECT $$ open",
      "SELECT 1; COMMIT",
      "EXPLAIN (ANALYZE) SELECT 1",
      "; ;",
    ]) expect(isReadOnlySql(sql), sql).toBe(false);
  });

  it("still accepts plain reads, including several of them", () => {
    for (const sql of [
      "SELECT ';'; SELECT 2;",
      "SELECT 'delete from x' -- drop table y",
      'SELECT "update" FROM t WHERE a = $1 AND b = $$; drop$$',
      "/* c /* nested */ */ SELECT 1",
      "EXPLAIN SELECT 1",
      "SHOW search_path",
    ]) expect(isReadOnlySql(sql), sql).toBe(true);
    expect(sqlStatements("select 1; select 2")).toHaveLength(2);
  });

  it("asks the server for a read-only run unless the person approved the statement", () => {
    expect(sqlRequest("SELECT 1", [], 5000)).toMatchObject({ read_only: true });
    expect(sqlRequest("SELECT my_function()", [], 5000, true)).not.toHaveProperty("read_only");
    expect(sqlRequest("DELETE FROM t", [], 5000)).not.toHaveProperty("read_only");
  });
});

describe("connection strings", () => {
  it("come from the server's host and never carry the password", () => {
    expect(connectionString({ host: "db.example.test", port: 6432, user: "a_app", database: "a" }))
      .toBe("postgresql://a_app:<password>@db.example.test:6432/a?sslmode=require");
    expect(connectionString({ host: "h" })).toBeUndefined();
    expect(JSON.stringify(maskSecrets({ url: "postgresql://a_app:s3cr3t@h:5433/a" }))).not.toContain("s3cr3t");
  });
});
