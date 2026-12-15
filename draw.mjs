export const TEAM = Object.freeze([
  "Alka", "Harikrishnaa", "Iksha", "Pranil", "Kalpita", "Shruti D",
  "Shruti M", "Chetan", "Ashwini", "Vaishali", "Mahesh",
]);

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
    throw new Error("A draw needs 2–100 different, non-empty names.");
  }
  // Rejection sampling preserves a uniform choice among all valid derangements.
  let recipients;
  do {
    recipients = [...names];
    for (let i = recipients.length - 1; i > 0; i--) {
      const j = randomBelow(i + 1);
      [recipients[i], recipients[j]] = [recipients[j], recipients[i]];
    }
  } while (recipients.some((name, i) => name === names[i]));
  return names.map((giver, i) => ({ giver, recipient: recipients[i] }));
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]+$/.test(text)) throw new Error("Invalid invitation encoding.");
  return Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
}

export function validateInvitation(data) {
  if (!data || data.version !== 1 || typeof data.drawId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(data.drawId) ||
      !TEAM.includes(data.giver) || !TEAM.includes(data.recipient) || data.giver === data.recipient ||
      typeof data.event !== "string" || !data.event.trim() || data.event.length > 80 ||
      typeof data.budget !== "string" || data.budget.length > 60 ||
      typeof data.date !== "string" || (data.date !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(data.date))) {
    throw new Error("Invalid invitation details.");
  }
  return data;
}

export async function makeInvitation(data, baseUrl) {
  validateInvitation(data);
  const url = new URL(baseUrl);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Use an HTTPS website address.");
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  const packet = {
    v: 1,
    k: encode(new Uint8Array(await crypto.subtle.exportKey("raw", key))),
    i: encode(iv),
    d: encode(new Uint8Array(encrypted)),
  };
  // The fragment is not sent to the web host. Treat the whole link as a secret.
  url.hash = `gift=${encode(new TextEncoder().encode(JSON.stringify(packet)))}`;
  url.search = "";
  return url.href;
}

export async function openInvitation(hash) {
  if (typeof hash !== "string" || !hash.startsWith("#gift=") || hash.length > 5000) {
    throw new Error("Invalid invitation link.");
  }
  const packet = JSON.parse(new TextDecoder().decode(decode(hash.slice(6))));
  if (packet.v !== 1) throw new Error("Unsupported invitation version.");
  const rawKey = decode(packet.k);
  const iv = decode(packet.i);
  if (rawKey.length !== 32 || iv.length !== 12) throw new Error("Invalid invitation key.");
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, decode(packet.d));
  return validateInvitation(JSON.parse(new TextDecoder().decode(plaintext)));
}

export async function validateBackup(backup, baseUrl) {
  if (!backup || backup.version !== 1 || !Array.isArray(backup.invitations) || backup.invitations.length !== TEAM.length) {
    throw new Error("Choose a complete Merry Little Exchange backup.");
  }
  const base = new URL(baseUrl);
  const decoded = await Promise.all(backup.invitations.map(async row => {
    const url = new URL(row.url);
    if (url.origin !== base.origin || url.pathname !== base.pathname || url.search) {
      throw new Error("This backup belongs to a different website address. Open its original website to restore it.");
    }
    const data = await openInvitation(url.hash);
    if (row.giver !== data.giver) throw new Error("An invitation does not match its teammate.");
    return data;
  }));
  const first = decoded[0];
  if (new Set(decoded.map(d => d.giver)).size !== TEAM.length ||
      new Set(decoded.map(d => d.recipient)).size !== TEAM.length ||
      decoded.some(d => d.drawId !== first.drawId || d.event !== first.event || d.date !== first.date || d.budget !== first.budget)) {
    throw new Error("The backup must contain one complete, consistent draw with unique matches.");
  }
  return { version: 1, invitations: backup.invitations.map(row => ({ giver: row.giver, url: row.url })) };
}
