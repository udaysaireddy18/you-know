import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

import { RoomManager } from './game/rooms.js';
import { setupSockets } from './sockets/index.js';
import { createApiRouter } from './routes/api.js';
import store from './lib/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const corsOptions = {
  origin: CLIENT_ORIGINS.length ? CLIENT_ORIGINS : true,
  methods: ['GET', 'POST', 'OPTIONS'],
  credentials: true,
};

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(cors(corsOptions));
app.use(express.json({ limit: '32kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: corsOptions,
  pingInterval: 20_000,
  pingTimeout: 25_000,
  maxHttpBufferSize: 1e5,
  connectionStateRecovery: {
    maxDisconnectionDuration: 60_000,
    skipMiddlewares: true,
  },
});

/**
 * Persist an online match to the in-memory arena. The server is authoritative:
 * clients never submit online results themselves.
 */
function onMatchEnded({ room, game }) {
  const winner = game.players.find((p) => p.id === game.matchWinnerId);
  const humans = room.players.filter((p) => !p.isAI && !p.removed);
  for (const seat of humans) {
    const gamePlayer = game.players.find((p) => p.id === seat.id);
    if (!gamePlayer) continue;
    const won = game.matchWinnerId === seat.id;
    const score = gamePlayer.score || 0;
    const points = won ? Math.max(24, Math.round(score / 4)) : Math.max(6, Math.round(score / 10));
    store.recordMatch({
      userId: null,
      username: seat.name,
      avatar: seat.avatar,
      color: seat.color,
      result: won ? 'win' : 'loss',
      mode: 'online',
      points,
      score,
      opponents: game.players.filter((p) => p.id !== seat.id).map((p) => ({ username: p.name, avatar: p.avatar })),
    });
  }
  console.log(`[match] ${room.code} finished — winner: ${winner?.name || 'none'} (${game.matchWinnerId || 'n/a'})`);
}

const rooms = new RoomManager(io, { onMatchEnded });
setupSockets(io, rooms);

app.locals.io = io;
app.locals.rooms = rooms;
app.use('/api', createApiRouter(rooms));

// Serve the production build when deployed as a single web service.
const distDir = path.resolve(__dirname, '../frontend/dist');
const hasDist = fs.existsSync(path.join(distDir, 'index.html'));
if (hasDist) {
  app.use(express.static(distDir, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api|\/socket\.io).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      service: 'YOU KNOW API',
      status: 'ok',
      hint: 'Run the Vite dev server for the frontend, or `npm run build` to serve the production build.',
    });
  });
}

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }
  console.error('[api] unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

httpServer.listen(PORT, () => {
  console.log(`\n  YOU KNOW server listening on http://localhost:${PORT}`);
  console.log('  Rooms: in-memory · Leaderboard: in-memory arena cache\n');
});

function shutdown(signal) {
  console.log(`\n[server] ${signal} received, closing.`);
  io.close();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 4000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export { app, httpServer, io, rooms };
