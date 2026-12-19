import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const COMPOSE = path.join(process.cwd(), "docker-compose.mock.yml");

function readCompose() {
  return readFileSync(COMPOSE, "utf8");
}

test("mock compose: both services use a read-only root filesystem", () => {
  const text = readCompose();
  const matches = text.match(/read_only:\s*true/g) ?? [];
  assert.equal(matches.length, 2, "expected read_only: true on both services");
});

test("mock compose: both services drop all Linux capabilities", () => {
  const text = readCompose();
  const capDropSections = text.match(/cap_drop:\s*\r?\n(?:\s+-\s+[^\r\n]+\r?\n)+/g) ?? [];
  assert.equal(capDropSections.length, 2, "expected a cap_drop block on both services");
  for (const section of capDropSections) {
    assert.match(section, /-\s*ALL\b/, "expected cap_drop to include ALL");
  }
});

test("mock compose: only the data volume is mounted writable", () => {
  const text = readCompose();
  // Volume mounts are list items containing a ":/" (colon + path); port
  // mappings and image tags do not contain ":/".
  const volumeMounts = [...text.matchAll(/^\s*-\s*(\S*:\/\S*)\s*\r?$/gm)].map((m) => m[1]);
  assert.equal(volumeMounts.length, 2, "expected exactly two volume mounts");
  for (const mount of volumeMounts) {
    assert.equal(mount, "mock-data:/app/data", `unexpected volume mount: ${mount}`);
  }
});

test("mock compose: services do not run privileged", () => {
  const text = readCompose();
  assert.doesNotMatch(text, /privileged:\s*true/);
});

test("mock compose: ephemeral scratch space is provided for read-only roots", () => {
  const text = readCompose();
  const tmpfs = text.match(/tmpfs:\s*\r?\n(?:\s+-\s+[^\r\n]+\r?\n)+/g) ?? [];
  assert.equal(tmpfs.length, 2, "expected a tmpfs mount on both services");
});
