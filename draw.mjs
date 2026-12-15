export const TEAM = Object.freeze([
  "Alka", "Harikrishnaa", "Iksha", "Pranil", "Kalpita", "Shruti D",
  "Shruti M", "Chetan", "Ashwini", "Vaishali", "Mahesh",
]);

export const KDF_ITERATIONS = 600000;
const AUTH_ERROR = "Your name and passcode don't match. Check the details your organizer sent you.";
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const encoder = new TextEncoder();

export function usernameFor(name) {
  if (!TEAM.includes(name)) throw new Error("Please choose a name from the team list.");
  return name.toLowerCase().replaceAll(" ", ".");
}

function randomBelow(limit) {
  const ceiling = Math.floor(0x100000000 / limit) * limit;
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= ceiling);
  return value[0] % limit;
}

export function createAssignments(names) {
  if (!Array.isArray(names) || names.length < 2 || names.length > 100 ||
      names.some(name => typeof name !== "string" || !name.trim()) ||
      new Set(names).size !== names.length) {
    throw new Error("An exchange needs 2–100 different, non-empty names.");
  }
  let recipients;
  do {
    recipients = [...names];
    for (let i = recipients.length - 1; i > 0; i--) {
      const j = randomBelow(i + 1);
      [recipients[i], recipients[j]] = [recipients[j], recipients[i]];
    }
  } while (recipients.some((name, index) => name === names[index]));
  return names.map((giver, index) => ({ giver, recipient: recipients[index] }));
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(text) {
  if (typeof text !== "string" || text.length > 2048 || !/^[A-Za-z0-9_-]+$/.test(text)) {
    throw new Error("The exchange data is invalid. Please contact your organizer.");
  }
  return Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), char => char.charCodeAt(0));
}

function normalizePasscode(passcode) {
  if (typeof passcode !== "string" || passcode.length > 80) throw new Error(AUTH_ERROR);
  const normalized = passcode.replace(/[\s-]/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(normalized)) {
    throw new Error("Enter the full 32-character passcode your organizer sent you. Hyphens and spaces are optional.");
  }
  return normalized;
}

async function deriveKey(passcode, salt, usage) {
  if (!globalThis.crypto?.subtle) throw new Error("Open this site over HTTPS, or localhost for development.");
  const material = await crypto.subtle.importKey("raw", encoder.encode(normalizePasscode(passcode)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: KDF_ITERATIONS, hash: "SHA-256" },
    material, { name: "AES-GCM", length: 256 }, false, [usage],
  );
}

function additionalData(id, username) {
  return encoder.encode(JSON.stringify([1, id, username]));
}

function validateAssignment(data) {
  if (!data || !TEAM.includes(data.giver) || !TEAM.includes(data.recipient) ||
      data.giver === data.recipient || !idPattern.test(data.exchangeId)) {
    throw new Error("The encrypted assignment is invalid. Please contact your organizer.");
  }
}

export async function encryptAssignment(data, passcode) {
  validateAssignment(data);
  const username = usernameFor(data.giver);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passcode, salt, "encrypt");
  const plaintext = encoder.encode(JSON.stringify(data));
  if (plaintext.length > 256) throw new Error("The assignment exceeds the protected record size.");
  // Equal-size records prevent ciphertext length from exposing a recipient's name.
  const padded = new Uint8Array(256).fill(32);
  padded.set(plaintext);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: additionalData(data.exchangeId, username), tagLength: 128 },
    key, padded,
  );
  return { username, salt: encode(salt), iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}

export function validateExchange(data) {
  const fail = () => { throw new Error("The exchange data is invalid. Please contact your organizer."); };
  if (!data || data.version !== 1 || typeof data.id !== "string" || !idPattern.test(data.id) ||
      data.iterations !== KDF_ITERATIONS || !Array.isArray(data.participants) ||
      data.participants.length !== TEAM.length ||
      Object.keys(data).some(key => !["version", "id", "iterations", "participants"].includes(key))) fail();
  const expected = new Set(TEAM.map(usernameFor));
  for (const row of data.participants) {
    if (!row || !expected.delete(row.username) ||
        Object.keys(row).some(key => !["username", "salt", "iv", "ciphertext"].includes(key))) fail();
    if (decode(row.salt).length !== 16 || decode(row.iv).length !== 12 ||
        decode(row.ciphertext).length !== 272) fail();
  }
  return data;
}

export async function getRecipient(data, username, passcode) {
  validateExchange(data);
  const row = data.participants.find(participant => participant.username === username);
  if (!row) throw new Error(AUTH_ERROR);
  const key = await deriveKey(passcode, decode(row.salt), "decrypt");
  let plaintext;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(row.iv), additionalData: additionalData(data.id, username), tagLength: 128 },
      key, decode(row.ciphertext),
    );
  } catch (error) {
    if (error.name === "OperationError") throw new Error(AUTH_ERROR);
    throw error;
  }
  const assignment = JSON.parse(new TextDecoder().decode(plaintext));
  validateAssignment(assignment);
  if (usernameFor(assignment.giver) !== username || assignment.exchangeId !== data.id) throw new Error(AUTH_ERROR);
  return assignment.recipient;
}
