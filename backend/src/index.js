require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const { setIO } = require('./controllers/orderController');
const { getJwtSecret } = require('./config/jwtSecret');
const { ACCESS_COOKIE } = require('./config/authCookie');
const jwt = require('jsonwebtoken');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// Only the deployed frontend (and local development) may call this API.
// Override with a comma-separated CORS_ORIGINS environment variable if needed.
const allowedOrigins = (process.env.CORS_ORIGINS || [
  'https://food-ordering-kappa-mocha.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
].join(','))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
};

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true,
  },
});

setIO(io);

app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// Health check endpoint (Returns HTTP 200 so Railway proxy considers service healthy)
app.get('/api/health', async (req, res) => {
  try {
    const db = require('./config/database');
    await db.query('SELECT 1');
    res.status(200).json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    console.error('Health check error:', err.message);
    res.status(200).json({ status: 'ok', database: 'error', timestamp: new Date().toISOString() });
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: `Not Found - ${req.originalUrl}` });
});

function parseCookieHeader(header) {
  const out = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  });
  return out;
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-admin', async (tokenArg) => {
    try {
      const cookies = parseCookieHeader(socket.request.headers.cookie || '');
      const token = cookies[ACCESS_COOKIE] || tokenArg;
      if (!token) {
        socket.emit('admin-joined', { success: false, error: 'Not authorized' });
        return;
      }
      const secret = await getJwtSecret();
      const decoded = jwt.verify(token, secret);
      const db = require('./config/database');
      const result = await db.query('SELECT role, token_version FROM users WHERE id = $1', [decoded.userId]);
      
      if (result.rows.length > 0 && result.rows[0].role === 'admin') {
        const tokenVersion = typeof decoded.v === 'number' ? decoded.v : 0;
        if (tokenVersion !== (result.rows[0].token_version || 0)) {
          socket.emit('admin-joined', { success: false, error: 'Invalid token' });
          return;
        }
        socket.join('admin');
        socket.emit('admin-joined', { success: true });
        console.log('Admin joined:', socket.id);
      } else {
        socket.emit('admin-joined', { success: false, error: 'Not authorized' });
      }
    } catch (error) {
      socket.emit('admin-joined', { success: false, error: 'Invalid token' });
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;

const { createTables } = require('../database/migrate');

async function startServer() {
  // Run migrations before accepting traffic so new columns (e.g. token_version) exist.
  try {
    console.log('Running database migrations...');
    await createTables();
    console.log('Database tables verified / created successfully.');
  } catch (error) {
    console.error('Database migration notice:', error.message);
  }

  // Bind server explicitly to 0.0.0.0 so Railway reverse proxy can route traffic
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on 0.0.0.0:${PORT}`);
  });
}

startServer();