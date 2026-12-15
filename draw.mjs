export const TEAM = Object.freeze([
  "Alka", "Harikrishnaa", "Iksha", "Pranil", "Kalpita", "Shruti D",
  "Shruti M", "Chetan", "Ashwini", "Vaishali", "Mahesh",
]);

// Public event seed, not a credential. Changing it changes everyone's match.
const EXCHANGE_SEED = "5d5c5271-d4fa-468c-8d09-248159cbdfb5";
let exchange;

export async function createAssignments(names, seed) {
  if (!Array.isArray(names) || names.length < 2 || names.length > 100 ||
      names.some(name => typeof name !== "string" || !name.trim()) ||
      new Set(names).size !== names.length) {
    throw new Error("An exchange needs 2–100 different, non-empty names.");
  }
  if (typeof seed !== "string" || !seed.trim() || seed.length > 128) {
    throw new Error("The shared exchange seed is invalid.");
  }
  if (!globalThis.crypto?.subtle) {
    throw new Error("Open this site over HTTPS, or localhost for development.");
  }

  // Hash ranks make the shuffle identical on every device. Retry self-matches
  // as a whole; picking from a shrinking pool could strand the last teammate.
  for (let round = 0; ; round++) {
    const ranked = await Promise.all(names.map(async (name, index) => {
      const input = JSON.stringify([seed, round, name]);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input)));
      const rank = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
      return { name, index, rank };
    }));
    ranked.sort((a, b) => a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.index - b.index);
    if (ranked.every((entry, index) => entry.name !== names[index])) {
      return names.map((giver, index) => ({ giver, recipient: ranked[index].name }));
    }
  }
}

export async function getRecipient(giver) {
  if (!TEAM.includes(giver)) throw new Error("Please choose your name from the team list.");
  exchange ??= createAssignments(TEAM, EXCHANGE_SEED).catch(error => {
    exchange = undefined;
    throw error;
  });
  const assignments = await exchange;
  return assignments.find(pair => pair.giver === giver).recipient;
}
