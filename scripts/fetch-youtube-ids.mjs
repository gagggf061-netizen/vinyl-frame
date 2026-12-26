import fs from 'node:fs/promises';
import path from 'node:path';

const CATALOG_FILE = path.resolve('src/data/mongolianTop100.generated.json');
const OUT_FILE = path.resolve('src/data/youtubeTracks.generated.json');
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// Cyrillic -> rough Latin transliteration for cross-script artist/title verification
const CYR_TO_LAT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function toAsciiApprox(str) {
  return normalizeText(str)
    .split('')
    .map((ch) => (CYR_TO_LAT[ch] !== undefined ? CYR_TO_LAT[ch] : ch))
    .join('')
    .replace(/x/g, 'o') // handles mxrningstar -> morningstar
    .replace(/kh/g, 'h');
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

function stripNoiseFromTitle(str) {
  return str
    .replace(/\b(2024|2025|remastered|remaster|official\s*(music\s*)?(video|audio|mv|lyric\s*video)?|lyric\s*video|lyrics|audio|mv|hd|4k|prod\.?.*|explicit)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
      if (!title || !durationSec) continue; // skip live streams / premieres / missing duration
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
  const trackArtistNorm = normalizeText(track.artist);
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

  // Reject junk / non-original uploads unless the track itself requests it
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

  // Require real title & artist plausibility
  if (titleScore === 0 && !ytTitleNorm.includes(trackTitleNorm) && trackTitleNorm.length >= 2) {
    return { score: -999, matchQuality: 'other', flags: ['title_mismatch'] };
  }
  if (primaryArtistScore === 0 && artistScore < 0.5) {
    penalty -= 80;
  }

  // Exact single-char / short title check (e.g. "X", "P1", "910")
  let shortExactBonus = 0;
  if (trackTitleNorm.length <= 3 && titleTokens.length === 0) {
    const exactRe = new RegExp(`(^|\\s)${trackTitleNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`, 'i');
    if (exactRe.test(ytTitleNorm)) shortExactBonus = 50;
    else penalty -= 90;
  } else if (trackTitleNorm.length >= 2 && ytTitleNorm.includes(trackTitleNorm)) {
    shortExactBonus = 18;
  }

  // Full-song duration scoring against Spotify's real duration
  const dur = cand.youtubeDurationSec;
  const durDiff = Math.abs(dur - track.durationSec);
  let durScore = 0;
  const flags = [];
  if (dur < 90 || dur > 480) {
    durScore -= 90;
    flags.push('duration_out_of_range');
  } else if (durDiff <= 5) {
    durScore += 45;
  } else if (durDiff <= 15) {
    durScore += 32;
  } else if (durDiff <= 30) {
    durScore += 18;
  } else if (durDiff <= 60) {
    durScore += 0;
  } else {
    durScore -= 45;
    flags.push(`duration_diff_${durDiff}s`);
  }

  // Match tier preference: Official Artist Channel > YouTube Music Topic > Reputable upload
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

  // If the track explicitly says "live", prefer live versions instead of penalizing
  if (trackWantsLive && /\blive\b/i.test(cand.youtubeTitle)) {
    qualityBonus += 20;
  }

  // Penalize mismatched channel if exact primary artist matches zero tokens in title+channel
  const totalScore =
    titleScore * 65 +
    artistScore * 30 +
    primaryArtistScore * 20 +
    shortExactBonus +
    durScore +
    qualityBonus +
    penalty;

  if (cand.youtubeTitle && /\blive\b/i.test(cand.youtubeTitle) && !trackWantsLive) {
    flags.push('live_version');
  }
  if (trackArtistNorm.length && primaryArtistScore === 0 && artistScore < 0.5) {
    flags.push('weak_artist_match');
  }

  return { score: totalScore, matchQuality, flags, titleScore, artistScore, durDiff };
}

async function searchYouTube(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Search HTTP ${res.status}`);
  const html = await res.text();
  return extractVideoRenderers(html);
}

async function verifyEmbeddable(youtubeId) {
  try {
    const oeRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${youtubeId}`
      )}&format=json`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!oeRes.ok) return { ok: false, reason: `oembed_${oeRes.status}` };
    const embedRes = await fetch(`https://www.youtube.com/embed/${youtubeId}`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(10000),
    });
    if (!embedRes.ok) return { ok: false, reason: `embed_${embedRes.status}` };
    const html = await embedRes.text();
    if (/EMBEDDING_DISABLED|Video unavailable|UNPLAYABLE/i.test(html)) {
      return { ok: false, reason: 'embed_restricted' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

async function matchTrack(track) {
  const primaryArtist = track.artist.split(',')[0].trim();
  const cleanTitle = stripNoiseFromTitle(track.title) || track.title;
  const queries = [
    `${track.artist} ${track.title}`,
    `${primaryArtist} ${cleanTitle} official audio`,
    `${primaryArtist} ${cleanTitle} topic`,
  ];

  const byId = new Map();

  for (let qi = 0; qi < queries.length; qi++) {
    try {
      const results = await searchYouTube(queries[qi]);
      for (const r of results) {
        if (!byId.has(r.youtubeId)) {
          const scored = scoreCandidate(r, track);
          byId.set(r.youtubeId, { ...r, ...scored });
        }
      }
    } catch {
      // Try next query variant
    }

    const sortedSoFar = Array.from(byId.values()).sort((a, b) => b.score - a.score);
    const best = sortedSoFar[0];
    // Stop early if query 1 already produced a very strong official/topic match + backups
    if (
      qi === 0 &&
      best &&
      best.score >= 135 &&
      (best.matchQuality === 'official' || best.matchQuality === 'topic') &&
      sortedSoFar.length >= 3
    ) {
      break;
    }
    if (qi === 1 && best && best.score >= 120 && sortedSoFar.length >= 3) {
      break;
    }
  }

  const ranked = Array.from(byId.values())
    .filter((c) => c.score > 35 && c.youtubeDurationSec >= 60 && c.youtubeDurationSec <= 600)
    .sort((a, b) => b.score - a.score);

  // Also include wider pool if strict filter came back empty
  const pool =
    ranked.length > 0
      ? ranked
      : Array.from(byId.values())
          .filter((c) => c.youtubeDurationSec >= 60)
          .sort((a, b) => b.score - a.score);

  const verified = [];
  for (const cand of pool.slice(0, 6)) {
    const check = await verifyEmbeddable(cand.youtubeId);
    if (check.ok) {
      verified.push(cand);
      if (verified.length >= 3) break;
    }
  }

  if (!verified.length) {
    return { ok: false, track, reason: 'no_embeddable_match', topCandidate: pool[0] || null };
  }

  const primary = verified[0];
  const fallbackIds = verified.slice(1, 3).map((v) => v.youtubeId);
  const flags = [...(primary.flags || [])];
  if (primary.youtubeDurationSec < 90 || primary.youtubeDurationSec > 480) {
    if (!flags.includes('duration_out_of_range')) flags.push('duration_out_of_range');
  }

  return {
    ok: true,
    entry: {
      rank: track.rank,
      spotifyTrackId: track.trackId,
      title: track.title,
      artist: track.artist,
      youtubeId: primary.youtubeId,
      youtubeTitle: primary.youtubeTitle,
      youtubeChannel: primary.youtubeChannel,
      youtubeDurationSec: primary.youtubeDurationSec,
      matchQuality: primary.matchQuality,
      fallbackIds,
      ...(flags.length ? { flags } : {}),
    },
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
  const catalog = JSON.parse(await fs.readFile(CATALOG_FILE, 'utf8'));
  const tracks = catalog.tracks || [];
  console.log(`Matching ${tracks.length} Mongolian tracks to verified YouTube IDs...`);

  let done = 0;
  const results = await runPool(tracks, 4, async (track) => {
    const res = await matchTrack(track);
    done++;
    if (done % 10 === 0 || done === tracks.length) {
      console.log(`Progress: ${done}/${tracks.length}`);
    }
    return res;
  });

  const matched = {};
  const ordered = [];
  const unmatched = [];
  const flagged = [];
  const qualityCounts = { official: 0, topic: 0, other: 0 };
  const usedIds = new Map();

  for (const r of results) {
    if (!r.ok) {
      unmatched.push({
        rank: r.track.rank,
        spotifyTrackId: r.track.trackId,
        title: r.track.title,
        artist: r.track.artist,
        reason: r.reason,
      });
      continue;
    }
    const e = r.entry;
    matched[e.spotifyTrackId] = e;
    ordered.push(e);
    qualityCounts[e.matchQuality] = (qualityCounts[e.matchQuality] || 0) + 1;
    if (e.flags?.length) flagged.push({ rank: e.rank, title: e.title, artist: e.artist, youtubeId: e.youtubeId, dur: e.youtubeDurationSec, flags: e.flags });
    const prev = usedIds.get(e.youtubeId) || [];
    prev.push(`${e.rank}. ${e.title}`);
    usedIds.set(e.youtubeId, prev);
  }

  const duplicates = Array.from(usedIds.entries()).filter(([, list]) => list.length > 1);
  const durations = ordered.map((o) => o.youtubeDurationSec).filter((n) => n > 0);
  const minDur = durations.length ? Math.min(...durations) : 0;
  const maxDur = durations.length ? Math.max(...durations) : 0;

  const out = {
    generatedAt: new Date().toISOString(),
    totalCatalogTracks: tracks.length,
    matchedCount: ordered.length,
    uniqueYoutubeIds: usedIds.size,
    qualityCounts,
    minDurationSec: minDur,
    maxDurationSec: maxDur,
    unmatched,
    tracksBySpotifyId: matched,
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(out, null, 2) + '\n', 'utf8');

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  console.log('\n=== YOUTUBE MATCH VERIFICATION SUMMARY ===');
  console.log(`Matched:          ${ordered.length}/${tracks.length}`);
  console.log(`Unique YT IDs:    ${usedIds.size}`);
  console.log(`Quality:         `, qualityCounts);
  console.log(`Duration range:   ${fmt(minDur)} (${minDur}s) – ${fmt(maxDur)} (${maxDur}s)`);
  console.log(`Duplicate YT IDs: ${duplicates.length}`, duplicates);
  console.log(`Unmatched:        ${unmatched.length}`, unmatched);
  console.log(`Flagged:          ${flagged.length}`);
  if (flagged.length) {
    for (const f of flagged) {
      console.log(`  FLAG #${f.rank} ${f.title} — ${f.artist} (${f.youtubeId}, ${fmt(f.dur)}): ${f.flags.join(', ')}`);
    }
  }
  console.log('\n--- SAMPLE 5 TRACKS ---');
  for (const e of ordered.slice(0, 5)) {
    console.log(`  #${e.rank} ${e.title} — ${e.artist} => ${e.youtubeId} (${fmt(e.youtubeDurationSec)}, ${e.matchQuality}) [${e.youtubeChannel}] "${e.youtubeTitle}" fallbacks=${e.fallbackIds.join(',')}`);
  }
  console.log(`Wrote: ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
