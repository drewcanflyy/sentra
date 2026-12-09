// Public profile & media link scraper for Detect.
// Fetches public profile pages or public web endpoints without needing paid API keys,
// extracts account metrics (name, bio, followers, following, posts, joined, private, photo),
// and falls back gracefully when a platform serves a login wall or rate limit.

const TIMEOUT_MS = 10_000;
const CACHE_MS = 15 * 60 * 1000;
const MAX_HTML_BYTES = 2_500_000;
const MAX_PHOTO_BYTES = 400_000;

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
};

const PREVIEW_HEADERS = {
  "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

export class ScrapeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const isPrivateHost = (hostname) => {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "::1" || h === "[::1]" || h === "0.0.0.0" || h.endsWith(".local")) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
};

function normalizeTarget(rawUrl, platformHint, handleHint) {
  let text = String(rawUrl || "").trim();
  if (!text && platformHint && handleHint) {
    const clean = String(handleHint).replace(/^@/, "").trim();
    const defaults = {
      Instagram: `https://www.instagram.com/${clean}/`,
      TikTok: `https://www.tiktok.com/@${clean}`,
      X: `https://x.com/${clean}`,
      Facebook: `https://www.facebook.com/${clean}`,
      Snapchat: `https://www.snapchat.com/add/${clean}`,
      YouTube: `https://www.youtube.com/@${clean}`,
      Threads: `https://www.threads.net/@${clean}`,
      GitHub: `https://github.com/${clean}`,
    };
    text = defaults[platformHint] || "";
  }
  if (!text) throw new ScrapeError("bad_url", "Provide a profile link to scrape.");
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new ScrapeError("bad_url", "This does not look like a valid URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new ScrapeError("bad_url", "Only http and https links are supported.");
  }
  if (isPrivateHost(url.hostname)) {
    throw new ScrapeError("bad_url", "Local or private network URLs are not allowed.");
  }
  return url;
}

const KNOWN_HOSTS = {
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

function detectPlatform(url, hint) {
  if (hint && KNOWN_HOSTS[hint.toLowerCase()]) return KNOWN_HOSTS[hint.toLowerCase()];
  const host = url.hostname.toLowerCase().replace(/^(www|m|web|mobile)\./, "");
  return KNOWN_HOSTS[host] || hint || host;
}

function extractHandle(url, platform, hint) {
  if (hint) return String(hint).replace(/^@/, "").trim();
  const parts = url.pathname.split("/").filter(Boolean);
  if (!parts.length) return url.hostname;
  if (platform === "Snapchat" && parts[0] === "add" && parts[1]) return parts[1];
  if (platform === "Facebook" && parts[0] === "profile.php") return url.searchParams.get("id") || "profile";
  return decodeURIComponent(parts[0]).replace(/^@/, "");
}

// Parses compact numbers like "1.2K", "3,450", "4.5M", "12B".
export function parseCompactNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : undefined;
  if (typeof raw !== "string") return undefined;
  // Normalise spaces (incl. the non-breaking and narrow ones French pages use between thousands).
  const text = raw.replace(/[   ]/g, " ").trim();
  const match = text.match(/^(\d[\d\s.,]*?)\s*(k|m|b|mn|mio|md)?$/i);
  if (!match) return undefined;
  let digits = match[1].trim();
  const unit = (match[2] || "").toLowerCase();
  if (unit) {
    // "1.2K", "1,2 k", "2,5 M": the separator is a decimal point.
    digits = digits.replace(/\s/g, "").replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(digits)) return undefined;
  } else if (/^\d{1,3}([\s.,]\d{3})+$/.test(digits)) {
    // "1,179", "1.179", "1 234": thousands separators (follower counts are whole numbers).
    digits = digits.replace(/[\s.,]/g, "");
  } else if (/^\d+$/.test(digits)) {
    // plain number
  } else if (/^\d+[.,]\d+$/.test(digits)) {
    digits = digits.replace(",", ".");
  } else {
    return undefined;
  }
  const num = Number(digits);
  if (!Number.isFinite(num) || num < 0) return undefined;
  const mult = { k: 1_000, m: 1_000_000, mn: 1_000_000, mio: 1_000_000, b: 1_000_000_000, md: 1_000_000_000 }[unit] || 1;
  return Math.round(num * mult);
}

const decodeHtml = (s) =>
  String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));

function parseMetaTags(html) {
  const meta = {};
  const tagRe = /<meta\s+([^>]+)>/gi;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const attrs = m[1];
    const key = (attrs.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const val = (attrs.match(/content\s*=\s*["']([^"']*)["']/i) || [])[1];
    if (key && val !== undefined) meta[key.toLowerCase()] = decodeHtml(val);
  }
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) meta._title = decodeHtml(titleMatch[1]).trim();
  return meta;
}

function parseJsonLd(html) {
  const items = [];
  const re = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) items.push(...parsed);
      else if (parsed && typeof parsed === "object") items.push(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return items;
}

function extractCountsFromText(text) {
  if (!text) return {};
  const out = {};
  const find = (labelRe) => {
    const number = String.raw`(?:\d{1,3}(?:[\s  .,]\d{3})+|\d+(?:[.,]\d+)?)[\s  ]*(?:mn|md|[kmb])?`;
    const m = text.match(new RegExp(`(?<![\\d.,])(${number})[\\s\\u00a0\\u202f]+${labelRe}`, "i"));
    return m ? parseCompactNumber(m[1]) : undefined;
  };
  out.followers = find("(?:followers?|subscribers?|abonnes?|abonnés)");
  out.following = find("(?:following|abonnements?)");
  out.posts = find("(?:posts?|videos?|tweets?|publications?|repositories|repos)");
  out.likes = find("(?:likes?|j'aime)");
  return out;
}

const monthOfIso = (iso) => (typeof iso === "string" && /^\d{4}-\d{2}/.test(iso) ? iso.slice(0, 7) : undefined);
const monthOfUnix = (sec) => {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return new Date(n * 1000).toISOString().slice(0, 7);
};

export function createScraper(fetchImpl = globalThis.fetch) {
  const cache = new Map();
  let igApiBlockedUntil = 0;

  async function fetchText(url, extraHeaders = {}) {
    const res = await fetchImpl(url, {
      headers: { ...BROWSER_HEADERS, ...extraHeaders },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, url: res.url, text: text.slice(0, MAX_HTML_BYTES) };
  }

  async function fetchPhotoData(url) {
    if (typeof url !== "string" || !url.startsWith("http")) return undefined;
    try {
      const res = await fetchImpl(url, {
        headers: { "User-Agent": BROWSER_HEADERS["User-Agent"] },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const type = res.headers.get("content-type") || "";
      if (!res.ok || !type.startsWith("image/")) return undefined;
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) return undefined;
      return `data:${type.split(";")[0]};base64,${bytes.toString("base64")}`;
    } catch {
      return undefined;
    }
  }

  async function scrapeInstagram(handle, url) {
    // 1. Public web_profile_info endpoint used by Instagram's web client (skip if recently rate-limited)
    if (Date.now() > igApiBlockedUntil) {
      try {
        const apiRes = await fetchImpl(
          `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(handle)}`,
          {
            headers: {
              ...BROWSER_HEADERS,
              "x-ig-app-id": "936619743392459",
              Referer: "https://www.instagram.com/",
            },
            signal: AbortSignal.timeout(TIMEOUT_MS),
          },
        );
        if (apiRes.status === 429 || apiRes.status === 401 || apiRes.status === 403) {
          igApiBlockedUntil = Date.now() + 5 * 60 * 1000;
        }
        if (apiRes.ok) {
          const json = await apiRes.json().catch(() => null);
          const u = json?.data?.user;
          if (u) {
            return {
              handle: u.username || handle,
              name: u.full_name || undefined,
              bio: u.biography || undefined,
              followers: parseCompactNumber(u.edge_followed_by?.count),
              following: parseCompactNumber(u.edge_follow?.count),
              posts: parseCompactNumber(u.edge_owner_to_timeline_media?.count),
              private: Boolean(u.is_private),
              verified: Boolean(u.is_verified),
              photoUrl: u.profile_pic_url_hd || u.profile_pic_url,
            };
          }
        }
      } catch {
        // Fall through to HTML meta scraping
      }
    }
    // 2. Link-preview metadata fallback (returns og:title, og:description with followers/following/posts, og:image)
    const preview = await fetchText(`https://www.instagram.com/${encodeURIComponent(handle)}/`, PREVIEW_HEADERS);
    if (preview.ok && preview.text) {
      const parsed = parseFromHtml(preview.text, handle, "Instagram");
      if (parsed.followers !== undefined || parsed.posts !== undefined || parsed.name) return parsed;
    }
    return scrapeGeneric(url, handle, "Instagram");
  }

  async function scrapeTikTok(handle, url) {
    const page = await fetchText(`https://www.tiktok.com/@${encodeURIComponent(handle)}`);
    const rehydration = page.text.match(
      /<script[^>]*id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i,
    );
    if (rehydration) {
      try {
        const data = JSON.parse(rehydration[1]);
        const info = data?.__DEFAULT_SCOPE__?.["webapp.user-detail"]?.userInfo;
        if (info?.user) {
          const u = info.user;
          const s = info.stats || {};
          return {
            handle: u.uniqueId || handle,
            name: u.nickname || undefined,
            bio: u.signature || undefined,
            joined: monthOfUnix(u.createTime),
            private: Boolean(u.privateAccount),
            verified: Boolean(u.verified),
            followers: parseCompactNumber(s.followerCount),
            following: parseCompactNumber(s.followingCount),
            posts: parseCompactNumber(s.videoCount),
            likes: parseCompactNumber(s.heartCount),
            photoUrl: u.avatarLarger || u.avatarMedium,
          };
        }
      } catch {
        // Fall through to meta parsing
      }
    }
    const preview = await fetchText(`https://www.tiktok.com/@${encodeURIComponent(handle)}`, PREVIEW_HEADERS);
    return parseFromHtml(preview.text || page.text, handle, "TikTok");
  }

  async function scrapeX(handle, url) {
    // 1. Public FxTwitter JSON endpoint (returns clean public X profile metadata)
    try {
      const res = await fetchImpl(`https://api.fxtwitter.com/${encodeURIComponent(handle)}`, {
        headers: { "User-Agent": BROWSER_HEADERS["User-Agent"], Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const u = json?.user;
        if (u) {
          return {
            handle: u.screen_name || handle,
            name: u.name || undefined,
            bio: u.description || undefined,
            joined: u.joined ? monthOfIso(new Date(u.joined).toISOString()) : undefined,
            followers: parseCompactNumber(u.followers),
            following: parseCompactNumber(u.following),
            posts: parseCompactNumber(u.tweets),
            likes: parseCompactNumber(u.likes),
            verified: Boolean(u.verification?.verified),
            photoUrl: u.avatar_url,
          };
        }
      }
    } catch {
      // Fall through to generic HTML meta
    }
    return scrapeGeneric(url, handle, "X");
  }

  async function scrapeSnapchat(handle, url) {
    const page = await fetchText(`https://www.snapchat.com/add/${encodeURIComponent(handle)}`);
    const nextMatch = page.text.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
    if (nextMatch) {
      try {
        const next = JSON.parse(nextMatch[1]);
        const info = next?.props?.pageProps?.userProfile?.publicProfileInfo || next?.props?.pageProps?.userProfile?.userInfo;
        if (info) {
          return {
            handle: info.username || handle,
            name: info.title || info.displayName || undefined,
            bio: info.bio || undefined,
            followers: parseCompactNumber(info.subscriberCount),
            photoUrl: info.profilePictureUrl || info.snapcodeImageUrl,
          };
        }
      } catch {
        // Fall through
      }
    }
    return parseFromHtml(page.text, handle, "Snapchat");
  }

  function parseFromHtml(html, handle, platform) {
    const meta = parseMetaTags(html);
    const ldItems = parseJsonLd(html);
    const title = meta["og:title"] || meta["twitter:title"] || meta._title || "";
    const desc = meta["og:description"] || meta["twitter:description"] || meta.description || "";
    const counts = extractCountsFromText(`${title} ${desc}`);

    // The page names the account it describes, e.g. "(@ismail.bpd)". If that is another account
    // (a redirect, a login page, a renamed profile), its numbers must not be shown under this handle.
    const named = `${title} ${desc}`.match(/\(@([A-Za-z0-9._]{1,40})\)/);
    if (named && handle && named[1].toLowerCase() !== String(handle).toLowerCase()) {
      throw new ScrapeError("mismatch", `${platform} returned another account (@${named[1]}) for @${handle}. Check the link, or use screenshots.`);
    }

    let ldName;
    let ldPhoto;
    for (const item of ldItems) {
      if (!ldName && typeof item.name === "string") ldName = item.name;
      if (!ldPhoto && typeof item.image === "string") ldPhoto = item.image;
      if (Array.isArray(item.interactionStatistic)) {
        for (const stat of item.interactionStatistic) {
          const type = String(stat.interactionType || "").toLowerCase();
          const count = parseCompactNumber(stat.userInteractionCount);
          if (count !== undefined && type.includes("follow") && counts.followers === undefined) {
            counts.followers = count;
          }
        }
      }
    }

    // Clean platform suffixes like "Name (@handle) • Instagram photos and videos"
    const cleanName = (ldName || title)
      .replace(/\s*[•|–-]\s*(Instagram|TikTok|X|Twitter|Facebook|Snapchat|YouTube).*$/i, "")
      .replace(/\s*\(@[^)]+\)\s*$/, "")
      .trim();

    const isLoginWall =
      /log\s*in|sign\s*in|create an account/i.test(meta._title || "") &&
      counts.followers === undefined &&
      counts.posts === undefined;

    if (isLoginWall && !cleanName && !meta["og:image"]) {
      throw new ScrapeError("blocked", `${platform} showed a login wall. Use screenshots or enter the numbers manually.`);
    }

    // Strip generic platform stats boilerplate from og:description so bio only keeps actual bio text.
    const cleanBio = desc
      .replace(/^@\S+\s+[\d.,]+\s*[kmb]?\s+followers?.*?-\s*watch awesome short videos created by.*$/i, "")
      .replace(/^[\d.,]+\s*[kmb]?\s+followers?,\s*[\d.,]+\s*[kmb]?\s+following,\s*[\d.,]+\s*[kmb]?\s+posts?\s*-\s*see instagram photos and videos from\s*[^:]+(?::\s*["“]?)?/i, "")
      .replace(/["”]$/, "")
      .trim();

    return {
      handle,
      name: cleanName && !/^login|^instagram$|^tiktok$|^x$/i.test(cleanName) ? cleanName : undefined,
      bio: cleanBio ? cleanBio.slice(0, 280) : undefined,
      followers: counts.followers,
      following: counts.following,
      posts: counts.posts,
      likes: counts.likes,
      photoUrl: ldPhoto || meta["og:image"] || meta["twitter:image"],
    };
  }

  async function scrapeGeneric(url, handle, platform) {
    let page = await fetchText(url.href);
    if (page.status === 404) {
      throw new ScrapeError("not_found", `Page not found on ${platform} (404).`);
    }
    let parsed = page.text ? parseFromHtml(page.text, handle, platform) : null;
    if (!parsed || (parsed.followers === undefined && parsed.posts === undefined && !parsed.name)) {
      const preview = await fetchText(url.href, PREVIEW_HEADERS).catch(() => null);
      if (preview?.ok && preview.text) parsed = parseFromHtml(preview.text, handle, platform);
    }
    if (!parsed) {
      throw new ScrapeError("blocked", `${platform} blocked the request (${page.status}). Use screenshots instead.`);
    }
    return parsed;
  }

  async function scrape({ url: rawUrl, platform: platformHint, handle: handleHint }) {
    const url = normalizeTarget(rawUrl, platformHint, handleHint);
    const platform = detectPlatform(url, platformHint);
    const handle = extractHandle(url, platform, handleHint);
    const cacheKey = `${platform.toLowerCase()}:${handle.toLowerCase()}:${url.href}`;
    const cached = cache.get(cacheKey);
    if (cached && cached.until > Date.now()) return cached.result;

    let raw;
    try {
      if (platform === "Instagram") raw = await scrapeInstagram(handle, url);
      else if (platform === "TikTok") raw = await scrapeTikTok(handle, url);
      else if (platform === "X") raw = await scrapeX(handle, url);
      else if (platform === "Snapchat") raw = await scrapeSnapchat(handle, url);
      else raw = await scrapeGeneric(url, handle, platform);
    } catch (error) {
      if (error instanceof ScrapeError) throw error;
      throw new ScrapeError("unavailable", `Could not scrape ${platform}: ${error.message}`);
    }

    const isDefaultAvatar =
      !raw.photoUrl ||
      /default_profile|44884218_345707102882519|silhouette|anonymous_user/i.test(raw.photoUrl);
    const photo = raw.photoUrl ? await fetchPhotoData(raw.photoUrl) : undefined;
    const found = {
      handle: raw.handle || handle,
      name: raw.name,
      bio: raw.bio,
      joined: raw.joined,
      private: raw.private,
      verified: raw.verified,
      defaultPhoto: isDefaultAvatar || undefined,
      posts: raw.posts,
      followers: raw.followers,
      following: raw.following,
      likes: raw.likes,
      photo,
    };
    for (const k of Object.keys(found)) {
      if (found[k] === undefined || found[k] === "") delete found[k];
    }

    const hasUsefulData =
      found.posts !== undefined ||
      found.followers !== undefined ||
      found.following !== undefined ||
      found.joined !== undefined ||
      found.photo !== undefined ||
      found.name !== undefined ||
      found.bio !== undefined;

    if (!hasUsefulData) {
      throw new ScrapeError(
        "no_data",
        `${platform} did not expose public profile numbers (possible login wall). Use screenshots or add details manually.`,
      );
    }

    const result = { platform, url: url.href, found };
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    cache.set(cacheKey, { result, until: Date.now() + CACHE_MS });
    return result;
  }

  return { scrape };
}
