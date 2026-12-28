import fs from 'node:fs/promises';
import path from 'node:path';

const TOP100_FILE = path.resolve('src/data/mongolianTop100.generated.json');
const MN_EXP_FILE = path.resolve('src/data/mongolianExpanded.generated.json');
const GLOBAL_FILE = path.resolve('src/data/foreignHits.generated.json');
const YT_TOP100_FILE = path.resolve('src/data/youtubeTracks.generated.json');
const YT_EXP_FILE = path.resolve('src/data/youtubeExpanded.generated.json');

const TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const SPOTIFY_CDN_HOST_RE = /^(i\.scdn\.co|image-cdn-[a-z0-9]+\.spotifycdn\.com|mosaic\.scdn\.co)$/i;

const CYR_TO_LAT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function norm(str) {
  return String(str || '')
    .normalize('NFC')
    .replace(/\u00a0/g, ' ')
    .replace(/['’`´"]/g, '')
    .replace(/[()[\]{}|/\\,.:;!?–—_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function stripNoise(str) {
  return String(str || '')
    .replace(/\([^)]*(feat|ft\.|with|remaster|radio|version|edit|explicit|bonus|deluxe|acoustic|live|mono|stereo|from\s|original|ost|prod\.)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+-\s+(remastered|remaster|radio\s*edit|single\s*version|album\s*version|explicit|bonus\s*track|from\s.*|\d{4}\s*remaster).*$/i, '')
    .trim();
}

function asciiKey(str) {
  return norm(stripNoise(str))
    .split('')
    .map((c) => (CYR_TO_LAT[c] !== undefined ? CYR_TO_LAT[c] : c))
    .join('')
    .replace(/x/g, 'o')
    .replace(/kh/g, 'h');
}

async function main() {
  const top100 = JSON.parse(await fs.readFile(TOP100_FILE, 'utf8'));
  const mnExp = JSON.parse(await fs.readFile(MN_EXP_FILE, 'utf8'));
  const globalHits = JSON.parse(await fs.readFile(GLOBAL_FILE, 'utf8'));
  const yt100 = JSON.parse(await fs.readFile(YT_TOP100_FILE, 'utf8'));
  const ytExp = JSON.parse(await fs.readFile(YT_EXP_FILE, 'utf8'));

  const mnAll = [...top100.tracks, ...mnExp.tracks];
  const globalAll = [...globalHits.tracks];
  const all = [...mnAll, ...globalAll];
  const ytMap = { ...yt100.tracksBySpotifyId, ...ytExp.tracksBySpotifyId };

  const errors = [];
  const warnings = [];
  const genreCounts = {};
  const artworkHosts = {};
  const seenSpotifyIds = new Map();
  const seenYoutubeIds = new Map();
  const seenTitleArtist = new Map();
  const seenAsciiTitleArtist = new Map();
  const globalPrimaryArtists = new Set();
  const mnPrimaryArtists = new Set();

  let ytDurationMin = Infinity;
  let ytDurationMax = 0;

  for (const t of all) {
    genreCounts[t.genre] = (genreCounts[t.genre] || 0) + 1;
    const primary = norm(String(t.artist || '').split(',')[0]);
    if (t.genre === 'Гадаад хит') globalPrimaryArtists.add(primary);
    else mnPrimaryArtists.add(primary);

    if (!t.title || !t.title.trim()) errors.push(`Empty title for ${t.trackId}`);
    if (!t.artist || !t.artist.trim()) errors.push(`Empty artist for ${t.trackId}`);
    if (!t.genre || !t.genre.trim()) errors.push(`Empty genre for ${t.trackId}`);
    if (!TRACK_ID_RE.test(t.trackId || '')) errors.push(`Invalid Spotify ID: ${t.trackId}`);

    for (const urlField of ['artworkUrl', 'artworkUrlLarge']) {
      const url = t[urlField];
      if (typeof url !== 'string' || !url.startsWith('https://')) {
        errors.push(`Invalid ${urlField} for ${t.trackId}: ${url}`);
      } else {
        try {
          const host = new URL(url).hostname;
          artworkHosts[host] = (artworkHosts[host] || 0) + 1;
          if (!SPOTIFY_CDN_HOST_RE.test(host)) {
            warnings.push(`Unexpected artwork host ${host} for ${t.trackId}`);
          }
        } catch {
          errors.push(`Unparseable ${urlField} for ${t.trackId}: ${url}`);
        }
      }
    }

    const yt = ytMap[t.trackId];
    if (!yt || !YT_ID_RE.test(yt.youtubeId || '')) {
      errors.push(`Missing/invalid YouTube ID for ${t.trackId} (${t.title} — ${t.artist})`);
    } else {
      const d = yt.youtubeDurationSec || 0;
      if (d > 0) {
        if (d < ytDurationMin) ytDurationMin = d;
        if (d > ytDurationMax) ytDurationMax = d;
      }
      if (seenYoutubeIds.has(yt.youtubeId)) {
        errors.push(`Duplicate YouTube ID ${yt.youtubeId}: "${seenYoutubeIds.get(yt.youtubeId)}" vs "${t.title} — ${t.artist}"`);
      } else {
        seenYoutubeIds.set(yt.youtubeId, `${t.title} — ${t.artist}`);
      }
    }

    if (seenSpotifyIds.has(t.trackId)) {
      errors.push(`Duplicate Spotify ID ${t.trackId}`);
    } else {
      seenSpotifyIds.set(t.trackId, `${t.title} — ${t.artist}`);
    }

    const exactKey = `${norm(stripNoise(t.title))}::${primary}`;
    if (seenTitleArtist.has(exactKey)) {
      warnings.push(`Duplicate normalized title+artist "${exactKey}": "${seenTitleArtist.get(exactKey)}" vs "${t.title} — ${t.artist}"`);
    } else {
      seenTitleArtist.set(exactKey, `${t.title} — ${t.artist}`);
    }

    const aKey = `${asciiKey(t.title)}::${asciiKey(primary)}`;
    if (seenAsciiTitleArtist.has(aKey) && seenAsciiTitleArtist.get(aKey) !== exactKey) {
      warnings.push(`Near-duplicate Cyrillic/Latin key "${aKey}": "${seenAsciiTitleArtist.get(aKey)}" vs "${exactKey}"`);
    } else if (!seenAsciiTitleArtist.has(aKey)) {
      seenAsciiTitleArtist.set(aKey, exactKey);
    }
  }

  if (all.length < 360) errors.push(`Total catalog ${all.length} < 360`);
  if (mnAll.length < 300) errors.push(`Mongolian subtotal ${mnAll.length} < 300`);
  if (globalAll.length < 60) errors.push(`Гадаад хит subtotal ${globalAll.length} < 60`);

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  console.log('=== CATALOG VERIFICATION REPORT ===');
  console.log(`Total tracks:              ${all.length} (target >= 360)`);
  console.log(`Mongolian subtotal:        ${mnAll.length} (target >= 300; original=${top100.tracks.length}, added=${mnExp.tracks.length})`);
  console.log(`Гадаад хит subtotal:       ${globalAll.length} (target >= 60)`);
  console.log(`Unique Mongolian artists:  ${mnPrimaryArtists.size}`);
  console.log(`Unique global artists:     ${globalPrimaryArtists.size}`);
  console.log(`Unique Spotify track IDs:  ${seenSpotifyIds.size}`);
  console.log(`Unique YouTube video IDs:  ${seenYoutubeIds.size}`);
  console.log(`YouTube duration range:    ${fmt(ytDurationMin)} (${ytDurationMin}s) – ${fmt(ytDurationMax)} (${ytDurationMax}s)`);
  console.log('Genre counts:             ', genreCounts);
  console.log('Artwork URL hosts:        ', artworkHosts);
  console.log(`Errors:                    ${errors.length}`);
  console.log(`Warnings:                  ${warnings.length}`);
  if (warnings.length) {
    console.log('\n--- WARNINGS ---');
    warnings.slice(0, 20).forEach((w) => console.log('  WARN:', w));
  }
  if (errors.length) {
    console.log('\n--- ERRORS ---');
    errors.slice(0, 20).forEach((e) => console.log('  ERR:', e));
  }

  console.log('\n--- SAMPLE NEW MONGOLIAN (10) ---');
  mnExp.tracks.slice(0, 10).forEach((t) => console.log(`  [${t.genre}] ${t.title} — ${t.artist} (${t.trackId} / ${ytMap[t.trackId]?.youtubeId})`));
  console.log('\n--- SAMPLE ГАДААД ХИТ (15) ---');
  globalHits.tracks.slice(0, 15).forEach((t) => console.log(`  [${t.genre}] ${t.title} — ${t.artist} (${t.trackId} / ${ytMap[t.trackId]?.youtubeId})`));

  if (errors.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
