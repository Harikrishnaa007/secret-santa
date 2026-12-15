# The Merry Little Exchange

A festive, responsive Secret Santa site for Alka, Harikrishnaa, Iksha, Pranil,
Kalpita, Shruti D, Shruti M, Chetan, Ashwini, Vaishali, and Mahesh.
No dependencies, subscriptions, accounts, or backend required.

## Host on GitHub Pages

1. Create a GitHub repository called `secret-santa` with a `main` branch.
   A public repository works with GitHub Free. The roster will be public, so
   get your team's consent before publishing it. Private Pages availability
   depends on your GitHub plan.
2. Upload the contents of this folder to the repository root, including
   `.github/workflows/pages.yml`. Do not upload the enclosing folder or ZIP.
   GitHub's web upload may omit dot-folders: if necessary, use **Add file >
   Create new file**, enter `.github/workflows/pages.yml`, and paste its contents.
   Never upload an organizer backup or invitation links.
3. Open **Settings > Pages > Build and deployment**, and choose **GitHub Actions**.
4. Open **Actions > Test and deploy Secret Santa > Run workflow** on `main`
   (or push another commit). The workflow tests the draw and deploys the site.
5. After deployment succeeds, open the Pages URL shown in the workflow or Pages
   settings, usually `https://YOUR-USERNAME.github.io/secret-santa/`.
   Enable **Enforce HTTPS** if offered.

Alternative: choose **Deploy from a branch**, select `main` and `/ (root)`.
The site also works as plain static files without the workflow.

## Run the exchange

1. One organizer opens the hosted HTTPS site, sets an exchange name and optional
   gift budget/date, and presses **Draw the names** once.
2. Download the **private backup** and confirm the file saved.
3. Use **Copy invite** (or **Share** on supported devices) to send each teammate
   only their own link through a private message.
4. Each teammate opens their link on a phone or laptop and presses
   **Unwrap my secret**. Reopening the link always shows the same person.
5. To retrieve invitations later, open the same website and use
   **Restore your backup**. Restoring never redraws matches.

Every draw is a random derangement: all 11 people give exactly once, receive
exactly once, and never get themselves. Reciprocal matches are allowed.
Rejection-sampled Fisher-Yates uses cryptographic randomness and permits all
valid draws rather than restricting everyone to one circular chain.

## Privacy and limitations

- Each invitation carries only that person's encrypted assignment. AES-GCM
  ciphertext and its unique key are in the URL fragment, which is not sent to
  GitHub Pages as part of the HTTP request.
- **The whole invitation is a bearer secret, not authentication.** Anyone with
  a link (including the organizer) can reveal its match. Encryption does not
  stop the holder from reading or modifying their own invitation.
- No analytics, external fonts, third-party scripts, cookies, or local-storage
  draws. The page holds the organizer's links in memory until closed.
- The private backup contains every invitation and therefore can expose every
  match. Keep it out of GitHub, shared drives, group chats, and screenshots.
- There is no central database, identity check, link revocation, or global
  “one exchange only” lock. Anyone can create a separate draw; it does not
  change old links. Designate one organizer and share only one draw.
- If all organizer backups and links are lost, the draw cannot be recovered.
  A replacement draw requires resending every invitation and telling everyone
  to disregard the old links.
- Links work across devices because they contain their own assignments, not
  because devices synchronize storage. Use the final hosted URL before drawing;
  moving the site requires preserving or carefully updating its base URL.
- Host over HTTPS; `localhost` is supported for development. Do not double-click
  the HTML file: JavaScript modules need an HTTP server.

## Local preview and tests

With Python 3 and Node.js 20+ available, from this folder:

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Open `http://localhost:8080`. In another terminal:

```powershell
node --test draw.test.mjs
```

The tests cover 5,000 full-team draws, the two-person edge case, rejected invalid
inputs, encrypted invitation round-trips, tamper rejection, and backup integrity.
The deployment workflow publishes only the four runtime website files.
