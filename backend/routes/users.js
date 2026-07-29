const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Message = require('../models/Message');
const admin = require('firebase-admin');

const DEMO_EMAIL_PATTERN = /^demo_[a-z0-9._-]+@morse\.app$/i;
const DEMO_AUTH_ENABLED = process.env.ALLOW_DEMO_AUTH !== 'false';
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'morse-475df';
const LOCAL_FIREBASE_FALLBACK_ENABLED = process.env.ALLOW_UNVERIFIED_FIREBASE_AUTH !== 'false';
const DEFAULT_PROGRESS = {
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

const toPlainObject = (value) =>
  value && typeof value.toObject === 'function' ? value.toObject() : value;

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

const decodeJwtPayload = (token) => {
  const parts = String(token || '').split('.');

  if (parts.length !== 3) {
    return null;
  }

  try {
    const normalizedPayload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const paddingLength = (4 - (normalizedPayload.length % 4)) % 4;
    const paddedPayload = normalizedPayload.padEnd(normalizedPayload.length + paddingLength, '=');
    return JSON.parse(Buffer.from(paddedPayload, 'base64').toString('utf8'));
  } catch (error) {
    return null;
  }
};

const resolveLocalFirebaseFallbackEmail = (token) => {
  const decodedToken = decodeJwtPayload(token);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  const expiresAt = Number(decodedToken?.exp || 0);
  const nowInSeconds = Math.floor(Date.now() / 1000);
  const email = String(decodedToken?.email || '').trim().toLowerCase();

  if (!decodedToken || !email) {
    return null;
  }

  if (decodedToken.aud !== FIREBASE_PROJECT_ID || decodedToken.iss !== expectedIssuer) {
    return null;
  }

  if (!expiresAt || expiresAt <= nowInSeconds) {
    return null;
  }

  if (decodedToken.email_verified === false) {
    return null;
  }

  return email;
};

const mergeProgress = (currentProgress = DEFAULT_PROGRESS, incomingProgress = {}) => {
  const current = toPlainObject(currentProgress) || DEFAULT_PROGRESS;
  const incoming = incomingProgress || {};
  const lessonsCompleted = incoming.lessonsCompleted || current.lessonsCompleted || [];

  return {
    ...DEFAULT_PROGRESS,
    ...current,
    ...incoming,
    lessonsCompleted: Array.from(
      new Set(lessonsCompleted.map((lessonId) => String(lessonId).trim()).filter(Boolean))
    ),
    practiceSessions: Math.max(
      0,
      Number(incoming.practiceSessions ?? current.practiceSessions ?? DEFAULT_PROGRESS.practiceSessions) || 0
    ),
    streak: Math.max(0, Number(incoming.streak ?? current.streak ?? DEFAULT_PROGRESS.streak) || 0),
    accuracy: clamp(
      Number(incoming.accuracy ?? current.accuracy ?? DEFAULT_PROGRESS.accuracy) || 0,
      0,
      100
    ),
    mastery: {
      ...DEFAULT_PROGRESS.mastery,
      ...(current.mastery || {}),
      ...(incoming.mastery || {}),
    },
    bestScores: {
      ...DEFAULT_PROGRESS.bestScores,
      ...(current.bestScores || {}),
      ...(incoming.bestScores || {}),
    },
  };
};

const syncAchievements = (user) => {
  const nextAchievements = new Set(user.achievements || []);
  const progress = mergeProgress(user.academyProgress, {});

  if (progress.lessonsCompleted.length >= 1) {
    nextAchievements.add('First Lesson Complete');
  }

  if (progress.lessonsCompleted.length >= 3) {
    nextAchievements.add('Cadet Decoder');
  }

  if (progress.lessonsCompleted.length >= 6) {
    nextAchievements.add('Academy Graduate');
  }

  if (progress.practiceSessions >= 5) {
    nextAchievements.add('Practice Builder');
  }

  if (progress.bestScores.guessWord >= 5) {
    nextAchievements.add('Guess The Word Bronze');
  }

  if (progress.bestScores.signalSprint >= 5) {
    nextAchievements.add('Signal Sprint Bronze');
  }

  if (progress.bestScores.buildSignal >= 5) {
    nextAchievements.add('Signal Builder Bronze');
  }

  return Array.from(nextAchievements);
};

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';

  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    return res.status(401).json({ error: 'Authentication token missing' });
  }

  if (token === 'demo-token') {
    if (!DEMO_AUTH_ENABLED) {
      return res.status(401).json({ error: 'Demo authentication is disabled' });
    }

    const demoEmail = String(req.headers['x-demo-email'] || '').trim().toLowerCase();

    if (!DEMO_EMAIL_PATTERN.test(demoEmail)) {
      return res.status(401).json({ error: 'Invalid demo session' });
    }

    req.user = {
      email: demoEmail,
      mode: 'demo',
    };
    return next();
  }

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    const email = String(decodedToken.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(401).json({ error: 'Authenticated account is missing an email address' });
    }

    req.user = {
      email,
      mode: 'firebase',
    };
    return next();
  } catch (error) {
    if (LOCAL_FIREBASE_FALLBACK_ENABLED) {
      const fallbackEmail = resolveLocalFirebaseFallbackEmail(token);

      if (fallbackEmail) {
        console.warn(
          'Firebase Admin token verification failed locally, using development fallback:',
          error.message
        );
        req.user = {
          email: fallbackEmail,
          mode: 'firebase-dev-fallback',
        };
        return next();
      }
    }

    console.error('Authentication failed:', error.message);
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
};

router.get('/conversations/all', authenticate, async (req, res) => {
  try {
    const currentUser = await User.findOne({ email: req.user.email });
    const currentUsername = currentUser ? currentUser.username : '';

    const otherUsers = await User.find({ username: { $ne: currentUsername } })
      .select('username email profilePic bio')
      .limit(50);

    if (!currentUser) {
      return res.json(
        otherUsers.map((user) => ({
          username: user.username,
          email: user.email,
          profilePic: user.profilePic,
          bio: user.bio,
          lastMessage: '',
          lastEnglish: '',
          lastSender: '',
          lastTimestamp: null,
        }))
      );
    }

    const conversations = await Promise.all(
      otherUsers.map(async (otherUser) => {
        const lastMessage = await Message.findOne({
          $or: [
            { sender: currentUser.username, recipient: otherUser.username },
            { sender: otherUser.username, recipient: currentUser.username },
          ],
        }).sort({ timestamp: -1 });

        return {
          username: otherUser.username,
          email: otherUser.email,
          profilePic: otherUser.profilePic,
          bio: otherUser.bio,
          lastMessage: lastMessage ? lastMessage.morseCode : '',
          lastEnglish: lastMessage ? lastMessage.originalEnglish : '',
          lastSender: lastMessage ? lastMessage.sender : '',
          lastTimestamp: lastMessage ? lastMessage.timestamp : null,
        };
      })
    );

    conversations.sort((left, right) => {
      if (!left.lastTimestamp) {
        return 1;
      }

      if (!right.lastTimestamp) {
        return -1;
      }

      return new Date(right.lastTimestamp) - new Date(left.lastTimestamp);
    });

    return res.json(conversations);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

router.get('/search/query', authenticate, async (req, res) => {
  try {
    const query = String(req.query.q || '').trim();

    if (!query) {
      return res.json([]);
    }

    const currentUser = await User.findOne({ email: req.user.email });
    const currentUsername = currentUser ? currentUser.username : '';

    const users = await User.find({
      username: { $ne: currentUsername },
      $or: [
        { username: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
      ],
    })
      .select('username email profilePic bio')
      .limit(15);

    return res.json(users);
  } catch (error) {
    console.error('Error searching users:', error);
    return res.status(500).json({ error: 'Failed to search users' });
  }
});

router.get('/check-username/:username', async (req, res) => {
  try {
    const username = String(req.params.username || '').trim().toLowerCase();
    const existingUser = await User.findOne({ username });
    return res.json({ available: !existingUser });
  } catch (error) {
    console.error('Error checking username:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findOne({ email: req.user.email });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json(user);
  } catch (error) {
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/profile', authenticate, async (req, res) => {
  try {
    const username = String(req.body.username || '').trim().toLowerCase();
    const bio = String(req.body.bio || '').trim();
    const profilePic = String(req.body.profilePic || '').trim();
    const email = req.user.email;

    if (!username) {
      return res.status(400).json({ error: 'Username is required' });
    }

    const existingUsername = await User.findOne({ username });
    if (existingUsername && existingUsername.email !== email) {
      return res.status(400).json({ error: 'Username is already taken by another user' });
    }

    let user = await User.findOne({ email });

    if (user) {
      user.username = username;
      user.bio = bio;
      user.profilePic = profilePic;
    } else {
      user = new User({
        email,
        username,
        bio,
        profilePic,
        academyProgress: DEFAULT_PROGRESS,
      });
    }

    user.academyProgress = mergeProgress(user.academyProgress, {});
    user.achievements = syncAchievements(user);
    await user.save();

    return res.json(user);
  } catch (error) {
    console.error('Error saving user profile:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

router.get('/progress', authenticate, async (req, res) => {
  try {
    const user = await User.findOne({ email: req.user.email });

    if (!user) {
      return res.status(404).json({ error: 'User profile not found. Setup handle first.' });
    }

    return res.json(mergeProgress(user.academyProgress, {}));
  } catch (error) {
    console.error('Error fetching progress:', error);
    return res.status(500).json({ error: 'Failed to fetch progress' });
  }
});

router.put('/progress', authenticate, async (req, res) => {
  try {
    const user = await User.findOne({ email: req.user.email });

    if (!user) {
      return res.status(404).json({ error: 'User profile not found. Setup handle first.' });
    }

    user.academyProgress = mergeProgress(user.academyProgress, req.body);
    user.achievements = syncAchievements(user);
    await user.save();

    return res.json({
      progress: user.academyProgress,
      achievements: user.achievements,
    });
  } catch (error) {
    console.error('Error saving progress:', error);
    return res.status(500).json({ error: 'Failed to save progress' });
  }
});

router.get('/messages/:otherUsername', authenticate, async (req, res) => {
  try {
    const currentUser = await User.findOne({ email: req.user.email });

    if (!currentUser) {
      return res.json([]);
    }

    const otherUsername = String(req.params.otherUsername || '').trim().toLowerCase();
    const messages = await Message.find({
      $or: [
        { sender: currentUser.username, recipient: otherUsername },
        { sender: otherUsername, recipient: currentUser.username },
      ],
    })
      .sort({ timestamp: 1 })
      .limit(100);

    return res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    return res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

router.post('/messages', authenticate, async (req, res) => {
  try {
    const currentUser = await User.findOne({ email: req.user.email });

    if (!currentUser) {
      return res.status(404).json({ error: 'User profile not found. Setup handle first.' });
    }

    const recipient = String(req.body.recipient || '').trim().toLowerCase();
    const morseCode = String(req.body.morseCode || '').trim();
    const originalEnglish = String(req.body.originalEnglish || '').trim();

    if (!recipient || !morseCode || !originalEnglish) {
      return res
        .status(400)
        .json({ error: 'Recipient, morseCode, and originalEnglish are required' });
    }

    if (recipient === currentUser.username) {
      return res.status(400).json({ error: 'You cannot send messages to yourself' });
    }

    const recipientUser = await User.findOne({ username: recipient });

    if (!recipientUser) {
      return res.status(404).json({ error: 'Recipient not found' });
    }

    const newMessage = new Message({
      sender: currentUser.username,
      recipient,
      morseCode,
      originalEnglish,
      timestamp: new Date(),
    });

    await newMessage.save();
    return res.json(newMessage);
  } catch (error) {
    console.error('Error saving message:', error);
    return res.status(500).json({ error: 'Failed to send message' });
  }
});

router.get('/:username', async (req, res) => {
  try {
    const username = String(req.params.username || '').trim().toLowerCase();
    const user = await User.findOne({ username }).select('-email');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/:username/achievements', authenticate, async (req, res) => {
  try {
    const currentUser = await User.findOne({ email: req.user.email });
    const username = String(req.params.username || '').trim().toLowerCase();

    if (!currentUser || currentUser.username !== username) {
      return res.status(403).json({ error: 'You can only update your own achievements' });
    }

    const achievement = String(req.body.achievement || '').trim();
    if (!achievement) {
      return res.status(400).json({ error: 'Achievement name required' });
    }

    if (!currentUser.achievements.includes(achievement)) {
      currentUser.achievements.push(achievement);
      await currentUser.save();
    }

    return res.json(currentUser.achievements);
  } catch (error) {
    console.error('Error adding achievement:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
