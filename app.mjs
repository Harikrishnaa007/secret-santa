import { TEAM, usernameFor, getRecipient } from "./draw.mjs?v=protected-v1";

const $ = selector => document.querySelector(selector);
let revealed = false;
let unlocking = false;

for (const name of TEAM) {
  const option = document.createElement("option");
  option.value = usernameFor(name);
  option.textContent = name;
  $("#teammate").append(option);
}

function updateLegacyNotice() {
  $("#legacy-notice").hidden = !location.hash.startsWith("#gift");
}

addEventListener("hashchange", updateLegacyNotice);
updateLegacyNotice();

function hideMatch() {
  revealed = false;
  $("#match").hidden = true;
  $("#recipient-name").textContent = "";
  $("#giver-line").textContent = "";
  $("#button-text").textContent = "Find my person";
  $("#button-spark").textContent = "↗";
  $("#hat-button").setAttribute("aria-expanded", "false");
  $("#santa-form").classList.remove("is-revealed");
  $("#confetti").replaceChildren();
  $("#passcode").value = "";
  $("#passcode").required = true;
}

function updateButtonState() {
  $("#hat-button").disabled = unlocking || (!revealed && !($("#teammate").value && $("#passcode").value.trim()));
}

$("#teammate").addEventListener("change", () => {
  hideMatch();
  $("#notice").hidden = true;
  updateButtonState();
  $("#name-hint").textContent = "Enter your personal passcode to unlock only your own match.";
});

$("#passcode").addEventListener("input", updateButtonState);
addEventListener("pageshow", () => {
  hideMatch();
  updateButtonState();
});
addEventListener("pagehide", hideMatch);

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

$("#santa-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (unlocking) return;
  if (revealed) {
    hideMatch();
    updateButtonState();
    $("#passcode").focus();
    return;
  }
  const username = $("#teammate").value;
  const passcode = $("#passcode").value;
  const giver = TEAM.find(name => usernameFor(name) === username);
  unlocking = true;
  $("#hat-button").disabled = true;
  $("#teammate").disabled = true;
  $("#passcode").disabled = true;
  $("#button-text").textContent = "Santa's checking the nice list...";
  $("#notice").hidden = true;
  try {
    const response = await fetch("./exchange.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`The protected exchange could not be loaded (HTTP ${response.status}). Please try again.`);
    const recipient = await getRecipient(await response.json(), username, passcode);
    $("#giver-line").textContent = `${giver}, you're Secret Santa for`;
    $("#recipient-name").textContent = recipient;
    $("#match").hidden = false;
    $("#button-text").textContent = "Hide my person";
    $("#button-spark").textContent = "♡";
    $("#hat-button").setAttribute("aria-expanded", "true");
    $("#santa-form").classList.add("is-revealed");
    revealed = true;
    $("#passcode").value = "";
    $("#passcode").required = false;
    celebrate();
  } catch (error) {
    $("#notice").textContent = `Santa couldn't open the hat: ${error.message}`;
    $("#notice").hidden = false;
    $("#button-text").textContent = "Try the hat again";
  } finally {
    unlocking = false;
    $("#teammate").disabled = false;
    $("#passcode").disabled = false;
    updateButtonState();
  }
});
