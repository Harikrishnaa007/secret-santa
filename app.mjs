import { TEAM, createAssignments, makeInvitation, openInvitation, validateBackup } from "./draw.mjs";

const $ = selector => document.querySelector(selector);
let backup = null;
let backedUp = false;
let invitation = null;
let noticeTimer;

function notify(message, error = false) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = message;
  $("#notice").classList.toggle("error", error);
  $("#notice").hidden = false;
  noticeTimer = setTimeout(() => { $("#notice").hidden = true; }, error ? 14000 : 6000);
}

function avatar(name, index) {
  const el = document.createElement("span");
  el.className = `avatar ${["", "rose", "gold"][index % 3]}`;
  el.textContent = name.split(" ").map(part => part[0]).join("");
  el.setAttribute("aria-hidden", "true");
  return el;
}

TEAM.forEach((name, index) => {
  const li = document.createElement("li");
  li.append(avatar(name, index), document.createTextNode(name));
  $("#team-list").append(li);
});

function celebrate() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  $("#confetti").replaceChildren();
  for (let i = 0; i < 45; i++) {
    const piece = document.createElement("i");
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = ["#b63440", "#204e3f", "#c5a15b", "#e7c7ac"][i % 4];
    piece.style.animationDelay = `${Math.random() * .5}s`;
    $("#confetti").append(piece);
  }
  setTimeout(() => $("#confetti").replaceChildren(), 3500);
}

function manualCopy(row, url) {
  let field = row.querySelector(".copy-field");
  if (!field) {
    field = document.createElement("div");
    field.className = "copy-field";
    const label = document.createElement("label");
    label.textContent = "Copy this private link manually (Ctrl/Cmd+C, or long-press on phone)";
    const input = document.createElement("input");
    input.readOnly = true;
    input.value = url;
    label.append(input);
    field.append(label);
    row.append(field);
  }
  const input = field.querySelector("input");
  input.focus();
  input.select();
}

function showResults() {
  $("#invitation-list").replaceChildren();
  backup.invitations.forEach(({ giver, url }, index) => {
    const row = document.createElement("li");
    const person = document.createElement("span");
    person.className = "invite-person";
    person.append(avatar(giver, index), document.createTextNode(giver));
    const buttons = document.createElement("div");
    buttons.className = "invite-buttons";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "button secondary";
    copy.textContent = "Copy invite";
    copy.setAttribute("aria-label", `Copy invitation for ${giver}`);
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(url);
        notify(`Invitation for ${giver} copied. Send it only to ${giver}.`);
      } catch {
        manualCopy(row, url);
        notify("Clipboard access was unavailable. Your private link is selected for manual copying.", true);
      }
    });
    buttons.append(copy);
    if (navigator.share) {
      const share = document.createElement("button");
      share.type = "button";
      share.className = "button secondary";
      share.textContent = "Share";
      share.setAttribute("aria-label", `Share invitation for ${giver}`);
      share.addEventListener("click", async () => {
        try {
          await navigator.share({ title: "Your Secret Santa invitation", text: `${giver}, a little holiday secret is waiting for you. Keep this link private!`, url });
        } catch (error) {
          if (error.name !== "AbortError") notify(`Couldn't share this invitation: ${error.message}. Use Copy invite instead.`, true);
        }
      });
      buttons.append(share);
    }
    row.append(person, buttons);
    $("#invitation-list").append(row);
  });
  $("#results").hidden = false;
  $("#draw-button").disabled = true;
  $("#draw-button").textContent = "Draw complete · invitations below ✓";
  $("#draw-form").querySelectorAll("input").forEach(input => { input.disabled = true; });
  $("#restore-button").disabled = true;
  $("#results-heading").focus();
  $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
}

$("#draw-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (backup) return;
  if (!globalThis.isSecureContext || !crypto.subtle) {
    notify("Open this site over HTTPS (or localhost for development) to create secure invitations.", true);
    return;
  }
  if (!$("#event-name").value.trim()) {
    notify("Give your exchange a name before drawing.", true);
    $("#event-name").focus();
    return;
  }
  $("#draw-button").disabled = true;
  $("#draw-button").textContent = "Wrapping your secrets…";
  try {
    const details = {
      version: 1,
      drawId: crypto.randomUUID(),
      event: $("#event-name").value.trim(),
      budget: $("#budget").value.trim(),
      date: $("#gift-date").value,
    };
    const invitations = await Promise.all(createAssignments(TEAM).map(async pair => ({
      giver: pair.giver,
      url: await makeInvitation({ ...details, ...pair }, location.href),
    })));
    backup = { version: 1, invitations };
    backedUp = false;
    showResults();
    celebrate();
    notify("All 11 matches are ready. Download your private backup, then share each invitation individually.");
  } catch (error) {
    $("#draw-button").disabled = false;
    $("#draw-button").textContent = "Draw the names ↗";
    notify(`The draw could not be completed: ${error.message}. No invitations have been shared.`, true);
  }
});

$("#download-button").addEventListener("click", () => {
  if (!backup) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "secret-santa-PRIVATE-backup.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  backedUp = true;
  notify("Backup download requested. Check that the file saved and keep it private.");
});

$("#restore-button").addEventListener("click", () => $("#restore-file").click());
$("#restore-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 100000) throw new Error("The backup file is too large.");
    const restored = await validateBackup(JSON.parse(await file.text()), location.href);
    backup = restored;
    backedUp = true;
    showResults();
    notify("Your original invitations are restored. No new names were drawn.");
  } catch (error) {
    notify(`Could not restore the backup: ${error.message}`, true);
  } finally {
    event.target.value = "";
  }
});

addEventListener("beforeunload", event => {
  if (backup && !backedUp) {
    event.preventDefault();
    event.returnValue = "";
  }
});

$("#reveal-button").addEventListener("click", () => {
  if (!invitation) return;
  $("#recipient-name").textContent = invitation.recipient;
  $("#match").hidden = false;
  $("#reveal-prompt").hidden = true;
  $("#reveal-button").hidden = true;
  $("#hide-button").hidden = false;
  $("#hide-button").focus();
  celebrate();
});

$("#hide-button").addEventListener("click", () => {
  $("#match").hidden = true;
  $("#recipient-name").textContent = "";
  $("#reveal-prompt").hidden = false;
  $("#reveal-button").hidden = false;
  $("#hide-button").hidden = true;
  $("#reveal-button").focus();
});

async function route() {
  const hasGift = location.hash.startsWith("#gift");
  $("#organizer-view").hidden = hasGift;
  $("#recipient-view").hidden = true;
  $("#invalid-view").hidden = true;
  invitation = null;
  $("#match").hidden = true;
  $("#recipient-name").textContent = "";
  $("#reveal-prompt").hidden = false;
  $("#reveal-button").hidden = false;
  $("#hide-button").hidden = true;
  if (!hasGift) return;
  try {
    invitation = await openInvitation(location.hash);
    $("#recipient-intro").textContent = `Hey ${invitation.giver}! You're invited to ${invitation.event}. Your Secret Santa mission is sealed below.`;
    $("#event-details").replaceChildren();
    for (const text of [
      invitation.budget ? `Gift budget: ${invitation.budget}` : "",
      invitation.date ? `Gift day: ${new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(`${invitation.date}T12:00:00`))}` : "",
    ].filter(Boolean)) {
      const chip = document.createElement("span");
      chip.className = "detail-chip";
      chip.textContent = text;
      $("#event-details").append(chip);
    }
    $("#recipient-view").hidden = false;
    $("#recipient-heading").focus();
  } catch (error) {
    $("#invalid-view").hidden = false;
    notify(`This invitation couldn't be opened: ${error.message}`, true);
  }
}

addEventListener("hashchange", route);
route();
