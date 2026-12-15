import { TEAM, getRecipient } from "./draw.mjs";

const $ = selector => document.querySelector(selector);
let revealed = false;

for (const name of TEAM) {
  const option = document.createElement("option");
  option.value = name;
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
}

$("#teammate").addEventListener("change", () => {
  hideMatch();
  $("#notice").hidden = true;
  $("#hat-button").disabled = !$("#teammate").value;
  $("#name-hint").textContent = `Ready, ${$("#teammate").value}? There's a little secret in the hat.`;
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

$("#santa-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (revealed) {
    hideMatch();
    return;
  }
  const giver = $("#teammate").value;
  $("#hat-button").disabled = true;
  $("#teammate").disabled = true;
  $("#button-text").textContent = "Santa's checking the nice list...";
  $("#notice").hidden = true;
  try {
    const recipient = await getRecipient(giver);
    $("#giver-line").textContent = `${giver}, you're Secret Santa for`;
    $("#recipient-name").textContent = recipient;
    $("#match").hidden = false;
    $("#button-text").textContent = "Hide my person";
    $("#button-spark").textContent = "♡";
    $("#hat-button").setAttribute("aria-expanded", "true");
    $("#santa-form").classList.add("is-revealed");
    revealed = true;
    celebrate();
  } catch (error) {
    $("#notice").textContent = `Santa couldn't open the hat: ${error.message}`;
    $("#notice").hidden = false;
    $("#button-text").textContent = "Try the hat again";
  } finally {
    $("#teammate").disabled = false;
    $("#hat-button").disabled = !$("#teammate").value;
  }
});
