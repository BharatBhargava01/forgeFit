import { NextResponse } from 'next/server';

const FREE_EX_DB_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const FREE_EX_IMG_BASE =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

// Module-level cache for free-exercise-db index & YouTube video IDs
let cachedFreeDb = null;
let cachedFreeDbAt = 0;
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const youtubeIdCache = new Map();

async function fetchYouTubeVideoId(exerciseName) {
  const key = exerciseName.toLowerCase().trim();
  if (youtubeIdCache.has(key)) return youtubeIdCache.get(key);

  try {
    const query = `${exerciseName} exercise form tutorial`;
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const html = await res.text();
    const matches = [...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]);
    const uniqueIds = [...new Set(matches)].slice(0, 4);

    for (const id of uniqueIds) {
      try {
        const oembed = await fetch(
          `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`,
          { signal: AbortSignal.timeout(3000) }
        );
        if (oembed.ok) {
          youtubeIdCache.set(key, id);
          return id;
        }
      } catch {
        // Try next candidate
      }
    }
  } catch {
    // Ignore network failures
  }
  return null;
}

// Generic equipment/modifier words that shouldn't drive name matching alone
const GENERIC_WORDS = new Set([
  'barbell', 'dumbbell', 'dumbbells', 'cable', 'machine', 'bodyweight',
  'kettlebell', 'band', 'seated', 'standing', 'lying', 'incline', 'decline',
  'single', 'arm', 'leg', 'one', 'two', 'flat', 'bent', 'over', 'reverse',
]);

// Canonical aliases mapping ForgeFit exercise names -> Free Exercise DB names
const EXERCISE_ALIASES = {
  'pec deck machine': 'butterfly',
  'reverse pec deck': 'reverse machine flyes',
  'overhead press': 'barbell shoulder press',
  'tricep pushdown': 'triceps pushdown',
  'overhead tricep extension': 'standing dumbbell triceps extension',
  'skull crushers': 'lying triceps press',
  'stiff-leg deadlift': 'stiff-legged dumbbell deadlift',
  'walking lunges': 'dumbbell lunges',
  'cable woodchop': 'standing cable wood chop',
  'bicycle crunch': 'air bike',
  'battle ropes': 'battling ropes',
  'neutral grip pull-ups': 'pullups',
  'push-ups': 'pushups',
  'pull-ups': 'pullups',
  'chin-ups': 'chin-up',
  'guillotine press': 'barbell guillotine bench press',
  'cable rope hammer curl': 'cable hammer curls - rope attachment',
  'single-leg calf raise': 'standing calf raises',
  'cyclist squat': 'barbell squat',
  'deep squat hold': 'barbell full squat',
};

const MUSCLE_SYNONYMS = {
  chest: ['chest', 'pectorals'],
  back: ['lats', 'middle back', 'lower back', 'traps'],
  shoulders: ['shoulders', 'delts'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  quads: ['quadriceps'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  calves: ['calves'],
  abs: ['abdominals'],
  obliques: ['abdominals'],
  core: ['abdominals', 'lower back'],
};

function isConfiguredKey(key) {
  return Boolean(key && key.trim() && !key.trim().startsWith('your_'));
}

function normalizeName(str = '') {
  return str
    .toLowerCase()
    .replace(/\btricep\b/g, 'triceps')
    .replace(/\bbicep\b/g, 'biceps')
    .replace(/\bpush-ups?\b/g, 'pushups')
    .replace(/\bpull-ups?\b/g, 'pullups')
    .replace(/\bflyes?\b/g, 'fly')
    .replace(/\brdl\b/g, 'romanian deadlift')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreExerciseCandidate(queryName, candidate, targetEquipment = '', targetMuscle = '') {
  const rawLower = queryName.toLowerCase().trim();
  const aliased = EXERCISE_ALIASES[rawLower] || queryName;
  const q = normalizeName(aliased);
  const c = normalizeName(candidate.name || '');
  if (!q || !c) return 0;

  let score = 0;
  if (q === c) {
    score = 100;
  } else if (c.includes(q) || q.includes(c)) {
    score = 80;
  } else {
    const qWords = q.split(' ').filter((w) => w.length > 1);
    const cWords = new Set(c.split(' ').filter((w) => w.length > 1));

    const qCore = qWords.filter((w) => !GENERIC_WORDS.has(w));
    const coreHits = qCore.filter((w) => cWords.has(w)).length;

    // Require at least one core movement word match to avoid matching solely on "Machine" or "Cable"
    if (qCore.length > 0 && coreHits === 0) return 0;

    let totalHits = 0;
    for (const w of qWords) {
      if (cWords.has(w)) totalHits += 1;
    }
    score = Math.round((totalHits / Math.max(qWords.length, cWords.size)) * 72);
  }

  // Bonus for matching equipment
  const eq = targetEquipment.toLowerCase().trim();
  const cEq = (candidate.equipment || '').toLowerCase();
  if (eq && cEq) {
    if (cEq.includes(eq) || eq.includes(cEq) || (eq === 'bodyweight' && cEq === 'body only')) {
      score += 12;
    }
  }

  // Bonus for matching primary muscle
  const mKey = targetMuscle.toLowerCase().trim();
  const expectedMuscles = MUSCLE_SYNONYMS[mKey] || (mKey ? [mKey] : []);
  const cMuscles = [...(candidate.primaryMuscles || []), ...(candidate.secondaryMuscles || [])].map((m) =>
    m.toLowerCase()
  );
  if (expectedMuscles.length > 0 && cMuscles.some((cm) => expectedMuscles.includes(cm))) {
    score += 15;
  }

  return score;
}

async function fetchFromWorkoutX(name, apiKey) {
  try {
    const res = await fetch(
      `https://api.workoutxapp.com/exercises?search=${encodeURIComponent(name)}&limit=5`,
      {
        headers: { 'X-WorkoutX-Key': apiKey },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json) ? json : json.data || json.exercises || [];
    if (!list.length) return null;

    let best = list[0];
    let bestScore = -1;
    for (const item of list) {
      const s = scoreExerciseCandidate(name, { name: item.name || item.title || '' });
      if (s > bestScore) {
        bestScore = s;
        best = item;
      }
    }

    const mediaUrl = best.gifUrl || best.videoUrl || best.imageUrl || best.media;
    if (!mediaUrl) return null;

    return {
      source: 'WorkoutX API',
      name: best.name || name,
      mediaType: mediaUrl.endsWith('.mp4') ? 'video' : 'gif',
      mediaUrl,
      images: [mediaUrl],
      instructions: Array.isArray(best.instructions) ? best.instructions : [],
      primaryMuscles: best.target ? [best.target] : best.primaryMuscles || [],
      secondaryMuscles: best.secondaryMuscles || [],
      equipment: best.equipment || null,
    };
  } catch {
    return null;
  }
}

async function fetchFromMuscleWiki(name, apiKey) {
  try {
    const res = await fetch(
      `https://api.musclewiki.com/exercises?search=${encodeURIComponent(name)}`,
      {
        headers: { 'X-API-Key': apiKey },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json) ? json : json.results || json.exercises || [];
    if (!list.length) return null;

    let best = list[0];
    let bestScore = -1;
    for (const item of list) {
      const s = scoreExerciseCandidate(name, { name: item.name || item.exercise_name || '' });
      if (s > bestScore) {
        bestScore = s;
        best = item;
      }
    }

    const videoUrl =
      best.video_url ||
      best.videos?.[0]?.url ||
      best.male_images?.[0]?.og_image ||
      best.gif_url;
    if (!videoUrl) return null;

    return {
      source: 'MuscleWiki API',
      name: best.name || best.exercise_name || name,
      mediaType: videoUrl.includes('.mp4') ? 'video' : 'gif',
      mediaUrl: videoUrl,
      images: [videoUrl],
      instructions: Array.isArray(best.steps) ? best.steps : best.instructions || [],
      primaryMuscles: best.target?.Primary || best.primary_muscles || [],
      secondaryMuscles: best.target?.Secondary || best.secondary_muscles || [],
      equipment: best.Category || best.equipment || null,
    };
  } catch {
    return null;
  }
}

async function fetchFromFreeExerciseDb(name, equipment = '', muscle = '') {
  try {
    if (!cachedFreeDb || Date.now() - cachedFreeDbAt > CACHE_TTL_MS) {
      const res = await fetch(FREE_EX_DB_URL, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      cachedFreeDb = await res.json();
      cachedFreeDbAt = Date.now();
    }

    let best = null;
    let bestScore = 0;
    for (const ex of cachedFreeDb) {
      const s = scoreExerciseCandidate(name, ex, equipment, muscle);
      if (s > bestScore) {
        bestScore = s;
        best = ex;
      }
    }

    // Strict threshold so unrelated exercises are never mismatched
    if (!best || bestScore < 45) return null;

    const images = (best.images || []).map((imgPath) => `${FREE_EX_IMG_BASE}${imgPath}`);
    if (!images.length) return null;

    return {
      source: 'Free Exercise DB',
      name: best.name,
      mediaType: images.length > 1 ? 'frames' : 'image',
      mediaUrl: images[0],
      images,
      instructions: Array.isArray(best.instructions) ? best.instructions : [],
      primaryMuscles: best.primaryMuscles || [],
      secondaryMuscles: best.secondaryMuscles || [],
      equipment: best.equipment || null,
    };
  } catch {
    return null;
  }
}

async function fetchFromWger(name) {
  try {
    const searchRes = await fetch(
      `https://wger.de/api/v2/exercise/search/?language=english&term=${encodeURIComponent(name)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!searchRes.ok) return null;
    const searchJson = await searchRes.json();
    const suggestions = searchJson.suggestions || [];
    const withImage = suggestions.find((s) => s.data?.image);
    if (!withImage) return null;

    const imgUrl = withImage.data.image.startsWith('http')
      ? withImage.data.image
      : `https://wger.de${withImage.data.image}`;

    return {
      source: 'Wger Open API',
      name: withImage.value || name,
      mediaType: 'image',
      mediaUrl: imgUrl,
      images: [imgUrl],
      instructions: [],
      primaryMuscles: [],
      secondaryMuscles: [],
      equipment: null,
    };
  } catch {
    return null;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const name = searchParams.get('name') || '';
  const equipment = searchParams.get('equipment') || '';
  const muscle = searchParams.get('muscle') || '';

  if (!name.trim()) {
    return NextResponse.json({ error: 'Missing exercise name' }, { status: 400 });
  }

  const youtubeVideoIdPromise = fetchYouTubeVideoId(name);

  // 1. WorkoutX API (if WORKOUTX_API_KEY is configured)
  if (isConfiguredKey(process.env.WORKOUTX_API_KEY)) {
    const wx = await fetchFromWorkoutX(name, process.env.WORKOUTX_API_KEY);
    if (wx) return NextResponse.json({ ...wx, youtubeVideoId: await youtubeVideoIdPromise });
  }

  // 2. MuscleWiki API (if MUSCLEWIKI_API_KEY is configured)
  if (isConfiguredKey(process.env.MUSCLEWIKI_API_KEY)) {
    const mw = await fetchFromMuscleWiki(name, process.env.MUSCLEWIKI_API_KEY);
    if (mw) return NextResponse.json({ ...mw, youtubeVideoId: await youtubeVideoIdPromise });
  }

  // 3. Free Exercise DB (no API key required, 800+ exercises with start/peak photos)
  const freeDb = await fetchFromFreeExerciseDb(name, equipment, muscle);
  if (freeDb) return NextResponse.json({ ...freeDb, youtubeVideoId: await youtubeVideoIdPromise });

  // 4. Wger Open API fallback (no API key required)
  const wger = await fetchFromWger(name);
  if (wger) return NextResponse.json({ ...wger, youtubeVideoId: await youtubeVideoIdPromise });

  const youtubeVideoId = await youtubeVideoIdPromise;
  if (youtubeVideoId) {
    return NextResponse.json({
      source: 'YouTube Tutorial',
      name,
      mediaType: 'none',
      mediaUrl: null,
      images: [],
      instructions: [],
      primaryMuscles: [],
      secondaryMuscles: [],
      equipment: null,
      youtubeVideoId,
    });
  }

  return NextResponse.json(
    { error: 'No exercise media found for this exercise' },
    { status: 404 }
  );
}
