const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const admin = require('firebase-admin');
require('dotenv').config();

const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || CLIENT_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'PUT'],
};

admin.initializeApp({
  projectId: process.env.FIREBASE_PROJECT_ID || 'morse-475df',
});

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGINS,
    methods: ['GET', 'POST', 'PUT'],
  },
});

const activeUsers = new Map();

const normalizeKey = (value) => String(value || '').trim().toLowerCase();

const unregisterSocket = (socket) => {
  const keys = socket.data.userKeys || [];

  keys.forEach((key) => {
    const sockets = activeUsers.get(key);

    if (!sockets) {
      return;
    }

    sockets.delete(socket.id);

    if (sockets.size === 0) {
      activeUsers.delete(key);
    }
  });

  socket.data.userKeys = [];
};

const registerSocket = (socket, payload) => {
  unregisterSocket(socket);

  const keys = [payload?.username, payload?.email]
    .map(normalizeKey)
    .filter(Boolean);

  keys.forEach((key) => {
    const sockets = activeUsers.get(key) || new Set();
    sockets.add(socket.id);
    activeUsers.set(key, sockets);
  });

  socket.data.userKeys = keys;
};

const emitToUser = (userKey, eventName, payload, excludedSocketId = null) => {
  const sockets = activeUsers.get(normalizeKey(userKey));

  if (!sockets) {
    return;
  }

  sockets.forEach((socketId) => {
    if (socketId !== excludedSocketId) {
      io.to(socketId).emit(eventName, payload);
    }
  });
};

app.use(cors(corsOptions));
app.use(express.json());

const userRoutes = require('./routes/users');
app.use('/api/users', userRoutes);

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/morse_platform';
mongoose
  .connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch((error) => console.error('Failed to connect to MongoDB:', error));

app.get('/', (req, res) => {
  res.send('Morse Platform Backend is running');
});

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('register-user', (payload) => {
    registerSocket(socket, payload);
  });

  socket.on('morse-signal', (data) => {
    socket.broadcast.emit('morse-signal', data);
  });

  socket.on('private-message', (data) => {
    if (!data?.sender || !data?.recipient) {
      return;
    }

    emitToUser(data.recipient, 'private-message', data);
    emitToUser(data.sender, 'private-message', data, socket.id);
  });

  socket.on('disconnect', () => {
    unregisterSocket(socket);
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
