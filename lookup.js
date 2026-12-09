// Official platform APIs for Detect. Each one works only with the project's own keys in .env and
// returns only what the platform agrees to share. Nothing here scrapes a page or uses a private API.
//
//   X          X_BEARER_TOKEN                          any public account (paid API access)
//   Instagram  IG_ACCESS_TOKEN + IG_USER_ID            Business and Creator accounts only (Meta app)
//   TikTok     TIKTOK_CLIENT_KEY + TIKTOK_CLIENT_SECRET Research API, approved researchers only
//   Facebook, Snapchat: no official way to read someone else's profile.

const HANDLE = /^[A-Za-z0-9._]{1,30}$/;
const CACHE_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 8000;
const MAX_PHOTO_BYTES = 400_000;

export class LookupError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const monthOf = (iso) => (typeof iso === "string" && /^\d{4}-\d{2}/.test(iso) ? iso.slice(0, 7) : undefined);
const count = (n) => (Number.isFinite(n) && n >= 0 ? n : undefined);

export function createLookup(env = process.env, fetchImpl = globalThis.fetch) {
  const xToken = env.X_BEARER_TOKEN?.trim();
  const igToken = env.IG_ACCESS_TOKEN?.trim();
  const igUser = env.IG_USER_ID?.trim();
  const igVersion = env.IG_GRAPH_VERSION?.trim() || "v23.0";
  const ttKey = env.TIKTOK_CLIENT_KEY?.trim();
  const ttSecret = env.TIKTOK_CLIENT_SECRET?.trim();

  const connected = { X: Boolean(xToken), Instagram: Boolean(igToken && igUser), TikTok: Boolean(ttKey && ttSecret) };
  const cache = new Map();
  let tiktokToken = null;

  const call = (url, options = {}) => fetchImpl(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });

  async function readJson(res) {
    try {
      return await res.json();
    } catch {
      return {};
    }
  }

  // The photo is fetched here and handed to the browser as a data URL, so it stays in the report
  // even after the platform's photo link expires.
  async function photoData(url) {
    if (typeof url !== "string" || !url.startsWith("https://")) return undefined;
    try {
      const res = await call(url);
      const type = res.headers.get("content-type") || "";
      if (!res.ok || !type.startsWith("image/")) return undefined;
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.length > MAX_PHOTO_BYTES) return undefined;
      return `data:${type.split(";")[0]};base64,${bytes.toString("base64")}`;
    } catch {
      return undefined;
    }
  }

  function httpError(status, platform) {
    if (status === 401) return new LookupError("rejected", `The ${platform} key was rejected. Check it in .env.`);
    if (status === 403) return new LookupError("rejected", `This ${platform} key does not have access to profile lookups.`);
    if (status === 429) return new LookupError("rate_limited", `Too many ${platform} lookups for now. Try again in a few minutes.`);
    return new LookupError("unavailable", `${platform} did not answer (${status}).`);
  }

  async function lookupX(handle) {
    const fields = "created_at,protected,public_metrics,profile_image_url,name,verified";
    const res = await call(`https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}?user.fields=${fields}`, {
      headers: { Authorization: `Bearer ${xToken}` },
    });
    const body = await readJson(res);
    if (!res.ok) throw httpError(res.status, "X");
    const user = body.data;
    if (!user) throw new LookupError("not_found", `No X account called @${handle}.`);
    const m = user.public_metrics || {};
    return {
      handle: user.username,
      name: user.name,
      joined: monthOf(user.created_at),
      createdAt: user.created_at,
      private: Boolean(user.protected),
      posts: count(m.tweet_count),
      followers: count(m.followers_count),
      following: count(m.following_count),
      verified: Boolean(user.verified),
      photo: await photoData(user.profile_image_url?.replace("_normal.", "_200x200.")),
    };
  }

  async function lookupInstagram(handle) {
    const fields = `business_discovery.username(${handle}){username,name,followers_count,follows_count,media_count,profile_picture_url}`;
    const url = `https://graph.facebook.com/${igVersion}/${encodeURIComponent(igUser)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(igToken)}`;
    const res = await call(url);
    const body = await readJson(res);
    if (body.error) {
      const { code, error_subcode: sub } = body.error;
      if (code === 190) throw new LookupError("rejected", "The Instagram token has expired. Create a new one in the Meta app.");
      if ([4, 17, 32, 613].includes(code)) throw new LookupError("rate_limited", "Too many Instagram lookups for now. Try again later.");
      if (code === 110 || code === 100 || sub === 2207013) {
        throw new LookupError(
          "not_business",
          `Instagram shares numbers only for Business and Creator accounts. @${handle} is a personal account or does not exist: use screenshots.`,
        );
      }
      throw new LookupError("unavailable", "Instagram did not answer.");
    }
    if (!res.ok) throw httpError(res.status, "Instagram");
    const user = body.business_discovery;
    if (!user) throw new LookupError("not_found", `No Instagram account called @${handle}.`);
    return {
      handle: user.username,
      name: user.name,
      posts: count(user.media_count),
      followers: count(user.followers_count),
      following: count(user.follows_count),
      photo: await photoData(user.profile_picture_url),
    };
  }

  async function tiktokAccessToken() {
    if (tiktokToken && tiktokToken.until > Date.now()) return tiktokToken.value;
    const res = await call("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_key: ttKey, client_secret: ttSecret, grant_type: "client_credentials" }),
    });
    const body = await readJson(res);
    if (!res.ok || !body.access_token) throw new LookupError("rejected", "TikTok refused the Research API keys. Check them in .env.");
    tiktokToken = { value: body.access_token, until: Date.now() + (Number(body.expires_in) || 7200) * 1000 - 60_000 };
    return tiktokToken.value;
  }

  async function lookupTikTok(handle) {
    const fields = "display_name,avatar_url,is_verified,follower_count,following_count,likes_count,video_count";
    const res = await call(`https://open.tiktokapis.com/v2/research/user/info/?fields=${fields}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await tiktokAccessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ username: handle }),
    });
    const body = await readJson(res);
    if (res.status === 401) tiktokToken = null;
    if (!res.ok) throw httpError(res.status, "TikTok");
    if (body.error && body.error.code !== "ok") {
      throw new LookupError("not_found", `TikTok could not find @${handle}, or the account is private.`);
    }
    const user = body.data || {};
    return {
      handle,
      name: user.display_name,
      posts: count(user.video_count),
      followers: count(user.follower_count),
      following: count(user.following_count),
      likes: count(user.likes_count),
      verified: Boolean(user.is_verified),
      photo: await photoData(user.avatar_url),
    };
  }

  const LOOKUPS = { X: lookupX, Instagram: lookupInstagram, TikTok: lookupTikTok };
  const KEYS = { X: "X_BEARER_TOKEN", Instagram: "IG_ACCESS_TOKEN and IG_USER_ID", TikTok: "TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET" };

  async function lookup(platform, rawHandle) {
    const handle = String(rawHandle || "").replace(/^@/, "").trim();
    if (!HANDLE.test(handle)) throw new LookupError("bad_handle", "This does not look like a username.");
    if (!LOOKUPS[platform]) {
      throw new LookupError("not_supported", `${platform || "This app"} has no official way to read a profile. Use screenshots.`);
    }
    if (!connected[platform]) throw new LookupError("not_configured", `${platform} is not connected. Add ${KEYS[platform]} to .env.`);

    const key = `${platform}:${handle.toLowerCase()}`;
    const hit = cache.get(key);
    if (hit && hit.until > Date.now()) return hit.found;

    let found;
    try {
      found = await LOOKUPS[platform](handle);
    } catch (error) {
      if (error instanceof LookupError) throw error;
      throw new LookupError("unavailable", `Could not reach ${platform}. Check the internet connection.`);
    }
    for (const k of Object.keys(found)) if (found[k] === undefined) delete found[k];
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    cache.set(key, { found, until: Date.now() + CACHE_MS });
    return found;
  }

  return { connected, lookup };
}
