# The Merry Little Exchange

Live site: https://harikrishnaa007.github.io/secret-santa/

A festive, responsive Secret Santa site for Alka, Harikrishnaa, Iksha, Pranil,
Kalpita, Shruti D, Shruti M, Chetan, Ashwini, Vaishali, and Mahesh.
No dependencies, accounts, organizer setup, invitation links, or backend.

## How to use

1. Everyone opens the same website on a phone or laptop.
2. Select your own name.
3. Tap the Santa hat / **Find my person** button to reveal your recipient.
4. The same button hides the result. Returning with the same name always reveals
   the same person, regardless of browser, device, visit order, or other visitors.

Every person gives exactly once and receives exactly once. No one gets themselves.
The exchange no longer uses organizer draws, private invitations, or backups.
Old invitation links display a notice directing teammates to the new experience;
old assignments are not carried over. Everyone should use this updated exchange.

## How matching stays unique across devices

One randomly generated, public event seed is fixed in [draw.mjs](./draw.mjs).
SHA-256 ranks the team into a deterministic shuffled order. If anyone would get
themselves, the entire permutation is retried using the next round number.
Every browser computes the same complete, valid assignment and reveals only
the selected teammate's recipient.

This is deliberately **not a fresh independent random pick on each click**:
independent picks on different devices could repeat recipients or strand the
last person. The shared shuffled assignment avoids both, without a database.
Repeated clicks never redraw or swap anyone.

Keep the event seed and team order unchanged while the exchange is active.
Changing either can change everyone's recipient and must be treated as starting
a new exchange, with a clear announcement to the team. Reciprocal matches are
allowed.

## Privacy

This is a **trust-based team activity**, not an authenticated or access-controlled
system. Teammates must select only their own name. Someone selecting another name,
or inspecting the public website's source, can discover other matches.
The event seed is not a secret or credential. Real identity enforcement and
confidential server-held assignments would require sign-in and a backend.

There are no cookies, local-storage assignments, analytics, external fonts, or
third-party scripts. Names and the matching algorithm are public on GitHub.
JavaScript and HTTPS (or localhost during development) are required.

## GitHub Pages deployment

The existing repository publishes from `main` through GitHub Actions.
Push an update to run the matching tests and deploy automatically.
In **Settings > Pages**, keep **Build and deployment > Source** set to
**GitHub Actions**. The workflow publishes only the four runtime website files.

To host a copy, upload this folder's contents to your repository root, including
[.github/workflows/pages.yml](./.github/workflows/pages.yml), select GitHub Actions
as the Pages source, then run **Test and deploy Secret Santa** from **Actions**.
Never reuse the same event seed and roster if you intend a different exchange.

## Local preview and tests

With Python 3 and Node.js 20+ available, from this folder:

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Open `http://localhost:8080`. In another terminal:

```powershell
node --test draw.test.mjs
```

Tests cover the live eleven-person assignment, independent devices, repeat visits,
visit order, 250 other event seeds, the two-person edge case, and invalid inputs.
