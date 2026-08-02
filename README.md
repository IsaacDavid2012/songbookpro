# 🎵 SongBook Pro

A world-class, responsive Web & Mobile application for musicians, band leaders, and worship teams to manage chord sheets, perform live, transpose keys, auto-scroll, organize setlists, and search/import tabs online.

---

## ✨ Features

- **🌐 Online Search & Direct Import**: Search and preview chord sheets directly from **UltimateGuitar.com** and **WorshipTogether.com** without leaving the app.
- **🎼 Multi-Column Chord Sheet Layout**: Custom performance reader with selectable **Auto**, **1-Column**, **2-Column**, or **3-Column** layouts to fit any display.
- **🎹 Real-time Key Transposing Engine**: Instant semitone transposition with support for sharps and flats.
- **⏱️ Live Performance Tools**:
  - **Auto-Scroll**: Smooth variable-speed auto-scrolling.
  - **Metronome**: Precise Web Audio API metronome with BPM adjustment, tap tempo, and visual pulse indicator.
- **📋 Setlist Management**: Create, edit, and navigate through setlists with swipe navigation.
- **💾 Backup & File Handling**:
  - Import/Export `.sbp` and `.sbpbackup` files (SongBook Pro database formats).
  - Native Android `.sbp` file association (opens directly with the app when installed as an APK).
- **🔒 Multi-User Security**:
  - Partitioned user databases with JWT authentication.
  - PBKDF2 password hashing (100,000 iterations).
  - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`).
  - SSRF-protected proxy for online tab scraping.
  - Built-in Admin dashboard for account management.
- **📱 PWA & Native Mobile Support**: Full-screen Progressive Web App (PWA) with offline capabilities + Capacitor setup for Android APK builds.

---

## 🛠️ Technology Stack

- **Frontend**: HTML5, Modern Vanilla CSS (Glassmorphism design system), ES6+ Vanilla JavaScript.
- **Backend**: Node.js, Express.js.
- **Database**: SQLite3 (`better-sqlite3`) with WAL (Write-Ahead Logging) mode.
- **Authentication**: JSON Web Tokens (`jsonwebtoken`), Node.js `crypto` PBKDF2.
- **Mobile Runtime**: Capacitor 5+ (Android & iOS).

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/IsaacDavid2012/songbookpro.git
   cd songbookpro
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables** (`.env`):
   Create a `.env` file in the root directory:
   ```env
   PORT=3500
   JWT_SECRET=your-random-jwt-secret-key
   SBPRO_USER=Isaac
   SBPRO_PASS=your-password
   ```

4. **Start the server**:
   ```bash
   npm start
   ```
   The app will be available at `http://localhost:3500`.

---

## 🔌 API Reference

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user account.
- `POST /api/auth/login` — Authenticate user & return JWT token.
- `GET /api/auth/verify` — Verify active token session.

### Songs (`/api/songs`)
- `GET /api/songs` — Get all songs owned by authenticated user.
- `POST /api/songs` — Create or update a song (upsert).
- `DELETE /api/songs/:id` — Delete a song by ID.

### Online Search & Fetch (`/api/online`)
- `GET /api/online/search?q=QUERY&site=SITE` — Search tabs on UltimateGuitar or WorshipTogether.
- `GET /api/online/fetch?url=URL&site=SITE` — Fetch & parse chord content into ChordPro format.

### Setlists (`/api/setlists`)
- `GET /api/setlists` — List setlists.
- `POST /api/setlists` — Create/update setlist.
- `DELETE /api/setlists/:id` — Delete setlist.

### Admin (`/api/admin`)
- `GET /api/admin/users` — List user accounts & database stats (Admin only).

---

## 📱 Building the Native Android APK

1. **Copy web assets to Capacitor**:
   ```bash
   npx cap copy android
   ```

2. **Open in Android Studio**:
   ```bash
   npx cap open android
   ```

3. **Build APK**:
   Run `./gradlew assembleDebug` in the `android/` directory or select **Build > Build APK** in Android Studio.

*Note: AndroidManifest.xml includes intent filters for `.sbp` and `.sbpbackup` file associations.*

---

## 📄 License

MIT License © 2026 Isaac David / Creative Clicks.
