// --- SongBook Pro Web Client Core Logic ---
// Songs are loaded from the server (SQLite via REST API) — no local defaults.


// --- State Variables ---
let songs = [];
let setlists = [];
let currentView = 'library'; // 'library', 'reader', 'editor', 'setlist', 'setlists-list'
let activeSong = null;
let activeSetlist = null;
let activeSetlistSongIndex = -1; // Index if reading from a setlist
let currentTranspose = 0;
let currentSongKey = 'C';

// Metronome state
let isMetronomePlaying = false;
let currentBPM = 120;
let nextNoteTime = 0.0;
let metronomeTimerId = null;
let audioCtx = null;
let lastTapTime = 0;
let tapTimes = [];

// Autoscroll state
let isAutoscrolling = false;
let scrollAnimationFrameId = null;

// Font scaling state
let readerFontSize = 16;
let chordFontSize = 14;

// --- REST API Client (replaces IndexedDB) ---
// Token stored in localStorage — persists across reloads/browser sessions
function getAuthToken() {
  return localStorage.getItem('sbpro_token');
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getAuthToken()}`
  };
}

function getApiUrl(path) {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  let serverUrl = localStorage.getItem('sbpro_backend_url') || '';
  if (!serverUrl && (window.Capacitor || window.location.protocol === 'file:' || window.location.hostname === 'localhost')) {
    serverUrl = 'https://chords.creativeclicks.art';
  }
  if (!serverUrl) return path;
  serverUrl = serverUrl.replace(/\/$/, '');
  return `${serverUrl}${path}`;
}

const api = {
  async getSongs() {
    const r = await fetch(getApiUrl('/api/songs'), { headers: authHeaders() });
    if (r.status === 401) { handleLogout(); return []; }
    if (!r.ok) throw new Error('Failed to fetch songs');
    return r.json();
  },
  async saveSong(song) {
    const r = await fetch(getApiUrl('/api/songs'), { method: 'POST', headers: authHeaders(), body: JSON.stringify(song) });
    if (!r.ok) throw new Error('Failed to save song');
    return r.json();
  },
  async deleteSong(id) {
    const r = await fetch(getApiUrl(`/api/songs/${id}`), { method: 'DELETE', headers: authHeaders() });
    if (!r.ok) throw new Error('Failed to delete song');
    return r.json();
  },
  async getSetlists() {
    const r = await fetch(getApiUrl('/api/setlists'), { headers: authHeaders() });
    if (r.status === 401) { handleLogout(); return []; }
    if (!r.ok) throw new Error('Failed to fetch setlists');
    return r.json();
  },
  async saveSetlist(setlist) {
    const r = await fetch(getApiUrl('/api/setlists'), { method: 'POST', headers: authHeaders(), body: JSON.stringify(setlist) });
    if (!r.ok) throw new Error('Failed to save setlist');
    return r.json();
  },
  async deleteSetlist(id) {
    const r = await fetch(getApiUrl(`/api/setlists/${id}`), { method: 'DELETE', headers: authHeaders() });
    if (!r.ok) throw new Error('Failed to delete setlist');
    return r.json();
  },
  async bulkImport(data) {
    const [sr, slr] = await Promise.all([
      fetch(getApiUrl('/api/songs/bulk'), { method: 'POST', headers: authHeaders(), body: JSON.stringify({ songs: data.songs || [], replace: data.replace || false }) }),
      fetch(getApiUrl('/api/setlists/bulk'), { method: 'POST', headers: authHeaders(), body: JSON.stringify({ setlists: data.setlists || [], replace: data.replace || false }) })
    ]);
    if (!sr.ok || !slr.ok) throw new Error('Bulk import failed');
    return { songs: await sr.json(), setlists: await slr.json() };
  },
  async verifyToken() {
    try {
      const r = await fetch(getApiUrl('/api/auth/verify'), { headers: authHeaders() });
      if (r.ok) return r.json();
    } catch (err) {}
    return null;
  }
};

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', async () => {
  // Show server URL input if running as a native app via Capacitor
  if (window.Capacitor) {
    const nativeServerGroup = document.getElementById('native-server-group');
    if (nativeServerGroup) {
      nativeServerGroup.style.display = 'block';
      const savedServer = localStorage.getItem('sbpro_backend_url');
      if (savedServer) {
        document.getElementById('login-server-url').value = savedServer;
      }
    }
  }

  await checkAuth();
  initializeTheme();
  loadFontSizes();
  registerServiceWorker();
  setupPwaInstall();
  setupDragAndDrop();
  setupSwipeNavigation();
});

// --- Performance Controls Panel Toggle ---
function toggleControlsPanel() {
  const panel    = document.getElementById('floating-control-bar');
  const fab      = document.getElementById('controls-fab');
  const backdrop = document.getElementById('controls-backdrop');
  const isOpen   = panel.classList.contains('open');

  if (isOpen) {
    panel.classList.remove('open');
    fab.classList.remove('open');
    backdrop.classList.remove('open');
  } else {
    panel.classList.add('open');
    fab.classList.add('open');
    backdrop.classList.add('open');
  }
}

function closeControlsPanel() {
  const panel    = document.getElementById('floating-control-bar');
  const fab      = document.getElementById('controls-fab');
  const backdrop = document.getElementById('controls-backdrop');
  if (panel) panel.classList.remove('open');
  if (fab)   fab.classList.remove('open');
  if (backdrop) backdrop.classList.remove('open');
}


function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('ServiceWorker registered on scope:', reg.scope))
      .catch(err => console.error('ServiceWorker registration failed:', err));
  }
}

// --- PWA Install Banner (home page, auto-hides after 20s) ---
let _bannerTimer = null;
let _bannerShown = false;

function showInstallBanner() {
  // Don't show if already installed, already shown this session, or no install support
  if (_bannerShown) return;
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) return;

  const banner = document.getElementById('pwa-home-banner');
  const progress = document.getElementById('pwa-banner-progress');
  if (!banner) return;

  _bannerShown = true;
  banner.style.display = 'block';

  // Start progress bar drain (CSS transition handles animation)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (progress) progress.style.width = '0%';
    });
  });

  // Auto-dismiss after 20 seconds
  _bannerTimer = setTimeout(() => dismissInstallBanner(), 20000);
}

function dismissInstallBanner() {
  const banner = document.getElementById('pwa-home-banner');
  if (banner) {
    banner.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
    banner.style.opacity = '0';
    banner.style.transform = 'translateY(-8px)';
    setTimeout(() => { banner.style.display = 'none'; }, 400);
  }
  if (_bannerTimer) { clearTimeout(_bannerTimer); _bannerTimer = null; }
}

// --- PWA Custom Home Installation Setup ---
let deferredPrompt = null;
function setupPwaInstall() {
  const installSection = document.getElementById('pwa-login-install');
  const installBtn     = document.getElementById('pwa-install-login-btn');
  const iosGuide       = document.getElementById('pwa-ios-guide');

  // Already installed as standalone — don't show anything
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
    return;
  }

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  if (isIos && isSafari) {
    // iOS Safari can't use beforeinstallprompt — show manual instructions
    if (installSection) installSection.style.display = 'block';
    if (iosGuide)       iosGuide.style.display = 'block';
    return;
  }

  // Android / Chrome / Edge — wait for the install prompt event
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;

    if (installSection) installSection.style.display = 'block';
    if (installBtn)     installBtn.style.display = 'flex';

    // Show the home banner too
    showInstallBanner();

    // Also show the old floating install btn if it exists
    const floatingBtn = document.getElementById('pwa-install-btn');
    if (floatingBtn) floatingBtn.style.display = 'flex';
  });

  // Hide install UI once app is actually installed
  window.addEventListener('appinstalled', () => {
    if (installSection) installSection.style.display = 'none';
    const floatingBtn = document.getElementById('pwa-install-btn');
    if (floatingBtn) floatingBtn.style.display = 'none';
    deferredPrompt = null;
    showToast('SongBook Pro installed successfully! 🎵', 'success');
    dismissInstallBanner();
  });
}

function triggerPwaInstall() {
  if (!deferredPrompt) return;
  const installBtn = document.getElementById('pwa-install-login-btn');
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then((choice) => {
    if (choice.outcome === 'accepted') {
      if (installBtn) installBtn.style.display = 'none';
    }
    deferredPrompt = null;
  });
}


function setupDragAndDrop() {
  const dragZone = document.getElementById('import-drag-zone');
  if (!dragZone) return;
  
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dragZone.addEventListener(eventName, e => {
      e.preventDefault();
      e.stopPropagation();
    }, false);
  });
  
  ['dragenter', 'dragover'].forEach(eventName => {
    dragZone.addEventListener(eventName, () => {
      dragZone.style.borderColor = 'var(--accent-cyan)';
      dragZone.style.background = 'rgba(255, 255, 255, 0.05)';
    }, false);
  });
  
  ['dragleave', 'drop'].forEach(eventName => {
    dragZone.addEventListener(eventName, () => {
      dragZone.style.borderColor = 'var(--border-light)';
      dragZone.style.background = 'rgba(255, 255, 255, 0.02)';
    }, false);
  });
  
  dragZone.addEventListener('drop', e => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files && files.length > 0) {
      const mockEvent = { target: { files: files } };
      handleFileImport(mockEvent);
    }
  });
}

// --- Security Login Gate Logic (Server-Backed JWT) ---
let currentUser = null;
let authMode = 'login';

function toggleAuthMode(e) {
  if (e) e.preventDefault();
  const title = document.getElementById('auth-title');
  const desc = document.getElementById('auth-desc');
  const submitBtn = document.getElementById('auth-submit-btn');
  const toggleLink = document.getElementById('auth-toggle-link');
  
  if (authMode === 'login') {
    authMode = 'register';
    title.textContent = 'Create Your Account';
    desc.textContent = 'Join the Stage Portal and start building your library.';
    submitBtn.textContent = 'Create Account';
    toggleLink.textContent = 'Already have an account? Log In';
  } else {
    authMode = 'login';
    title.textContent = 'Stage Portal Secure Gate';
    desc.textContent = 'Please authenticate to access your chords database.';
    submitBtn.textContent = 'Unlock Dashboard';
    toggleLink.textContent = 'Need an account? Sign Up';
  }
}

async function handleAuthAction() {
  if (authMode === 'login') {
    await validateLogin();
  } else {
    await handleSignup();
  }
}

async function checkAuth() {
  const token = localStorage.getItem('sbpro_token');
  const overlay = document.getElementById('login-overlay');
  if (token) {
    const sessionUser = await api.verifyToken();
    if (sessionUser && sessionUser.valid) {
      if (overlay) overlay.classList.add('hidden');
      currentUser = { username: sessionUser.user, isAdmin: sessionUser.isAdmin };
      updateAdminNavVisibility();
      await loadData();
      switchView('library');
      return;
    }
    // Token expired — clear it
    localStorage.removeItem('sbpro_token');
  }
  currentUser = null;
  updateAdminNavVisibility();
  if (overlay) overlay.classList.remove('hidden');
}

function updateAdminNavVisibility() {
  const adminLinkDesktop = document.getElementById('nav-admin-link');
  const adminLinkMobile = document.getElementById('btn-nav-admin');
  const showAdmin = currentUser && currentUser.isAdmin;
  
  if (adminLinkDesktop) adminLinkDesktop.style.display = showAdmin ? 'block' : 'none';
  if (adminLinkMobile) adminLinkMobile.style.display = showAdmin ? 'block' : 'none';
}

function showAuthError(msg) {
  const el = document.getElementById('login-error-msg');
  if (el) {
    el.textContent = msg;
    el.style.display = 'block';
  }
}

function clearAuthError() {
  const el = document.getElementById('login-error-msg');
  if (el) {
    el.textContent = '';
    el.style.display = 'none';
  }
}

async function validateLogin() {
  clearAuthError();
  const user = document.getElementById('login-username').value.trim();
  const pass = document.getElementById('login-password').value.trim();
  const serverInput = document.getElementById('login-server-url');
  const submitBtn = document.getElementById('auth-submit-btn');

  if (serverInput && serverInput.value.trim()) {
    let sUrl = serverInput.value.trim().replace(/\/$/, '');
    if (!sUrl.startsWith('http://') && !sUrl.startsWith('https://')) {
      sUrl = 'https://' + sUrl;
    }
    localStorage.setItem('sbpro_backend_url', sUrl);
  }

  if (!user || !pass) {
    showAuthError('Please enter both username and password.');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Authenticating...';
  }

  try {
    const r = await fetch(getApiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: user, password: pass })
    });
    const data = await r.json();

    if (r.ok) {
      localStorage.setItem('sbpro_token', data.token);
      document.getElementById('login-username').value = '';
      document.getElementById('login-password').value = '';
      document.getElementById('login-overlay').classList.add('hidden');
      currentUser = { username: data.username, isAdmin: data.isAdmin };
      updateAdminNavVisibility();
      await loadData();
      switchView('library');
    } else {
      showAuthError(data.error || 'Invalid credentials. Please try again.');
    }
  } catch (err) {
    console.error('Login error:', err);
    showAuthError('Cannot connect to server. Please check your connection.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = authMode === 'login' ? 'Unlock Dashboard' : 'Create Account';
    }
  }
}

async function handleSignup() {
  clearAuthError();
  const user = document.getElementById('login-username').value.trim();
  const pass = document.getElementById('login-password').value.trim();
  const serverInput = document.getElementById('login-server-url');
  const submitBtn = document.getElementById('auth-submit-btn');

  if (serverInput && serverInput.value.trim()) {
    let sUrl = serverInput.value.trim().replace(/\/$/, '');
    if (!sUrl.startsWith('http://') && !sUrl.startsWith('https://')) {
      sUrl = 'https://' + sUrl;
    }
    localStorage.setItem('sbpro_backend_url', sUrl);
  }

  if (!user || !pass) {
    showAuthError('Please enter both username and password.');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating Account...';
  }

  try {
    const r = await fetch(getApiUrl('/api/auth/register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: user, password: pass })
    });
    const data = await r.json();

    if (r.ok) {
      localStorage.setItem('sbpro_token', data.token);
      document.getElementById('login-username').value = '';
      document.getElementById('login-password').value = '';
      document.getElementById('login-overlay').classList.add('hidden');
      currentUser = { username: data.username, isAdmin: data.isAdmin };
      updateAdminNavVisibility();
      await loadData();
      switchView('library');
    } else {
      showAuthError(data.error || 'Registration failed. Please try again.');
    }
  } catch (err) {
    console.error('Signup error:', err);
    showAuthError('Cannot connect to server. Please check your connection.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = authMode === 'login' ? 'Unlock Dashboard' : 'Create Account';
    }
  }
}

function handleLogout() {
  localStorage.removeItem('sbpro_token');
  currentUser = null;
  updateAdminNavVisibility();
  document.getElementById('login-overlay').classList.remove('hidden');
  songs = []; setlists = [];
  renderLibrary(); renderSetlistsSidebar();
  showToast('Logged out successfully.', 'info');
}

// --- Data Loader (from Server) ---
async function loadData() {
  try {
    showToast('Loading library from server...', 'info');
    const [songsData, setlistsData] = await Promise.all([
      api.getSongs(),
      api.getSetlists()
    ]);
    songs = songsData;
    setlists = setlistsData;
  } catch (err) {
    console.error('Failed to load from server:', err);
    showToast('Could not reach server — check connection', 'error');
    songs = [];
    setlists = [];
  }
  renderLibrary();
  renderSetlistsSidebar();
}

// --- Theme Management ---
function initializeTheme() {
  const isLight = localStorage.getItem('sbpro_theme') === 'light';
  if (isLight) {
    document.body.classList.add('light-theme');
    updateThemeIcon(true);
  } else {
    document.body.classList.remove('light-theme');
    updateThemeIcon(false);
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-theme');
  localStorage.setItem('sbpro_theme', isLight ? 'light' : 'dark');
  updateThemeIcon(isLight);
  showToast(`Switched to ${isLight ? 'Light' : 'Dark'} mode`, 'info');
}

function updateThemeIcon(isLight) {
  const btnIcon = document.getElementById('theme-btn-icon');
  if (btnIcon) {
    if (isLight) {
      btnIcon.innerHTML = `<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>`;
    } else {
      btnIcon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
    }
  }
}

// --- Navigation & View Swapping ---
function switchView(viewName) {
  currentView = viewName;
  
  stopAutoScroll();
  stopMetronome();
  closeControlsPanel();

  document.querySelectorAll('.page-view').forEach(view => {
    view.classList.remove('active');
  });

  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  document.querySelectorAll('.setlist-item').forEach(item => {
    item.classList.remove('active');
  });

  document.querySelectorAll('.bottom-nav button').forEach(btn => {
    btn.classList.remove('active');
  });

  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) targetView.classList.add('active');

  const bottomBtn = document.getElementById(`btn-nav-${viewName}`);
  if (bottomBtn) bottomBtn.classList.add('active');

  const setlistNav = document.getElementById('setlist-nav-bar');
  if (viewName === 'reader' && activeSetlist !== null) {
    setlistNav.style.display = 'flex';
    updateSetlistNavInfo();
  } else {
    setlistNav.style.display = 'none';
  }

  const libraryToolbar = document.getElementById('library-toolbar');
  const pageTitle = document.getElementById('page-title');
  const countBadge = document.getElementById('header-song-count');

  if (viewName === 'library') {
    pageTitle.textContent = "Song Library";
    if (libraryToolbar) libraryToolbar.style.display = "flex";
    if (countBadge) countBadge.style.display = "inline-block";
    const sidebarLib = document.getElementById('nav-library-link');
    if (sidebarLib) sidebarLib.classList.add('active');
  } else if (viewName === 'setlist') {
    pageTitle.textContent = activeSetlist ? activeSetlist.name : "Setlist Details";
    if (libraryToolbar) libraryToolbar.style.display = "none";
    if (countBadge) countBadge.style.display = "none";
    if (activeSetlist) {
      const setlistEl = document.getElementById(`sidebar-setlist-${activeSetlist.id}`);
      if (setlistEl) setlistEl.classList.add('active');
    }
  } else if (viewName === 'setlists-list') {
    pageTitle.textContent = "My Setlists";
    if (libraryToolbar) libraryToolbar.style.display = "none";
    if (countBadge) countBadge.style.display = "none";
  } else if (viewName === 'admin') {
    pageTitle.textContent = "Admin Panel";
    if (libraryToolbar) libraryToolbar.style.display = "none";
    if (countBadge) countBadge.style.display = "none";
    loadAdminAccounts();
  } else {
    pageTitle.textContent = viewName === 'editor' ? "Song Editor" : "Performance Mode";
    if (libraryToolbar) libraryToolbar.style.display = "none";
    if (countBadge) countBadge.style.display = "none";
  }
}

// --- Chord Transposition Engine ---
const sharpKeys = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const flatKeys  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const flatToSharp = {
  'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#'
};

function transposeChord(chordStr, semitones) {
  if (semitones === 0) return chordStr;
  
  const match = chordStr.match(/^([A-G][b#]?)(.*)$/);
  if (!match) return chordStr;
  
  const root = match[1];
  const modifier = match[2];
  
  if (modifier.includes('/')) {
    const parts = modifier.split('/');
    const baseMod = parts[0];
    const bassNote = parts[1];
    return transposeChord(root + baseMod, semitones) + '/' + transposeChord(bassNote, semitones);
  }
  
  const normalizedRoot = flatToSharp[root] || root;
  const index = sharpKeys.indexOf(normalizedRoot);
  if (index === -1) return chordStr;
  
  let newIndex = (index + semitones) % 12;
  if (newIndex < 0) newIndex += 12;
  
  const useFlats = root.includes('b') || ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm'].includes(currentSongKey);
  const newRoot = useFlats ? flatKeys[newIndex] : sharpKeys[newIndex];
  
  return newRoot + modifier;
}

// --- ChordPro Parser & Renderer ---
function renderChordLine(line, semitones = 0) {
  const re = /\[([^\]]+)\]([^\[]*)/g;
  let match;

  // Text before the first bracket is plain lyric with no chord above it
  const firstBracket = line.indexOf('[');
  const prefix = firstBracket > 0 ? line.substring(0, firstBracket) : '';

  const parts = [];
  while ((match = re.exec(line)) !== null) {
    const chord = transposeChord(match[1], semitones);
    const lyric = match[2] || '';
    parts.push({ chord, lyric });
  }

  if (!parts.length) return `<div class="lyrics-only">${escapeHTML(line)}</div>`;

  let html = `<div class="chord-line">`;

  // Plain prefix text (no chord above)
  if (prefix) {
    html += `<div class="chord-block"><div class="chord-lyrics">${escapeHTML(prefix)}</div></div>`;
  }

  for (const p of parts) {
    // Ensure the lyric area is at least as wide as the chord pill + horizontal padding needs.
    // We pad with trailing spaces so adjacent chords don't crowd or overlap each other.
    let lyric = p.lyric;
    const minWidth = Math.max(p.chord.length + 3, lyric.length);
    const padded = lyric.padEnd(minWidth, '\u00A0'); // non-breaking spaces
    html += `<div class="chord-block">
      <div class="chord-name">${escapeHTML(p.chord)}</div>
      <div class="chord-lyrics">${escapeHTML(padded)}</div>
    </div>`;
  }

  html += `</div>`;
  return html;
}

function parseChordPro(content, semitones = 0) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inTab = false;
  let tabContent = '';

  for (let line of lines) {
    line = line.trimEnd();

    if (line.match(/\{start_of_tab\}/i) || line.match(/\{sot\}/i)) { 
      inTab = true; 
      tabContent = ''; 
      continue; 
    }
    if (line.match(/\{end_of_tab\}/i) || line.match(/\{eot\}/i)) {
      html += `<div class="tab-block">${escapeHTML(tabContent)}</div>`;
      inTab = false; 
      continue;
    }
    if (inTab) { 
      tabContent += line + '\n'; 
      continue; 
    }

    const secMatch = line.match(/\{c(?:omment)?:\s*(.+?)\}/i);
    if (secMatch) { 
      html += `<div class="section-label">${escapeHTML(secMatch[1])}</div>`; 
      continue; 
    }

    const directive = line.match(/^\{.+\}$/);
    if (directive) continue;

    if (!line.trim()) { 
      html += `<div style="height:20px"></div>`; 
      continue; 
    }

    if (line.includes('[')) {
      html += renderChordLine(line, semitones);
    } else {
      html += `<div class="lyrics-only">${escapeHTML(line)}</div>`;
    }
  }
  return html;
}

// --- Library View Display ---
function renderLibrary() {
  const container = document.getElementById('song-grid-container');
  const countBadge = document.getElementById('header-song-count');
  if (countBadge) countBadge.textContent = `${songs.length} song${songs.length !== 1 ? 's' : ''}`;
  if (countBadge) countBadge.style.display = 'inline-block';
  container.innerHTML = '';
  
  if (songs.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
        <h3>Your library is empty</h3>
        <p>Import songs or create a new song to get started.</p>
      </div>
    `;
    return;
  }
  
  songs.forEach(song => {
    const card = document.createElement('div');
    card.className = 'song-card';
    card.onclick = () => {
      activeSetlist = null; 
      openSongReader(song.id);
    };
    
    const tagsHtml = song.tags.map(tag => `<span class="tag-badge">${tag}</span>`).join('');
    
    card.innerHTML = `
      <div class="song-card-title">${escapeHTML(song.title)}</div>
      <div class="song-card-artist">${escapeHTML(song.artist || 'Unknown Artist')}</div>
      <div class="song-card-tags">${tagsHtml}</div>
      <div class="song-card-meta">
        <span class="song-card-key">${escapeHTML(song.key || 'C')}</span>
        <span class="song-card-tempo">${song.tempo ? song.tempo + ' BPM' : '-- BPM'}</span>
      </div>
    `;
    container.appendChild(card);
  });
}

function handleSearch() {
  const query = document.getElementById('library-search').value.toLowerCase().trim();
  const container = document.getElementById('song-grid-container');
  const countBadge = document.getElementById('header-song-count');
  container.innerHTML = '';

  const filtered = songs.filter(song => {
    return song.title.toLowerCase().includes(query) ||
           (song.artist && song.artist.toLowerCase().includes(query)) ||
           (song.key && song.key.toLowerCase().includes(query)) ||
           song.tags.some(tag => tag.toLowerCase().includes(query));
  });

  if (countBadge) {
    countBadge.textContent = `${filtered.length} of ${songs.length} song${songs.length !== 1 ? 's' : ''}`;
    countBadge.style.display = 'inline-block';
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No matching songs found</h3>
        <p>Try refining your search keyword or clear filters.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(song => {
    const card = document.createElement('div');
    card.className = 'song-card';
    card.onclick = () => {
      activeSetlist = null;
      openSongReader(song.id);
    };
    
    const tagsHtml = song.tags.map(tag => `<span class="tag-badge">${tag}</span>`).join('');
    
    card.innerHTML = `
      <div class="song-card-title">${escapeHTML(song.title)}</div>
      <div class="song-card-artist">${escapeHTML(song.artist || 'Unknown Artist')}</div>
      <div class="song-card-tags">${tagsHtml}</div>
      <div class="song-card-meta">
        <span class="song-card-key">${escapeHTML(song.key || 'C')}</span>
        <span class="song-card-tempo">${song.tempo ? song.tempo + ' BPM' : '-- BPM'}</span>
      </div>
    `;
    container.appendChild(card);
  });
}

// --- Setlists Exploration ---
function renderSetlistsSidebar() {
  const container = document.getElementById('setlist-menu-list');
  if (container) {
    container.innerHTML = '';
    setlists.forEach(setlist => {
      const li = document.createElement('li');
      li.className = 'setlist-item';
      li.id = `sidebar-setlist-${setlist.id}`;
      
      li.innerHTML = `
        <button onclick="openSetlistDetail('${setlist.id}')">
          <span>${escapeHTML(setlist.name)}</span>
          <span style="font-size: 11px; opacity: 0.6;">${setlist.songIds.length}</span>
        </button>
      `;
      container.appendChild(li);
    });
  }
}

function openSetlistsMobileView() {
  switchView('setlists-list');
  const container = document.getElementById('mobile-setlists-container');
  container.innerHTML = '';

  if (setlists.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 40px 0;">
        <h3>No setlists available</h3>
        <p>Tap "New Setlist" above to make a playlist.</p>
      </div>
    `;
    return;
  }

  setlists.forEach(setlist => {
    const card = document.createElement('div');
    card.className = 'setlist-song-row';
    card.onclick = () => openSetlistDetail(setlist.id);
    
    card.innerHTML = `
      <div class="song-row-info">
        <div class="song-row-details">
          <h4>${escapeHTML(setlist.name)}</h4>
          <p>${setlist.songIds.length} songs inside this set</p>
        </div>
      </div>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--text-muted);"><polyline points="9 18 15 12 9 6"></polyline></svg>
    `;
    container.appendChild(card);
  });
}

function openSetlistDetail(setlistId) {
  activeSetlist = setlists.find(s => s.id === setlistId);
  if (!activeSetlist) return;
  
  switchView('setlist');
  
  document.getElementById('setlist-title').textContent = activeSetlist.name;
  document.getElementById('setlist-count').textContent = `${activeSetlist.songIds.length} song${activeSetlist.songIds.length === 1 ? '' : 's'}`;
  
  renderSetlistSongs();
}

function renderSetlistSongs() {
  const container = document.getElementById('setlist-song-list-container');
  container.innerHTML = '';
  
  if (activeSetlist.songIds.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 40px 0;">
        <h3>No songs in this setlist</h3>
        <p>Click "Add Song to Setlist" to curate your stage set.</p>
      </div>
    `;
    return;
  }
  
  activeSetlist.songIds.forEach((songId, index) => {
    const song = songs.find(s => s.id === songId);
    if (!song) return;
    
    const row = document.createElement('div');
    row.className = 'setlist-song-row';
    row.onclick = () => {
      activeSetlistSongIndex = index;
      openSongReader(song.id);
    };
    
    row.innerHTML = `
      <div class="song-row-info">
        <span class="song-row-index">${index + 1}</span>
        <div class="song-row-details">
          <h4>${escapeHTML(song.title)}</h4>
          <p>${escapeHTML(song.artist || 'Unknown Artist')} &bull; Key of ${song.key}</p>
        </div>
      </div>
      <div class="song-row-actions" onclick="event.stopPropagation()">
        <button class="secondary-btn" style="padding: 8px 16px; font-size: 13px; border-color: rgba(239, 68, 68, 0.2);" onclick="removeSongFromSetlist(${index})">
          Remove
        </button>
      </div>
    `;
    container.appendChild(row);
  });
}

// --- Performance Reader View Controller ---
function openSongReader(songId) {
  const song = songs.find(s => s.id === songId);
  if (!song) return;
  
  activeSong = song;
  currentTranspose = 0;
  currentSongKey = song.key || 'C';
  currentBPM = song.tempo || 120;
  
  document.getElementById('reader-song-title').textContent = song.title;
  document.getElementById('reader-song-artist').textContent = song.artist || 'Unknown Artist';
  document.getElementById('transpose-val').textContent = '0';
  document.getElementById('metronome-bpm-val').textContent = currentBPM;
  
  renderChordSheet();
  
  document.getElementById('reader-edit-btn').onclick = () => openSongEditor(song.id);
  document.getElementById('reader-delete-btn').onclick = () => deleteSong(song.id);
  
  switchView('reader');
  document.getElementById('chord-sheet-container').scrollTop = 0;
  
  showToast(`Loaded "${song.title}" in Performance Mode`, 'success');
}

function renderChordSheet() {
  const container = document.getElementById('chord-sheet-content');
  container.innerHTML = parseChordPro(activeSong.content, currentTranspose);
  applyColumns();
}

function changeTranspose(amount) {
  currentTranspose += amount;
  
  if (currentTranspose > 11) currentTranspose -= 12;
  if (currentTranspose < -11) currentTranspose += 12;
  
  document.getElementById('transpose-val').textContent = (currentTranspose >= 0 ? '+' : '') + currentTranspose;
  
  renderChordSheet();
  showToast(`Transposed to ${currentTranspose >= 0 ? '+' : ''}${currentTranspose} semitones`, 'info');
}

// --- Setlist Navigation ---
function updateSetlistNavInfo() {
  if (!activeSetlist) return;
  const count = activeSetlist.songIds.length;
  document.getElementById('setlist-nav-info').textContent = `Song ${activeSetlistSongIndex + 1} of ${count}`;
}

function navigateSetlist(direction) {
  if (!activeSetlist) return;
  
  const newIndex = activeSetlistSongIndex + direction;
  if (newIndex >= 0 && newIndex < activeSetlist.songIds.length) {
    activeSetlistSongIndex = newIndex;
    openSongReader(activeSetlist.songIds[newIndex]);
    // updateSetlistNavInfo is called inside switchView via openSongReader, no need to duplicate
  } else {
    showToast(direction > 0 ? 'Last song in setlist' : 'First song in setlist', 'info');
  }
}

// --- Touch Swipe Navigation (reader view) ---
function setupSwipeNavigation() {
  const container = document.getElementById('chord-sheet-container');
  if (!container) return;

  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;

  container.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchStartTime = Date.now();
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    if (!activeSetlist) return; // Only swipe-navigate when in a setlist

    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const dt = Date.now() - touchStartTime;

    const isHorizontal = Math.abs(dx) > Math.abs(dy) * 1.5; // must be more horizontal than vertical
    const isLongEnough = Math.abs(dx) > 50;                  // at least 50px
    const isFastEnough = dt < 500;                           // within 500ms

    if (isHorizontal && isLongEnough && isFastEnough) {
      if (dx < 0) {
        // Swipe left → next song
        showSwipeHint('next');
        navigateSetlist(1);
      } else {
        // Swipe right → previous song
        showSwipeHint('prev');
        navigateSetlist(-1);
      }
    }
  }, { passive: true });
}

function showSwipeHint(direction) {
  const existing = document.getElementById('swipe-hint');
  if (existing) existing.remove();

  const hint = document.createElement('div');
  hint.id = 'swipe-hint';
  hint.innerHTML = direction === 'next'
    ? '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>'
    : '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"></polyline></svg>';

  Object.assign(hint.style, {
    position: 'fixed',
    top: '50%',
    [direction === 'next' ? 'right' : 'left']: '24px',
    transform: 'translateY(-50%)',
    background: 'rgba(13,15,20,0.85)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(0,230,210,0.3)',
    color: 'var(--accent-cyan)',
    borderRadius: '50%',
    width: '52px',
    height: '52px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: '200',
    opacity: '0',
    transition: 'opacity 0.15s ease',
    pointerEvents: 'none',
  });

  document.body.appendChild(hint);
  requestAnimationFrame(() => { hint.style.opacity = '1'; });
  setTimeout(() => {
    hint.style.opacity = '0';
    setTimeout(() => hint.remove(), 200);
  }, 500);
}


// --- Auto Scroll System ---
function toggleAutoScroll() {
  const btn = document.getElementById('autoscroll-toggle-btn');
  const icon = document.getElementById('autoscroll-icon');
  
  if (isAutoscrolling) {
    stopAutoScroll();
  } else {
    isAutoscrolling = true;
    btn.style.background = 'linear-gradient(135deg, hsl(355, 85%, 60%), hsl(270, 95%, 65%))';
    icon.innerHTML = `<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>`;
    showToast("Auto-scroll started", "info");
    requestAnimationFrame(scrollLoop);
  }
}

function stopAutoScroll() {
  isAutoscrolling = false;
  const btn = document.getElementById('autoscroll-toggle-btn');
  const icon = document.getElementById('autoscroll-icon');
  if (btn && icon) {
    btn.style.background = '';
    icon.innerHTML = `<polygon points="5 3 19 12 5 21 5 3"></polygon>`;
  }
}

function scrollLoop() {
  if (!isAutoscrolling) return;
  const container = document.getElementById('chord-sheet-container');
  if (container) {
    const speedVal = parseFloat(document.getElementById('autoscroll-speed').value) || 20;
    container.scrollTop += (speedVal * 0.012);
    
    if (Math.ceil(container.scrollTop + container.clientHeight) >= container.scrollHeight - 2) {
      stopAutoScroll();
      showToast("Reached bottom of chord sheet", "info");
      return;
    }
  }
  requestAnimationFrame(scrollLoop);
}

function updateScrollSpeed() {
}

function handleManualScroll() {
}

// --- Dynamic Font Zoom System ---
function loadFontSizes() {
  const storedSize = localStorage.getItem('sbpro_fontSize');
  const storedChordSize = localStorage.getItem('sbpro_chordFontSize');
  if (storedSize) readerFontSize = parseInt(storedSize);
  if (storedChordSize) chordFontSize = parseInt(storedChordSize);
  applyFontSizes();
}

function adjustFontSize(amount) {
  readerFontSize += amount;
  chordFontSize += (amount * 0.85); 
  
  if (readerFontSize < 10) readerFontSize = 10;
  if (readerFontSize > 36) readerFontSize = 36;
  if (chordFontSize < 9) chordFontSize = 9;
  if (chordFontSize > 30) chordFontSize = 30;
  
  localStorage.setItem('sbpro_fontSize', readerFontSize);
  localStorage.setItem('sbpro_chordFontSize', chordFontSize);
  applyFontSizes();
}

function applyFontSizes() {
  const root = document.documentElement;
  root.style.setProperty('--reader-font-size', `${readerFontSize}px`);
  root.style.setProperty('--chord-font-size', `${chordFontSize}px`);
}

// --- Column Choice Controls ---
let currentColumns = parseInt(localStorage.getItem('sbpro_columns') || '0', 10);

function setColumns(cols) {
  currentColumns = cols;
  localStorage.setItem('sbpro_columns', cols);
  applyColumns();
  const label = cols === 0 ? 'Auto' : `${cols} Column${cols > 1 ? 's' : ''}`;
  showToast(`Layout set to ${label}`, 'info');
}

function applyColumns() {
  const container = document.getElementById('chord-sheet-content');
  if (!container) return;

  container.classList.remove('cols-1', 'cols-2', 'cols-3');
  if (currentColumns > 0) {
    container.classList.add(`cols-${currentColumns}`);
  }

  // Update button active states
  [0, 1, 2, 3].forEach(n => {
    const btn = document.getElementById(`col-btn-${n}`);
    if (btn) {
      btn.classList.toggle('active', n === currentColumns);
    }
  });
}

// --- Precise Web Audio Metronome ---
function playMetronomeClick(time) {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  osc.frequency.setValueAtTime(880, time);
  gain.gain.setValueAtTime(0.5, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
  
  osc.start(time);
  osc.stop(time + 0.06);
}

function flashMetronomeUI() {
  const indicator = document.getElementById('metronome-indicator');
  if (indicator) {
    indicator.classList.add('flash');
    setTimeout(() => indicator.classList.remove('flash'), 100);
  }
}

function startMetronomeLoop() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  
  nextNoteTime = audioCtx.currentTime;
  
  metronomeTimerId = setInterval(() => {
    const now = audioCtx.currentTime;
    while (nextNoteTime < now + 0.1) {
      playMetronomeClick(nextNoteTime);
      
      const delayMs = Math.max(0, (nextNoteTime - now) * 1000);
      setTimeout(flashMetronomeUI, delayMs);
      
      nextNoteTime += 60.0 / currentBPM;
    }
  }, 25);
}

function toggleMetronome() {
  const btn = document.getElementById('metronome-toggle-btn');
  const icon = document.getElementById('metronome-icon');
  
  if (isMetronomePlaying) {
    stopMetronome();
  } else {
    isMetronomePlaying = true;
    btn.style.background = 'linear-gradient(135deg, hsl(355, 85%, 60%), hsl(38, 100%, 55%))';
    icon.innerHTML = `<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>`;
    showToast("Metronome active", "info");
    startMetronomeLoop();
  }
}

// --- Dynamic metronome stops ---
function stopMetronome() {
  isMetronomePlaying = false;
  const btn = document.getElementById('metronome-toggle-btn');
  const icon = document.getElementById('metronome-icon');
  if (btn && icon) {
    btn.style.background = '';
    icon.innerHTML = `<polygon points="5 3 19 12 5 21 5 3"></polygon>`;
  }
  if (metronomeTimerId) {
    clearInterval(metronomeTimerId);
    metronomeTimerId = null;
  }
}

function changeBPM(amount) {
  currentBPM += amount;
  if (currentBPM < 30) currentBPM = 30;
  if (currentBPM > 280) currentBPM = 280;
  
  document.getElementById('metronome-bpm-val').textContent = currentBPM;
  
  if (isMetronomePlaying) {
    stopMetronome();
    toggleMetronome();
  }
}

function tapMetronome() {
  const now = Date.now();
  if (lastTapTime > 0) {
    const diff = now - lastTapTime;
    if (diff < 2000) {
      tapTimes.push(diff);
      if (tapTimes.length > 4) tapTimes.shift();
      
      const averageDiff = tapTimes.reduce((a, b) => a + b) / tapTimes.length;
      currentBPM = Math.round(60000 / averageDiff);
      
      if (currentBPM < 30) currentBPM = 30;
      if (currentBPM > 280) currentBPM = 280;
      
      document.getElementById('metronome-bpm-val').textContent = currentBPM;
      
      if (isMetronomePlaying) {
        stopMetronome();
        toggleMetronome();
      }
    } else {
      tapTimes = [];
    }
  }
  lastTapTime = now;
  flashMetronomeUI();
}

// --- File Import System (.cho, .txt, .sbp, .sbpbackup) ---
function openImportModal() {
  openModal('modal-import-songs');
}

function triggerFileInput() {
  document.getElementById('import-file-input').click();
}

async function handleFileImport(event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;

  // Check if user wants to replace the entire library
  const replaceMode = document.getElementById('import-replace-toggle')?.checked || false;

  let allImportedSongs = [];
  let allImportedSetlists = [];

  for (const file of files) {
    try {
      const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

      if (extension === '.sbp' || extension === '.sbpbackup' || extension === '.zip') {
        const imported = await parseSbpBackup(file);
        if (imported?.songs?.length)    allImportedSongs.push(...imported.songs);
        if (imported?.setlists?.length) allImportedSetlists.push(...imported.setlists);

      } else if (extension === '.json') {
        const text = await readFileAsText(file);
        const backupData = JSON.parse(text);
        
        // 1. Check if it's a full DB backup containing .songs and .setlists
        if (Array.isArray(backupData.songs) && Array.isArray(backupData.setlists)) {
          allImportedSongs.push(...backupData.songs);
          allImportedSetlists.push(...backupData.setlists);
        } 
        // 2. Check if it's a single setlist JSON with embedded song objects: { name, songs: [...] }
        else if (typeof backupData === 'object' && backupData !== null && (backupData.name || backupData.title) && Array.isArray(backupData.songs)) {
          const setlistName = backupData.name || backupData.title;
          const setlistSongs = [];
          
          backupData.songs.forEach(s => {
            const songId = s.id || ('song-' + Date.now() + Math.floor(Math.random() * 10000));
            const songObj = {
              id: String(songId),
              title: s.title || "Untitled Imported Song",
              artist: s.artist || "",
              key: s.key || "C",
              tempo: parseInt(s.tempo) || 100,
              tags: s.tags || ["Imported Setlist"],
              content: s.content || ""
            };
            setlistSongs.push(songObj);
            allImportedSongs.push(songObj);
          });
          
          allImportedSetlists.push({
            id: 'setlist-' + Date.now() + Math.floor(Math.random() * 1000),
            name: setlistName,
            songIds: setlistSongs.map(s => s.id)
          });
        }
        // 3. Check if it's a single setlist JSON with songIds: { name, songIds: [...] }
        else if (typeof backupData === 'object' && backupData !== null && (backupData.name || backupData.title) && Array.isArray(backupData.songIds)) {
          allImportedSetlists.push({
            id: 'setlist-' + Date.now() + Math.floor(Math.random() * 1000),
            name: backupData.name || backupData.title,
            songIds: backupData.songIds.map(String)
          });
        }
        // 4. Check if it's a single setlist JSON referencing songTitles: { name, songTitles: [...] }
        else if (typeof backupData === 'object' && backupData !== null && (backupData.name || backupData.title) && Array.isArray(backupData.songTitles)) {
          const songIds = [];
          backupData.songTitles.forEach(title => {
            const found = songs.find(s => s.title.toLowerCase() === title.toLowerCase());
            if (found) {
              songIds.push(found.id);
            }
          });
          allImportedSetlists.push({
            id: 'setlist-' + Date.now() + Math.floor(Math.random() * 1000),
            name: backupData.name || backupData.title,
            songIds: songIds
          });
        }
        // 5. Fallback: if it's just an array of songs
        else if (Array.isArray(backupData)) {
          allImportedSongs.push(...backupData);
        }
        // 6. Fallback: if it's a single song object
        else if (typeof backupData === 'object' && backupData !== null) {
          allImportedSongs.push(backupData);
        }

      } else {
        const text = await readFileAsText(file);
        let title = file.name.substring(0, file.name.lastIndexOf('.'));
        let artist = '', key = 'C';
        const titleMatch  = text.match(/\{title:\s*([^\}]+)\}/i)  || text.match(/\{t:\s*([^\}]+)\}/i);
        const artistMatch = text.match(/\{artist:\s*([^\}]+)\}/i) || text.match(/\{a:\s*([^\}]+)\}/i);
        const keyMatch    = text.match(/\{key:\s*([^\}]+)\}/i)    || text.match(/\{k:\s*([^\}]+)\}/i);
        if (titleMatch)  title  = titleMatch[1].trim();
        if (artistMatch) artist = artistMatch[1].trim();
        if (keyMatch)    key    = keyMatch[1].trim();
        allImportedSongs.push({
          id: 'song-' + Date.now() + Math.floor(Math.random() * 1000),
          title, artist, key, tempo: 100, tags: ['Imported'], content: text
        });
      }
    } catch (err) {
      console.error(`Error importing file ${file.name}:`, err);
      showToast(`Failed to parse ${file.name}`, 'error');
    }
  }

  if (allImportedSongs.length === 0 && allImportedSetlists.length === 0) {
    showToast('No song data found in the file(s)', 'info');
    return;
  }

  try {
    showToast('Saving to server database...', 'info');
    await api.bulkImport({ songs: allImportedSongs, setlists: allImportedSetlists, replace: replaceMode });
    // Reload from server to get the real persisted state
    const [songsData, setlistsData] = await Promise.all([api.getSongs(), api.getSetlists()]);
    songs = songsData;
    setlists = setlistsData;
    renderLibrary();
    renderSetlistsSidebar();
    closeModal('modal-import-songs');
    showToast(`Imported ${allImportedSongs.length} songs & ${allImportedSetlists.length} setlists to server`, 'success');
  } catch (err) {
    console.error('Bulk import to server failed:', err);
    showToast('Failed to save to server — check connection', 'error');
  }
}

function isFileBinary(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const arr = new Uint8Array(e.target.result);
      let isBinary = false;
      for (let i = 0; i < Math.min(arr.length, 50); i++) {
        if (arr[i] === 0 || (arr[i] < 32 && arr[i] !== 9 && arr[i] !== 10 && arr[i] !== 13)) {
          isBinary = true;
          break;
        }
      }
      resolve(isBinary);
    };
    reader.readAsArrayBuffer(file.slice(0, 100));
  });
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

async function parseSbpBackup(file) {
  // .sbp files are ZIP archives — unzip first, then read the JSON inside.
  // The JSON file inside starts with "1.0" on the first line — strip that before parsing.
  if (typeof JSZip === 'undefined') {
    throw new Error('JSZip is not loaded. Cannot parse .sbp ZIP archive.');
  }

  const zip = await JSZip.loadAsync(file);
  let jsonText = null;

  // Find the data file inside the ZIP
  for (const name of Object.keys(zip.files)) {
    if (!zip.files[name].dir) {
      const text = await zip.files[name].async('string');
      const trimmed = text.trim();
      // The file starts with "1.0" — strip it, then the rest is JSON
      if (trimmed.startsWith('1.0')) {
        jsonText = trimmed.replace(/^1\.0\s*/, '');
        break;
      }
      // Fallback: file might be straight JSON
      if (trimmed.startsWith('{') && (trimmed.includes('"songs"') || trimmed.includes('"sets"'))) {
        jsonText = trimmed;
        break;
      }
    }
  }

  if (!jsonText) {
    throw new Error('No song data found inside the .sbp ZIP archive.');
  }

  const db = JSON.parse(jsonText);
  const importedSongs = [];
  const importedSetlists = [];
  const idMap = {}; // maps original SongBook Pro Id → our new song id

  // --- Import songs ---
  const KEYS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

  if (db.songs && Array.isArray(db.songs)) {
    for (const s of db.songs) {
      if (s.Deleted) continue;

      // Key is stored as an integer index (0–11)
      let keyVal = 'C';
      if (typeof s.key === 'number' && s.key >= 0 && s.key < 12) {
        keyVal = KEYS[s.key];
      } else if (typeof s.key === 'string' && s.key) {
        keyVal = s.key;
      }

      const newId = 'song-' + Date.now() + '-' + Math.floor(Math.random() * 100000);

      // Track the original Id so setlists can reference it
      if (s.Id !== undefined) idMap[s.Id] = newId;

      importedSongs.push({
        id: newId,
        title: s.name || s.title || 'Untitled Song',
        artist: s.author || s.artist || '',
        key: keyVal,
        tempo: s.TempoInt || s.Tempo || s.tempo || 100,
        tags: ['Imported'],
        content: s.content || s.lyrics || ''
      });
    }
  }

  // --- Import setlists (called "sets" in the sbp format) ---
  if (db.sets && Array.isArray(db.sets)) {
    for (const setItem of db.sets) {
      const details = setItem.details || setItem;
      const setName = details.name || 'Imported Setlist';
      const songIds = [];

      const contents = setItem.contents || [];
      for (const c of contents) {
        // Each content item has SongId pointing to the original song Id
        const originalId = c.SongId !== undefined ? c.SongId : (c.songId !== undefined ? c.songId : null);
        if (originalId !== null && idMap[originalId]) {
          songIds.push(idMap[originalId]);
        }
      }

      importedSetlists.push({
        id: 'setlist-' + Date.now() + '-' + Math.floor(Math.random() * 100000),
        name: setName,
        songIds: songIds
      });
    }
  }

  return { songs: importedSongs, setlists: importedSetlists };
}

async function importSqliteBackup(arrayBuffer) {
  return new Promise(async (resolve, reject) => {
    try {
      if (typeof initSqlJs === 'undefined') {
        throw new Error("SQL.js library is not loaded in window scope");
      }
      
      const SQL = await initSqlJs({
        locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
      });
      
      const u8arr = new Uint8Array(arrayBuffer);
      const sqlDB = new SQL.Database(u8arr);
      
      const tablesResult = sqlDB.exec("SELECT name FROM sqlite_master WHERE type='table'");
      if (tablesResult.length === 0) {
        throw new Error("No tables found in SQLite database");
      }
      
      const tableNames = tablesResult[0].values.map(v => v[0].toLowerCase());
      console.log("Database tables found:", tableNames);
      
      let songTable = tableNames.find(t => t === 'songs' || t === 'song' || t.includes('song'));
      if (!songTable) {
        throw new Error("Could not find table containing song listings");
      }
      
      const pragmaResult = sqlDB.exec(`PRAGMA table_info(${songTable})`);
      const columns = pragmaResult[0].values.map(row => row[1].toLowerCase());
      
      const titleCol = columns.find(c => c === 'title' || c === 'name') || columns[0];
      const artistCol = columns.find(c => c === 'artist' || c === 'author' || c === 'composer');
      const keyCol = columns.find(c => c === 'key' || c === 'songkey' || c === 'pitch');
      const contentCol = columns.find(c => c === 'content' || c === 'lyrics' || c === 'chordpro' || c === 'body');
      const tempoCol = columns.find(c => c === 'tempo' || c === 'bpm' || c === 'speed');
      const idCol = columns.find(c => c === 'id' || c === 'songid' || c === 'uuid') || columns[0];
      
      const songsQuery = sqlDB.exec(`SELECT * FROM ${songTable}`);
      const importedSongs = [];
      
      if (songsQuery.length > 0 && songsQuery[0].values.length > 0) {
        const rows = songsQuery[0].values;
        const selectColumns = songsQuery[0].columns.map(c => c.toLowerCase());
        
        rows.forEach(row => {
          const getVal = (colName) => {
            if (!colName) return null;
            const idx = selectColumns.indexOf(colName.toLowerCase());
            return idx !== -1 ? row[idx] : null;
          };
          
          const songId = getVal(idCol) || ("song-" + Date.now() + Math.random());
          const title = getVal(titleCol) || "Untitled Imported Song";
          const artist = getVal(artistCol) || "";
          const key = getVal(keyCol) || "C";
          const content = getVal(contentCol) || "";
          const tempo = parseInt(getVal(tempoCol)) || 120;
          
          importedSongs.push({
            id: String(songId),
            title: String(title),
            artist: String(artist),
            key: String(key),
            tempo: tempo,
            tags: ["SQLite Import"],
            content: String(content)
          });
        });
      }
      
      let setlistTable = tableNames.find(t => t === 'setlists' || t === 'sets' || t === 'setlist' || t.includes('set'));
      const importedSetlists = [];
      if (setlistTable) {
        try {
          const setsQuery = sqlDB.exec(`SELECT * FROM ${setlistTable}`);
          if (setsQuery.length > 0 && setsQuery[0].values.length > 0) {
            const setRows = setsQuery[0].values;
            const setCols = setsQuery[0].columns.map(c => c.toLowerCase());
            
            const setidCol = setCols.find(c => c === 'id' || c === 'setid' || c === 'uuid') || setCols[0];
            const setNameCol = setCols.find(c => c === 'name' || c === 'title' || c === 'setname') || setCols[1];
            
            setRows.forEach(setRow => {
              const getSetVal = (colName) => {
                if (!colName) return null;
                const idx = setCols.indexOf(colName.toLowerCase());
                return idx !== -1 ? setRow[idx] : null;
              };
              
              const setId = getSetVal(setidCol);
              const setName = getSetVal(setNameCol) || "Imported Setlist";
              
              importedSetlists.push({
                id: String(setId),
                name: String(setName),
                songIds: []
              });
            });
            
            let mappingTable = tableNames.find(t => t.includes('setsong') || t.includes('setlist_song') || t.includes('set_song') || t.includes('playlist'));
            if (mappingTable) {
              const mapQuery = sqlDB.exec(`SELECT * FROM ${mappingTable}`);
              if (mapQuery.length > 0 && mapQuery[0].values.length > 0) {
                const mapRows = mapQuery[0].values;
                const mapCols = mapQuery[0].columns.map(c => c.toLowerCase());
                
                const mapSetIdCol = mapCols.find(c => c.includes('set') || c.includes('playlist')) || mapCols[0];
                const mapSongIdCol = mapCols.find(c => c.includes('song')) || mapCols[1];
                
                mapRows.forEach(mapRow => {
                  const sId = String(mapRow[mapCols.indexOf(mapSetIdCol)]);
                  const songId = String(mapRow[mapCols.indexOf(mapSongIdCol)]);
                  
                  const targetSet = importedSetlists.find(sl => sl.id === sId);
                  if (targetSet) {
                    targetSet.songIds.push(songId);
                  }
                });
              }
            }
          }
        } catch (e) {
          console.error("Could not parse setlist maps:", e);
        }
      }
      
      resolve({ songs: importedSongs, setlists: importedSetlists });
    } catch (err) {
      reject(err);
    }
  });
}

async function exportSbpFile(filename, dbData) {
  if (typeof JSZip === 'undefined') {
    throw new Error('JSZip is not loaded. Cannot generate .sbp archive.');
  }
  const zip = new JSZip();
  const fileContent = "1.0\n" + JSON.stringify(dbData);
  zip.file("data", fileContent);
  const blob = await zip.generateAsync({ type: "blob" });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function exportDatabaseBackup() {
  showToast('Preparing backup...', 'info');
  try {
    const token = encodeURIComponent(getAuthToken());
    const r = await fetch(getApiUrl(`/api/export/backup?token=${token}`));
    if (!r.ok) throw new Error('Failed to fetch backup');
    const data = await r.json();
    
    // Transform songs and setlists to SongBook Pro (.sbp) format
    const KEYS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    const idMap = {};
    const exportedSongs = [];
    
    data.songs.forEach((s, idx) => {
      const numericId = idx + 1;
      idMap[s.id] = numericId;
      const keyIndex = KEYS.indexOf(s.key);
      exportedSongs.push({
        Id: numericId,
        name: s.title,
        author: s.artist || '',
        key: keyIndex !== -1 ? keyIndex : s.key,
        TempoInt: s.tempo || 120,
        content: s.content
      });
    });
    
    const exportedSets = data.setlists.map(setlist => {
      const contents = setlist.songIds.map(sid => {
        if (idMap[sid]) {
          return { SongId: idMap[sid] };
        }
        return null;
      }).filter(Boolean);
      
      return {
        details: {
          name: setlist.name
        },
        contents: contents
      };
    });
    
    const dbData = {
      songs: exportedSongs,
      sets: exportedSets
    };
    
    const filename = `songbookpro_backup_${Date.now()}.sbp`;
    await exportSbpFile(filename, dbData);
    showToast('Backup successfully exported as .sbp!', 'success');
  } catch (err) {
    console.error(err);
    showToast('Failed to export backup', 'error');
  }
}

async function exportCurrentSong() {
  if (!activeSong) {
    showToast('No active song to export', 'error');
    return;
  }
  
  const KEYS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const keyIndex = KEYS.indexOf(activeSong.key);
  
  const dbData = {
    songs: [
      {
        Id: 1,
        name: activeSong.title,
        author: activeSong.artist || '',
        key: keyIndex !== -1 ? keyIndex : activeSong.key,
        TempoInt: activeSong.tempo || 100,
        content: activeSong.content
      }
    ]
  };
  
  const filename = `${activeSong.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.sbp`;
  try {
    await exportSbpFile(filename, dbData);
    showToast(`Exported "${activeSong.title}" as .sbp file`, 'success');
  } catch (err) {
    console.error(err);
    showToast('Failed to generate .sbp file', 'error');
  }
}

async function exportCurrentSetlist() {
  if (!activeSetlist) {
    showToast('No active setlist to export', 'error');
    return;
  }
  
  const KEYS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const setlistSongs = activeSetlist.songIds.map(id => songs.find(s => s.id === id)).filter(Boolean);
  
  const exportedSongs = [];
  const contents = [];
  
  setlistSongs.forEach((s, idx) => {
    const numericId = idx + 1;
    const keyIndex = KEYS.indexOf(s.key);
    exportedSongs.push({
      Id: numericId,
      name: s.title,
      author: s.artist || '',
      key: keyIndex !== -1 ? keyIndex : s.key,
      TempoInt: s.tempo || 100,
      content: s.content
    });
    contents.push({
      SongId: numericId
    });
  });
  
  const dbData = {
    songs: exportedSongs,
    sets: [
      {
        details: {
          name: activeSetlist.name
        },
        contents: contents
      }
    ]
  };
  
  const filename = `setlist_${activeSetlist.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.sbp`;
  try {
    await exportSbpFile(filename, dbData);
    showToast(`Exported setlist "${activeSetlist.name}" as .sbp file`, 'success');
  } catch (err) {
    console.error(err);
    showToast('Failed to generate .sbp file', 'error');
  }
}

// --- Editor Functions ---
let editingSongId = null;

function openNewSongEditor() {
  editingSongId = null;
  
  document.getElementById('editor-title').value = '';
  document.getElementById('editor-artist').value = '';
  document.getElementById('editor-key').value = '';
  document.getElementById('editor-textarea').value = '';
  
  document.getElementById('editor-delete-btn').style.display = 'none';
  
  updateEditorPreview();
  switchView('editor');
}

function openSongEditor(songId) {
  const song = songs.find(s => s.id === songId);
  if (!song) return;
  
  editingSongId = song.id;
  
  document.getElementById('editor-title').value = song.title;
  document.getElementById('editor-artist').value = song.artist || '';
  document.getElementById('editor-key').value = song.key || '';
  document.getElementById('editor-textarea').value = song.content;
  
  const delBtn = document.getElementById('editor-delete-btn');
  delBtn.style.display = 'block';
  delBtn.onclick = () => deleteSong(song.id);
  
  updateEditorPreview();
  switchView('editor');
}

function updateEditorPreview() {
  const content = document.getElementById('editor-textarea').value;
  const key = document.getElementById('editor-key').value || 'C';
  currentSongKey = key;
  
  const preview = document.getElementById('editor-preview-content');
  preview.innerHTML = parseChordPro(content, 0);
}

function insertEditorTag(tagText) {
  const textarea = document.getElementById('editor-textarea');
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const currentText = textarea.value;
  
  textarea.value = currentText.substring(0, start) + tagText + currentText.substring(end);
  
  textarea.focus();
  if (tagText === '[]') {
    textarea.selectionStart = textarea.selectionEnd = start + 1;
  } else {
    textarea.selectionStart = textarea.selectionEnd = start + tagText.length;
  }
  
  updateEditorPreview();
}

async function saveSongFromEditor() {
  const title  = document.getElementById('editor-title').value.trim();
  const artist = document.getElementById('editor-artist').value.trim();
  const key    = document.getElementById('editor-key').value.trim() || 'C';
  let content  = document.getElementById('editor-textarea').value;

  if (!title) { showToast('Title is required', 'error'); return; }

  if (!content.includes('{title:') && !content.includes('{t:'))   content = `{title: ${title}}\n` + content;
  if (artist && !content.includes('{artist:') && !content.includes('{a:')) content = `{artist: ${artist}}\n` + content;
  if (key    && !content.includes('{key:')   && !content.includes('{k:'))  content = `{key: ${key}}\n` + content;

  try {
    if (editingSongId) {
      const songIndex = songs.findIndex(s => s.id === editingSongId);
      if (songIndex !== -1) {
        songs[songIndex] = { ...songs[songIndex], title, artist, key, content };
        await api.saveSong(songs[songIndex]);
      }
      showToast(`Updated "${title}"`, 'success');
    } else {
      const newSong = { id: 'song-' + Date.now(), title, artist, key, tempo: 100, tags: ['My Songs'], content };
      songs.push(newSong);
      await api.saveSong(newSong);
      showToast(`Added "${title}" to Library`, 'success');
    }
    renderLibrary();
    switchView('library');
  } catch (err) {
    showToast('Failed to save song to server', 'error');
  }
}

async function deleteSong(songId) {
  const song = songs.find(s => s.id === songId);
  if (!song) return;
  if (!confirm(`Delete "${song.title}"? This cannot be undone.`)) return;
  try {
    await api.deleteSong(songId);
    songs = songs.filter(s => s.id !== songId);
    // Remove from any setlists and persist
    for (const sl of setlists) {
      const before = sl.songIds.length;
      sl.songIds = sl.songIds.filter(id => id !== songId);
      if (sl.songIds.length !== before) await api.saveSetlist(sl);
    }
    showToast(`Deleted "${song.title}"`, 'info');
    renderLibrary();
    renderSetlistsSidebar();
    switchView('library');
  } catch (err) {
    showToast('Failed to delete song from server', 'error');
  }
}

// --- Setlists Administration Modals ---
function openCreateSetlistModal() {
  document.getElementById('new-setlist-name').value = '';
  openModal('modal-create-setlist');
}

async function createNewSetlist() {
  const name = document.getElementById('new-setlist-name').value.trim();
  if (!name) { showToast('Name is required', 'error'); return; }
  const newSetlist = { id: 'setlist-' + Date.now(), name, songIds: [] };
  try {
    await api.saveSetlist(newSetlist);
    setlists.push(newSetlist);
    renderSetlistsSidebar();
    closeModal('modal-create-setlist');
    showToast(`Created setlist "${name}"`, 'success');
    if (currentView === 'setlists-list') openSetlistsMobileView();
    else openSetlistDetail(newSetlist.id);
  } catch (err) {
    showToast('Failed to create setlist on server', 'error');
  }
}

async function deleteCurrentSetlist() {
  if (!activeSetlist) return;
  if (!confirm(`Delete setlist "${activeSetlist.name}"?`)) return;
  try {
    await api.deleteSetlist(activeSetlist.id);
    setlists = setlists.filter(s => s.id !== activeSetlist.id);
    renderSetlistsSidebar();
    activeSetlist = null;
    if (currentView === 'setlist' && window.innerWidth <= 900) openSetlistsMobileView();
    else switchView('library');
    showToast('Setlist deleted', 'info');
  } catch (err) {
    showToast('Failed to delete setlist from server', 'error');
  }
}

let selectedSongIdsForSetlist = [];

function openAddSongToSetlistModal() {
  selectedSongIdsForSetlist = [];
  const listContainer = document.getElementById('song-selector-list');
  listContainer.innerHTML = '';
  
  const availableSongs = songs.filter(song => !activeSetlist.songIds.includes(song.id));
  
  if (availableSongs.length === 0) {
    listContainer.innerHTML = `<p style="color: var(--text-muted); text-align: center;">All songs in your library are already in this setlist.</p>`;
  } else {
    availableSongs.forEach(song => {
      const item = document.createElement('div');
      item.className = 'song-select-item';
      item.id = `song-select-${song.id}`;
      item.onclick = () => toggleSelectSongForSetlist(song.id);
      item.innerHTML = `
        <div>
          <strong style="display:block;">${escapeHTML(song.title)}</strong>
          <span style="font-size:11px; color:var(--text-secondary);">${escapeHTML(song.artist || 'Unknown')}</span>
        </div>
        <span class="song-card-key">${song.key}</span>
      `;
      listContainer.appendChild(item);
    });
  }
  
  openModal('modal-add-song-to-setlist');
}

function toggleSelectSongForSetlist(songId) {
  const index = selectedSongIdsForSetlist.indexOf(songId);
  const el = document.getElementById(`song-select-${songId}`);
  
  if (index === -1) {
    selectedSongIdsForSetlist.push(songId);
    el.classList.add('selected');
  } else {
    selectedSongIdsForSetlist.splice(index, 1);
    el.classList.remove('selected');
  }
}

async function addSelectedSongToSetlist() {
  if (selectedSongIdsForSetlist.length === 0) { closeModal('modal-add-song-to-setlist'); return; }
  try {
    activeSetlist.songIds.push(...selectedSongIdsForSetlist);
    await api.saveSetlist(activeSetlist);
    renderSetlistSongs();
    renderSetlistsSidebar();
    closeModal('modal-add-song-to-setlist');
    showToast(`Added ${selectedSongIdsForSetlist.length} song(s) to setlist`, 'success');
  } catch (err) {
    showToast('Failed to update setlist on server', 'error');
  }
}

async function removeSongFromSetlist(index) {
  if (!activeSetlist) return;
  try {
    activeSetlist.songIds.splice(index, 1);
    await api.saveSetlist(activeSetlist);
    renderSetlistSongs();
    renderSetlistsSidebar();
    showToast('Song removed from setlist', 'info');
  } catch (err) {
    showToast('Failed to update setlist on server', 'error');
  }
}

// --- Helper Functions & Modals UI ---
function openModal(modalId) {
  document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

function showToast(message, type = 'success') {
  // Toast notifications disabled per user request
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// --- Admin Dashboard (User Management) ---
async function loadAdminAccounts() {
  const container = document.getElementById('admin-accounts-list');
  if (!container) return;
  
  container.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--text-muted);">Loading accounts list...</td></tr>`;
  
  try {
    const r = await fetch(getApiUrl('/api/admin/users'), { headers: authHeaders() });
    if (!r.ok) throw new Error('Failed to fetch users');
    const usersList = await r.json();
    
    if (usersList.length === 0) {
      container.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--text-muted);">No accounts found.</td></tr>`;
      return;
    }
    
    container.innerHTML = usersList.map(u => {
      const dateStr = new Date(u.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
      const isSelf = currentUser && currentUser.username === u.username;
      
      const deleteBtn = isSelf 
        ? `<span style="font-size: 12px; color: var(--text-muted); font-style: italic;">Active Session</span>`
        : `<button class="secondary-btn" onclick="deleteUserAccount('${u.id}', '${u.username}')" style="padding: 6px 12px; font-size: 12px; border-color: rgba(239, 68, 68, 0.2); color: hsl(355, 85%, 60%); border-radius: 8px;">Delete</button>`;
        
      return `
        <tr style="border-bottom: 1px solid var(--border-light); hover: background-color: rgba(255,255,255,0.01);">
          <td style="padding: 16px 24px; font-weight: 500; color: var(--text-primary);">${escapeHTML(u.username)}</td>
          <td style="padding: 16px 24px;">
            <span style="display: inline-block; padding: 2px 8px; font-size: 11px; font-weight: 600; border-radius: 20px; background: ${u.isAdmin ? 'rgba(0, 230, 210, 0.15)' : 'rgba(255, 255, 255, 0.05)'}; color: ${u.isAdmin ? 'var(--accent-cyan)' : 'var(--text-secondary)'};">
              ${u.isAdmin ? 'Admin' : 'User'}
            </span>
          </td>
          <td style="padding: 16px 24px; color: var(--text-secondary);">${dateStr}</td>
          <td style="padding: 16px 24px; text-align: center; font-weight: 600; color: var(--text-primary);">${u.songCount}</td>
          <td style="padding: 16px 24px; text-align: center; font-weight: 600; color: var(--text-primary);">${u.setlistCount}</td>
          <td style="padding: 16px 24px; text-align: right;">${deleteBtn}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: hsl(355, 85%, 60%);">Failed to load accounts. Please try again.</td></tr>`;
  }
}

async function deleteUserAccount(id, username) {
  if (!confirm(`Are you absolutely sure you want to delete user "${username}"?\nThis will permanently delete their account and all songs/setlists in their library.`)) {
    return;
  }
  
  try {
    const r = await fetch(getApiUrl(`/api/admin/users/${id}`), {
      method: 'DELETE',
      headers: authHeaders()
    });
    if (r.ok) {
      showToast(`Deleted user account "${username}"`, 'success');
      loadAdminAccounts();
    } else {
      const data = await r.json();
      showToast(data.error || 'Failed to delete user', 'error');
    }
  } catch (err) {
    showToast('Error connecting to server', 'error');
  }
}

// --- Search Online Functions ---
let lastOnlineSearchQuery = '';
let currentPreviewSongData = null;

function openSearchOnlineModal() {
  closeModal('modal-import-songs');
  openModal('modal-search-online');
  const input = document.getElementById('online-search-query');
  if (input) {
    input.focus();
    if (input.value.trim() && input.value !== lastOnlineSearchQuery) {
      handleOnlineSearch();
    }
  }
}

function toggleOnlineFilterPanel() {
  const panel = document.getElementById('online-filters-panel');
  const btn = document.getElementById('online-filter-toggle-btn');
  if (!panel || !btn) return;

  const isVisible = panel.style.display === 'block';
  panel.style.display = isVisible ? 'none' : 'block';
  btn.classList.toggle('active', !isVisible);
}

async function handleOnlineSearch() {
  const queryInput = document.getElementById('online-search-query');
  const resultsContainer = document.getElementById('online-search-results');
  const siteSelect = document.getElementById('online-site-select');
  const instrumentSelect = document.getElementById('online-instrument-select');

  if (!queryInput || !resultsContainer) return;
  const query = queryInput.value.trim();
  if (!query) {
    showToast('Please enter a song title or artist to search', 'info');
    return;
  }

  lastOnlineSearchQuery = query;
  const site = siteSelect ? siteSelect.value : 'all';
  const instrument = instrumentSelect ? instrumentSelect.value : 'all';

  resultsContainer.innerHTML = `
    <div class="online-empty-state">
      <div class="online-loading-spinner"></div>
      <p>Searching ${site === 'all' ? 'online sources' : site}...</p>
      <p>Filtering results for "${escapeHTML(query)}"</p>
    </div>
  `;

  try {
    const url = getApiUrl(`/api/online/search?q=${encodeURIComponent(query)}&site=${encodeURIComponent(site)}&instrument=${encodeURIComponent(instrument)}`);
    const r = await fetch(url, { headers: authHeaders() });

    if (!r.ok) {
      throw new Error('Search request failed');
    }

    const data = await r.json();
    const results = data.results || [];

    if (results.length === 0) {
      resultsContainer.innerHTML = `
        <div class="online-empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--border-light)" stroke-width="1.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <p>No songs found for "${escapeHTML(query)}"</p>
          <p>Try checking your spelling or selecting "All Websites" / "All Instruments".</p>
        </div>
      `;
      return;
    }

    resultsContainer.innerHTML = results.map(item => {
      const siteClass = item.site === 'UltimateGuitar' ? 'ug' : 'wt';
      const ratingBadge = item.rating ? `
        <span class="online-badge-rating">
          ★ ${item.rating} ${item.votes ? `(${item.votes})` : ''}
        </span>
      ` : '';

      const keyBadge = item.key ? `<span class="online-badge-key">Key: ${escapeHTML(item.key)}</span>` : '';
      const typeBadge = `<span class="online-badge-type">${escapeHTML(item.type || 'Guitar')}</span>`;

      return `
        <div class="online-search-card">
          <div style="flex: 1; min-width: 0;">
            <div class="online-badge-row">
              <span class="online-badge-site ${siteClass}">${escapeHTML(item.site)}</span>
              ${typeBadge}
              ${keyBadge}
              ${ratingBadge}
            </div>
            <h4 style="font-size: 15px; font-weight: 700; color: var(--text-primary); margin: 0 0 4px 0; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(item.title)}</h4>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0;">By ${escapeHTML(item.artist)}</p>
          </div>
          
          <button class="primary-btn" onclick="previewOnlineSong('${encodeURIComponent(item.url)}', '${encodeURIComponent(item.site)}')" style="padding: 9px 16px; font-size: 13px; border-radius: 10px; flex-shrink: 0; white-space: nowrap;">
            Preview & Import
          </button>
        </div>
      `;
    }).join('');

  } catch (err) {
    console.error('Search online error:', err);
    resultsContainer.innerHTML = `
      <div class="online-empty-state">
        <p style="color: hsl(355, 85%, 60%);">Failed to search online websites</p>
        <p>Please check your server connection and try again.</p>
      </div>
    `;
  }
}

async function previewOnlineSong(encodedUrl, encodedSite) {
  const songUrl = decodeURIComponent(encodedUrl);
  const site = decodeURIComponent(encodedSite);

  const previewModal = document.getElementById('modal-preview-online-song');
  const titleEl = document.getElementById('preview-online-title');
  const artistEl = document.getElementById('preview-online-artist');
  const contentEl = document.getElementById('preview-online-content');
  const importBtn = document.getElementById('preview-import-btn');
  const editBtn = document.getElementById('preview-edit-btn');

  if (!previewModal) return;

  titleEl.innerText = 'Loading song content...';
  artistEl.innerText = site;
  contentEl.innerHTML = `
    <div class="online-empty-state" style="padding: 32px 0;">
      <div class="online-loading-spinner"></div>
      <p>Fetching chords from ${escapeHTML(site)}...</p>
    </div>
  `;

  openModal('modal-preview-online-song');

  try {
    const fetchApiUrl = getApiUrl(`/api/online/fetch?url=${encodeURIComponent(songUrl)}&site=${encodeURIComponent(site)}`);
    const r = await fetch(fetchApiUrl, { headers: authHeaders() });

    if (!r.ok) {
      throw new Error('Failed to fetch song details');
    }

    const data = await r.json();
    currentPreviewSongData = data;

    titleEl.innerText = data.title || 'Untitled Song';
    artistEl.innerText = `Artist: ${data.artist || 'Unknown'} | Key: ${data.key || 'N/A'} | Source: ${site}`;

    if (data.content) {
      contentEl.innerHTML = parseChordPro(data.content, 0);
    } else {
      contentEl.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 20px;">No chord content found for this song.</p>`;
    }

    importBtn.onclick = () => importOnlineSong(data, false);
    editBtn.onclick = () => importOnlineSong(data, true);

  } catch (err) {
    console.error('Error fetching online song preview:', err);
    contentEl.innerHTML = `<p style="color: hsl(355, 85%, 60%); text-align: center; padding: 20px;">Failed to load song content from ${escapeHTML(site)}.</p>`;
  }
}

async function importOnlineSong(songData, openInEditor = false) {
  if (!songData || !songData.title) {
    showToast('Cannot import empty song', 'error');
    return;
  }

  const newSong = {
    id: 'song-' + Date.now(),
    title: songData.title,
    artist: songData.artist || '',
    key: songData.key || 'C',
    tempo: 100,
    tags: ['Imported Online'],
    content: songData.content || ''
  };

  try {
    songs.push(newSong);
    await api.saveSong(newSong);
    renderLibrary();

    closeModal('modal-preview-online-song');
    closeModal('modal-search-online');

    showToast(`Successfully imported "${newSong.title}"`, 'success');

    if (openInEditor) {
      openSongEditor(newSong.id);
    } else {
      openSongViewer(newSong.id);
    }
  } catch (err) {
    console.error('Failed to import online song:', err);
    showToast('Failed to save imported song to server', 'error');
  }
}

