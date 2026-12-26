import fs from 'node:fs/promises';
import path from 'node:path';

const PLAYLIST_ID = '5X6wCJUxxDvXd7eUozcN9G';
const PLAYLIST_EMBED_URL = `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}`;
const OUT_FILE = path.resolve('src/data/mongolianTop100.generated.json');
const EXISTING_TS_FILE = path.resolve('src/data/mongolianTracks.ts');
const TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;
const UA = 'Mozilla/5.0 (compatible; VinylFrameCatalogSync/1.0)';

const GENRE_ORDER = ['Хип-хоп', 'Инди / Акустик', 'Поп', 'Уянгын'];

// Preserved genre map from existing 27 tracks (will be overridden/merged cleanly from EXISTING_TS_FILE if present)
const SEED_GENRE_FALLBACK = {
  '2I0tA3lgXUApfFRBud4SOj': 'Уянгын',
  '4LzpofyLQRVlNqMKnjC6Kn': 'Инди / Акустик',
  '6XY8g4B7j3SCUfjz1A0Xqw': 'Поп',
  '0crkqG8vwjfy0bydv4pI2C': 'Инди / Акустик',
  '2Je8VAnDBkAj3zsgCxQE5i': 'Хип-хоп',
  '1WMp8xwOqzXGgB87l6wiB0': 'Поп',
  '1QpACw6lvVpG9ekzqq1ZAn': 'Поп',
  '4qBc8rRSKGvZW4ds7CrsfW': 'Хип-хоп',
  '478Pc4jow4snHpTn7mURFl': 'Поп',
  '2FJva3TOapzpBYV6fDVHbf': 'Хип-хоп',
  '5PDqAZFpTN25d37RN512rJ': 'Уянгын',
  '6518YVoMzBL8vIQ9etiR5F': 'Уянгын',
  '6YYtRfCy393O2mJ6WBTT18': 'Инди / Акустик',
  '2jtfXeWr1KdnoSXQR1oZhB': 'Хип-хоп',
  '46GmzoImON8qnIqejmiU2T': 'Уянгын',
  '4yfNOoKazFct78jAvJQ0wb': 'Поп',
  '0tmc3JnXhprcjiBbE0suew': 'Поп',
  '21crnmJwEp5Velcvsw5G9d': 'Хип-хоп',
  '0jKTbOov1m89CX7IxmS6Qo': 'Инди / Акустик',
  '6LXHKat5XdCtUJDEl9QUUk': 'Уянгын',
  '412LYLZx40h9yKlIXB6qtl': 'Хип-хоп',
  '2rpPi490RvgnVHPRPE9vac': 'Инди / Акустик',
  '7aotORmkWsEMyEuN4MZDXe': 'Хип-хоп',
  '0pOMgXNwTL6B28cc1BW88o': 'Хип-хоп',
  '1w6k87SOqYyAUcEBlOnXPc': 'Инди / Акустик',
  '00XFqNGAuPBb8OYHtGnfHG': 'Хип-хоп',
  '6DpvxDE0ROwmooWhm16XYO': 'Хип-хоп',
};

function cleanText(value) {
  return String(value || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyGenre(title, artist, preservedGenre) {
  if (preservedGenre && GENRE_ORDER.includes(preservedGenre)) {
    return preservedGenre;
  }

  const a = artist.toLowerCase();
  const t = title.toLowerCase();

  // Hip-hop / Rap / Trap / Drill artists
  const hipHopRe =
    /(rokit bay|ginjin|b tamir|lil thug e|big gee|ice top|boogii|vandebo|thunderz|cili|168|ka|pacrap|mrs m|desant|tsendee|flawless|o\.z|deegii|nasty|nm[n]?\b.*rap|tsetse|monstar|gee|buhuu|enerel|khas|sash\.?\b.*ginjin|davaidasha.*ginjin|113|young mo'g|naki|wolfizm|loichihson|baji|batuk|tamir|rap|drill|flex|mafia|gang|gangbay|tom|mcb|naraa.*rap|don dior|doid|blag|flacko|frenzy|daze|trapper|tuguldur|b\.t\.|zaya|ochiroo|khuslen|hustle|og\b|lil\b|young\b|mc\b|f\.a\.b|lumino|tatat|dara|n\.o\.m|no name|mbp|290|2pac|amra|bator|btr|chinguun|tsetse|gee|g\.u\.y|j\.\s*bay|xyp)/i;
  // Carefully handle overlapping artists (e.g. Vande, Davaidasha, mxrningstar)
  const balladTitleRe =
    /(бодл|бадамлянхуа|хүн\b|үүр|гуниг|хайр|сэтгэл|нулимс|зүрх|санан|мөрөөд|ганц|уйл|санах|ээж|аав|хонгор|хүлээ|дурсамж|дурлал|тайван|харанхуй|март|бороо|намар|өвөл|зүүд|шөнө|cry|sad|miss you|love|alone|broken|heart|goodbye|night|end\b|home|dream|forever|tears|memories)/i;
  const indieArtistRe =
    /(mxrningstar|magnet brain|the colors|colors|the lemons|lemons|nissan|the c\b|céline dessberg|bodi|bodikhuu|mgl|nene|enji|choijoo|anujin|tsogtoo|boldoo|ochir|altanjargal|davaa|night train|mohabb|b\.e\.a|bayartsengel|the hu|hurd|nisvanis|haranga|camerton|nikiton|serchmaa|saran|altai|tenger|uranga|khangai|uuganbayar|saruul|namuun|enkh|tugs|bataa|indie|acoustic|unplugged)/i;
  const popArtistRe =
    /(becca|sash\.|vande\b|davaidasha|a-sound|bold\b|ukaa|kivi|kiwi|nmn\b|sarnai|ariunaa|minjin|enerel|maral|nomundari|tsoomo|ankhaa|baatar|tugsuu|temuulen|anuka|hulan|khulan|uyanga|nomin|solongo|goolingoo|gantulga|tsetseg|mish|mika|ari|bay\b|saraa|tsedee|delger|nar\b|narantuya|erdenebat|bayan|batorgil|oyundari|sweet|pop|dance|party|baby|girl|honey|summer|sunny|sun\b|shine|star|gegee|kiss|ayo\b)/i;

  if (/(bayartsetseg)/i.test(a)) {
    return 'Поп';
  }
  if (/(rokit bay|ginjin|lil thug e|big gee|ice top|thunderz|cili|168|desant|tsetse|pacrap|mrs m|gangbay|loichihson|baji|wolfizm|young mo'g|don dior|flacko|lumino|tatat|doid|frenzy|n\.o\.m|290|b tamir|enerel|vandebo|\bamra\b|tamir|buhuu|monstar|gee\b|tatar)/i.test(a)) {
    return 'Хип-хоп';
  }
  if (/(mxrningstar|magnet brain|the colors|the lemons|the hu|céline dessberg|the c\b|haranga|hurd|nikiton|nisvanis|enji|bodikhuu|a-sound)/i.test(a)) {
    return balladTitleRe.test(t) ? 'Уянгын' : 'Инди / Акустик';
  }
  if (balladTitleRe.test(t)) {
    return 'Уянгын';
  }
  if (hipHopRe.test(a) || hipHopRe.test(t)) {
    return 'Хип-хоп';
  }
  if (indieArtistRe.test(a) || indieArtistRe.test(t)) {
    return 'Инди / Акустик';
  }
  if (popArtistRe.test(a) || popArtistRe.test(t)) {
    return 'Поп';
  }
  return 'Поп';
}

async function fetchTextWithRetry(url, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

function extractNextData(html) {
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  return JSON.parse(m[1]);
}

async function fetchTrackDetails(trackId) {
  const embedUrl = `https://open.spotify.com/embed/track/${trackId}`;
  try {
    const html = await fetchTextWithRetry(embedUrl, 2);
    const data = extractNextData(html);
    const entity = data?.props?.pageProps?.state?.data?.entity;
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
    // Fallback to oEmbed below
  }

  // Fallback: Spotify oEmbed
  const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(
    `https://open.spotify.com/track/${trackId}`
  )}`;
  const raw = await fetchTextWithRetry(oembedUrl, 2);
  const parsed = JSON.parse(raw);
  const thumb = typeof parsed?.thumbnail_url === 'string' ? parsed.thumbnail_url : '';
  if (!thumb.startsWith('https://')) {
    throw new Error(`No artwork URL found for ${trackId}`);
  }
  return {
    artworkUrl: thumb,
    artworkUrlLarge: thumb,
    durationSec: 0,
    source: 'oembed',
  };
}

async function headCheckUrl(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
    if (res.ok) return res.status;
    // Some CDNs reject HEAD with 405; confirm with ranged GET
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

async function loadExistingGenres() {
  const map = { ...SEED_GENRE_FALLBACK };
  try {
    const src = await fs.readFile(EXISTING_TS_FILE, 'utf8');
    const re = /trackId:\s*'([A-Za-z0-9]{22})'[\s\S]{0,120}?genre:\s*'([^']+)'/g;
    let m;
    while ((m = re.exec(src))) {
      map[m[1]] = m[2];
    }
  } catch {
    // Ignore if already migrated
  }
  return map;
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
  console.log(`Fetching playlist embed: ${PLAYLIST_EMBED_URL}`);
  const playlistHtml = await fetchTextWithRetry(PLAYLIST_EMBED_URL, 2);
  const nextData = extractNextData(playlistHtml);
  const entity = nextData?.props?.pageProps?.state?.data?.entity;
  const rawTrackList = Array.isArray(entity?.trackList) ? entity.trackList : [];
  if (!rawTrackList.length) {
    throw new Error('Could not parse trackList from playlist embed __NEXT_DATA__');
  }

  console.log(`Playlist "${cleanText(entity?.name)}" — found ${rawTrackList.length} raw entries`);
  const preservedGenres = await loadExistingGenres();

  const seenIds = new Set();
  const candidates = [];
  const skipped = [];

  for (let i = 0; i < rawTrackList.length; i++) {
    const item = rawTrackList[i];
    const uri = typeof item?.uri === 'string' ? item.uri : '';
    const trackId = uri.startsWith('spotify:track:') ? uri.slice('spotify:track:'.length) : '';
    const title = cleanText(item?.title);
    const artist = cleanText(item?.subtitle);
    const durationSec =
      typeof item?.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0
        ? Math.round(item.duration / 1000)
        : 200;

    if (!TRACK_ID_RE.test(trackId) || !title || !artist) {
      skipped.push({ rank: i + 1, trackId, title, artist, reason: 'invalid_metadata' });
      continue;
    }
    if (seenIds.has(trackId)) {
      skipped.push({ rank: i + 1, trackId, title, artist, reason: 'duplicate_track_id' });
      continue;
    }
    seenIds.add(trackId);
    candidates.push({ rank: i + 1, trackId, title, artist, durationSec });
  }

  console.log(`Fetching real artwork for ${candidates.length} unique tracks via Spotify embed/oEmbed...`);
  const enriched = await runPool(candidates, 6, async (track) => {
    try {
      const details = await fetchTrackDetails(track.trackId);
      const preserved = preservedGenres[track.trackId];
      return {
        ok: true,
        track: {
          rank: track.rank,
          trackId: track.trackId,
          title: track.title,
          artist: track.artist,
          durationSec: details.durationSec || track.durationSec,
          genre: classifyGenre(track.title, track.artist, preserved),
          artworkUrl: details.artworkUrl,
          artworkUrlLarge: details.artworkUrlLarge,
          artworkSource: details.source,
        },
      };
    } catch (err) {
      return {
        ok: false,
        track,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  const validTracks = [];
  for (const r of enriched) {
    if (r.ok) validTracks.push(r.track);
    else skipped.push({ ...r.track, reason: `artwork_fetch_failed: ${r.error}` });
  }

  console.log(`HEAD-checking artwork URLs (${validTracks.length} small + ${validTracks.length} large)...`);
  const uniqueUrls = Array.from(
    new Set(validTracks.flatMap((t) => [t.artworkUrl, t.artworkUrlLarge]))
  );
  const urlStatusMap = new Map();
  await runPool(uniqueUrls, 10, async (url) => {
    const status = await headCheckUrl(url);
    urlStatusMap.set(url, status);
    return status;
  });

  let okSmall = 0;
  let okLarge = 0;
  const finalTracks = [];
  for (const t of validTracks) {
    const sSmall = urlStatusMap.get(t.artworkUrl) || 0;
    const sLarge = urlStatusMap.get(t.artworkUrlLarge) || 0;
    const smallOk = sSmall >= 200 && sSmall < 300;
    const largeOk = sLarge >= 200 && sLarge < 300;
    if (smallOk) okSmall++;
    if (largeOk) okLarge++;

    if (!smallOk && !largeOk) {
      skipped.push({
        rank: t.rank,
        trackId: t.trackId,
        title: t.title,
        artist: t.artist,
        reason: `artwork_http_failed (small=${sSmall}, large=${sLarge})`,
      });
      continue;
    }

    finalTracks.push({
      rank: t.rank,
      trackId: t.trackId,
      title: t.title,
      artist: t.artist,
      durationSec: t.durationSec,
      genre: t.genre,
      artworkUrl: smallOk ? t.artworkUrl : t.artworkUrlLarge,
      artworkUrlLarge: largeOk ? t.artworkUrlLarge : t.artworkUrl,
    });
  }

  // Ensure every genre has at least 3 tracks; merge any tiny bucket into 'Поп'
  const counts = {};
  for (const t of finalTracks) counts[t.genre] = (counts[t.genre] || 0) + 1;
  for (const [g, c] of Object.entries(counts)) {
    if (c < 3) {
      for (const t of finalTracks) {
        if (t.genre === g) t.genre = 'Поп';
      }
    }
  }

  const finalCounts = {};
  for (const t of finalTracks) finalCounts[t.genre] = (finalCounts[t.genre] || 0) + 1;

  // Report preserved 27 check
  const preservedIds = Object.keys(SEED_GENRE_FALLBACK);
  const includedIds = new Set(finalTracks.map((t) => t.trackId));
  const preservedMatched = preservedIds.filter((id) => includedIds.has(id)).length;
  const preservedMissing = preservedIds.filter((id) => !includedIds.has(id));

  const output = {
    playlistId: PLAYLIST_ID,
    playlistName: cleanText(entity?.name) || 'Top 100 tracks of Mongolia - 2025',
    playlistUrl: `https://open.spotify.com/playlist/${PLAYLIST_ID}`,
    fetchedAt: new Date().toISOString(),
    totalTracks: finalTracks.length,
    uniqueTrackIds: new Set(finalTracks.map((t) => t.trackId)).size,
    genreCounts: finalCounts,
    tracks: finalTracks,
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(output, null, 2) + '\n', 'utf8');

  console.log('\n=== VERIFICATION SUMMARY ===');
  console.log(`Total tracks saved:   ${output.totalTracks}`);
  console.log(`Unique track IDs:     ${output.uniqueTrackIds}`);
  console.log(`Preserved from 27:    ${preservedMatched}/${preservedIds.length}`);
  if (preservedMissing.length) console.log('Missing from old 27:', preservedMissing);
  console.log(`Artwork HEAD 200 OK:  small=${okSmall}/${validTracks.length}, large=${okLarge}/${validTracks.length}`);
  console.log(`First track:          #${finalTracks[0]?.rank} ${finalTracks[0]?.title} — ${finalTracks[0]?.artist} (${finalTracks[0]?.trackId})`);
  console.log(`Last track:           #${finalTracks[finalTracks.length - 1]?.rank} ${finalTracks[finalTracks.length - 1]?.title} — ${finalTracks[finalTracks.length - 1]?.artist} (${finalTracks[finalTracks.length - 1]?.trackId})`);
  console.log('Genre counts:        ', finalCounts);
  console.log(`Skipped tracks:       ${skipped.length}`);
  if (skipped.length) console.log(skipped);
  console.log(`Wrote: ${OUT_FILE}`);
  console.log('\n--- TRACK LIST (for genre review) ---');
  for (const t of finalTracks) {
    console.log(`${String(t.rank).padStart(3, ' ')}. [${t.genre}] ${t.title} — ${t.artist} (${t.trackId})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
