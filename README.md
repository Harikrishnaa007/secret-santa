# The Merry Little Exchange

Live site: https://harikrishnaa007.github.io/secret-santa/

A mobile-friendly Secret Santa website for the eleven-person team. Select your
name, enter your personal passcode, and tap the Santa hat. No organizer draw UI,
invitation links, subscriptions, or backend service.

## Team instructions

1. Open the live website on your phone or laptop.
2. Select your name and paste the personal passcode sent privately by the organizer.
3. Tap **Find my person**. Only the matching passcode can decrypt your assignment.
4. The same button hides the result and clears the passcode. Unlock again using
   your passcode. Returning on another device always reveals the same person.

Everyone gives exactly once, receives exactly once, and never gets themselves.
The current exchange replaces **all previous and test matches**. Old passcodes,
seeds, and invitation links do not unlock the current assignments. Use only the
latest credentials file provided by the organizer.

## Organizer credentials

The organizer receives a **private CSV** with each teammate's name, username, and
random passcode. This file is deliberately outside this repository and is not
included in the website source ZIP or deployment.

- Privately send each person only their own row and the website URL.
- Never upload the full CSV to GitHub or post it in the team chat.
- Keep your own copy secure: it can unlock everyone's assignments.
- Lost passcodes can be resent from the private CSV.
- After a reset, discard the previous codes and privately send everyone their new
  row from the latest credentials file.
- There are no passwords to invent, reuse, or remember. Generated codes contain
  128 random bits; uppercase/lowercase, spaces, and hyphens are accepted.

## Protection and limitations

The public [exchange.json](./exchange.json) contains individual AES-256-GCM
ciphertexts, random 128-bit salts, random 96-bit IVs, public usernames, and an event
ID. Records are padded to the same size so recipient name lengths are not exposed.
It contains **no passcodes, encryption keys, plaintext recipients, or shared
assignment seed**. Keys are derived locally using PBKDF2-HMAC-SHA-256 with 600,000
iterations. Authenticated data binds each ciphertext to its username and event.
Selecting someone else's name or inspecting the source does not unlock their
assignment without their passcode.

This is cryptographic passcode access, **not server-managed account authentication**.
There is no sign-in server, session cookie, identity proof, lockout, password reset
email, or server-side revocation. Ciphertexts are public and can be attacked offline;
the generated high-entropy codes are essential. Do not replace them with short PINs
or human-chosen passwords. Anyone given a person's passcode can reveal that match.
The organizer has every code, and colluding participants can infer remaining matches.

Codes are not stored in local/session storage or sent to GitHub Pages; decryption
happens in the browser. The password field is cleared after successful unlocking.
A browser's password manager may offer to save it. A compromised website, browser,
or device can capture entered codes. Use only the correct HTTPS site.

Rotating a passcode cannot erase an assignment already revealed or ciphertexts
already downloaded. A fully new exchange requires fresh assignments and codes,
redeployment, and notifying **everyone** to stop using the previous exchange.
Do not regenerate data as part of ordinary site deployments.

## Generating a fresh exchange

Only the organizer should run this, with Node.js 20+. Supply a **new, non-existing**
public JSON path and a **new, non-existing** private CSV path outside the website.
The generator refuses to overwrite either file and never logs codes or matches.

```powershell
node generate-exchange.mjs exchange.next.json C:\Private\secret-santa-credentials-PRIVATE.csv
```

The private directory must already exist. Review and test the new exchange
privately, then intentionally replace [exchange.json](./exchange.json) with the
new public JSON. Never add the private CSV to version control.
[generate-exchange.mjs](./generate-exchange.mjs) uses rejection-sampled,
cryptographically random Fisher-Yates shuffling, so no final participant can be
stranded with themselves. It generates an independent random passcode per person.

## Development and GitHub Pages

From this folder, preview with Python 3:

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Open `http://localhost:8080`. Run the focused tests with Node.js 20+:

```powershell
node --test draw.test.mjs
```

Push to `main` to test and deploy. Keep **Settings > Pages > Source** set to
**GitHub Actions**. The workflow publishes only the five runtime files:
[index.html](./index.html), [styles.css](./styles.css), [app.mjs](./app.mjs),
[draw.mjs](./draw.mjs), and [exchange.json](./exchange.json).

Tests cover uniqueness, correct credentials, wrong/missing/cross-person
credentials, independent devices, tampering, schema validation, and absence
of plaintext credentials or assignment fields in the public data.
