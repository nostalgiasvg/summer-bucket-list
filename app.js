/* =====================================================
   BUCKET LIST · Windows 95/Y2K  ·  Lógica
   ===================================================== */

const COOLDOWN_MS = 60 * 60 * 1000;
const ROLL_MS     = 2200;

const K_LAST    = "bucketlist:last";
const K_RESULT  = "bucketlist:result";
const K_MUTE    = "bucketlist:mute";
const K_HISTORY = "bucketlist:history"; // array de misiones ya mostradas

const SCRAMBLE = "!<>-_\\/[]{}—=+*^?#________";

const el = {
  missionText: document.getElementById("missionText"),
  label:       document.getElementById("resultLabel"),
  titleText:   document.getElementById("titleText"),
  statusText:  document.getElementById("statusText"),
  btn:         document.getElementById("rollBtn"),
  btnText:     document.getElementById("btnText"),
  cooldown:    document.getElementById("cooldown"),
  timer:       document.getElementById("timer"),
  barFill:     document.getElementById("barFill"),
  mute:        document.getElementById("muteBtn"),
  clock:       document.getElementById("clock"),
};

const list = Array.isArray(window.BUCKET_LIST) ? window.BUCKET_LIST : [];
let cdInterval = null;
let muted = localStorage.getItem(K_MUTE) === "1";

// =====================================================
//  SONIDO — estilo Windows / MSN (ondas sine, sin arcade)
// =====================================================
let audioCtx = null;

function getCtx() {
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

// Tono sine limpio con fade-out suave (todos los sonidos Windows son así)
function playTone(freq, dur, vol = 0.07) {
  if (muted) return;
  try {
    const ctx = getCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch(e) {}
}

// Click corto de ruido blanco → simula búsqueda en disco duro / teclado
function playClick() {
  if (muted) return;
  try {
    const ctx = getCtx();
    const dur = 0.012;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.035, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(g); g.connect(ctx.destination);
    src.start();
  } catch(e) {}
}

// MSN Messenger "nuevo mensaje": dos notas ascendentes limpias (D5 → A5)
function msnNotify() {
  playTone(587, 0.16);
  setTimeout(() => playTone(880, 0.22), 140);
}

// Windows "ding" de notificación: una nota limpia, suave, larga
function windowsDing() {
  playTone(800, 0.45, 0.06);
}

// Click sutil para toggle de mute
function windowsClick() {
  playTone(1000, 0.12, 0.04);
}

// =====================================================
//  RELOJ
// =====================================================
function updateClock() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  el.clock.textContent = `${h}:${m}`;
}

// =====================================================
//  ARRANQUE
// =====================================================
function init() {
  updateMuteLabel();
  updateClock();
  setInterval(updateClock, 10000);

  if (list.length === 0) {
    el.label.textContent = "ERROR";
    el.missionText.textContent = "No hay actividades en bucketlist.js";
    setStatus("Error: database empty");
    el.btn.disabled = true;
    return;
  }

  const last = Number(localStorage.getItem(K_LAST) || 0);
  const elapsed = Date.now() - last;

  if (last && elapsed < COOLDOWN_MS) {
    const saved = localStorage.getItem(K_RESULT);
    if (saved) {
      el.label.textContent = "MISIÓN ASIGNADA";
      el.missionText.textContent = saved;
      el.missionText.classList.add("result-active");
    }
    setStatus("Mission in progress. Stand by.");
    startCooldown(COOLDOWN_MS - elapsed);
  }

  el.btn.addEventListener("click", onRoll);
  el.mute.addEventListener("click", toggleMute);
}

function setStatus(txt) { el.statusText.textContent = txt; }

// =====================================================
//  ANTI-REPETICIÓN
//  Guarda historial en localStorage. No repite ninguna
//  opción hasta haber pasado por todas. Entonces reinicia.
// =====================================================
function pickMission() {
  let history = JSON.parse(localStorage.getItem(K_HISTORY) || "[]");
  let available = list.filter(item => !history.includes(item));

  if (available.length === 0) {
    // Ciclo completo: se han visto todas. Reiniciamos.
    history = [];
    available = [...list];
    setStatus("Ciclo completo. Reiniciando lista...");
  }

  const winner = available[Math.floor(Math.random() * available.length)];
  history.push(winner);
  localStorage.setItem(K_HISTORY, JSON.stringify(history));
  return winner;
}

// =====================================================
//  TIRADA
// =====================================================
function onRoll() {
  if (el.btn.disabled) return;
  el.btn.disabled = true;
  el.btnText.textContent = "PROCESSING...";
  el.label.textContent = "SEARCHING DATABASE";
  el.titleText.textContent = "bucket_list.exe — PROCESSING...";
  el.missionText.classList.remove("result-active");
  setStatus("Searching mission database...");

  const winner = pickMission();
  const start = Date.now();

  function tick() {
    const t = Date.now() - start;
    const progress = t / ROLL_MS;

    el.missionText.textContent = list[Math.floor(Math.random() * list.length)];
    playClick();

    if (progress >= 1) return finishRoll(winner);
    const delay = 48 + progress * progress * 300;
    setTimeout(tick, delay);
  }
  tick();
}

function finishRoll(winner) {
  el.titleText.textContent = "bucket_list.exe — MISIÓN ASIGNADA";
  el.label.textContent = "MISIÓN ASIGNADA";
  setStatus("Mission assigned. Good luck.");
  revealText(winner);
  msnNotify();

  localStorage.setItem(K_LAST, String(Date.now()));
  localStorage.setItem(K_RESULT, winner);
  startCooldown(COOLDOWN_MS);
}

// Efecto "descifrado" letra a letra
function revealText(text) {
  el.missionText.classList.add("result-active");
  const chars = text.split("");
  let frame = 0;
  const total = 22;

  const anim = setInterval(() => {
    const revealed = Math.floor((frame / total) * chars.length);
    el.missionText.textContent = chars.map((c, i) => {
      if (i < revealed || c === " ") return c;
      return SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)];
    }).join("");
    frame++;
    if (frame > total) {
      clearInterval(anim);
      el.missionText.textContent = text;
      el.btnText.textContent = "EN ESPERA...";
    }
  }, 45);
}

// =====================================================
//  TEMPORIZADOR 1H
// =====================================================
function startCooldown(remaining) {
  el.cooldown.hidden = false;
  el.btn.disabled = true;

  const end = Date.now() + remaining;

  function update() {
    const left = end - Date.now();
    if (left <= 0) return endCooldown();

    const totalSec = Math.ceil(left / 1000);
    const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    el.timer.textContent = `${m}:${s}`;
    el.barFill.style.width = (left / COOLDOWN_MS * 100) + "%";
  }

  update();
  cdInterval = setInterval(update, 250);
}

function endCooldown() {
  clearInterval(cdInterval);
  el.cooldown.hidden = true;
  el.btn.disabled = false;
  el.btnText.textContent = "GENERATE MISSION";
  el.label.textContent = "READY FOR NEW MISSION";
  el.titleText.textContent = "bucket_list.exe — GENERADOR DE MISIONES";
  setStatus("Ready");
  windowsDing();
}

// =====================================================
//  MUTE
// =====================================================
function toggleMute() {
  muted = !muted;
  localStorage.setItem(K_MUTE, muted ? "1" : "0");
  updateMuteLabel();
  if (!muted) windowsClick();
}
function updateMuteLabel() {
  el.mute.textContent = muted ? "🔇" : "🔊";
}

init();
