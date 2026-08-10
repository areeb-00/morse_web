const mongoose = require('mongoose');

const AcademyProgressSchema = new mongoose.Schema(
  {
    lessonsCompleted: {
      type: [String],
      default: [],
    },
    practiceSessions: {
      type: Number,
      default: 0,
    },
    streak: {
      type: Number,
      default: 0,
    },
    lastLessonId: {
      type: String,
      default: '',
    },
    lastPlayedGame: {
      type: String,
      default: '',
    },
    accuracy: {
      type: Number,
      default: 0,
    },
    mastery: {
      letters: {
        type: Number,
        default: 0,
      },
      numbers: {
        type: Number,
        default: 0,
      },
      phrases: {
        type: Number,
        default: 0,
      },
    },
    bestScores: {
      guessWord: {
        type: Number,
        default: 0,
      },
      signalSprint: {
        type: Number,
        default: 0,
      },
      buildSignal: {
        type: Number,
        default: 0,
      },
    },
  },
  {
    _id: false,
  }
);

const UserSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  bio: {
    type: String,
    default: '',
    maxLength: 500,
  },
  profilePic: {
    type: String,
    default: '',
  },
  achievements: [
    {
      type: String,
    },
  ],
  academyProgress: {
    type: AcademyProgressSchema,
    default: () => ({}),
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', UserSchema);
