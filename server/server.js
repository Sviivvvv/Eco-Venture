import express from 'express';
import cors from 'cors';
import session from 'express-session';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';

import authRouter from './routers/auth.js';
import categoriesRouter from './routers/categories.js';
import toursRouter from './routers/tours.js';
import bookingsRouter from './routers/bookings.js';
import paymentMethodsRouter from './routers/paymentMethods.js';
import imagesRouter from './routers/images.js';

// admin routes
import adminToursRouter from './routers/admin/tours.js';
import adminUsersRouter from './routers/admin/users.js';
import adminBookingsRouter from './routers/admin/bookings.js';

dotenv.config();
const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// CORS allowlist for the frontend
const ALLOWLIST = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  process.env.FRONTEND_ORIGIN,
].filter(Boolean);

// CORS for API calls
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || ALLOWLIST.includes(origin)) return cb(null, true);
      return cb(new Error('CORS blocked: ' + origin));
    },
    credentials: true,
  })
);

// cookie-based session 
app.use(
  session({
    resave: false,
    saveUninitialized: false,
    secret: process.env.SESSION_SECRET || 'change_me',
    cookie: { maxAge: 1000 * 60 * 60 * 24, httpOnly: true },
  })
);

// parses JSON bodies
app.use(express.json());

// serves uploaded images
app.use('/storage', express.static(path.join(__dirname, 'public', 'storage')));
app.use('/storage', express.static(path.join(process.cwd(), 'public', 'storage')));

// health check
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// public routers
app.use('/api/auth', authRouter);
app.use('/api', categoriesRouter);
app.use('/api', toursRouter);
app.use('/api', bookingsRouter);
app.use('/api', paymentMethodsRouter);
app.use('/api/images', imagesRouter);

// admin routers
app.use('/api/admin', adminToursRouter);
app.use('/api/admin', adminUsersRouter);
app.use('/api/admin', adminBookingsRouter);

// static client in production (optional)
if (process.env.ENV === 'prod') {
  app.use(express.static(path.resolve('client/dist')));
  app.get('/*', (_req, res) => res.sendFile(path.resolve('client/dist/index.html')));
}

// multer and generic error handler
app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const max = process.env.UPLOAD_MAX_MB || 10;
      return res.status(413).json({ error: `File too large. Max ${max}MB per file.` });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err && err.message && err.message.startsWith('Only image files')) {
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    console.error(err); // dev log
    return res.status(500).json({ error: 'Server error' });
  }
  next();
});

// starts HTTP server
const PORT = Number(process.env.API_PORT) || 4000;
const server = app.listen(PORT, () => {
  console.log(`API running → http://localhost:${PORT}`);
});

// Socket.IO setup
const io = new SocketIOServer(server, {
  path: '/socket.io',
  cors: {
    origin: ALLOWLIST,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 20000,
  pingInterval: 25000,
});

// share io with routes
app.set('io', io);

// socket auth and rooms
io.on('connection', (socket) => {
  console.log('socket connected:', socket.id);

  // client sends a JWT to join rooms
  socket.on('auth', (token) => {
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      socket.data.user = user;
      socket.join(`user:${user.id}`); // personal room
      if (user.role === 'admin') socket.join('admins'); // admin room
    } catch {
      // bad token ignored
    }
  });

  socket.on('disconnect', (reason) => {
    console.log('socket disconnected:', socket.id, reason);
  });
});
