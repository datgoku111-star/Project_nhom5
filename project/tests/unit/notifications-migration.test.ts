import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

describe("notifications migration", () => {
  const migrationPath = join(
    process.cwd(),
    "supabase",
    "migrations",
    "011_notifications.sql"
  );

  const readMigration = () => {
    expect(existsSync(migrationPath), "notifications migration should exist").toBe(true);
    return readFileSync(migrationPath, "utf8");
  };

  it("creates the notification schema and ownership indexes", () => {
    const sql = readMigration();

    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.notifications/i);
    expect(sql).toMatch(/user_id\s+UUID\s+NOT NULL\s+REFERENCES public\.users\(id\)/i);
    expect(sql).toMatch(/is_read\s+BOOLEAN\s+NOT NULL\s+DEFAULT false/i);
    expect(sql).toMatch(/created_at\s+TIMESTAMPTZ\s+NOT NULL\s+DEFAULT now\(\)/i);
    expect(sql).toMatch(/user_id,\s*created_at DESC/i);
    expect(sql).toMatch(/WHERE is_read = false/i);
  });

  it("limits reads and updates to the authenticated owner", () => {
    const sql = readMigration();

    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/i);
    expect(sql.match(/auth\.uid\(\) = user_id/g)).toHaveLength(3);
    expect(sql).toMatch(/FOR SELECT[\s\S]*USING \(auth\.uid\(\) = user_id\)/i);
    expect(sql).toMatch(
      /FOR UPDATE[\s\S]*USING \(auth\.uid\(\) = user_id\)[\s\S]*WITH CHECK \(auth\.uid\(\) = user_id\)/i
    );
  });
});
