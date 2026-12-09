// Sentra prototype: Detect (before), Shield (during), Evidence (after).
// The case is kept in this browser's localStorage only.

import { readScreenshots, readChatScreenshots } from "./profile-ocr.js";

const STORAGE_KEY = "sentra-case-v1";
const $ = (selector) => document.querySelector(selector);

// ---------- State ----------
function freshState() {
  return { caseId: String(Math.floor(1000 + Math.random() * 9000)), radar: null, chat: [], chatScreenshots: [], collected: [], notes: "", demoStep: 0 };
}
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.chat)) {
      if (!Array.isArray(saved.chatScreenshots)) saved.chatScreenshots = [];
      return saved;
    }
    return null;
  } catch {
    return null;
  }
}
let state = loadState() || freshState();
const saveState = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast("Browser storage is full — older screenshots may not be saved.");
  }
};

// ---------- Helpers ----------
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const formatNumber = (n) => Number(n).toLocaleString("en-US");
const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const formatTimeShort = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

let toastTimer;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2800);
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- Tabs: vertical timeline rail, animated with GSAP ----------
const gsap = window.gsap;
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ANIMATE = Boolean(gsap) && !REDUCED;
// A tab click during an entrance takes over the same properties instead of fighting it.
if (gsap) gsap.defaults({ overwrite: "auto" });
const rail = document.querySelector(".rail");
const tabs = [...document.querySelectorAll(".tab")];
const band = document.querySelector(".tab-band");
const waveSvg = document.querySelector(".wave");
const waveBase = document.querySelector(".wave-base");
const waveLive = document.querySelector(".wave-live");
let nodeLengths = [];
let waveLength = 0;
let activeIndex = 0;

// Builds the wavy line through the three nodes; each stretch bulges to the other side.
function layoutWave() {
  // Offsets, not bounding boxes: they ignore the transforms GSAP is animating.
  const box = { width: rail.clientWidth, height: rail.clientHeight };
  const navEl = document.querySelector(".timeline");
  const nav = { top: navEl.offsetTop, bottom: navEl.offsetTop + navEl.offsetHeight };
  const nodes = tabs.map((tab) => {
    const node = tab.querySelector(".tab-node");
    return { x: tab.offsetLeft + node.offsetLeft + node.offsetWidth / 2, y: tab.offsetTop + node.offsetTop + node.offsetHeight / 2 };
  });
  const x = nodes[0].x, amp = 30;
  const points = [{ x: x + 10, y: nav.top + 20 }, ...nodes, { x: x + 10, y: nav.bottom + 10 }];
  let d = `M${points[0].x} ${points[0].y}`;
  const segments = [];
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1], q = points[i], dy = q.y - p.y, side = i % 2 ? -1 : 1;
    const seg = ` C${p.x + side * amp} ${p.y + dy * 0.3} ${q.x + side * amp} ${q.y - dy * 0.3} ${q.x} ${q.y}`;
    d += seg;
    segments.push(d);
  }
  waveSvg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  waveBase.setAttribute("d", d);
  waveLive.setAttribute("d", d);
  const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
  waveSvg.appendChild(probe);
  nodeLengths = nodes.map((_, i) => { probe.setAttribute("d", segments[i]); return probe.getTotalLength(); });
  probe.remove();
  waveLength = waveLive.getTotalLength();
  waveLive.style.strokeDasharray = waveLength;
}

function bandTarget(tab) {
  return { y: tab.offsetTop, height: tab.offsetHeight };
}

function placeRail(index, animate) {
  const target = bandTarget(tabs[index]);
  const offset = waveLength - nodeLengths[index];
  if (animate && ANIMATE) {
    gsap.to(band, { y: target.y, height: target.height, duration: 0.6, ease: "power3.inOut" });
    gsap.to(waveLive, { strokeDashoffset: offset, duration: 0.9, ease: "power2.inOut" });
    gsap.fromTo(tabs[index].querySelector(".tab-node"), { scale: 0.3 }, { scale: 1, duration: 0.7, ease: "back.out(2.6)", delay: 0.25 });
    gsap.fromTo(tabs[index].querySelector(".tab-title"), { x: -10 }, { x: 0, duration: 0.5, ease: "power3.out" });
  } else {
    band.style.transform = `translateY(${target.y}px)`;
    band.style.height = `${target.height}px`;
    waveLive.style.strokeDashoffset = offset;
  }
}

function showPanel(name) {
  const index = Math.max(0, tabs.findIndex((tab) => tab.dataset.panel === name));
  const changed = index !== activeIndex;
  activeIndex = index;
  tabs.forEach((tab, i) => {
    const active = i === index;
    tab.classList.toggle("active", active);
    tab.classList.toggle("done", i < index);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  let shown = null;
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.hidden = panel.id !== `panel-${name}`;
    if (!panel.hidden) shown = panel;
  });
  if (nodeLengths.length) placeRail(index, changed);
  if (changed && ANIMATE && shown) {
    const parts = [shown.querySelector(".panel-head"), ...shown.querySelectorAll(":scope > div > *, :scope > .card, :scope > .report:not([hidden])")];
    gsap.fromTo(parts, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: "power3.out", stagger: 0.07, clearProps: "transform,opacity,visibility" });
  }
  window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
}
tabs.forEach((tab) => tab.addEventListener("click", () => showPanel(tab.dataset.panel)));
// Arrow keys move between the three tools (vertical tablist).
document.querySelector(".timeline").addEventListener("keydown", (event) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const next = tabs[(activeIndex + step + tabs.length) % tabs.length];
  next.focus();
  showPanel(next.dataset.panel);
});

function initRail() {
  layoutWave();
  placeRail(activeIndex, false);
  if (!ANIMATE) return;
  // Entrance: the line draws down to the current step, then the rows settle in.
  gsap.timeline({ defaults: { ease: "power3.out" } })
    .from(".brand", { y: -12, autoAlpha: 0, duration: 0.5 })
    .fromTo(waveLive, { strokeDashoffset: waveLength }, { strokeDashoffset: waveLength - nodeLengths[activeIndex], duration: 1.1, ease: "power2.inOut" }, 0.1)
    .from(waveBase, { autoAlpha: 0, duration: 0.8 }, 0.1)
    .from(tabs, { x: -24, autoAlpha: 0, duration: 0.6, stagger: 0.1 }, 0.25)
    .from(band, { scaleX: 0, transformOrigin: "left center", duration: 0.6 }, 0.45)
    .from(".rail-foot", { y: 12, autoAlpha: 0, duration: 0.5 }, 0.6);
}
document.fonts.ready.then(initRail);
// Redraw the line whenever the rail's layout moves (window resize, zoom, late fonts,
// the AI badge text changing, a tab description wrapping), so it always runs through the dots.
let relayoutFrame = 0;
let railSignature = "";
function relayoutRail() {
  cancelAnimationFrame(relayoutFrame);
  relayoutFrame = requestAnimationFrame(() => {
    // Skip when nothing moved, so the entrance animation is not cut short.
    const signature = [rail.clientWidth, rail.clientHeight, ...tabs.map((tab) => `${tab.offsetTop}:${tab.offsetHeight}`)].join(",");
    if (signature === railSignature) return;
    railSignature = signature;
    if (!nodeLengths.length) return;
    if (gsap) gsap.killTweensOf([band, waveLive]);
    layoutWave();
    placeRail(activeIndex, false);
  });
}
window.addEventListener("resize", relayoutRail);
if ("ResizeObserver" in window) {
  const railObserver = new ResizeObserver(relayoutRail);
  [rail, document.querySelector(".timeline"), ...tabs].forEach((el) => railObserver.observe(el));
}
document.fonts.addEventListener?.("loadingdone", relayoutRail);

// Deep links: #detect, #shield or #evidence open that tool directly.
const HASH_PANELS = { "#detect": "radar", "#shield": "fa5", "#evidence": "dossier" };
if (HASH_PANELS[location.hash]) showPanel(HASH_PANELS[location.hash]);

// ---------- AI status ----------
let aiOn = false;
let aiName = "AI";
let lookupConnected = {}; // platforms with official API keys on the server: { X: true, … }
fetch("/api/status")
  .then((r) => r.json())
  .then((status) => {
    aiOn = Boolean(status.ai);
    aiName = status.provider || "AI";
    lookupConnected = status.lookup || {};
    showConnectedApis();
    const badge = $("#ai-badge");
    badge.textContent = aiOn ? `AI on · ${aiName}` : "Offline mode · scripted replies";
    badge.className = `badge ${aiOn ? "on" : "off"}`;
  })
  .catch(() => {
    const badge = $("#ai-badge");
    badge.textContent = "Offline mode · scripted replies";
    badge.className = "badge off";
  });

// =====================================================================
// 01 · RADAR
// =====================================================================
// Reading a real profile automatically needs an agreement with the platform (Instagram, TikTok…),
// so this prototype uses demo data for the example link and, for any other link, analyzes the
// link itself plus whatever the victim adds under "Add what you saw".
const EXAMPLE_LINK = "https://www.instagram.com/adam.style_22/";
const DEMO_PROFILES = {
  "instagram:adam.style_22": {
    age: 4, posts: 2, followers: 180, following: 5100, photo: true, asked: true, move: false, mutual: false,
    // What a reverse image search on the profile photo would return (demo data, no real accounts are looked up).
    photoMatches: [
      { platform: "Instagram", handle: "@yassine.ph0to", name: "Yassine", note: "Created 3 weeks ago" },
      { platform: "TikTok", handle: "@rayan_off.77", name: "Rayan", note: "Created 2 months ago" },
      { platform: "Facebook", handle: "@mehdi.page.5521", name: "Mehdi", note: "Reported as fake twice" },
      { platform: "Snapchat", handle: "@adam.x2026", name: "Adam", note: "Same first name as this profile" },
      { platform: "Instagram", handle: "@adam_style.backup", name: "Adam", note: "Account deleted" },
    ],
    photoUrl: "demo/profile-photo.svg", // illustrated, fictional person
    photoOrigin: "Oldest copy online: a 2023 modeling portfolio. The photo was most likely stolen.",
  },
};

const PLATFORMS = {
  "instagram.com": "Instagram",
  "tiktok.com": "TikTok",
  "facebook.com": "Facebook",
  "fb.com": "Facebook",
  "x.com": "X",
  "twitter.com": "X",
  "snapchat.com": "Snapchat",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "threads.net": "Threads",
  "threads.com": "Threads",
  "reddit.com": "Reddit",
  "github.com": "GitHub",
  "twitch.tv": "Twitch",
  "linkedin.com": "LinkedIn",
};
const NOT_PROFILE_PATHS = new Set(["p", "reel", "reels", "explore", "stories", "video", "watch", "groups", "share", "status"]);

function parseProfileLink(raw) {
  const text = raw.trim();
  if (!text) return null;
  if (/^@?[a-z0-9._]{2,30}$/i.test(text) && !text.includes(".")) {
    return { platform: "Instagram", handle: `@${text.replace(/^@/, "")}`, link: text };
  }
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!url.hostname.includes(".")) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|web|mobile)\./, "");
  const platform = PLATFORMS[host] || host;
  const parts = url.pathname.split("/").filter(Boolean);
  let name = parts[0] || host;
  if (platform === "Snapchat" && name === "add" && parts[1]) name = parts[1];
  if (platform === "Facebook" && name === "profile.php") name = url.searchParams.get("id") ? `id.${url.searchParams.get("id")}` : null;
  if (!name) return null;
  if (PLATFORMS[host] && parts.length && NOT_PROFILE_PATHS.has(name.toLowerCase())) {
    name = parts[1] || name;
  }
  return { platform, handle: `@${decodeURIComponent(name).replace(/^@/, "")}`, link: url.href };
}

const readNumber = (id) => {
  const raw = $(id).value.trim();
  return raw === "" ? null : Math.max(0, Number(raw));
};

// Profile photo the victim adds (a screenshot). Kept small and only in this browser.
let uploadedPhoto = "";

function setUploadedPhoto(url) {
  uploadedPhoto = url || "";
  const preview = $("#r-photo-preview");
  preview.innerHTML = uploadedPhoto ? `<img src="${escapeHtml(uploadedPhoto)}" alt="">` : "";
  preview.classList.toggle("has-photo", Boolean(uploadedPhoto));
  $("#r-photo-remove").hidden = !uploadedPhoto;
  $("#r-photo-btn-text").textContent = uploadedPhoto ? "Change photo" : "Add a screenshot of the photo";
}

async function shrinkImage(file, size = 192) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

// "2026-12" from the month field, or null.
function readJoined() {
  const value = $("#r-joined").value;
  return /^\d{4}-\d{2}$/.test(value) ? value : null;
}

let scrapedMeta = {}; // extra scraped/API metadata for the current profile (bio, verified, likes)

function readDetails() {
  return {
    joined: readJoined(),
    private: $("#r-private").checked,
    photoUrl: uploadedPhoto,
    age: readNumber("#r-age"),
    posts: readNumber("#r-posts"),
    followers: readNumber("#r-followers"),
    following: readNumber("#r-following"),
    photo: $("#r-photo").checked,
    asked: $("#r-asked").checked,
    move: $("#r-move").checked,
    mutual: $("#r-mutual").checked,
    photoMatches: $("#r-photo").checked ? readPhotoAccounts().map(withAccountInfo) : [],
    bio: scrapedMeta.bio || "",
    name: scrapedMeta.name || "",
    verified: Boolean(scrapedMeta.verified),
    defaultPhoto: Boolean(scrapedMeta.defaultPhoto),
    likes: scrapedMeta.likes ?? null,
  };
}

// Accounts the victim found with the same photo, one per line (a link or a @handle).
function readPhotoAccounts() {
  return $("#r-photo-accounts")
    .value.split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((line) => {
      const parsed = parseProfileLink(line);
      return parsed ? { platform: parsed.platform, handle: parsed.handle } : { platform: "", handle: line.slice(0, 80) };
    });
}

function syncPhotoAccounts() {
  $("#r-photo-accounts-field").hidden = !$("#r-photo").checked;
}

// How many things the victim told Detect about the profile.
const countDetails = (d) =>
  [d.age, d.posts, d.followers, d.following, d.joined].filter((v) => v !== null && v !== undefined).length +
  [d.photo, d.asked, d.move, d.mutual, d.private].filter(Boolean).length;
const hasDetails = (d) => countDetails(d) > 0 || Boolean(d.photoUrl);

function fillDetails(p) {
  $("#r-joined").value = p.joined || "";
  $("#r-private").checked = Boolean(p.private);
  setUploadedPhoto(p.photoUrl);
  $("#r-age").value = p.age ?? "";
  $("#r-posts").value = p.posts ?? "";
  $("#r-followers").value = p.followers ?? "";
  $("#r-following").value = p.following ?? "";
  $("#r-photo").checked = Boolean(p.photo);
  $("#r-asked").checked = Boolean(p.asked);
  $("#r-move").checked = Boolean(p.move);
  $("#r-mutual").checked = Boolean(p.mutual);
  $("#r-photo-accounts").value = (p.photoMatches || []).map((m) => m.handle).join("\n");
  syncPhotoAccounts();
}

function analyzeProfile(p, source) {
  const signals = [];
  const add = (points, text, extra) => signals.push({ points, text, ...extra });

  if (p.age !== null && p.age !== undefined) {
    if (p.age < 7) add(20, `Account created ${p.age} day${p.age === 1 ? "" : "s"} ago`);
    else if (p.age < 30) add(12, `Account is less than a month old (${p.age} days)`);
  } else if (p.joined) {
    const [year, month] = p.joined.split("-").map(Number);
    const now = new Date();
    const monthsAgo = now.getFullYear() * 12 + now.getMonth() - (year * 12 + month - 1);
    const label = new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    if (monthsAgo === 0) add(20, `Joined this month (${label})`);
    else if (monthsAgo === 1) add(12, `Joined last month (${label})`);
  }
  if (p.private) add(5, "Private account, so you can’t check who is behind it");
  const rawHandle = p.handle.replace(/^@/, "");
  let highFollowingFlagged = false;
  if (p.following !== null && p.followers !== null) {
    if (p.following >= 500 && p.following > 5 * Math.max(p.followers, 1)) {
      add(15, `Follows ${formatNumber(p.following)} accounts, only ${formatNumber(p.followers)} follow back`);
      highFollowingFlagged = true;
    } else if (p.followers < 100 && p.following >= 80 && p.following > 2.5 * Math.max(p.followers, 1)) {
      add(14, `Low followers (${formatNumber(p.followers)}) compared to ${formatNumber(p.following)} following`);
      highFollowingFlagged = true;
    }
  }
  if (p.posts !== null) {
    if (p.posts === 0) add(15, "0 posts on the profile (empty / burner account)");
    else if (p.posts <= 3) add(12, `Only ${p.posts} post${p.posts === 1 ? "" : "s"} on the profile`);
  }
  if (p.photo) {
    const matches = p.photoMatches || [];
    const text = matches.length
      ? `Profile photo found on ${matches.length} other account${matches.length === 1 ? "" : "s"}`
      : "Profile photo found on other accounts";
    add(22, text, matches.length ? { matches, origin: p.photoOrigin || "", photo: p.photoUrl || "" } : {});
  } else if (source === "scrape" && p.defaultPhoto) {
    add(10, "No custom profile photo (default or missing avatar)");
  }
  if (p.asked) add(15, "Asked for intimate content quickly");
  if (p.move) add(8, "Pushed to move to another app or a video call");
  if (p.mutual) add(5, "No mutual friends or followers");

  // URL & handle forensics (works from the link alone)
  if (/\d{2,}$/.test(rawHandle)) add(3, "Handle ends with random numbers");
  if (/\b(backup|priv|private|official|alt|spam|fake|vip|2025|2026)\b|(?:^|[._])(off|real|new)(?:[._]|$)/i.test(rawHandle)) {
    add(8, "Handle contains common burner/impersonation keywords");
  }
  if ((rawHandle.match(/[._]/g) || []).length >= 3 || /[a-z][013457][a-z]/i.test(rawHandle)) {
    add(6, "Handle uses obfuscated characters or excessive separators");
  }
  if (p.link && /^http:\/\//i.test(p.link)) add(10, "Unencrypted link (http:// instead of https://)");
  if (p.link && /\b(bit\.ly|tinyurl\.com|cutt\.ly|is\.gd|rb\.gy|t\.co)\b/i.test(p.link)) {
    add(18, "Shortened URL hides the real destination");
  }
  if (p.link && /\.(xyz|top|click|tk|ml|ga|cf)(?:\/|$)/i.test(p.link)) {
    add(15, "Suspicious domain extension");
  }
  if (p.link && /\b(instagran|faceb00k|tik-tok|snapchatt|twiter)\b/i.test(p.link)) {
    add(25, "Possible lookalike / phishing domain");
  }
  if (source === "scrape" && !p.name && !p.verified) {
    add(6, "No display name found on the profile");
  }

  if (p.bio) {
    const bioHits = [];
    if (/\b(telegram|t\.me\/|whatsapp|wa\.me\/|signal|snap\b|dm\s*(for|me)|msg\s*me)\b/i.test(p.bio)) bioHits.push("off-platform contact");
    if (/\b(backup|2nd\s*acc|second\s*acc|new\s*acc|spam\s*acc|private\s*acc)\b/i.test(p.bio)) bioHits.push("backup/new account");
    if (/\b(bit\.ly|tinyurl|linktr\.ee|t\.co\/|onlyfans)\b|https?:\/\/\S+/i.test(p.bio)) bioHits.push("external link");
    if (bioHits.length) add(10, `Bio contains red-flag keywords (${bioHits.join(", ")})`);
  }

  // Trust signals (reduce false positives on real accounts)
  if (p.verified) add(-25, "Verified account (strong trust signal)");
  if (p.joined) {
    const [year] = p.joined.split("-").map(Number);
    if (new Date().getFullYear() - year >= 2 && (p.posts === null || p.posts >= 15)) {
      add(-10, "Established account age and activity");
    }
  }
  if (!highFollowingFlagged && p.followers !== null && p.following !== null && p.followers >= 200 && p.followers >= p.following) {
    add(-10, "Healthy follower-to-following ratio");
  }

  const score = Math.max(0, Math.min(100, signals.reduce((sum, s) => sum + s.points, 0)));
  const dataPoints = countDetails(p) + (p.verified ? 1 : 0) + (p.bio ? 1 : 0);
  // With the link alone (or one detail) a low score means "we don't know", not "safe".
  const level =
    score >= 65 ? "high" : score >= 35 || signals.some((s) => s.points >= 20) ? "medium" : source !== "demo" && dataPoints < 2 ? "unknown" : "low";
  return { handle: p.handle, platform: p.platform, link: p.link, source, input: p, score, level, signals, at: new Date().toISOString() };
}

const SOURCES = {
  demo: "Demo profile data",
  user: "With the details you added",
  screenshot: "Read from your screenshots. Check the numbers on the left.",
  api: "Official data from the platform",
  scrape: "Scraped from public profile",
  saved: "Saved on this device from your last check",
  link: "From the link only. Add what you saw on the profile for a more accurate score.",
};

const LEVELS = {
  high: { verdict: "High risk: likely scam", color: "var(--danger)", advice: "Stop the conversation and don’t send anything. If you already sent photos and they are asking for money, open Shield now." },
  medium: { verdict: "Medium risk: be careful", color: "var(--warn)", advice: "Don’t share photos or personal details. Try to verify who this person is another way." },
  low: { verdict: "Low risk: no strong red flags", color: "var(--ok)", advice: "No strong red flags, but never send intimate content to someone you haven’t met in person." },
  unknown: {
    verdict: "Not enough information yet",
    color: "var(--ink-3)",
    advice: "Apps are not allowed to read someone’s profile, so Sentra only knows the link. Drop a screenshot of the profile, or add what you see: the date it joined, posts, followers, and whether it is private.",
  },
};

const SAME_PHOTO = `<span class="match-photo" aria-hidden="true"><svg viewBox="0 0 40 40"><rect width="40" height="40" fill="#DCE0FF"/><circle cx="20" cy="15.5" r="7" fill="#3344DD"/><path d="M5 40c1.2-9 7.4-14 15-14s13.8 5 15 14z" fill="#3344DD"/></svg></span>`;

// The demo profile has a picture; accounts the victim types in only get a placeholder.
function photoThumb(url, cls) {
  if (!url) return cls === "match-photo" ? SAME_PHOTO : "";
  return `<span class="${cls}" aria-hidden="true"><img src="${escapeHtml(url)}" alt="" width="40" height="40"></span>`;
}

function renderSignal(s) {
  const ptsLabel = s.points < 0 ? `${s.points}` : `+${s.points}`;
  const ptsCls = s.points < 0 ? "pts trust" : "pts";
  const row = `<span>${escapeHtml(s.text)}</span><span class="${ptsCls}">${ptsLabel}</span>`;
  if (!s.matches?.length) return `<li>${row}</li>`;
  const items = s.matches
    .map((m) => {
      const title = m.name ? escapeHtml(m.name) : escapeHtml(m.handle);
      const sub = [m.name ? m.handle : "", m.note || ""].filter(Boolean).map((t) => `<small>${escapeHtml(t)}</small>`).join("");
      return `<li>${photoThumb(s.photo, "match-photo")}<span class="match-id"><b>${title}</b>${sub}</span>${m.platform ? `<span class="pill">${escapeHtml(m.platform)}</span>` : ""}</li>`;
    })
    .join("");
  return `<li class="has-matches"><div class="signal-row">${row}</div><p class="matches-label">Same photo, different names</p><ul class="matches">${items}</ul>${s.origin ? `<p class="match-origin">${escapeHtml(s.origin)}</p>` : ""}</li>`;
}

function renderRadar() {
  const box = $("#radar-result");
  const r = state.radar;
  if (!r) {
    box.className = "card pad result empty";
    box.innerHTML = `<p class="muted">The risk score appears here.</p>`;
    return;
  }
  const lvl = LEVELS[r.level];
  box.className = "card pad result";
  box.innerHTML = `
    <div class="result-id">${photoThumb(r.input?.photoUrl, "result-photo")}<div><p class="result-handle">${escapeHtml(r.handle)}${r.input?.verified ? ` <span class="pill">Verified</span>` : ""}</p>
    <p class="result-source">${escapeHtml(r.platform || "")} · ${r.source === "api" ? `Official ${escapeHtml(r.platform)} API data` : SOURCES[r.source] || ""}${r.input?.likes != null ? ` · ${formatNumber(r.input.likes)} likes` : ""}</p></div></div>
    ${r.input?.bio ? `<p class="result-bio">${escapeHtml(r.input.bio)}</p>` : ""}
    <p class="result-label">Risk score</p>
    <p class="score level-${r.level}">${r.level === "unknown" ? "?" : `${r.score}%`}</p>
    <p class="verdict">${lvl.verdict}</p>
    <div class="meter" aria-hidden="true"><div class="meter-fill" style="width:0;background:${lvl.color}"></div></div>
    <p class="advice">${lvl.advice}</p>
    ${r.level === "unknown" ? `<div class="actions"><button class="btn primary" type="button" data-add-details>Add what you saw</button></div>` : ""}
    <div class="actions"><button class="btn ${r.level === "high" ? "primary" : "ghost"}" type="button" data-goto="fa5">Being blackmailed? Open Shield <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    ${
      r.signals.length
        ? `<ul class="signals">${r.signals.map(renderSignal).join("")}</ul>`
        : r.level === "unknown" ? "" : `<p class="muted">No red flags found yet.</p>`
    }`;
  requestAnimationFrame(() => (box.querySelector(".meter-fill").style.width = r.level === "unknown" ? "0" : `${r.score}%`));
  box.querySelector("[data-goto]").addEventListener("click", () => showPanel("fa5"));
  box.querySelector("[data-add-details]")?.addEventListener("click", () => {
    $("#r-details").open = true;
    $("#r-details").scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    $("#r-joined").focus({ preventScroll: true });
  });
  const matchRows = box.querySelectorAll(".matches li");
  if (ANIMATE && matchRows.length) gsap.from(matchRows, { x: -10, autoAlpha: 0, duration: 0.45, ease: "power2.out", stagger: 0.07, delay: 0.35, clearProps: "all" });
}

// ---------- Profiles this device already checked ----------
// Once a profile has been checked with details (typed, from screenshots or from an official API),
// Sentra keeps them on this device. Pasting the same link again brings everything back.
const PROFILES_KEY = "sentra-profiles-v1";
function loadProfiles() {
  try {
    return JSON.parse(localStorage.getItem(PROFILES_KEY)) || {};
  } catch {
    return {};
  }
}
function rememberProfile(key, details) {
  const all = loadProfiles();
  all[key] = { ...details, savedAt: new Date().toISOString() };
  const keys = Object.keys(all).sort((a, b) => (all[a].savedAt < all[b].savedAt ? 1 : -1));
  for (const old of keys.slice(30)) delete all[old];
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(all));
  } catch {
    // Storage full: the check still works, it just is not remembered.
  }
}
let formKey = ""; // profile whose details are in the form
let formSnapshot = ""; // the form as it was after the last check
let fromSaved = "";

function runRadar() {
  const parsed = parseProfileLink($("#r-link").value);
  if (!parsed) {
    toast("Paste a profile link from Instagram, TikTok, Facebook, X or Snapchat.");
    return;
  }
  const key = profileKey(parsed);
  const demo = DEMO_PROFILES[key];
  if (demo) fillDetails(demo);
  // Don't reuse the demo numbers, or another profile's official/scraped numbers, for this profile.
  else if (state.radar?.source === "demo") fillDetails({});
  else if ((fromApi && fromApi !== key) || (fromScrape && fromScrape !== key)) clearApiFields();
  if (fromApi !== key) fromApi = "";
  if (fromScrape !== key) fromScrape = "";
  // Another profile than the last one, and the form was not touched since: load what this device
  // remembers about it (or start empty), so one profile's numbers never score another.
  const untouched = JSON.stringify(readDetails()) === formSnapshot;
  const saved = demo ? null : loadProfiles()[key];
  if (!demo && formKey !== key && (untouched || !hasDetails(readDetails()))) {
    fillDetails(saved || {});
    fromSaved = saved ? key : "";
    if (saved) fromScreenshots = false;
  } else if (fromSaved !== key || !untouched) {
    fromSaved = "";
  }
  const details = readDetails();
  const source = demo ? "demo" : fromApi ? "api" : fromScrape ? "scrape" : fromSaved ? "saved" : hasDetails(details) ? (fromScreenshots ? "screenshot" : "user") : "link";
  const photo = demo ? { photoMatches: demo.photoMatches || [], photoOrigin: demo.photoOrigin, photoUrl: demo.photoUrl } : {};
  state.radar = analyzeProfile({ ...details, ...parsed, ...photo }, source);
  saveState();
  renderRadar();
  if (state.radar.level === "unknown") $("#r-details").open = true;
  if (!demo && hasDetails(details)) rememberProfile(key, details);
  formKey = key;
  formSnapshot = JSON.stringify(readDetails());
}

// ---------- Official platform data (only for platforms whose API keys are on the server) ----------
const profileKey = (p) => `${p.platform.toLowerCase()}:${p.handle.replace(/^@/, "").toLowerCase()}`;
let fromApi = ""; // profileKey of the profile whose numbers came from an official API
let fromScrape = ""; // profileKey of the profile whose numbers were scraped from public data
const accountInfo = new Map(); // profileKey → note for accounts that share the photo

const API_LIMITS = { Instagram: "Instagram (Business and Creator accounts)", TikTok: "TikTok (Research API)", X: "X" };

function showConnectedApis() {
  const names = Object.keys(lookupConnected).filter((p) => lookupConnected[p]);
  const line = $("#r-api-line");
  line.hidden = !names.length;
  line.textContent = names.length ? `Connected to official data: ${names.map((p) => API_LIMITS[p] || p).join(", ")}. The numbers fill in by themselves.` : "";
}

// The fields an official lookup fills; the boxes the victim ticked stay.
function clearApiFields() {
  for (const id of ["#r-joined", "#r-posts", "#r-followers", "#r-following"]) $(id).value = "";
  $("#r-private").checked = false;
  setUploadedPhoto("");
  scrapedMeta = {};
}

// Fresh data for a profile: drop what the form held for the previous one (numbers, photo,
// ticked boxes), so one account's photo or followers never show under another's name.
function resetForFetchedProfile(key) {
  if (state.radar?.source === "demo" || formKey !== key) fillDetails({});
  else clearApiFields();
}

async function officialLookup(platform, handle) {
  try {
    const res = await fetch("/api/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform, handle: handle.replace(/^@/, "") }),
    });
    return await res.json();
  } catch {
    return { ok: false, reason: "Sentra’s server did not answer." };
  }
}

async function scrapeProfileLink(parsed) {
  try {
    const res = await fetch("/api/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: parsed.link,
        platform: parsed.platform,
        handle: parsed.handle.replace(/^@/, ""),
      }),
    });
    return await res.json();
  } catch {
    return { ok: false, reason: "Sentra’s server did not answer." };
  }
}

const monthYear = (joined) => {
  const [year, month] = joined.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
};

function withAccountInfo(m) {
  const info = m.platform ? accountInfo.get(profileKey(m)) : null;
  return info ? { ...m, ...info } : m;
}

// Accounts that use the same photo: ask the official APIs about each one (at most 6).
async function lookupPhotoAccounts() {
  if (!$("#r-photo").checked) return;
  const todo = readPhotoAccounts()
    .filter((m) => lookupConnected[m.platform] && !accountInfo.has(profileKey(m)))
    .slice(0, 6);
  await Promise.all(
    todo.map(async (m) => {
      const answer = await officialLookup(m.platform, m.handle);
      if (!answer.ok) {
        if (answer.code === "not_business" || answer.code === "not_found") accountInfo.set(profileKey(m), { note: answer.code === "not_found" ? "Not found: deleted or renamed" : "Personal account" });
        return;
      }
      const f = answer.found;
      const note = [f.joined ? `Joined ${monthYear(f.joined)}` : "", f.followers !== undefined ? `${formatNumber(f.followers)} followers` : "", f.posts !== undefined ? `${formatNumber(f.posts)} posts` : ""]
        .filter(Boolean)
        .join(" · ");
      accountInfo.set(profileKey(m), { name: f.name || undefined, note });
    }),
  );
}

async function checkProfile() {
  const parsed = parseProfileLink($("#r-link").value);
  const key = parsed && profileKey(parsed);
  const status = $("#r-api-status");
  const button = $("#radar-form [type=submit]");
  if (!parsed || (fromApi !== key && fromScrape !== key)) status.textContent = "";
  if (!parsed || DEMO_PROFILES[key]) {
    runRadar();
    return;
  }
  button.disabled = true;
  try {
    let fetched = false;
    if (lookupConnected[parsed.platform] && fromApi !== key) {
      status.textContent = `Asking ${parsed.platform} for ${parsed.handle}…`;
      const answer = await officialLookup(parsed.platform, parsed.handle);
      if (answer.ok) {
        resetForFetchedProfile(key);
        const found = { ...answer.found };
        delete found.handle; // keep the link the victim pasted
        scrapedMeta = { bio: found.bio || "", name: found.name || "", verified: Boolean(found.verified), defaultPhoto: Boolean(found.defaultPhoto), likes: found.likes ?? null };
        const filled = applyFound(found);
        if (found.photo) setUploadedPhoto(found.photo);
        fromApi = key;
        fromScrape = "";
        fromScreenshots = false;
        status.textContent = `From ${parsed.platform}: ${filled.join(", ") || "no numbers shared"}.`;
        fetched = true;
      }
    }
    if (!fetched && fromApi !== key && fromScrape !== key) {
      status.textContent = `Scraping public data from ${parsed.platform}…`;
      const scraped = await scrapeProfileLink(parsed);
      if (scraped.ok) {
        resetForFetchedProfile(key);
        const found = { ...scraped.found };
        delete found.handle;
        scrapedMeta = { bio: found.bio || "", name: found.name || "", verified: Boolean(found.verified), defaultPhoto: Boolean(found.defaultPhoto), likes: found.likes ?? null };
        const filled = applyFound(found);
        if (found.photo) setUploadedPhoto(found.photo);
        if (found.photo) filled.push("profile photo");
        if (found.name) filled.push(`name (${found.name})`);
        if (found.bio) filled.push("bio");
        fromScrape = key;
        fromApi = "";
        fromScreenshots = false;
        status.textContent = `Scraped from ${scraped.platform || parsed.platform}: ${filled.join(", ") || "profile metadata"}.`;
      } else {
        status.textContent = scraped.reason || "Could not scrape public data for this link.";
      }
    }
    if ($("#r-photo").checked) await lookupPhotoAccounts();
  } finally {
    button.disabled = false;
  }
  runRadar();
}

$("#radar-form").addEventListener("submit", (event) => {
  event.preventDefault();
  checkProfile();
});

$("#r-photo").addEventListener("change", syncPhotoAccounts);

$("#r-photo-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast("Choose an image file (a screenshot of the profile photo).");
    return;
  }
  try {
    setUploadedPhoto(await shrinkImage(file));
  } catch {
    toast("This image could not be opened. Try another screenshot.");
  }
});

$("#r-photo-remove").addEventListener("click", () => setUploadedPhoto(""));

// ---------- Fill the details from screenshots (any app), read on this computer ----------
let fromScreenshots = false;

const PROFILE_URLS = {
  Instagram: (h) => `https://www.instagram.com/${h}/`,
  TikTok: (h) => `https://www.tiktok.com/@${h}`,
  X: (h) => `https://x.com/${h}`,
  Facebook: (h) => `https://www.facebook.com/${h}`,
  Snapchat: (h) => `https://www.snapchat.com/add/${h}`,
};

function flash(input) {
  input.classList.add("autofilled");
  setTimeout(() => input.classList.remove("autofilled"), 2600);
}

// Put what the screenshots showed into the form and say what was found.
function applyFound(found) {
  const filled = [];
  const put = (selector, value, label) => {
    const input = $(selector);
    input.value = value;
    flash(input);
    filled.push(label);
  };
  if (found.posts !== undefined) put("#r-posts", found.posts, `${formatNumber(found.posts)} posts`);
  if (found.followers !== undefined) put("#r-followers", found.followers, `${formatNumber(found.followers)} followers`);
  if (found.following !== undefined) put("#r-following", found.following, `${formatNumber(found.following)} following`);
  if (found.joined) {
    const [year, month] = found.joined.split("-").map(Number);
    put("#r-joined", found.joined, `joined ${new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`);
  }
  if (found.private) {
    $("#r-private").checked = true;
    filled.push("private account");
  }
  if (found.handle && !$("#r-link").value.trim()) {
    put("#r-link", (PROFILE_URLS[found.platform] || PROFILE_URLS.Instagram)(found.handle), `@${found.handle}`);
  }
  return filled;
}

async function handleScreenshots(files) {
  const images = [...files].filter((file) => file.type.startsWith("image/")).slice(0, 4);
  if (!images.length) {
    toast("Choose screenshots (image files).");
    return;
  }
  const zone = $("#r-shots");
  const status = $("#r-shots-status");
  zone.classList.add("busy");
  try {
    const { found } = await readScreenshots(images, (message) => (status.textContent = message));
    const filled = applyFound(found);
    if (!filled.length) {
      status.textContent = "No profile numbers found. Try a sharper screenshot of the top of the profile.";
      return;
    }
    fromScreenshots = true;
    status.textContent = `Found ${filled.join(", ")}. Check them below.`;
    $("#r-details").open = true;
    if (parseProfileLink($("#r-link").value)) runRadar();
  } catch {
    status.textContent = "The screenshot reader could not start. Add the details by hand below.";
  } finally {
    zone.classList.remove("busy");
  }
}

$("#r-shots-input").addEventListener("change", (event) => {
  const files = [...event.target.files];
  event.target.value = "";
  handleScreenshots(files);
});

const shotZone = $("#r-shots");
shotZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  shotZone.classList.add("dragover");
});
shotZone.addEventListener("dragleave", () => shotZone.classList.remove("dragover"));
shotZone.addEventListener("drop", (event) => {
  event.preventDefault();
  shotZone.classList.remove("dragover");
  handleScreenshots(event.dataTransfer.files);
});

// Ctrl+V a screenshot anywhere on Detect or Shield (Win+Shift+S, then paste).
document.addEventListener("paste", (event) => {
  const files = [...(event.clipboardData?.files || [])].filter((file) => file.type.startsWith("image/"));
  if (!files.length) return;
  if (!$("#panel-radar").hidden) {
    event.preventDefault();
    handleScreenshots(files);
  } else if (!$("#panel-fa5").hidden) {
    event.preventDefault();
    handleChatScreenshots(files);
  }
});

$("#radar-example").addEventListener("click", () => {
  fromScreenshots = false;
  $("#r-link").value = EXAMPLE_LINK;
  runRadar();
});

// =====================================================================
// 02 · FA5
// =====================================================================
const DEMO_SCRIPT = [
  "Send me more photos tonight or I send the ones I have to your father",
  "You have 2 hours. If you don't, I post them on Facebook and Instagram and tag your family",
  "Ok, if you won't send photos, send 3000 dirhams. RIB 230 780 1234567890123456 78, or call me on 0612345678",
  "The name on the account is Karim Benali. If you can't do RIB, use CashPlus. Follow me on @karim.pay2",
];

// ----- Evidence extraction (runs in the browser, works offline) -----
const PAYMENT_SERVICES =
  /\b(cash\s?plus|wafa\s?cash|western\s?union|money\s?gram|barid\s?(?:cash|bank)|cih|attijari(?:wafa)?|bmce|bank\s?of\s?africa|banque\s?populaire|paypal|binance|usdt|orange\s?money|inwi\s?money)\b/gi;

// Demands for more intimate content, a meeting or a video call (common when the victim is a woman or a girl).
const PHOTO_DEMAND =
  /\b(?:(?:more|other|new|another)\s+(?:photos?|pics?|pictures?|videos?)|send\s+(?:me\s+)?(?:the\s+|your\s+|ur\s+|ya\s+)?(?:old\s+|new\s+|other\s+|private\s+)?(?:ones|pics?|photos?|pictures?|videos?|nudes?)|nudes?|naked|video\s?call|tsawer\s?khrin|sift(?:i|li)?\s+(?:liya\s+)?(?:tsawer|tswira|photos?)|envoie(?:-moi)?\s+(?:tes\s+|les\s+|d'autres\s+)?(?:photos?|vid[ée]os?)|photos?\s+nue?s?)\b/gi;

// Threats to publish or send the content to others ("I will post it on my page", "ghadi nchrha").
const PUBLISH_THREAT = new RegExp(
  [
    String.raw`\b(?:i(?:'ll|'d| will| would| am going to| gonna)?|gonna|going to|or (?:else )?i)\s+(?:post|share|leak|publish|upload|expose|(?:send|show)(?!\s+(?:you|u|ya|me)\b))\b[^.!?\n]{0,70}`,
    String.raw`\b(?:post|share|leak|publish|upload)\w*\s+(?:it|them|everything|anything|your|ur|u|you)\b[^.!?\n]{0,60}`,
    String.raw`\bje\s+vais\s+(?:publier|poster|envoyer|partager|montrer)\b[^.!?\n]{0,60}`,
    String.raw`\b(?:ghadi|ghan|gha)\s*n(?:chr|nchr|nchrha|fde7|fd7|sifet|siftha|pobli|postih)\w*\b[^.!?\n]{0,60}`,
  ].join("|"),
  "gi",
);

function extractEvidence(text, msgIndex) {
  const found = [];
  const push = (type, value, raw) => found.push({ type, value, raw, msgIndex, at: new Date().toISOString() });
  let rest = text;

  // Long digit runs: a Moroccan RIB has 24 digits; other long runs may be card or account numbers.
  for (const match of text.matchAll(/\b\d(?:[\s.-]?\d){15,29}\b/g)) {
    const digits = match[0].replace(/\D/g, "");
    if (digits.length === 24) {
      push("RIB", `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 22)} ${digits.slice(22)}`, match[0]);
    } else {
      push("Account / card number", digits, match[0]);
    }
    rest = rest.replace(match[0], " ");
  }
  for (const match of rest.matchAll(/(?:\+212|00212|\b0)[\s.-]?[5-7](?:[\s.-]?\d){8}\b/g)) {
    push("Phone", match[0].replace(/[\s.-]/g, ""), match[0]);
  }
  for (const match of text.matchAll(/(?:^|\s)(@[a-z0-9._]{3,30})/gi)) {
    push("Linked account", match[1].replace(/\.$/, ""), match[1]);
  }
  for (const match of text.matchAll(/\b(?:smiy(?:a|t|tou|ti)|smit|name|nom)\b[^A-Z\n]{0,25}([A-Z][a-zà-ÿ]+(?:\s+[A-Z][a-zà-ÿ]*){0,2})/g)) {
    const name = match[1].trim().replace(/\.$/, "");
    push("Name", name, name);
  }
  for (const match of text.matchAll(/(\d[\d\s.,]{0,9}?)\s?(dh|dhs|mad|dirhams?|درهم|euros?|eur)\b/gi)) {
    push("Amount demanded", `${match[1].replace(/[\s.,]/g, "")} ${match[2].toUpperCase().startsWith("E") ? "EUR" : "MAD"}`, match[0].trim());
  }
  for (const match of text.matchAll(PHOTO_DEMAND)) {
    push("Demand", "More intimate photos / videos", match[0]);
  }
  // Each distinct threat is kept with the blackmailer's own words, as the police will want them.
  for (const match of text.matchAll(PUBLISH_THREAT)) {
    const quote = match[0].trim().replace(/\s+/g, " ").slice(0, 120);
    push("Threat to publish", `“${quote}”`, match[0]);
  }
  for (const match of text.matchAll(PAYMENT_SERVICES)) {
    push("Payment service", match[1].replace(/\s+/g, " ").toUpperCase(), match[1]);
  }
  for (const match of text.matchAll(/\b(\d{1,3})\s?(sa3a|sa3at|h|heures?|hours?|ayam|iyam|jours?|days?)\b/gi)) {
    push("Deadline given", match[0].trim(), match[0].trim());
  }

  // Keep only what is new for this case.
  const fresh = [];
  for (const item of found) {
    const key = `${item.type}|${item.value.toLowerCase()}`;
    if (!state.collected.some((c) => `${c.type}|${c.value.toLowerCase()}` === key) && !fresh.some((f) => `${f.type}|${f.value.toLowerCase()}` === key)) {
      fresh.push(item);
    }
  }
  return fresh;
}

// ----- Offline reply suggestions, used when the AI is off or unavailable -----
const rejectedSuggestions = new Set();

function offlineReply() {
  const lastThem = [...state.chat].reverse().find((m) => m.from === "them");
  const last = (lastThem?.text || "").toLowerCase();
  const has = (type) => state.collected.some((c) => c.type === type);
  const used = new Set(state.chat.filter((m) => m.from === "us").map((m) => m.text));
  const pick = (options) => options.find((o) => !used.has(o) && !rejectedSuggestions.has(o)) ?? options.find((o) => !used.has(o)) ?? options[0];

  const hasPayment = has("RIB") || has("Phone") || has("Account / card number") || has("Payment service");
  if (has("Name")) {
    return pick([
      "Okay, got it. The bank is closed now, I'll go tomorrow morning. Please wait.",
      "Okay, just give me until tomorrow, I'm still collecting the money from my friends.",
      "I'm in class right now, I can't talk. I'll send it when I get out.",
    ]);
  }
  if (hasPayment) {
    return pick([
      "What's the name on the account? So the transfer doesn't bounce.",
      "Can you give me the full name of the account holder? The bank asks for it.",
    ]);
  }
  if (/(money|cash|pay|dirham|\bdh\b|dhs|\bmad\b|euro|transfer|flous|khal+s|khlas|argent|\d{3,})/.test(last)) {
    return pick([
      "Okay, but I don't have that much money right now. Give me two days to get it. Where do I send it?",
      "Okay, I'm getting the money together. How do I send it, bank transfer (RIB) or CashPlus?",
      "I don't have a bank account, I'll ask a friend to send it. What's your phone number?",
    ]);
  }
  PHOTO_DEMAND.lastIndex = 0;
  if (PHOTO_DEMAND.test(last) || /(meet me|see you|come to|\bnt9ablo|nchoufek)/.test(last)) {
    PHOTO_DEMAND.lastIndex = 0;
    return pick([
      "I can't take photos now, my mother is next to me. Please give me time.",
      "My phone camera is broken, I can't. Please don't send anything to anyone.",
      "I'm scared. What do I have to do so you delete everything?",
    ]);
  }
  if (/(post|share|send|leak|expose|family|friends|facebook|insta|photo|picture|video|fde7|nchr|3a2ila)/.test(last)) {
    return pick([
      "Please don't post anything, I'm begging you. Just give me a little time.",
      "Please wait, I'm scared. Let's talk, but don't share anything.",
    ]);
  }
  return pick([
    "Sorry, I didn't understand. What do I need to do?",
    "I'm here, just give me a little time.",
  ]);
}

// ----- Rendering -----
function renderChat() {
  const log = $("#chat-log");
  const n = state.chat.length;
  $("#chat-count").textContent = n ? `${n} message${n === 1 ? "" : "s"}` : "";
  if (!state.chat.length) {
    log.innerHTML = `<p class="muted chat-empty">No messages yet. Paste the first message you received.</p>`;
    return;
  }
  log.innerHTML = state.chat
    .map((m, i) => {
      let html = escapeHtml(m.text);
      for (const item of state.collected.filter((c) => c.msgIndex === i)) {
        const raw = escapeHtml(item.raw);
        if (raw) html = html.split(raw).join(`<mark class="mark">${raw}</mark>`);
      }
      const who = m.from === "them" ? "Blackmailer" : "You · approved";
      return `<div class="bubble ${m.from}"><p class="bubble-meta">${who} · ${formatTimeShort(m.at)}</p><p class="bubble-text">${html}</p></div>`;
    })
    .join("");
  log.scrollTop = log.scrollHeight;
}

// Clue types that can identify the blackmailer get the blue chip.
const IDENTIFYING = new Set(["RIB", "Phone", "Name", "Linked account", "Account / card number"]);

function renderCollected() {
  const list = $("#collected");
  const n = state.collected.length;
  $("#collected-foot").hidden = n === 0;
  $("#collected-count").textContent = `${n} detail${n === 1 ? "" : "s"} · added to your Evidence report`;
  if (!n) {
    list.innerHTML = `<li class="muted">Bank details, phone numbers, names and accounts appear here automatically.</li>`;
    return;
  }
  list.innerHTML = state.collected
    .map((c) => `<li class="item"><span class="chip${IDENTIFYING.has(c.type) ? " id" : ""}">${escapeHtml(c.type)}</span><span class="value">${escapeHtml(c.value)}</span><span class="msg">msg ${c.msgIndex + 1}</span></li>`)
    .join("");
}

// ----- Suggestion flow -----
let suggestToken = 0;

async function suggestReply() {
  const box = $("#suggestion");
  const area = $("#suggestion-text");
  const pill = $("#suggestion-source");
  const token = ++suggestToken;

  box.hidden = false;
  area.value = "";
  area.placeholder = "Shield is writing a reply…";
  area.disabled = true;
  $("#approve-reply").disabled = true;
  $("#regenerate-reply").disabled = true;
  pill.textContent = aiOn ? "AI" : "Offline";
  pill.className = `pill ${aiOn ? "ai" : ""}`;

  let reply = null;
  let source = "offline";
  {
    // The server always answers: with the AI when it is on, otherwise with Sentra's own safe reply.
    try {
      const response = await fetch("/api/fa5", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation: state.chat.map(({ from, text }) => ({ from, text })),
          avoid: [...rejectedSuggestions].filter(Boolean).slice(-5),
          language: $("#shield-lang")?.value || "auto",
        }),
      });
      const data = await response.json();
      if (data.reply) {
        reply = data.reply;
        source = data.source === "ai" ? "ai" : "plan";
      }
    } catch {
      // Network or server problem: fall back to the scripted reply below.
    }
  }
  if (token !== suggestToken) return; // a newer request replaced this one
  if (!reply) reply = offlineReply();

  area.value = reply;
  area.disabled = false;
  area.placeholder = "";
  $("#approve-reply").disabled = false;
  $("#regenerate-reply").disabled = false;
  pill.textContent = source === "ai" ? `AI · ${aiName}` : source === "plan" ? "Sentra safe reply" : "Offline script";
  pill.className = `pill ${source === "ai" ? "ai" : ""}`;
}

function addIncoming(text) {
  const clean = text.trim();
  if (!clean) {
    toast("Paste the blackmailer’s message first.");
    return;
  }
  state.chat.push({ from: "them", text: clean, at: new Date().toISOString() });
  const fresh = extractEvidence(clean, state.chat.length - 1);
  state.collected.push(...fresh);
  saveState();
  renderChat();
  renderCollected();
  if (fresh.length) toast(`Collected: ${[...new Set(fresh.map((f) => f.type))].join(", ")}`);
  suggestReply();
}

$("#incoming-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addIncoming($("#incoming-text").value);
  $("#incoming-text").value = "";
});

$("#incoming-text").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("#incoming-form").requestSubmit();
  }
});

$("#simulate").addEventListener("click", () => {
  if (state.demoStep >= DEMO_SCRIPT.length) {
    toast("End of the demo script. Go to Evidence to build the report.");
    return;
  }
  addIncoming(DEMO_SCRIPT[state.demoStep]);
  state.demoStep += 1;
  saveState();
});

$("#approve-reply").addEventListener("click", async () => {
  const text = $("#suggestion-text").value.trim();
  if (!text) return;
  state.chat.push({ from: "us", text, at: new Date().toISOString() });
  saveState();
  renderChat();
  $("#suggestion").hidden = true;
  rejectedSuggestions.clear();
  try {
    await navigator.clipboard.writeText(text);
    toast("Reply approved and copied. Paste it in the chat app.");
  } catch {
    toast("Reply approved. Copy it into the chat app.");
  }
});

$("#regenerate-reply").addEventListener("click", () => {
  rejectedSuggestions.add($("#suggestion-text").value.trim());
  suggestReply();
});

$("#shield-lang")?.addEventListener("change", () => {
  if (state.chat.length) suggestReply();
});

// ---------- Conversation screenshots in Shield (OCR -> AI reply + saved for Evidence) ----------
function renderChatScreenshots() {
  const gallery = $("#s-shots-gallery");
  if (!gallery) return;
  const shots = state.chatScreenshots || [];
  gallery.hidden = !shots.length;
  gallery.innerHTML = shots
    .map(
      (s, i) => `
      <div class="shot-thumb">
        <img src="${escapeHtml(s.dataUrl)}" alt="Chat screenshot ${i + 1}">
        <button class="shot-thumb-remove" type="button" data-remove-shot="${i}" aria-label="Remove screenshot">×</button>
      </div>`,
    )
    .join("");
}

$("#s-shots-gallery")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-remove-shot]");
  if (!btn) return;
  const idx = Number(btn.dataset.removeShot);
  state.chatScreenshots.splice(idx, 1);
  saveState();
  renderChatScreenshots();
});

async function handleChatScreenshots(files) {
  const images = [...files].filter((file) => file.type.startsWith("image/")).slice(0, 6);
  if (!images.length) {
    toast("Choose image files (screenshots of the chat).");
    return;
  }
  const zone = $("#s-shots");
  const status = $("#s-shots-status");
  zone.classList.add("busy");
  try {
    const items = await readChatScreenshots(images, (msg) => (status.textContent = msg));
    let addedText = 0;
    for (const item of items) {
      if (state.chatScreenshots.length < 12) {
        state.chatScreenshots.push({ dataUrl: item.dataUrl, name: item.name, at: item.at });
      }
      if (item.text) {
        state.chat.push({ from: "them", text: item.text.slice(0, 1500), at: item.at });
        state.collected.push(...extractEvidence(item.text, state.chat.length - 1));
        addedText += 1;
      }
    }
    saveState();
    renderChat();
    renderCollected();
    renderChatScreenshots();
    if (addedText) {
      status.textContent = `Read ${addedText} screenshot${addedText > 1 ? "s" : ""} & saved to Evidence. Asking Shield…`;
      suggestReply();
    } else {
      status.textContent = "Saved screenshot(s) to Evidence, but no readable text was found. Paste the message above.";
    }
  } catch {
    status.textContent = "Could not read these screenshots. Try pasting the message text above.";
  } finally {
    zone.classList.remove("busy");
  }
}

$("#s-shots-input")?.addEventListener("change", (event) => {
  const files = event.target.files;
  if (files?.length) handleChatScreenshots(files);
  event.target.value = "";
});

const chatShotZone = $("#s-shots");
chatShotZone?.addEventListener("dragover", (event) => {
  event.preventDefault();
  chatShotZone.classList.add("dragover");
});
chatShotZone?.addEventListener("dragleave", () => chatShotZone.classList.remove("dragover"));
chatShotZone?.addEventListener("drop", (event) => {
  event.preventDefault();
  chatShotZone.classList.remove("dragover");
  handleChatScreenshots(event.dataTransfer.files);
});

// =====================================================================
// 03 · DOSSIER
// =====================================================================
let lastReport = null;

function reportMatches(s) {
  if (!s.matches?.length) return "";
  const list = s.matches
    .map((m) => `<li>${escapeHtml(m.handle)}${m.platform ? ` (${escapeHtml(m.platform)})` : ""}${m.name ? `, name shown: ${escapeHtml(m.name)}` : ""}${m.note ? `, ${escapeHtml(m.note)}` : ""}</li>`)
    .join("");
  return `<ul class="r-list">${list}</ul>${s.origin ? `<p class="r-meta">${escapeHtml(s.origin)}</p>` : ""}`;
}

function reportHtml(evidence, hash, fileName) {
  const conv = evidence.conversation;
  const span = conv.length ? `${conv.length} messages, ${formatTime(conv[0].at)} to ${formatTime(conv[conv.length - 1].at)}` : "No messages";
  const radar = evidence.radar;

  return `
    <h2>Incident report ${escapeHtml(evidence.reportId)}</h2>
    <p class="r-meta">Generated on ${formatTime(evidence.generatedAt)} · Prepared with Sentra (prototype) for a complaint on E-Blagh (DGSN) or at a police station.</p>

    <h3>Summary</h3>
    <table>
      <tr><th>Reported profile</th><td>${radar ? escapeHtml(radar.handle) : "Not checked with Detect"}</td></tr>
      ${radar?.profilePhoto ? `<tr><th>Profile photo</th><td><img class="r-photo" src="${escapeHtml(radar.profilePhoto)}" alt="Profile photo of ${escapeHtml(radar.handle)}"></td></tr>` : ""}
      <tr><th>Detect score</th><td>${radar ? (radar.level === "unknown" ? `${LEVELS.unknown.verdict} (link only)` : `${radar.score}% · ${LEVELS[radar.level].verdict}`) : "—"}</td></tr>
      <tr><th>Conversation</th><td>${escapeHtml(span)}</td></tr>
      <tr><th>Details collected</th><td>${evidence.collected.length}</td></tr>
    </table>

    ${
      radar && radar.signals.length
        ? `<h3>Red flags found by Detect</h3><table>${radar.signals.map((s) => `<tr><th>+${s.points}</th><td>${escapeHtml(s.text)}${reportMatches(s)}</td></tr>`).join("")}</table>`
        : ""
    }

    <h3>Details that may identify the blackmailer</h3>
    ${
      evidence.collected.length
        ? `<table>${evidence.collected.map((c) => `<tr><th>${escapeHtml(c.type)}</th><td>${escapeHtml(c.value)} <span class="r-meta">(message ${c.foundInMessage})</span></td></tr>`).join("")}</table>`
        : `<p class="r-meta">None collected yet.</p>`
    }

    <h3>Conversation</h3>
    ${
      conv.length
        ? `<table class="conv">${conv
            .map(
              (m, i) =>
                `<tr><td>#${i + 1} · ${formatTime(m.at)}</td><td><span class="${m.from === "them" ? "from-them" : "from-us"}">${m.from === "them" ? "Blackmailer" : "Victim (approved reply)"}</span><br>${escapeHtml(m.text)}</td></tr>`,
            )
            .join("")}</table>`
        : `<p class="r-meta">No messages.</p>`
    }

    ${
      evidence.screenshots?.length
        ? `<h3>Conversation screenshots (${evidence.screenshots.length})</h3>
           <div class="report-shots">${evidence.screenshots
             .map(
               (s, i) =>
                 `<figure class="report-shot"><img src="${escapeHtml(s.dataUrl)}" alt="Chat screenshot ${i + 1}"><figcaption>#${i + 1} · ${formatTime(s.at)}</figcaption></figure>`,
             )
             .join("")}</div>`
        : ""
    }

    ${evidence.notes ? `<h3>Notes from the victim</h3><p>${escapeHtml(evidence.notes)}</p>` : ""}

    <h3>Next steps</h3>
    <table class="steps">
      <tr><th>1. File the complaint</th><td>On E-Blagh (DGSN) or at a police station. Bring this report and the evidence file <b>${escapeHtml(fileName)}</b>.</td></tr>
      <tr><th>2. Stop the photos spreading</th><td>Make a fingerprint of the photos on your phone. Partner apps (Instagram, Facebook, TikTok and others) then block them. The photos never leave the phone.
        <ul class="r-list">
          <li>18 or older: <a href="https://stopncii.org" target="_blank" rel="noopener noreferrer">stopncii.org</a></li>
          <li>Photos taken before 18: <a href="https://takeitdown.ncmec.org" target="_blank" rel="noopener noreferrer">takeitdown.ncmec.org</a></li>
        </ul></td></tr>
      <tr><th>3. Report the account</th><td>Use the app’s own report button, after the police have the evidence.</td></tr>
    </table>

    <h3>Integrity</h3>
    <p class="r-meta">SHA-256 fingerprint of the evidence file <b>${escapeHtml(fileName)}</b>. Any change to the file changes this fingerprint.</p>
    <p class="hash">${hash}</p>

    <p class="r-foot">Keep the original messages and screenshots on your phone. Don’t delete the conversation or the account before the police have them.</p>`;
}

$("#build-report").addEventListener("click", async () => {
  state.notes = $("#notes").value.trim();
  saveState();
  if (!state.radar && !state.chat.length && !(state.chatScreenshots && state.chatScreenshots.length)) {
    toast("Nothing to report yet. Use Detect or Shield first.");
    return;
  }
  const evidence = {
    reportId: `#SENTRA-${state.caseId}`,
    generatedAt: new Date().toISOString(),
    radar: state.radar ? { handle: state.radar.handle, score: state.radar.score, level: state.radar.level, signals: state.radar.signals, profilePhoto: state.radar.input?.photoUrl || null, checkedAt: state.radar.at } : null,
    conversation: state.chat.map(({ from, text, at }) => ({ from, text, at })),
    screenshots: (state.chatScreenshots || []).map(({ dataUrl, name, at }) => ({ dataUrl, name, at })),
    collected: state.collected.map(({ type, value, msgIndex, at }) => ({ type, value, foundInMessage: msgIndex + 1, at })),
    notes: state.notes,
  };
  const json = JSON.stringify(evidence, null, 2);
  const hash = await sha256Hex(json);
  const fileName = `sentra-report-${state.caseId}.json`;
  lastReport = { json, fileName };

  const report = $("#report");
  report.innerHTML = reportHtml(evidence, hash, fileName);
  report.hidden = false;
  $("#report-empty").hidden = true;
  $("#seal").hidden = false;
  $("#seal-hash").textContent = hash;
  setReportButtons(true);
});

// Once a report exists, printing becomes the next step: it takes the primary button.
function setReportButtons(built) {
  $("#build-report").className = `btn ${built ? "ghost" : "primary"}`;
  $("#build-report").textContent = built ? "Regenerate report" : "Generate report";
  $("#print-report").className = `btn ${built ? "primary" : "ghost"}`;
  $("#print-report").disabled = !built;
  $("#download-json").disabled = !built;
}

$("#print-report").addEventListener("click", () => window.print());
document.querySelector("[data-open]").addEventListener("click", (event) => showPanel(event.currentTarget.dataset.open));

$("#download-json").addEventListener("click", () => {
  if (!lastReport) return;
  const url = URL.createObjectURL(new Blob([lastReport.json], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: lastReport.fileName });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

// =====================================================================
// Reset and first render
// =====================================================================
$("#reset-all").addEventListener("click", () => {
  if (!confirm("Start a new case? This clears the current case on this computer.")) return;
  state = freshState();
  saveState();
  rejectedSuggestions.clear();
  lastReport = null;
  fillDetails({});
  fromScreenshots = false;
  fromApi = "";
  accountInfo.clear();
  formKey = "";
  formSnapshot = "";
  fromSaved = "";
  $("#r-shots-status").textContent = "";
  if ($("#s-shots-status")) $("#s-shots-status").textContent = "";
  renderChatScreenshots();
  $("#r-api-status").textContent = "";
  $("#r-link").value = "";
  $("#r-details").open = false;
  $("#notes").value = "";
  $("#suggestion").hidden = true;
  $("#report").hidden = true;
  $("#report-empty").hidden = false;
  $("#seal").hidden = true;
  setReportButtons(false);
  renderRadar();
  renderChat();
  renderCollected();
  showPanel("radar");
  toast("New case started.");
});

if (state.radar) {
  $("#r-link").value = state.radar.link || "";
  fillDetails(state.radar.input);
}
$("#notes").value = state.notes || "";
renderRadar();
renderChat();
renderCollected();
renderChatScreenshots();
