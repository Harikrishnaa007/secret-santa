import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { TEAM, KDF_ITERATIONS, createAssignments, encryptAssignment, usernameFor, validateExchange } from "./draw.mjs";

export async function generateExchange() {
  const id = crypto.randomUUID();
  const credentials = [];
  const used = new Set();
  const participants = [];
  for (const pair of createAssignments(TEAM)) {
    let passcode;
    do { passcode = randomBytes(16).toString("hex").match(/.{8}/g).join("-"); } while (used.has(passcode));
    used.add(passcode);
    participants.push(await encryptAssignment({ ...pair, exchangeId: id }, passcode));
    credentials.push({ name: pair.giver, username: usernameFor(pair.giver), passcode });
  }
  const publicExchange = validateExchange({ version: 1, id, iterations: KDF_ITERATIONS, participants });
  return { publicExchange, credentials };
}

async function main() {
  const [publicArgument, privateArgument] = process.argv.slice(2);
  if (!publicArgument || !privateArgument || process.argv.length !== 4) {
    throw new Error("Usage: node generate-exchange.mjs <new-public-json-path> <private-csv-path-outside-website>");
  }
  const publicPath = resolve(publicArgument);
  const privatePath = resolve(privateArgument);
  const fromWebsite = relative(dirname(publicPath), privatePath);
  if (!fromWebsite || (!fromWebsite.startsWith(`..${sep}`) && !isAbsolute(fromWebsite))) {
    throw new Error("The private credentials file must be outside the public website folder.");
  }
  const { publicExchange, credentials } = await generateExchange();
  const csv = "Name,Username,Passcode\r\n" + credentials.map(row => `${row.name},${row.username},${row.passcode}`).join("\r\n") + "\r\n";
  // Never overwrite an active exchange or its only copy of the credentials.
  await writeFile(privatePath, csv, { flag: "wx", mode: 0o600 });
  await writeFile(publicPath, JSON.stringify(publicExchange, null, 2) + "\n", { flag: "wx" });
  console.log("Created a fresh encrypted exchange and a private credentials CSV. No passcodes or matches were logged.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(`Exchange generation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
