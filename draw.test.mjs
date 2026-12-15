import test from "node:test";
import assert from "node:assert/strict";
import { TEAM, createAssignments, makeInvitation, openInvitation, validateBackup } from "./draw.mjs";

const baseUrl = "https://example.github.io/secret-santa/";
const details = { version: 1, drawId: crypto.randomUUID(), event: "Team's Merry Exchange", budget: "₹500", date: "2026-12-24" };
const payload = { ...details, giver: "Alka", recipient: "Iksha" };

test("11-person draws give and receive exactly once with no self-matches over 5,000 draws", () => {
  for (let i = 0; i < 5000; i++) {
    const pairs = createAssignments(TEAM);
    assert.deepEqual(pairs.map(p => p.giver), [...TEAM]);
    assert.equal(new Set(pairs.map(p => p.recipient)).size, TEAM.length);
    assert.ok(pairs.every(p => p.giver !== p.recipient && TEAM.includes(p.recipient)));
  }
});

test("two-person draws work; empty, single, duplicate and invalid names fail", () => {
  assert.deepEqual(createAssignments(["A", "B"]), [{ giver: "A", recipient: "B" }, { giver: "B", recipient: "A" }]);
  for (const names of [[], ["A"], ["A", "A"], ["A", ""], ["A", 2], null]) {
    assert.throws(() => createAssignments(names));
  }
});

test("private invitations round-trip Unicode details and are stable across reads", async () => {
  const link = new URL(await makeInvitation(payload, `${baseUrl}?ignore=yes#exchange`));
  assert.equal(link.pathname, "/secret-santa/");
  assert.equal(link.search, "");
  assert.ok(link.hash.startsWith("#gift="));
  assert.ok(!link.hash.includes("Alka"));
  assert.deepEqual(await openInvitation(link.hash), payload);
  assert.deepEqual(await openInvitation(link.hash), payload);
});

test("malformed, tampered, unsupported, self-match and non-team invitations are rejected", async () => {
  const link = new URL(await makeInvitation(payload, baseUrl));
  const packet = JSON.parse(Buffer.from(link.hash.slice(6), "base64url").toString());
  const bytes = Buffer.from(packet.d, "base64url");
  bytes[0] ^= 1;
  packet.d = bytes.toString("base64url");
  await assert.rejects(openInvitation(`#gift=${Buffer.from(JSON.stringify(packet)).toString("base64url")}`));
  for (const hash of ["", "#gift=", "#gift=invalid", "#gift=%%%"]) await assert.rejects(openInvitation(hash));
  for (const bad of [{ recipient: "Alka" }, { recipient: "Unknown" }, { version: 2 }, { event: "" }]) {
    await assert.rejects(makeInvitation({ ...payload, ...bad }, baseUrl));
  }
  await assert.rejects(makeInvitation(payload, "javascript:alert(1)"));
});

test("backup restores the same complete draw and rejects incomplete, mixed and duplicate draws", async () => {
  const invitations = await Promise.all(createAssignments(TEAM).map(async pair => ({
    giver: pair.giver, url: await makeInvitation({ ...details, ...pair }, baseUrl),
  })));
  const backup = { version: 1, invitations };
  assert.deepEqual(await validateBackup(backup, baseUrl), backup);
  await assert.rejects(validateBackup({ ...backup, invitations: invitations.slice(1) }, baseUrl));
  await assert.rejects(validateBackup({ ...backup, invitations: invitations.map(() => invitations[0]) }, baseUrl));
  await assert.rejects(validateBackup(backup, "https://different.example/"));
  const mixed = structuredClone(backup);
  mixed.invitations[0].url = await makeInvitation({ ...details, drawId: crypto.randomUUID(), ...createAssignments(TEAM)[0] }, baseUrl);
  await assert.rejects(validateBackup(mixed, baseUrl));
  const wrongGiver = structuredClone(backup);
  wrongGiver.invitations[0].giver = "Mahesh";
  await assert.rejects(validateBackup(wrongGiver, baseUrl));
});
