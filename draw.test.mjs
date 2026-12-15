import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { TEAM, createAssignments, getRecipient, validateExchange } from "./draw.mjs";
import { generateExchange } from "./generate-exchange.mjs";

const fixture = generateExchange();

test("fresh random exchanges assign every teammate exactly once without self-matches", () => {
  for (let i = 0; i < 1000; i++) {
    const pairs = createAssignments(TEAM);
    assert.deepEqual(pairs.map(pair => pair.giver), [...TEAM]);
    assert.deepEqual(pairs.map(pair => pair.recipient).sort(), [...TEAM].sort());
    assert.ok(pairs.every(pair => pair.giver !== pair.recipient));
  }
  assert.deepEqual(createAssignments(["A", "B"]), [{ giver: "A", recipient: "B" }, { giver: "B", recipient: "A" }]);
});

test("all eleven personal credentials decrypt only complete valid unique assignments", async () => {
  const { publicExchange, credentials } = await fixture;
  const recipients = await Promise.all(credentials.map(row => getRecipient(publicExchange, row.username, row.passcode)));
  assert.deepEqual([...recipients].sort(), [...TEAM].sort());
  assert.ok(recipients.every((recipient, index) => recipient !== credentials[index].name));
  assert.equal(new Set(credentials.map(row => row.passcode)).size, TEAM.length);
  assert.ok(credentials.every(row => /^[0-9a-f]{8}(?:-[0-9a-f]{8}){3}$/.test(row.passcode)));
  const recordSizes = new Set(publicExchange.participants.map(row => Buffer.from(row.ciphertext, "base64url").length));
  assert.deepEqual([...recordSizes], [272], "Name lengths must not be exposed by ciphertext size.");
});

test("another teammate's passcode, a wrong code and missing credentials cannot reveal a match", async () => {
  const { publicExchange, credentials: [first, second] } = await fixture;
  await assert.rejects(getRecipient(publicExchange, second.username, first.passcode), /don't match/);
  await assert.rejects(getRecipient(publicExchange, first.username, "0".repeat(32)), /don't match/);
  await assert.rejects(getRecipient(publicExchange, first.username, ""), /full 32-character passcode/);
  await assert.rejects(getRecipient(publicExchange, "unknown", first.passcode), /don't match/);
});

test("reopening on another device is stable and accepts pasted code formatting", async () => {
  const { publicExchange, credentials: [first] } = await fixture;
  const otherDevice = await import("./draw.mjs?independent-device");
  const expected = await getRecipient(publicExchange, first.username, first.passcode);
  assert.equal(await otherDevice.getRecipient(publicExchange, first.username, first.passcode), expected);
  assert.equal(await getRecipient(publicExchange, first.username, first.passcode.toUpperCase().replaceAll("-", " ")), expected);
});

test("tampering with ciphertext, exchange identity, or swapping encrypted assignments fails", async () => {
  const { publicExchange, credentials: [first] } = await fixture;
  for (const change of [
    copy => { const row = copy.participants[0]; row.ciphertext = (row.ciphertext[0] === "A" ? "B" : "A") + row.ciphertext.slice(1); },
    copy => { copy.id = crypto.randomUUID(); },
    copy => { [copy.participants[0].ciphertext, copy.participants[1].ciphertext] = [copy.participants[1].ciphertext, copy.participants[0].ciphertext]; },
  ]) {
    const changed = structuredClone(publicExchange);
    change(changed);
    await assert.rejects(getRecipient(changed, first.username, first.passcode), /don't match/);
  }
});

test("public data has no plaintext assignments or credentials and rejects unsafe schema changes", async () => {
  const { publicExchange, credentials } = await fixture;
  const serialized = JSON.stringify(publicExchange);
  assert.ok(!serialized.includes('"recipient"') && !serialized.includes('"passcode"') && !serialized.includes('"seed"'));
  for (const row of credentials) assert.ok(!serialized.includes(row.passcode) && !serialized.includes(row.passcode.replaceAll("-", "")));
  for (const change of [
    copy => { copy.iterations = 1; },
    copy => { copy.participants[1].username = copy.participants[0].username; },
    copy => { copy.participants[0].passcode = "accidental secret"; },
    copy => { copy.participants.pop(); },
  ]) {
    const changed = structuredClone(publicExchange);
    change(changed);
    assert.throws(() => validateExchange(changed), /exchange data is invalid/);
  }
  const deployed = JSON.parse(await readFile(new URL("./exchange.json", import.meta.url), "utf8"));
  assert.equal(validateExchange(deployed).participants.length, TEAM.length);
});
