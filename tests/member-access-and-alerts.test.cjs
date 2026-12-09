const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { canAccessWorkspaceSection } = require("../.test-build/role-permissions.js");
const { getManagerPushRecipientIds } = require("../.test-build/manager-push-targets.js");

test("visitor accounts can access only their profile and account settings", () => {
  assert.equal(canAccessWorkspaceSection("profile", ["visitor"], "visitor"), true);
  assert.equal(canAccessWorkspaceSection("settings", ["visitor"], "visitor"), true);
  for (const section of ["overview", "applications", "gallery", "events", "rules"]) {
    assert.equal(canAccessWorkspaceSection(section, ["visitor"], "visitor"), false, section);
  }
});

test("pending applicants can access only their profile and account settings", () => {
  assert.equal(canAccessWorkspaceSection("profile", ["singer"], "pending"), true);
  assert.equal(canAccessWorkspaceSection("settings", ["singer"], "pending"), true);
  for (const section of ["overview", "applications", "gallery", "events", "rules"]) {
    assert.equal(canAccessWorkspaceSection(section, ["singer"], "pending"), false, section);
  }
});

test("push targets include manager accounts with an existing device subscription even when the legacy flag is false", () => {
  assert.deepEqual(
    getManagerPushRecipientIds([
      { userId: "manager-1", alerts_enabled: false },
      { userId: "manager-2", alerts_enabled: true },
      { userId: "manager-2", alerts_enabled: true },
      { userId: "", alerts_enabled: true },
    ]),
    ["manager-1", "manager-2"],
  );
});

test("the application rules checklist has no decorative checkmark before each rule", () => {
  const source = fs.readFileSync(path.join(__dirname, "../components/member-application-form.tsx"), "utf8");
  assert.doesNotMatch(source, /<strong>\s*✔/);
});

test("a submitted membership application updates the applicant profile to pending", () => {
  const source = fs.readFileSync(path.join(__dirname, "../app/api/member/applications/route.ts"), "utf8");
  assert.match(source, /member_status:\s*"pending"/);
});
