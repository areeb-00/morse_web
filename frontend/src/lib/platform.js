import { supabase } from './supabaseClient';
import { CHARACTER_BANK, LESSONS, WORD_BANK } from '../data/academy';
import { englishToMorse } from './morse';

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

const dbRowToProgress = (row) => {
  if (!row) return DEFAULT_PROGRESS;
  return {
    lessonsCompleted: row.lessons_completed || [],
    practiceSessions: row.practice_sessions || 0,
    streak: row.streak || 0,
    lastLessonId: row.last_lesson_id || '',
    lastPlayedGame: row.last_played_game || '',
    accuracy: row.accuracy || 0,
    mastery: {
      letters: row.mastery_letters || 0,
      numbers: row.mastery_numbers || 0,
      phrases: row.mastery_phrases || 0,
    },
    bestScores: {
      guessWord: row.best_score_guess_word || 0,
      signalSprint: row.best_score_signal_sprint || 0,
      buildSignal: row.best_score_build_signal || 0,
    },
  };
};

const progressToDbRow = (progress) => ({
  lessons_completed: progress.lessonsCompleted,
  practice_sessions: progress.practiceSessions,
  streak: progress.streak,
  last_lesson_id: progress.lastLessonId,
  last_played_game: progress.lastPlayedGame,
  accuracy: progress.accuracy,
  mastery_letters: progress.mastery.letters,
  mastery_numbers: progress.mastery.numbers,
  mastery_phrases: progress.mastery.phrases,
  best_score_guess_word: progress.bestScores.guessWord,
  best_score_signal_sprint: progress.bestScores.signalSprint,
  best_score_build_signal: progress.bestScores.buildSignal,
});

export const computeAchievements = (progress) => {
  const next = new Set();

  if (progress.lessonsCompleted.length >= 1) next.add('First Lesson Complete');
  if (progress.lessonsCompleted.length >= 3) next.add('Cadet Decoder');
  if (progress.lessonsCompleted.length >= 6) next.add('Academy Graduate');
  if (progress.practiceSessions >= 5) next.add('Practice Builder');
  if (progress.bestScores.guessWord >= 5) next.add('Guess the Word Bronze');
  if (progress.bestScores.signalSprint >= 5) next.add('Signal Sprint Bronze');
  if (progress.bestScores.buildSignal >= 5) next.add('Signal Builder Bronze');

  return Array.from(next);
};

export const fetchProfile = async (userId) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const fetchProgress = async (userId) => {
  const { data, error } = await supabase
    .from('academy_progress')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return dbRowToProgress(data);
};

export const saveProgress = async (userId, currentProgress, partialProgress) => {
  const merged = mergeProgress(currentProgress, partialProgress);
  const achievements = computeAchievements(merged);
  const row = progressToDbRow(merged);

  const { data: existing } = await supabase
    .from('academy_progress')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('academy_progress')
      .update(row)
      .eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('academy_progress')
      .insert({ ...row, user_id: userId });
    if (error) throw error;
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ achievements })
    .eq('id', userId);

  if (profileError) throw profileError;

  return { progress: merged, achievements };
};

export const upsertProfile = async (userId, email, { username, bio, profilePic }) => {
  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

  const { data: existing } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        username: cleanUsername,
        bio: bio.trim(),
        profile_pic: profilePic.trim(),
      })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: userId,
      email,
      username: cleanUsername,
      bio: bio.trim(),
      profile_pic: profilePic.trim(),
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
};

export const checkUsernameAvailable = async (username, currentUserId) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username.trim().toLowerCase())
    .maybeSingle();

  if (error) throw error;
  if (!data) return true;
  return data.id === currentUserId;
};

export const fetchConversations = async (currentUserId) => {
  const { data: otherUsers, error: usersError } = await supabase
    .from('profiles')
    .select('id, username, profile_pic, bio')
    .neq('id', currentUserId)
    .limit(50);

  if (usersError) throw usersError;
  if (!otherUsers || otherUsers.length === 0) return [];

  const { data: allMessages, error: msgError } = await supabase
    .from('messages')
    .select('*')
    .or(`sender_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
    .order('created_at', { ascending: false })
    .limit(200);

  if (msgError) throw msgError;

  const lastMessageByUser = new Map();
  for (const msg of allMessages || []) {
    const otherId = msg.sender_id === currentUserId ? msg.recipient_id : msg.sender_id;
    if (!lastMessageByUser.has(otherId)) {
      lastMessageByUser.set(otherId, msg);
    }
  }

  const conversations = otherUsers.map((user) => {
    const lastMsg = lastMessageByUser.get(user.id);
    return {
      id: user.id,
      username: user.username,
      profilePic: user.profile_pic,
      bio: user.bio,
      lastMessage: lastMsg?.morse_code || '',
      lastEnglish: lastMsg?.original_english || '',
      lastTimestamp: lastMsg?.created_at || null,
    };
  });

  conversations.sort((a, b) => {
    if (!a.lastTimestamp) return 1;
    if (!b.lastTimestamp) return -1;
    return new Date(b.lastTimestamp) - new Date(a.lastTimestamp);
  });

  return conversations;
};

export const searchUsers = async (query, currentUserId) => {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, profile_pic, bio')
    .neq('id', currentUserId)
    .ilike('username', `%${trimmed}%`)
    .limit(15);

  if (error) throw error;
  return (data || []).map((u) => ({
    id: u.id,
    username: u.username,
    profilePic: u.profile_pic,
    bio: u.bio,
  }));
};

export const fetchMessages = async (currentUserId, otherUserId) => {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .or(`and(sender_id.eq.${currentUserId},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${currentUserId})`)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) throw error;
  return (data || []).map((m) => ({
    id: m.id,
    senderId: m.sender_id,
    recipientId: m.recipient_id,
    morseCode: m.morse_code,
    originalEnglish: m.original_english,
    timestamp: m.created_at,
  }));
};

export const sendMessage = async (senderId, recipientId, morseCode, originalEnglish) => {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      sender_id: senderId,
      recipient_id: recipientId,
      morse_code: morseCode,
      original_english: originalEnglish,
    })
    .select('*')
    .single();

  if (error) throw error;
  return {
    id: data.id,
    senderId: data.sender_id,
    recipientId: data.recipient_id,
    morseCode: data.morse_code,
    originalEnglish: data.original_english,
    timestamp: data.created_at,
  };
};

export const fetchPublicProfile = async (username) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('username, bio, profile_pic, achievements')
    .eq('username', username.trim().toLowerCase())
    .maybeSingle();

  if (error) throw error;

  if (!data) return null;

  const { data: progressData } = await supabase
    .from('academy_progress')
    .select('*')
    .eq('user_id', data.id)
    .maybeSingle();

  return {
    username: data.username,
    bio: data.bio,
    profilePic: data.profile_pic,
    achievements: data.achievements || [],
    academyProgress: dbRowToProgress(progressData),
  };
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
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

export const formatTimestamp = (value) => {
  if (!value) return '';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const computeLessonMastery = (lessonIds) => {
  const completed = new Set(lessonIds);
  const lessonTotals = {
    letters: LESSONS.filter((l) => l.track === 'letters').length,
    numbers: LESSONS.filter((l) => l.track === 'numbers').length,
    phrases: LESSONS.filter((l) => l.track === 'phrases').length,
  };
  const lessonProgress = {
    letters: LESSONS.filter((l) => l.track === 'letters' && completed.has(l.id)).length,
    numbers: LESSONS.filter((l) => l.track === 'numbers' && completed.has(l.id)).length,
    phrases: LESSONS.filter((l) => l.track === 'phrases' && completed.has(l.id)).length,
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
    const distractors = shuffleArray(CHARACTER_BANK.filter((c) => c !== prompt))
      .slice(0, 3)
      .map((c) => englishToMorse(c));
    return {
      prompt,
      answer: correctChoice,
      choices: shuffleArray([correctChoice, ...distractors]),
      playable: correctChoice,
    };
  }

  if (gameId === 'buildSignal') {
    const prompt = pickRandom(WORD_BANK);
    return { prompt, answer: englishToMorse(prompt), playable: englishToMorse(prompt) };
  }

  const prompt = pickRandom(WORD_BANK);
  return { prompt: englishToMorse(prompt), answer: prompt, playable: englishToMorse(prompt) };
};
