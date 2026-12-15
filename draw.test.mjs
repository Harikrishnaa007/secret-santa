import test from "node:test";
import assert from "node:assert/strict";
import { TEAM, createAssignments, getRecipient } from "./draw.mjs";

test("the live exchange assigns all 11 teammates once, without self-matches", async () => {
  const recipients = await Promise.all(TEAM.map(getRecipient));
  assert.equal(new Set(recipients).size, TEAM.length);
  assert.ok(recipients.every((recipient, index) => recipient !== TEAM[index]));
  assert.deepEqual([...recipients].sort(), [...TEAM].sort());
});

test("repeated clicks, arbitrary visit order and independent module instances keep the same matches", async () => {
  const expected = await Promise.all(TEAM.map(getRecipient));
  const otherDevice = await import("./draw.mjs?independent-device");
  const reversed = await Promise.all([...TEAM].reverse().map(otherDevice.getRecipient));
  assert.deepEqual(reversed.reverse(), expected);
  for (let repeat = 0; repeat < 5; repeat++) {
    assert.deepEqual(await Promise.all(TEAM.map(getRecipient)), expected);
  }
});

test("250 different event seeds all produce complete non-self assignments", async () => {
  for (let i = 0; i < 250; i++) {
    const pairs = await createAssignments(TEAM, `test-event-${i}`);
    assert.deepEqual(pairs.map(pair => pair.giver), [...TEAM]);
    assert.equal(new Set(pairs.map(pair => pair.recipient)).size, TEAM.length);
    assert.ok(pairs.every(pair => pair.giver !== pair.recipient && TEAM.includes(pair.recipient)));
  }
});

test("the same shared seed is deterministic; two-person teams cannot get stranded", async () => {
  assert.deepEqual(await createAssignments(TEAM, "one-event"), await createAssignments(TEAM, "one-event"));
  assert.deepEqual(await createAssignments(["A", "B"], "two-people"), [
    { giver: "A", recipient: "B" }, { giver: "B", recipient: "A" },
  ]);
});

test("invalid teams, seeds and unknown or missing identities are rejected", async () => {
  for (const names of [[], ["A"], ["A", "A"], ["A", ""], ["A", 2], null]) {
    await assert.rejects(createAssignments(names, "event"));
  }
  for (const seed of ["", " ", null, 7]) await assert.rejects(createAssignments(TEAM, seed));
  for (const name of ["", "Unknown", undefined, "Shruti"]) await assert.rejects(getRecipient(name));
});

test("a failed computation can be retried without changing the exchange", async t => {
  const retryDevice = await import("./draw.mjs?retry-device");
  const digest = t.mock.method(crypto.subtle, "digest", async () => { throw new Error("Temporary failure"); });
  try {
    await assert.rejects(retryDevice.getRecipient(TEAM[0]), /Temporary failure/);
  } finally {
    digest.mock.restore();
  }
  assert.equal(await retryDevice.getRecipient(TEAM[0]), await getRecipient(TEAM[0]));
});
