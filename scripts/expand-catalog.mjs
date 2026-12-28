import fs from 'node:fs/promises';
import path from 'node:path';

const TOP100_FILE = path.resolve('src/data/mongolianTop100.generated.json');
const TOP100_YT_FILE = path.resolve('src/data/youtubeTracks.generated.json');
const DISCOVERED_ARTISTS_FILE = path.resolve('scripts/.discovered-artists.json');

const OUT_MN_FILE = path.resolve('src/data/mongolianExpanded.generated.json');
const OUT_GLOBAL_FILE = path.resolve('src/data/foreignHits.generated.json');
const OUT_YT_FILE = path.resolve('src/data/youtubeExpanded.generated.json');
const CACHE_ART_FILE = path.resolve('scripts/.candidates-with-art.json');
const CACHE_YT_FILE = path.resolve('scripts/.yt-cache.json');

const ARGS = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? 'true' : v];
  })
);
const MODE = ARGS.mode || 'all';
const YT_START = Number(ARGS.start || 0);
const YT_COUNT = Number(ARGS.count || 999);

const TARGET_NEW_MN = 240; // + 100 existing = ~340 Mongolian candidates (expect 315–335 after YT verification)
const TARGET_GLOBAL = 95;  // expect 75–88 after YT verification
const FINAL_MN_CAP = 330;  // keep up to 330 total Mongolian (100 original + 230 new)
const FINAL_GLOBAL_CAP = 80;

const TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// Skip non-Mongolian guest collaborators discovered on Top 100 collab tracks
const EXCLUDED_MN_ARTISTS = new Set([
  'og bobby',
  'bektor petrovic',
  'saryuna',
]);

// Official Spotify playlists for global / foreign hits («Гадаад хит»)
const GLOBAL_PLAYLISTS = [
  { id: '37i9dQZF1DX7iB3RCnBnN4', name: 'BILLIONS CLUB', quota: 34 },
  { id: '37i9dQZEVXbMDoHDwVN2tF', name: 'Top 50 - Global', quota: 14 },
  { id: '37i9dQZF1DX5Ejj0EkURtP', name: 'All Out 2010s', quota: 10 },
  { id: '37i9dQZF1DX4o1oenSJRJd', name: 'All Out 2000s', quota: 10 },
  { id: '37i9dQZF1DXbTxeAdrVG2l', name: 'All Out 90s', quota: 7 },
  { id: '37i9dQZF1DX4UtSsGT1Sbe', name: 'All Out 80s', quota: 6 },
  { id: '37i9dQZF1DX10zKzsJ2jva', name: 'Viva Latino', quota: 7 },
  { id: '37i9dQZF1DX9tPFwDMOaN1', name: 'K-Pop ON! (온)', quota: 7 },
];

const CYR_TO_LAT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function cleanText(value) {
  return String(value || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeText(str) {
  return String(str || '')
    .normalize('NFC')
    .replace(/\u00a0/g, ' ')
    .replace(/['’`´"]/g, '')
    .replace(/[()[\]{}|/\\,.:;!?–—_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function toAsciiApprox(str) {
  return normalizeText(str)
    .split('')
    .map((ch) => (CYR_TO_LAT[ch] !== undefined ? CYR_TO_LAT[ch] : ch))
    .join('')
    .replace(/x/g, 'o')
    .replace(/kh/g, 'h');
}

function stripNoiseFromTitle(str) {
  return String(str || '')
    .replace(/\([^)]*(feat|ft\.|with|remaster|radio|version|edit|explicit|bonus|deluxe|acoustic|live|mono|stereo|from\s|original|ost|prod\.)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+-\s+(remastered|remaster|radio\s*edit|single\s*version|album\s*version|explicit|bonus\s*track|from\s.*|\d{4}\s*remaster).*$/i, '')
    .replace(/\b(2024|2025|remastered|remaster|official\s*(music\s*)?(video|audio|mv|lyric\s*video)?|lyric\s*video|lyrics|audio|mv|hd|4k|prod\.?.*|explicit)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getDedupeKeys(title, artist) {
  const cleanTitle = stripNoiseFromTitle(title) || title;
  const primaryArtist = String(artist || '').split(',')[0].trim();
  const k1 = `${normalizeText(cleanTitle)}::${normalizeText(primaryArtist)}`;
  const k2 = `${toAsciiApprox(cleanTitle)}::${toAsciiApprox(primaryArtist)}`;
  return [k1, k2];
}

function isUnwantedVariantTitle(title) {
  return /\b(instrumental|karaoke|sped\s*up|slowed|reverb|nightcore|teaser|trailer|intro|outro|skit|interlude|demo|acapella|a\s*cappella|commentary|voice\s*memo|live\s+at|live\s+from|unplugged|8d\s*audio)\b/i.test(
    title
  );
}

// Classify Mongolian tracks cleanly into existing 4 genres
function classifyMongolianGenre(title, artist) {
  const a = artist.toLowerCase();
  const t = title.toLowerCase();

  const balladTitleRe =
    /(бодл|бадамлянхуа|хүн\b|үүр|гуниг|хайр|сэтгэл|нулимс|зүрх|санан|мөрөөд|ганц|уйл|санах|ээж|аав|хонгор|хүлээ|дурсамж|дурлал|тайван|харанхуй|март|бороо|намар|өвөл|зүүд|шөнө|cry|sad|miss you|love|alone|broken|heart|goodbye|night|end\b|home|dream|forever|tears|memories|sorry|уучла|итг|сэтгэлийн)/i;

  if (/(bayartsetseg|hishigdalai|namiraa|egshiglen|bold\b|nmn\b|nene\b|uyanga|becca|baatarfly|ninjin)/i.test(a)) {
    return balladTitleRe.test(t) ? 'Уянгын' : 'Поп';
  }
  if (/(rokit bay|ginjin|lil thug e|big gee|ice top|thunderz|cili|168|desant|tsetse|pacrap|mrs m|gangbay|loichihson|baji|wolfizm|young mo'g|don dior|flacko|lumino|doid|frenzy|n\.o\.m|290|b tamir|enerel|vandebo|\bamraa?\b|tamir|buhuu|monstar|gee\b|tatar|opozit|fla\b|mvchi|seryoja|foux|noubold|roockie|choidog|sekstsagaanbogd|o\.z\b|tomm|noom|xomboo|fruitybaachka|gangaa|shuwu|maggod|me69en)/i.test(a)) {
    return 'Хип-хоп';
  }
  if (/(mxrningstar|morningstar|magnet brain|the colors|the lemons|the hu|céline dessberg|the c\b|haranga|hurd|nikiton|nisvanis|enji|bodikhuu|a-sound|хонх|man on the moon|boywithdress|altanjargal|enkhlen|toshiari|trishna)/i.test(a)) {
    return balladTitleRe.test(t) ? 'Уянгын' : 'Инди / Акустик';
  }
  if (/(vande\b|davaidasha|sash\.|bay\b|anir|jossey)/i.test(a)) {
    return balladTitleRe.test(t) ? 'Уянгын' : 'Поп';
  }
  if (balladTitleRe.test(t)) return 'Уянгын';
  return 'Поп';
}

function parseDurationText(txt) {
  if (!txt || typeof txt !== 'string') return 0;
  const parts = txt.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function getTokens(str) {
  return normalizeText(str)
    .split(' ')
    .filter((t) => t.length >= 2 && !['ft', 'feat', 'the', 'and', 'prod', 'with', 'of'].includes(t));
}

function scoreTokenOverlap(needleTokens, haystackNorm, haystackAscii) {
  if (!needleTokens.length) return 0;
  let matched = 0;
  for (const tok of needleTokens) {
    const tokAscii = toAsciiApprox(tok);
    if (
      haystackNorm.includes(tok) ||
      (tokAscii.length >= 2 && haystackAscii.includes(tokAscii))
    ) {
      matched++;
    }
  }
  return matched / needleTokens.length;
}

async function fetchTextWithRetry(url, retries = 2, headers = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, ...headers },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function extractNextData(html) {
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

async function fetchEmbedEntity(kind, id) {
  const html = await fetchTextWithRetry(`https://open.spotify.com/embed/${kind}/${id}`, 2);
  const data = extractNextData(html);
  return data?.props?.pageProps?.state?.data?.entity || null;
}

async function fetchTrackDetails(trackId) {
  try {
    const entity = await fetchEmbedEntity('track', trackId);
    const images = Array.isArray(entity?.visualIdentity?.image)
      ? entity.visualIdentity.image
      : [];
    const sortedAsc = [...images]
      .filter((img) => img && typeof img.url === 'string' && img.url.startsWith('https://'))
      .sort((a, b) => (a.maxWidth || 0) - (b.maxWidth || 0));
    const img300 =
      sortedAsc.find((img) => (img.maxWidth || 0) >= 250 && (img.maxWidth || 0) <= 400) ||
      sortedAsc.find((img) => (img.maxWidth || 0) >= 150) ||
      sortedAsc[0];
    const img640 =
      sortedAsc.find((img) => (img.maxWidth || 0) >= 500) ||
      sortedAsc[sortedAsc.length - 1];
    const durationSec =
      typeof entity?.duration === 'number' && Number.isFinite(entity.duration) && entity.duration > 0
        ? Math.round(entity.duration / 1000)
        : 0;
    if (img300?.url) {
      return {
        artworkUrl: img300.url,
        artworkUrlLarge: img640?.url || img300.url,
        durationSec,
        source: 'embed',
      };
    }
  } catch {
    // Fallback below
  }

  const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(
    `https://open.spotify.com/track/${trackId}`
  )}`;
  const raw = await fetchTextWithRetry(oembedUrl, 2);
  const parsed = JSON.parse(raw);
  const thumb = typeof parsed?.thumbnail_url === 'string' ? parsed.thumbnail_url : '';
  if (!thumb.startsWith('https://')) {
    throw new Error(`No artwork URL for ${trackId}`);
  }
  return { artworkUrl: thumb, artworkUrlLarge: thumb, durationSec: 0, source: 'oembed' };
}

async function headCheckUrl(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
    if (res.ok) return res.status;
    if (res.status === 405 || res.status === 403) {
      const getRes = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        signal: AbortSignal.timeout(10000),
      });
      return getRes.status;
    }
    return res.status;
  } catch {
    return 0;
  }
}

function extractVideoRenderers(html) {
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) return [];
  let data;
  try {
    data = JSON.parse(m[1]);
  } catch {
    return [];
  }
  const contents =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
      ?.contents || [];
  const results = [];
  for (const sec of contents) {
    for (const c of sec?.itemSectionRenderer?.contents || []) {
      const v = c?.videoRenderer;
      if (!v || !YT_ID_RE.test(v.videoId || '')) continue;
      const title = (v.title?.runs || []).map((r) => r.text || '').join('').trim();
      const channel = (v.ownerText?.runs || []).map((r) => r.text || '').join('').trim();
      const lengthText = v.lengthText?.simpleText || '';
      const durationSec = parseDurationText(lengthText);
      const badges = (v.ownerBadges || [])
        .map((b) => b?.metadataBadgeRenderer?.tooltip || '')
        .filter(Boolean);
      const isOfficialArtist = badges.some((b) => /official artist/i.test(b));
      const isTopic = / - topic$/i.test(channel);
      if (!title || !durationSec) continue;
      results.push({
        youtubeId: v.videoId,
        youtubeTitle: title,
        youtubeChannel: channel,
        youtubeDurationSec: durationSec,
        isOfficialArtist,
        isTopic,
      });
    }
  }
  return results;
}

function scoreCandidate(cand, track) {
  const trackTitleNorm = normalizeText(stripNoiseFromTitle(track.title));
  const primaryArtist = track.artist.split(',')[0].trim();
  const primaryArtistNorm = normalizeText(primaryArtist);

  const ytTitleNorm = normalizeText(cand.youtubeTitle);
  const ytChannelNorm = normalizeText(cand.youtubeChannel.replace(/\s*-\s*topic$/i, ''));
  const combinedNorm = `${ytTitleNorm} ${ytChannelNorm}`;
  const combinedAscii = toAsciiApprox(combinedNorm);

  const titleTokens = getTokens(stripNoiseFromTitle(track.title));
  const artistTokens = getTokens(track.artist);
  const primaryTokens = getTokens(primaryArtist);

  const titleScore = scoreTokenOverlap(titleTokens, ytTitleNorm, toAsciiApprox(ytTitleNorm));
  const artistScore = scoreTokenOverlap(artistTokens, combinedNorm, combinedAscii);
  const primaryArtistScore = scoreTokenOverlap(primaryTokens, combinedNorm, combinedAscii);

  const trackWantsLive = /\blive\b/i.test(track.title);
  const trackWantsRemix = /\bremix\b/i.test(track.title);

  const rejectRe =
    /\b(cover|karaoke|instrumental|nightcore|sped\s*up|slowed|reverb|reaction|mashup|full\s*album|playlist|compilation|mixtape|1\s*hour|teaser|trailer|shorts|tiktok|dance\s*practice|tutorial|behind\s*the\s*scenes|interview|podcast|review|edit\s*audio)\b/i;
  let penalty = 0;
  if (rejectRe.test(cand.youtubeTitle)) penalty -= 120;
  if (!trackWantsLive && /\b(live|concert|festival|performance|session)\b/i.test(cand.youtubeTitle)) {
    penalty -= 55;
  }
  if (!trackWantsRemix && /\b(remix|flipped|bootleg|rework)\b/i.test(cand.youtubeTitle)) {
    penalty -= 60;
  }

  if (titleScore === 0 && !ytTitleNorm.includes(trackTitleNorm) && trackTitleNorm.length >= 2) {
    return { score: -999, matchQuality: 'other', flags: ['title_mismatch'] };
  }
  if (primaryArtistScore === 0 && artistScore < 0.5) {
    penalty -= 80;
  }

  let shortExactBonus = 0;
  if (trackTitleNorm.length <= 3 && titleTokens.length === 0) {
    const exactRe = new RegExp(
      `(^|\\s)${trackTitleNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`,
      'i'
    );
    if (exactRe.test(ytTitleNorm)) shortExactBonus = 50;
    else penalty -= 90;
  } else if (trackTitleNorm.length >= 2 && ytTitleNorm.includes(trackTitleNorm)) {
    shortExactBonus = 18;
  }

  const dur = cand.youtubeDurationSec;
  const durDiff = Math.abs(dur - track.durationSec);
  let durScore = 0;
  const flags = [];
  if (dur < 90 || dur > 480) {
    durScore -= 90;
    flags.push('duration_out_of_range');
  } else if (durDiff <= 5) durScore += 45;
  else if (durDiff <= 15) durScore += 32;
  else if (durDiff <= 30) durScore += 18;
  else if (durDiff <= 60) durScore += 0;
  else {
    durScore -= 45;
    flags.push(`duration_diff_${durDiff}s`);
  }

  const channelMatchesArtist =
    (primaryArtistNorm.length >= 2 && ytChannelNorm.includes(primaryArtistNorm)) ||
    (primaryArtistNorm.length >= 2 &&
      toAsciiApprox(ytChannelNorm).includes(toAsciiApprox(primaryArtistNorm)));
  const saysOfficial = /\bofficial\s*(audio|video|mv|music\s*video|lyric)\b/i.test(cand.youtubeTitle);

  let matchQuality = 'other';
  let qualityBonus = 0;
  if (cand.isOfficialArtist || (channelMatchesArtist && !cand.isTopic)) {
    matchQuality = 'official';
    qualityBonus = 36 + (/\baudio\b/i.test(cand.youtubeTitle) ? 6 : 0) + (saysOfficial ? 6 : 0);
  } else if (cand.isTopic) {
    matchQuality = 'topic';
    qualityBonus = 32;
  } else {
    matchQuality = 'other';
    qualityBonus = saysOfficial ? 14 : 0;
    if (/lyric|үгтэй/i.test(cand.youtubeTitle)) qualityBonus += 4;
  }

  if (trackWantsLive && /\blive\b/i.test(cand.youtubeTitle)) qualityBonus += 20;

  const totalScore =
    titleScore * 65 +
    artistScore * 30 +
    primaryArtistScore * 20 +
    shortExactBonus +
    durScore +
    qualityBonus +
    penalty;

  return { score: totalScore, matchQuality, flags, titleScore, artistScore, durDiff };
}

async function searchYouTube(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const html = await fetchTextWithRetry(url, 1, { 'Accept-Language': 'en-US,en;q=0.9' });
  return extractVideoRenderers(html);
}

async function verifyEmbeddable(youtubeId) {
  try {
    const oeRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${youtubeId}`
      )}&format=json`,
      { signal: AbortSignal.timeout(9000) }
    );
    if (!oeRes.ok) return false;
    const embedRes = await fetch(`https://www.youtube.com/embed/${youtubeId}`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(9000),
    });
    if (!embedRes.ok) return false;
    const html = await embedRes.text();
    if (/EMBEDDING_DISABLED|Video unavailable|UNPLAYABLE/i.test(html)) return false;
    return true;
  } catch {
    return false;
  }
}

async function matchTrackYouTube(track, blockedYtIds) {
  const primaryArtist = track.artist.split(',')[0].trim();
  const cleanTitle = stripNoiseFromTitle(track.title) || track.title;
  const queries = [
    `${track.artist} ${cleanTitle}`,
    `${primaryArtist} ${cleanTitle} official audio`,
    `${primaryArtist} ${cleanTitle} topic`,
  ];

  const byId = new Map();
  for (let qi = 0; qi < queries.length; qi++) {
    try {
      const results = await searchYouTube(queries[qi]);
      for (const r of results) {
        if (!byId.has(r.youtubeId) && !blockedYtIds.has(r.youtubeId)) {
          const scored = scoreCandidate(r, track);
          byId.set(r.youtubeId, { ...r, ...scored });
        }
      }
    } catch {
      // try next query
    }

    const sortedSoFar = Array.from(byId.values()).sort((a, b) => b.score - a.score);
    const best = sortedSoFar[0];
    if (
      qi === 0 &&
      best &&
      best.score >= 110 &&
      (best.matchQuality === 'official' || best.matchQuality === 'topic') &&
      sortedSoFar.length >= 2
    ) {
      break;
    }
    if (qi === 1 && best && best.score >= 100 && sortedSoFar.length >= 2) break;
  }

  const ranked = Array.from(byId.values())
    .filter(
      (c) =>
        c.youtubeDurationSec >= 90 &&
        c.youtubeDurationSec <= 480 &&
        (c.score >= 70 || (c.score >= 58 && (c.matchQuality === 'official' || c.matchQuality === 'topic'))) &&
        c.titleScore >= 0.5
    )
    .sort((a, b) => b.score - a.score);

  const verified = [];
  for (const cand of ranked.slice(0, 4)) {
    if (blockedYtIds.has(cand.youtubeId)) continue;
    const ok = await verifyEmbeddable(cand.youtubeId);
    if (ok) {
      verified.push(cand);
      if (verified.length >= 2) break;
    }
  }

  if (!verified.length) return null;

  const primary = verified[0];
  const fallbackIds = verified.slice(1, 3).map((v) => v.youtubeId);
  return {
    spotifyTrackId: track.trackId,
    title: track.title,
    artist: track.artist,
    youtubeId: primary.youtubeId,
    youtubeTitle: primary.youtubeTitle,
    youtubeChannel: primary.youtubeChannel,
    youtubeDurationSec: primary.youtubeDurationSec,
    matchQuality: primary.matchQuality,
    fallbackIds,
    score: Math.round(primary.score),
  };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const top100 = JSON.parse(await fs.readFile(TOP100_FILE, 'utf8'));
  const top100Yt = JSON.parse(await fs.readFile(TOP100_YT_FILE, 'utf8'));
  const discoveredArtists = JSON.parse(await fs.readFile(DISCOVERED_ARTISTS_FILE, 'utf8'));

  const existingTracks = top100.tracks || [];
  const existingYtBySpotifyId = top100Yt.tracksBySpotifyId || {};

  // Seed strict cross-catalog dedupe sets with original 100
  const seenTrackIds = new Set();
  const seenNormKeys = new Set();
  const seenYtIds = new Set();

  for (const t of existingTracks) {
    seenTrackIds.add(t.trackId);
    for (const k of getDedupeKeys(t.title, t.artist)) seenNormKeys.add(k);
    const yt = existingYtBySpotifyId[t.trackId];
    if (yt?.youtubeId) seenYtIds.add(yt.youtubeId);
  }

  console.log(`Seeded existing Top 100: ${existingTracks.length} tracks, ${seenYtIds.size} YT IDs.`);

  let withArt = [];
  if (MODE === 'all' || MODE === 'prep') {
  // ------------------------------------------------------------------
  // 1) Discover Mongolian candidates from real Mongolian artist embeds
  // ------------------------------------------------------------------
  const mnArtists = discoveredArtists.filter(
    (a) => !EXCLUDED_MN_ARTISTS.has(a.name.toLowerCase())
  );
  console.log(`Fetching top tracks for ${mnArtists.length} Mongolian Spotify artists...`);

  const artistQueues = [];
  await runPool(mnArtists, 8, async (artist) => {
    try {
      const entity = await fetchEmbedEntity('artist', artist.id);
      const list = Array.isArray(entity?.trackList) ? entity.trackList : [];
      const tracks = [];
      for (const item of list) {
        const uri = typeof item?.uri === 'string' ? item.uri : '';
        const trackId = uri.startsWith('spotify:track:') ? uri.slice('spotify:track:'.length) : '';
        const title = cleanText(item?.title);
        const subtitle = cleanText(item?.subtitle);
        const durationSec =
          typeof item?.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0
            ? Math.round(item.duration / 1000)
            : 0;
        if (!TRACK_ID_RE.test(trackId) || !title || !subtitle) continue;
        if (durationSec < 90 || durationSec > 480) continue;
        if (isUnwantedVariantTitle(title)) continue;
        tracks.push({ trackId, title, artist: subtitle, durationSec, sourceArtist: artist.name });
      }
      if (tracks.length) artistQueues.push({ artist: artist.name, tracks });
    } catch {
      // skip unreachable artist
    }
  });

  // Sort artist queues by original appearance count so most popular artists appear earliest
  const artistWeight = new Map(mnArtists.map((a) => [a.name, a.fromTracks]));
  artistQueues.sort((a, b) => (artistWeight.get(b.artist) || 0) - (artistWeight.get(a.artist) || 0));

  const mnCandidates = [];
  const tempMnIds = new Set(seenTrackIds);
  const tempMnKeys = new Set(seenNormKeys);

  // Round-robin pass across all artists for broad diversity!
  for (let round = 0; round < 10 && mnCandidates.length < TARGET_NEW_MN; round++) {
    for (const q of artistQueues) {
      if (mnCandidates.length >= TARGET_NEW_MN) break;
      // Pick the first unused track in this artist's top tracks list
      while (q.tracks.length) {
        const t = q.tracks.shift();
        if (tempMnIds.has(t.trackId)) continue;
        const keys = getDedupeKeys(t.title, t.artist);
        if (keys.some((k) => tempMnKeys.has(k))) continue;
        tempMnIds.add(t.trackId);
        for (const k of keys) tempMnKeys.add(k);
        mnCandidates.push({
          trackId: t.trackId,
          title: t.title,
          artist: t.artist,
          durationSec: t.durationSec,
          genre: classifyMongolianGenre(t.title, t.artist),
          bucket: 'mn',
        });
        break;
      }
    }
  }
  console.log(`Selected ${mnCandidates.length} deduplicated Mongolian candidate tracks across ${artistQueues.length} artists.`);

  // ------------------------------------------------------------------
  // 2) Discover global hits («Гадаад хит») from official Spotify playlists
  // ------------------------------------------------------------------
  console.log(`Fetching ${GLOBAL_PLAYLISTS.length} official Spotify global playlists...`);
  const globalCandidates = [];
  const globalArtistCounts = new Map();
  const tempAllIds = new Set(tempMnIds);
  const tempAllKeys = new Set(tempMnKeys);

  for (const pl of GLOBAL_PLAYLISTS) {
    try {
      const entity = await fetchEmbedEntity('playlist', pl.id);
      const list = Array.isArray(entity?.trackList) ? entity.trackList : [];
      let picked = 0;
      for (const item of list) {
        if (picked >= pl.quota || globalCandidates.length >= TARGET_GLOBAL) break;
        const uri = typeof item?.uri === 'string' ? item.uri : '';
        const trackId = uri.startsWith('spotify:track:') ? uri.slice('spotify:track:'.length) : '';
        const title = cleanText(item?.title);
        const subtitle = cleanText(item?.subtitle);
        const durationSec =
          typeof item?.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0
            ? Math.round(item.duration / 1000)
            : 0;
        if (!TRACK_ID_RE.test(trackId) || !title || !subtitle) continue;
        if (durationSec < 95 || durationSec > 460) continue;
        if (isUnwantedVariantTitle(title)) continue;
        if (tempAllIds.has(trackId)) continue;
        const keys = getDedupeKeys(title, subtitle);
        if (keys.some((k) => tempAllKeys.has(k))) continue;

        const primaryArtistKey = normalizeText(subtitle.split(',')[0]);
        const curCount = globalArtistCounts.get(primaryArtistKey) || 0;
        if (curCount >= 2) continue; // cap max 2 songs per primary artist for breadth!

        tempAllIds.add(trackId);
        for (const k of keys) tempAllKeys.add(k);
        globalArtistCounts.set(primaryArtistKey, curCount + 1);
        picked++;
        globalCandidates.push({
          trackId,
          title,
          artist: subtitle,
          durationSec,
          genre: 'Гадаад хит',
          bucket: 'global',
          playlistSource: pl.name,
        });
      }
      console.log(`  ${pl.name}: picked ${picked}/${list.length}`);
    } catch (err) {
      console.warn(`  ${pl.name}: failed (${err.message})`);
    }
  }
  console.log(`Selected ${globalCandidates.length} deduplicated global hit candidates across ${globalArtistCounts.size} primary artists.`);

  const allCandidates = [...mnCandidates, ...globalCandidates];

  // ------------------------------------------------------------------
  // 3) Fetch real Spotify artwork + HEAD verify HTTP 200
  // ------------------------------------------------------------------
  console.log(`Fetching real Spotify artwork for ${allCandidates.length} candidates...`);
  let artDone = 0;
  const artResults = await runPool(allCandidates, 10, async (t) => {
    try {
      const details = await fetchTrackDetails(t.trackId);
      const statusSmall = await headCheckUrl(details.artworkUrl);
      const statusLarge =
        details.artworkUrlLarge === details.artworkUrl
          ? statusSmall
          : await headCheckUrl(details.artworkUrlLarge);
      const smallOk = statusSmall >= 200 && statusSmall < 300;
      const largeOk = statusLarge >= 200 && statusLarge < 300;
      if (!smallOk && !largeOk) return null;
      return {
        ...t,
        durationSec: details.durationSec || t.durationSec,
        artworkUrl: smallOk ? details.artworkUrl : details.artworkUrlLarge,
        artworkUrlLarge: largeOk ? details.artworkUrlLarge : details.artworkUrl,
      };
    } catch {
      return null;
    } finally {
      artDone++;
      if (artDone % 40 === 0 || artDone === allCandidates.length) {
        console.log(`  Artwork progress: ${artDone}/${allCandidates.length}`);
      }
    }
  });

  withArt = artResults.filter(Boolean);
  console.log(`Artwork verified: ${withArt.length}/${allCandidates.length}`);
  await fs.writeFile(CACHE_ART_FILE, JSON.stringify(withArt, null, 2), 'utf8');
  console.log(`Saved artwork cache: ${CACHE_ART_FILE}`);
  if (MODE === 'prep') return;
  } else {
    withArt = JSON.parse(await fs.readFile(CACHE_ART_FILE, 'utf8'));
    console.log(`Loaded ${withArt.length} art-verified candidates from cache.`);
  }

  // ------------------------------------------------------------------
  // 4) Match & verify full-song embeddable YouTube IDs (cached)
  // ------------------------------------------------------------------
  let ytCache = {};
  try {
    ytCache = JSON.parse(await fs.readFile(CACHE_YT_FILE, 'utf8'));
  } catch {}

  if (MODE === 'all' || MODE === 'yt' || MODE === 'retry-nulls') {
    const limit = Number(ARGS.limit || 999);
    const slice =
      MODE === 'retry-nulls'
        ? withArt.filter((t) => ytCache[t.trackId] === null).slice(0, limit)
        : withArt.slice(YT_START, YT_START + YT_COUNT).filter((t) => !(t.trackId in ytCache));
    const conc = MODE === 'retry-nulls' ? 4 : 10;
    console.log(`Matching YouTube mode=${MODE} conc=${conc} (todo=${slice.length}, total cached ok=${Object.values(ytCache).filter(Boolean).length}/${withArt.length})...`);
    let ytDone = 0;
    let newlyMatched = 0;
    await runPool(slice, conc, async (t) => {
      if (MODE === 'retry-nulls') await new Promise((r) => setTimeout(r, 150));
      const match = await matchTrackYouTube(t, seenYtIds);
      ytCache[t.trackId] = match || null;
      if (match) newlyMatched++;
      ytDone++;
      if (ytDone % 15 === 0 || ytDone === slice.length) {
        await fs.writeFile(CACHE_YT_FILE, JSON.stringify(ytCache, null, 2), 'utf8');
        console.log(`  YouTube progress: ${ytDone}/${slice.length} (+${newlyMatched} matched, total ok=${Object.values(ytCache).filter(Boolean).length})`);
      }
    });
    if (MODE === 'yt' || MODE === 'retry-nulls') return;
  }

  const ytResults = withArt.map((t) => {
    const yt = ytCache[t.trackId];
    return yt ? { track: t, yt } : null;
  });

  // Final sequential dedupe by youtubeId & apply clean caps
  const finalMn = [];
  const finalGlobal = [];
  const ytMap = {};
  const usedYtFinal = new Set(seenYtIds);
  const maxNewMn = FINAL_MN_CAP - existingTracks.length;
  let droppedYtDup = 0;
  let droppedNoYt = 0;

  for (const r of ytResults) {
    if (!r) {
      droppedNoYt++;
      continue;
    }
    const { track, yt } = r;
    // Try primary then fallbacks if duplicate YouTube ID
    let chosenId = yt.youtubeId;
    if (usedYtFinal.has(chosenId)) {
      const alt = (yt.fallbackIds || []).find((fid) => !usedYtFinal.has(fid));
      if (!alt) {
        droppedYtDup++;
        continue;
      }
      chosenId = alt;
    }

    if (track.bucket === 'mn') {
      if (finalMn.length >= maxNewMn) continue;
      usedYtFinal.add(chosenId);
      const rank = existingTracks.length + finalMn.length + 1;
      finalMn.push({
        rank,
        trackId: track.trackId,
        title: track.title,
        artist: track.artist,
        durationSec: track.durationSec,
        genre: track.genre,
        artworkUrl: track.artworkUrl,
        artworkUrlLarge: track.artworkUrlLarge,
      });
      ytMap[track.trackId] = {
        ...yt,
        rank,
        youtubeId: chosenId,
        fallbackIds: (yt.fallbackIds || []).filter((fid) => fid !== chosenId),
      };
    } else {
      if (finalGlobal.length >= FINAL_GLOBAL_CAP) continue;
      usedYtFinal.add(chosenId);
      const rank = existingTracks.length + finalMn.length + finalGlobal.length + 1;
      finalGlobal.push({
        rank,
        trackId: track.trackId,
        title: track.title,
        artist: track.artist,
        durationSec: track.durationSec,
        genre: 'Гадаад хит',
        artworkUrl: track.artworkUrl,
        artworkUrlLarge: track.artworkUrlLarge,
      });
      ytMap[track.trackId] = {
        ...yt,
        rank,
        youtubeId: chosenId,
        fallbackIds: (yt.fallbackIds || []).filter((fid) => fid !== chosenId),
      };
    }
  }

  // Re-number global ranks cleanly after finalMn length is finalized
  finalGlobal.forEach((t, i) => {
    const r = existingTracks.length + finalMn.length + i + 1;
    t.rank = r;
    if (ytMap[t.trackId]) ytMap[t.trackId].rank = r;
  });

  const mnGenreCounts = {};
  for (const t of [...existingTracks, ...finalMn]) {
    mnGenreCounts[t.genre] = (mnGenreCounts[t.genre] || 0) + 1;
  }

  await fs.writeFile(
    OUT_MN_FILE,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: 'Spotify artist embed top tracks (derived from verified Mongolia Top 100 artists)',
        totalNewTracks: finalMn.length,
        tracks: finalMn,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  await fs.writeFile(
    OUT_GLOBAL_FILE,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: GLOBAL_PLAYLISTS.map((p) => `${p.name} (${p.id})`),
        totalTracks: finalGlobal.length,
        tracks: finalGlobal,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  await fs.writeFile(
    OUT_YT_FILE,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        matchedCount: Object.keys(ytMap).length,
        tracksBySpotifyId: ytMap,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  console.log('\n=== EXPANSION SUMMARY ===');
  console.log(`Original Mongolian:    ${existingTracks.length}`);
  console.log(`New Mongolian added:   ${finalMn.length}`);
  console.log(`Total Mongolian:       ${existingTracks.length + finalMn.length}`);
  console.log(`Гадаад хит added:      ${finalGlobal.length}`);
  console.log(`COMBINED TOTAL:        ${existingTracks.length + finalMn.length + finalGlobal.length}`);
  console.log(`Dropped (no YT match): ${droppedNoYt}`);
  console.log(`Dropped (dup YT ID):   ${droppedYtDup}`);
  console.log('Mongolian genre counts:', mnGenreCounts);
  console.log(`Wrote:\n  ${OUT_MN_FILE}\n  ${OUT_GLOBAL_FILE}\n  ${OUT_YT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
