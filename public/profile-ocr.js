// Reads profile screenshots (any app: Instagram, TikTok, Facebook, X, Snapchat…) on this computer
// with Tesseract.js, then pulls out the numbers Detect needs. Nothing is sent anywhere.

const MONTHS = {
  jan: 1, january: 1, janvier: 1, feb: 2, february: 2, fevrier: 2, février: 2, mar: 3, march: 3, mars: 3,
  apr: 4, april: 4, avril: 4, may: 5, mai: 5, jun: 6, june: 6, juin: 6, jul: 7, july: 7, juillet: 7,
  aug: 8, august: 8, aout: 8, août: 8, sep: 9, sept: 9, september: 9, septembre: 9, oct: 10, october: 10, octobre: 10,
  nov: 11, november: 11, novembre: 11, dec: 12, december: 12, decembre: 12, décembre: 12,
};

const LABELS = {
  posts: /^(posts?|publications?|videos?|vidéos|tweets?|reels?)$/i,
  followers: /^(followers?|abonn[ée]s?|subscribers?|fans|friends|amis)$/i,
  following: /^(following|abonnements?|suivi[e]?s?)$/i,
  other: /^(likes?|j'aime|mentions)$/i,
};

// One count in a row of counts: "5,100", "2.1K", "12 k".
const NUMBER = /\d[\d.,]*(?:\s?[kKmM]\b)?/g;
// A count followed by its label; also takes "1 234" with a space between thousands.
const COUNT_THEN_LABEL = /(\d{1,3}(?:[  ]\d{3})+|\d[\d.,]*(?:\s?[kKmM]\b)?)\s*([A-Za-zÀ-ÿ']+)/g;

// "12.5K" → 12500, "1,234" → 1234, "1 234" → 1234, "1,2 k" → 1200.
export function parseCount(raw) {
  const text = String(raw).trim().toLowerCase().replace(/\s+/g, " ");
  const suffix = /(k|m|mil)$/.exec(text.replace(/\s/g, ""));
  let digits = text.replace(/[^\d.,]/g, "");
  if (!digits) return null;
  if (suffix) {
    const value = Number(digits.replace(",", "."));
    if (Number.isNaN(value)) return null;
    return Math.round(value * (suffix[1] === "m" ? 1_000_000 : 1000));
  }
  digits = digits.replace(/[.,]/g, "");
  const value = Number(digits);
  return Number.isFinite(value) ? value : null;
}

function labelOf(word) {
  for (const [key, re] of Object.entries(LABELS)) if (re.test(word)) return key;
  return null;
}

// Pull follower / following / post counts, the date joined and the private flag out of OCR text.
export function parseProfileText(text) {
  const found = {};
  const lines = String(text)
    .split(/\r?\n/)
    .map((l) => l.replace(/[|•·]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const set = (key, value) => {
    if (key && key !== "other" && value !== null && found[key] === undefined) found[key] = value;
  };

  // 1. "180 followers", "5,100 Following", "2 posts" on one line.
  for (const line of lines) {
    COUNT_THEN_LABEL.lastIndex = 0;
    let m;
    while ((m = COUNT_THEN_LABEL.exec(line))) set(labelOf(m[2]), parseCount(m[1]));
  }

  // 2. Numbers on one line and their labels on the next (Instagram, TikTok profile headers).
  for (let i = 0; i < lines.length - 1; i += 1) {
    const numbers = lines[i].match(NUMBER)?.map((n) => n.trim()).filter(Boolean) || [];
    if (numbers.length < 2 || /[a-z]{3,}/i.test(lines[i].replace(/\b(k|m|mil)\b/gi, ""))) continue;
    const labels = lines[i + 1].split(" ").map(labelOf).filter(Boolean);
    if (labels.length === numbers.length) labels.forEach((label, j) => set(label, parseCount(numbers[j])));
  }

  // 3. Date joined: "Date joined March 2024", "Joined June 2023", "A rejoint en mars 2024".
  const joined = /(?:date joined|joined|a rejoint|date d'inscription|membre depuis|inscrit[e]? (?:en|depuis))\s*:?\s*(?:in|en|le)?\s*([A-Za-zÀ-ÿ]+)?\.?\s*(\d{4})/i.exec(text);
  if (joined) {
    const month = joined[1] ? MONTHS[joined[1].toLowerCase()] : null;
    if (month) found.joined = `${joined[2]}-${String(month).padStart(2, "0")}`;
  }

  // 4. Private account.
  if (/(this account is private|account is private|private account|this profile is private|compte (?:est )?priv[ée]|ce compte est priv[ée])/i.test(text)) {
    found.private = true;
  }

  // 5. A handle, to fill the link field if it is empty.
  const handle = /(?:^|\s)@([A-Za-z0-9._]{2,30})\b/.exec(text);
  if (handle) found.handle = handle[1];
  else {
    // Instagram shows the handle without "@" as the first line: a single word with a dot, _ or digit.
    // OCR sometimes reads a 0 as a capital O, so accept capitals here.
    const top = lines.slice(0, 3).find((l) => /^[A-Za-z0-9._]{3,30}$/.test(l) && /[._\d]/.test(l));
    if (top) found.handle = top;
  }

  return found;
}

// Guess which app a screenshot comes from, only to build a link when the victim has not pasted one.
export function guessPlatform(text) {
  if (/tiktok/i.test(text) || /\blikes\b/i.test(text)) return "TikTok";
  if (/facebook|\bfriends\b|\bamis\b/i.test(text)) return "Facebook";
  if (/snapchat|snapcode/i.test(text)) return "Snapchat";
  if (/\btweets?\b|\bjoined\b.*\d{4}/i.test(text) && !/date joined/i.test(text)) return "X";
  return "Instagram";
}

let workerPromise = null;

function getWorker(onStatus) {
  if (!workerPromise) {
    workerPromise = (async () => {
      onStatus("Loading the screenshot reader (first time only)…");
      await new Promise((resolve, reject) => {
        if (window.Tesseract) return resolve();
        const script = document.createElement("script");
        script.src = "vendor/tesseract/tesseract.min.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error("Could not load the screenshot reader."));
        document.head.appendChild(script);
      });
      const base = new URL("vendor/tesseract/", location.href).href;
      return window.Tesseract.createWorker(["eng", "fra"], 1, {
        workerPath: `${base}worker.min.js`,
        corePath: base,
        langPath: `${base}lang`,
        workerBlobURL: false,
      });
    })().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

// Small screenshots read badly: draw them at least 1200 px wide, in grey.
async function prepare(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(3, Math.max(1, 1200 / bitmap.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.filter = "grayscale(1) contrast(1.2)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

// Read one or more screenshots and merge what they show.
export async function readScreenshots(files, onStatus = () => {}) {
  const worker = await getWorker(onStatus);
  const merged = {};
  let allText = "";
  for (const [i, file] of files.entries()) {
    onStatus(files.length > 1 ? `Reading screenshot ${i + 1} of ${files.length}…` : "Reading the screenshot…");
    const { data } = await worker.recognize(await prepare(file));
    allText += `\n${data.text}`;
    for (const [key, value] of Object.entries(parseProfileText(data.text))) {
      if (merged[key] === undefined) merged[key] = value;
    }
  }
  merged.platform = guessPlatform(allText);
  return { found: merged, text: allText };
}

async function compressChatShot(file, maxWidth = 640) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}

const UI_NOISE = /^(?:\d{1,2}:\d{2}(?:\s?[ap]m)?|\d{1,3}%|4g|5g|lte|wi-fi|active now|online|typing\.{0,3}|message\.{0,3}|type a message\.{0,3}|delivered|seen|read|today|yesterday)$/i;

function cleanChatText(raw) {
  return String(raw || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1 && !UI_NOISE.test(l))
    .join(" ")
    .trim();
}

// Read conversation screenshots: extract message text with Tesseract and return compressed images for Evidence.
export async function readChatScreenshots(files, onStatus = () => {}) {
  const worker = await getWorker(onStatus);
  const items = [];
  for (const [i, file] of files.entries()) {
    onStatus(files.length > 1 ? `Reading chat screenshot ${i + 1} of ${files.length}…` : "Reading chat screenshot…");
    const { data } = await worker.recognize(await prepare(file));
    const text = cleanChatText(data.text);
    const dataUrl = await compressChatShot(file);
    items.push({ text, dataUrl, name: file.name || `screenshot-${i + 1}.jpg`, at: new Date().toISOString() });
  }
  return items;
}
