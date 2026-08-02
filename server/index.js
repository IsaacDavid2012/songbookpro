// server/index.js — SongBook Pro Express Server
// Run: node server/index.js

// Load .env if present
try { require('fs').existsSync('.env') && require('child_process').execSync(''); } catch {}
const path = require('path');

// Simple .env loader (no dotenv dependency needed)
const fs = require('fs');
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const [key, ...rest] = line.split('=');
    const value = rest.join('=').trim();
    if (key && !key.startsWith('#') && value) {
      process.env[key.trim()] = value.replace(/^["']|["']$/g, '');
    }
  });
  console.log('[Config] Loaded .env');
}

const express = require('express');
const cors    = require('cors');

// Route modules
const authRouter     = require('./routes/auth');
const songsRouter    = require('./routes/songs');
const setlistsRouter = require('./routes/setlists');
const backupRouter   = require('./routes/backup');
const adminRouter    = require('./routes/admin');
const onlineRouter   = require('./routes/online');

const app  = express();
const PORT = process.env.PORT || 3000;

// --- Middleware ---
// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// Allow requests from any origin (needed when cloudflared proxies to a different domain)
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '50mb' }));

// Serve static frontend files from the www directory
app.use(express.static(path.join(__dirname, '..', 'www')));

// --- API Routes ---
app.use('/api/auth',     authRouter);
app.use('/api/songs',    songsRouter);
app.use('/api/setlists', setlistsRouter);
app.use('/api/admin',    adminRouter);
app.use('/api/online',   onlineRouter);
app.use('/api',          backupRouter);

// Direct download route for APK file
app.get('/download', (req, res) => {
  const apkPath = path.join(__dirname, '..', 'www', 'songbookpro-latest.apk');
  res.download(apkPath, 'SongBookPro.apk', (err) => {
    if (err && !res.headersSent) {
      res.status(404).send('APK download file not found.');
    }
  });
});

// Catch-all: serve index.html for any unmatched route (SPA support)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'www', 'index.html'));
});

// --- Start ---
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  🎵  SongBook Pro Server');
  console.log(`  ✅  Running on http://0.0.0.0:${PORT}`);
  console.log(`  📂  Database: ${path.join(__dirname, '..', 'songs.db')}`);
  console.log('');
});
