import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("NotifyDropdown", () => {
  const source = readFileSync(
    join(
      process.cwd(),
      "src",
      "app",
      "(client-components)",
      "(Header)",
      "NotifyDropdown.tsx"
    ),
    "utf8"
  );

  it("does not contain the template notification fixtures", () => {
    expect(source).not.toMatch(/Eden Tuan|Leo Messi|Leo Kante|href:\s*["']##/);
  });

  it("loads notifications and exposes one/all read actions", () => {
    expect(source).toContain('fetch("/api/notifications"');
    expect(source).toContain("/api/notifications/read-all");
    expect(source).toContain("/read`");
    expect(source).toContain("unreadCount");
  });

  it("localizes heading, loading, error, empty, and mark-all states", () => {
    expect(source).toContain("useTranslation");
    [
      "notificationCenterTitle",
      "notificationMarkAllRead",
      "notificationLoading",
      "notificationLoadError",
      "notificationEmpty",
    ].forEach((key) => expect(source).toContain(key));
  });
});
