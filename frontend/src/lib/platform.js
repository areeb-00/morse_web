import { io } from 'socket.io-client';
import { CHARACTER_BANK, LESSONS, WORD_BANK } from '../data/academy';
import { englishToMorse } from './morse';

export const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
export const SOCKET_ROOT = (import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000').replace(/\/$/, '');
export const socket = io(SOCKET_ROOT);

export const DEFAULT_AVATAR = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'><rect width='120' height='120' rx='24' fill='%230f2432'/><circle cx='60' cy='44' r='22' fill='%235dd2c3'/><path d='M24 98c0-20 16-34 36-34s36 14 36 34' fill='%235dd2c3'/></svg>";

export const DEFAULT_PROGRESS = {
  lessonsCompleted: [],
  practiceSessions: 0,
  streak: 0,
  lastLessonId: '',
  lastPlayedGame: '',
  accuracy: 0,
  mastery: {
    letters: 0,
    numbers: 0,
    phrases: 0,
  },
  bestScores: {
    guessWord: 0,
    signalSprint: 0,
    buildSignal: 0,
  },
};

export const mergeProgress = (base = DEFAULT_PROGRESS, incoming = {}) => ({
  ...DEFAULT_PROGRESS,
  ...(base || {}),
  ...(incoming || {}),
  lessonsCompleted: Array.from(
    new Set((incoming?.lessonsCompleted || base?.lessonsCompleted || []).filter(Boolean))
  ),
  mastery: {
    ...DEFAULT_PROGRESS.mastery,
    ...(base?.mastery || {}),
    ...(incoming?.mastery || {}),
  },
  bestScores: {
    ...DEFAULT_PROGRESS.bestScores,
    ...(base?.bestScores || {}),
    ...(incoming?.bestScores || {}),
  },
});

export const buildDemoUser = () => {
  const seed = Date.now();
  return {
    email: `demo_${seed}@morse.app`,
    uid: `demo-${seed}`,
    isDemo: true,
  };
};

export const getAuthToken = async (currentUser) => {
  if (!currentUser) {
    throw new Error('No active user session');
  }

  if (currentUser.isDemo) {
    return 'demo-token';
  }

  if (typeof currentUser.getIdToken === 'function') {
    return currentUser.getIdToken();
  }

  throw new Error('Unable to resolve an auth token for this session');
};

export const buildAuthRequest = async (currentUser) => {
  const token = await getAuthToken(currentUser);
  const headers = {
    Authorization: `Bearer ${token}`,
  };

  if (currentUser?.isDemo) {
    headers['x-demo-email'] = currentUser.email;
  }

  return { headers };
};

export const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

export const shuffleArray = (items) => {
  const clone = [...items];

  for (let index = clone.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [clone[index], clone[swapIndex]] = [clone[swapIndex], clone[index]];
  }

  return clone;
};

export const formatClock = (seconds) => {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

export const formatTimestamp = (value) => {
  if (!value) {
    return '';
  }

  return new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const computeLessonMastery = (lessonIds) => {
  const completed = new Set(lessonIds);
  const lessonTotals = {
    letters: LESSONS.filter((lesson) => lesson.track === 'letters').length,
    numbers: LESSONS.filter((lesson) => lesson.track === 'numbers').length,
    phrases: LESSONS.filter((lesson) => lesson.track === 'phrases').length,
  };
  const lessonProgress = {
    letters: LESSONS.filter((lesson) => lesson.track === 'letters' && completed.has(lesson.id)).length,
    numbers: LESSONS.filter((lesson) => lesson.track === 'numbers' && completed.has(lesson.id)).length,
    phrases: LESSONS.filter((lesson) => lesson.track === 'phrases' && completed.has(lesson.id)).length,
  };

  return {
    letters: Math.round((lessonProgress.letters / lessonTotals.letters) * 100),
    numbers: Math.round((lessonProgress.numbers / lessonTotals.numbers) * 100),
    phrases: Math.round((lessonProgress.phrases / lessonTotals.phrases) * 100),
  };
};

export const computeMasteryAverage = (progress) => {
  const mastery = progress?.mastery || DEFAULT_PROGRESS.mastery;
  return Math.round((mastery.letters + mastery.numbers + mastery.phrases) / 3);
};

export const buildGameRound = (gameId) => {
  if (gameId === 'signalSprint') {
    const prompt = pickRandom(CHARACTER_BANK);
    const correctChoice = englishToMorse(prompt);
    const distractors = shuffleArray(
      CHARACTER_BANK.filter((character) => character !== prompt)
    )
      .slice(0, 3)
      .map((character) => englishToMorse(character));

    return {
      prompt,
      answer: correctChoice,
      choices: shuffleArray([correctChoice, ...distractors]),
      playable: correctChoice,
    };
  }

  if (gameId === 'buildSignal') {
    const prompt = pickRandom(WORD_BANK);
    return {
      prompt,
      answer: englishToMorse(prompt),
      playable: englishToMorse(prompt),
    };
  }

  const prompt = pickRandom(WORD_BANK);
  return {
    prompt: englishToMorse(prompt),
    answer: prompt,
    playable: englishToMorse(prompt),
  };
};
