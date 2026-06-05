// --- SongBook Pro Web Client Core Logic ---

// --- Default Library Sample Songs (ChordPro Format) ---
const DEFAULT_SONGS = [
  {
    id: "song-1",
    title: "Hotel California",
    artist: "Eagles",
    key: "Bm",
    tempo: 74,
    tags: ["Rock", "Classic", "70s"],
    content: `{title: Hotel California}
{artist: Eagles}
{key: Bm}
{tempo: 74}

{sov}
[Bm] On a dark desert highway, [F#] cool wind in my hair
[A] Warm smell of colitas, [E] rising up through the air
[G] Up ahead in the distance, [D] I saw a shimmering light
[Em] My head grew heavy and my sight grew dim
[F#] I had to stop for the night.
{eov}

{sov}
There she stood in the doorway; [F#] I heard the mission bell
[A] And I was thinking to myself, "This could be [E] heaven or this could be hell"
[G] Then she lit up a candle [D] and she showed me the way
[Em] There were voices down the corridor, [F#] I thought I heard them say...
{eov}

{soc}
[G] Welcome to the Hotel Cali[D]fornia
Such a [F#] lovely place (Such a lovely place), such a [Bm] lovely face
[G] Plenty of room at the Hotel Cali[D]fornia
Any [Em] time of year (Any time of year), you can [F#] find it here.
{eoc}

{sov}
[Bm] Her mind is Tiffany-twisted, [F#] she got the Mercedes bends
[A] She got a lot of pretty, pretty boys [E] she calls friends
[G] How they dance in the courtyard, [D] sweet summer sweat
[Em] Some dance to remember, [F#] some dance to forget.
{eov}`
  },
  {
    id: "song-2",
    title: "Imagine",
    artist: "John Lennon",
    key: "C",
    tempo: 76,
    tags: ["Ballad", "Pop", "Classic"],
    content: `{title: Imagine}
{artist: John Lennon}
{key: C}
{tempo: 76}

{sov}
[C] Imagine there's no [Cmaj7] heaven [F]
[C] It's easy if you [Cmaj7] try [F]
[C] No hell be[Cmaj7]low us [F]
[C] Above us, [Cmaj7] only sky [F]
[F] Imagine [Am] all the peo[Dm7]ple [F]
[G] Living for to[G7]day...
{eov}

{sov}
[C] Imagine there's no [Cmaj7] countries [F]
[C] It's not hard to [Cmaj7] do [F]
[C] Nothing to kill or [Cmaj7] die for [F]
[C] And no re[Cmaj7]ligion, too [F]
[F] Imagine [Am] all the peo[Dm7]ple [F]
[G] Living life in [G7] peace...
{eov}

{soc}
[F] You may [G] say I'm a [C] dreamer [Cmaj7] [E] [E7]
[F] But I'm [G] not the only [C] one [Cmaj7] [E] [E7]
[F] I hope some [G] day you'll [C] join us [Cmaj7] [E] [E7]
[F] And the [G] world will [C] be as one.
{eoc}`
  },
  {
    id: "song-3",
    title: "Wonderwall",
    artist: "Oasis",
    key: "Em",
    tempo: 87,
    tags: ["90s", "Acoustic", "Sing-along"],
    content: `{title: Wonderwall}
{artist: Oasis}
{key: Em}
{tempo: 87}

{sov}
[Em7] Today is gonna be the day that they're [G] gonna throw it back to you [Dsus4] [A7sus4]
[Em7] By now you should've somehow realized [G] what you gotta do [Dsus4] [A7sus4]
[Em7] I don't believe that [G] anybody [Dsus4] feels the way I [A7sus4] do about you [Cadd9] now [Dsus4] [A7sus4]
{eov}

{sov}
[Em7] Backbeat, the word is on the street that the [G] fire in your heart is out [Dsus4] [A7sus4]
[Em7] I'm sure you've heard it all before, but you [G] never really had a doubt [Dsus4] [A7sus4]
[Em7] I don't believe that [G] anybody [Dsus4] feels the way I [A7sus4] do about you [Em7] now [G] [Dsus4] [A7sus4]
{eov}

{sov}
And [Cadd9] all the roads we have to [Dsus4] walk are winding [Em7]
And [Cadd9] all the lights that lead us [Dsus4] there are blinding [Em7]
[Cadd9] There are many things that [Dsus4] I would like to [G] say to you [D/F#]
But I don't know [Em7] how [G] [A7sus4]
{eov}

{soc}
Because [Cadd9] maybe, [Em7] [G]
You're [Em7] gonna be the one that [Cadd9] saves me [Em7] [G]
And [Em7] after [Cadd9] all, [Em7] [G]
You're my [Em7] wonder[Cadd9]wall. [Em7] [G] [A7sus4]
{eoc}`
  },
  {
    id: "song-4",
    title: "Amazing Grace",
    artist: "Traditional",
    key: "G",
    tempo: 80,
    tags: ["Hymn", "Classic"],
    content: `{title: Amazing Grace}
{artist: Traditional}
{key: G}
{tempo: 80}

{sov}
Amazing [G] grace! How [G7] sweet the [C] sound
That [G] saved a wretch like [D] me!
I [G] once was [G7] lost, but [C] now am [G] found;
Was [Em] blind, but [D] now I [G] see.
{eov}

{sov}
'Twas [G] grace that taught my [G7] heart to [C] fear,
And [G] grace my fears re[D]lieved;
How [G] precious [G7] did that [C] grace ap[G]pear
The [Em] hour I [D] first be[G]lieved.
{eov}`
  }
];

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

// --- Database Configuration (IndexedDB) ---
const DB_NAME = 'SongBookProWebDB';
const DB_VERSION = 1;
let db = null;

function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = (e) => {
      console.error("IndexedDB error:", e.target.error);
      reject(e.target.error);
    };

    request.onsuccess = (e) => {
      db = e.target.result;
      console.log("IndexedDB Initialized Successfully.");
      resolve(db);
    };

    request.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains('songs')) {
        database.createObjectStore('songs', { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains('setlists')) {
        database.createObjectStore('setlists', { keyPath: 'id' });
      }
      console.log("Database schema created/upgraded.");
    };
  });
}

function getStoreData(storeName) {
  return new Promise((resolve, reject) => {
    if (!db) return reject("Database not initialized");
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveToStore(storeName, data) {
  return new Promise((resolve, reject) => {
    if (!db) return reject("Database not initialized");
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(data);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function deleteFromStore(storeName, id) {
  return new Promise((resolve, reject) => {
    if (!db) return reject("Database not initialized");
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', async () => {
  checkAuth();
  await loadData();
  switchView('library');
  initializeTheme();
  loadFontSizes();
  registerServiceWorker();
  setupPwaInstall();
  setupDragAndDrop();
});

// --- Service Worker & PWA Caching Registration ---
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('ServiceWorker registered on scope:', reg.scope))
      .catch(err => console.error('ServiceWorker registration failed:', err));
  }
}

// --- PWA Custom Home Installation Setup ---
let deferredPrompt = null;
function setupPwaInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const installBtn = document.getElementById('pwa-install-btn');
    if (installBtn) {
      installBtn.style.display = 'flex';
      installBtn.onclick = () => {
        installBtn.style.display = 'none';
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choice) => {
          if (choice.outcome === 'accepted') {
            console.log('User completed PWA installation');
            showToast('App installed successfully!', 'success');
          }
          deferredPrompt = null;
        });
      };
    }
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

// --- Security Login Gate Logic ---
function checkAuth() {
  const isAuth = localStorage.getItem('sbpro_authenticated') === 'true';
  const overlay = document.getElementById('login-overlay');
  if (isAuth) {
    if (overlay) overlay.classList.add('hidden');
  } else {
    if (overlay) overlay.classList.remove('hidden');
  }
}

function validateLogin() {
  const user = document.getElementById('login-username').value.trim();
  const pass = document.getElementById('login-password').value.trim();
  
  if (user === 'Isaac' && pass === 'IDC-201Two') {
    localStorage.setItem('sbpro_authenticated', 'true');
    checkAuth();
    showToast("Access Granted. Stage Portal Unlocked!", "success");
    // Clear forms
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
  } else {
    showToast("Invalid credentials. Try again.", "error");
  }
}

function handleLogout() {
  localStorage.removeItem('sbpro_authenticated');
  checkAuth();
  showToast("Logged out successfully.", "info");
}

// --- Data Loader & Database Syncer ---
async function loadData() {
  try {
    await initDB();
    
    let dbSongs = await getStoreData('songs');
    let dbSetlists = await getStoreData('setlists');
    
    const localSongs = localStorage.getItem('sbpro_songs');
    const localSetlists = localStorage.getItem('sbpro_setlists');
    
    if (dbSongs.length === 0) {
      if (localSongs) {
        songs = JSON.parse(localSongs);
      } else {
        songs = [...DEFAULT_SONGS];
      }
      for (const song of songs) {
        await saveToStore('songs', song);
      }
    } else {
      songs = dbSongs;
    }

    if (dbSetlists.length === 0) {
      if (localSetlists) {
        setlists = JSON.parse(localSetlists);
      } else {
        setlists = [
          { id: "setlist-1", name: "Weekend Acoustic", songIds: ["song-3", "song-1"] }
        ];
      }
      for (const set of setlists) {
        await saveToStore('setlists', set);
      }
    } else {
      setlists = dbSetlists;
    }
  } catch (err) {
    console.error("IndexedDB load failed. Falling back to LocalStorage:", err);
    const localSongs = localStorage.getItem('sbpro_songs');
    const localSetlists = localStorage.getItem('sbpro_setlists');
    songs = localSongs ? JSON.parse(localSongs) : [...DEFAULT_SONGS];
    setlists = localSetlists ? JSON.parse(localSetlists) : [
      { id: "setlist-1", name: "Weekend Acoustic", songIds: ["song-3", "song-1"] }
    ];
  }

  renderLibrary();
  renderSetlistsSidebar();
}

async function saveSongs() {
  if (db) {
    for (const song of songs) {
      await saveToStore('songs', song);
    }
  } else {
    localStorage.setItem('sbpro_songs', JSON.stringify(songs));
  }
}

async function saveSetlists() {
  if (db) {
    for (const set of setlists) {
      await saveToStore('setlists', set);
    }
  } else {
    localStorage.setItem('sbpro_setlists', JSON.stringify(setlists));
  }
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

  const searchWrapper = document.getElementById('search-wrapper');
  const pageTitle = document.getElementById('page-title');

  if (viewName === 'library') {
    pageTitle.textContent = "Song Library";
    searchWrapper.style.display = "block";
    const sidebarLib = document.getElementById('nav-library-link');
    if (sidebarLib) sidebarLib.classList.add('active');
  } else if (viewName === 'setlist') {
    pageTitle.textContent = activeSetlist ? activeSetlist.name : "Setlist Details";
    searchWrapper.style.display = "none";
    if (activeSetlist) {
      const setlistEl = document.getElementById(`sidebar-setlist-${activeSetlist.id}`);
      if (setlistEl) setlistEl.classList.add('active');
    }
  } else if (viewName === 'setlists-list') {
    pageTitle.textContent = "My Setlists";
    searchWrapper.style.display = "none";
  } else {
    pageTitle.textContent = viewName === 'editor' ? "Song Editor" : "Performance Mode";
    searchWrapper.style.display = "none";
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
    // Ensure the lyric area is at least as wide as the chord pill needs.
    // We pad with trailing spaces so adjacent chords don't crowd each other.
    let lyric = p.lyric;
    // If lyric is empty or shorter than chord, add spacing
    const minWidth = Math.max(p.chord.length + 1, lyric.length);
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
  container.innerHTML = '';

  const filtered = songs.filter(song => {
    return song.title.toLowerCase().includes(query) ||
           (song.artist && song.artist.toLowerCase().includes(query)) ||
           (song.key && song.key.toLowerCase().includes(query)) ||
           song.tags.some(tag => tag.toLowerCase().includes(query));
  });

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
    updateSetlistNavInfo();
  } else {
    showToast("End of setlist reached", "info");
  }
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

  let songsAddedCount = 0;
  let setlistsAddedCount = 0;

  for (const file of files) {
    try {
      const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      
      if (extension === '.sbp' || extension === '.sbpbackup' || extension === '.zip') {
        let imported = null;
        try {
          imported = await parseSbpBackup(file);
        } catch (err) {
          console.error("Backup file parsing failed:", err);
          throw new Error("Could not parse file as ZIP, text-JSON, or SQLite backup");
        }
        
        if (imported && imported.songs && imported.songs.length > 0) {
          for (const s of imported.songs) {
            const exists = songs.find(o => o.title === s.title);
            if (!exists) {
              songs.push(s);
              await saveToStore('songs', s);
              songsAddedCount++;
            }
          }
        }
        
        if (imported && imported.setlists && imported.setlists.length > 0) {
          for (const sl of imported.setlists) {
            const exists = setlists.find(o => o.name === sl.name);
            if (!exists) {
              setlists.push(sl);
              await saveToStore('setlists', sl);
              setlistsAddedCount++;
            }
          }
        }
      } else if (extension === '.json') {
        const text = await readFileAsText(file);
        const backupData = JSON.parse(text);
        
        if (backupData.songs && Array.isArray(backupData.songs)) {
          for (const s of backupData.songs) {
            const exists = songs.find(o => o.id === s.id);
            if (!exists) {
              songs.push(s);
              await saveToStore('songs', s);
              songsAddedCount++;
            }
          }
        }
        if (backupData.setlists && Array.isArray(backupData.setlists)) {
          for (const sl of backupData.setlists) {
            const exists = setlists.find(o => o.id === sl.id);
            if (!exists) {
              setlists.push(sl);
              await saveToStore('setlists', sl);
              setlistsAddedCount++;
            }
          }
        }
      } else {
        const text = await readFileAsText(file);
        
        let title = file.name.substring(0, file.name.lastIndexOf('.'));
        let artist = "";
        let key = "C";
        
        const titleMatch = text.match(/\{title:\s*([^\}]+)\}/i) || text.match(/\{t:\s*([^\}]+)\}/i);
        const artistMatch = text.match(/\{artist:\s*([^\}]+)\}/i) || text.match(/\{a:\s*([^\}]+)\}/i);
        const keyMatch = text.match(/\{key:\s*([^\}]+)\}/i) || text.match(/\{k:\s*([^\}]+)\}/i);
        
        if (titleMatch) title = titleMatch[1].trim();
        if (artistMatch) artist = artistMatch[1].trim();
        if (keyMatch) key = keyMatch[1].trim();

        const exists = songs.find(s => s.title.toLowerCase() === title.toLowerCase() && s.artist.toLowerCase() === artist.toLowerCase());
        if (!exists) {
          const newSong = {
            id: "song-" + Date.now() + Math.floor(Math.random() * 1000),
            title: title,
            artist: artist,
            key: key,
            tempo: 100,
            tags: ["Imported"],
            content: text
          };
          songs.push(newSong);
          await saveToStore('songs', newSong);
          songsAddedCount++;
        }
      }
    } catch (err) {
      console.error(`Error importing file ${file.name}:`, err);
      showToast(`Failed to parse ${file.name}`, 'error');
    }
  }

  renderLibrary();
  renderSetlistsSidebar();
  closeModal('modal-import-songs');
  
  if (songsAddedCount > 0 || setlistsAddedCount > 0) {
    showToast(`Successfully imported ${songsAddedCount} songs & ${setlistsAddedCount} setlists`, 'success');
  } else {
    showToast("No new songs or setlists were added", "info");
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
                const mapSongIdCol = mapCols.find(c.includes('song')) || mapCols[1];
                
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

function exportDatabaseBackup() {
  const backup = {
    songs: songs,
    setlists: setlists
  };
  
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `songbookpro_backup_${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Database backup downloaded successfully", "success");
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
  const title = document.getElementById('editor-title').value.trim();
  const artist = document.getElementById('editor-artist').value.trim();
  const key = document.getElementById('editor-key').value.trim() || 'C';
  let content = document.getElementById('editor-textarea').value;
  
  if (!title) {
    showToast("Title is required", "error");
    return;
  }
  
  if (!content.includes('{title:') && !content.includes('{t:')) {
    content = `{title: ${title}}\n` + content;
  }
  if (artist && !content.includes('{artist:') && !content.includes('{a:')) {
    content = `{artist: ${artist}}\n` + content;
  }
  if (key && !content.includes('{key:') && !content.includes('{k:')) {
    content = `{key: ${key}}\n` + content;
  }
  
  if (editingSongId) {
    const songIndex = songs.findIndex(s => s.id === editingSongId);
    if (songIndex !== -1) {
      songs[songIndex].title = title;
      songs[songIndex].artist = artist;
      songs[songIndex].key = key;
      songs[songIndex].content = content;
      await saveToStore('songs', songs[songIndex]);
    }
    showToast(`Updated "${title}"`, "success");
  } else {
    const newSong = {
      id: "song-" + Date.now(),
      title: title,
      artist: artist,
      key: key,
      tempo: 100,
      tags: ["My Songs"],
      content: content
    };
    songs.push(newSong);
    await saveToStore('songs', newSong);
    showToast(`Added "${title}" to Library`, "success");
  }
  
  renderLibrary();
  switchView('library');
}

async function deleteSong(songId) {
  const song = songs.find(s => s.id === songId);
  if (!song) return;
  
  if (confirm(`Are you sure you want to delete the song "${song.title}"?`)) {
    // Remove from in-memory array
    songs = songs.filter(s => s.id !== songId);
    
    // Remove from IndexedDB / LocalStorage
    if (db) {
      await deleteFromStore('songs', songId);
    } else {
      localStorage.setItem('sbpro_songs', JSON.stringify(songs));
    }
    
    // Clean setlists containing this song
    setlists.forEach(setlist => {
      setlist.songIds = setlist.songIds.filter(id => id !== songId);
    });
    await saveSetlists();
    
    showToast(`Deleted "${song.title}" from library`, 'info');
    renderLibrary();
    renderSetlistsSidebar();
    
    // Redirect
    switchView('library');
  }
}

// --- Setlists Administration Modals ---
function openCreateSetlistModal() {
  document.getElementById('new-setlist-name').value = '';
  openModal('modal-create-setlist');
}

async function createNewSetlist() {
  const name = document.getElementById('new-setlist-name').value.trim();
  if (!name) {
    showToast("Name is required", "error");
    return;
  }
  
  const newSetlist = {
    id: "setlist-" + Date.now(),
    name: name,
    songIds: []
  };
  
  setlists.push(newSetlist);
  await saveToStore('setlists', newSetlist);
  renderSetlistsSidebar();
  closeModal('modal-create-setlist');
  showToast(`Created setlist "${name}"`, "success");
  
  if (currentView === 'setlists-list') {
    openSetlistsMobileView();
  } else {
    openSetlistDetail(newSetlist.id);
  }
}

async function deleteCurrentSetlist() {
  if (!activeSetlist) return;
  
  if (confirm(`Are you sure you want to delete the setlist "${activeSetlist.name}"?`)) {
    setlists = setlists.filter(s => s.id !== activeSetlist.id);
    if (db) {
      await deleteFromStore('setlists', activeSetlist.id);
    } else {
      localStorage.setItem('sbpro_setlists', JSON.stringify(setlists));
    }
    renderSetlistsSidebar();
    activeSetlist = null;
    
    if (currentView === 'setlist' && window.innerWidth <= 900) {
      openSetlistsMobileView();
    } else {
      switchView('library');
    }
    showToast("Setlist deleted", "info");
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
  if (selectedSongIdsForSetlist.length === 0) {
    closeModal('modal-add-song-to-setlist');
    return;
  }
  
  activeSetlist.songIds.push(...selectedSongIdsForSetlist);
  await saveToStore('setlists', activeSetlist);
  renderSetlistSongs();
  renderSetlistsSidebar();
  closeModal('modal-add-song-to-setlist');
  showToast(`Added ${selectedSongIdsForSetlist.length} song(s) to setlist`, "success");
}

async function removeSongFromSetlist(index) {
  if (!activeSetlist) return;
  
  activeSetlist.songIds.splice(index, 1);
  await saveToStore('setlists', activeSetlist);
  renderSetlistSongs();
  renderSetlistsSidebar();
  showToast("Song removed from setlist", "info");
}

// --- Helper Functions & Modals UI ---
function openModal(modalId) {
  document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = '';
  if (type === 'success') {
    icon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  } else if (type === 'error') {
    icon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
  } else {
    icon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="9" x2="12.01" y2="9"></line></svg>`;
  }
  
  toast.innerHTML = `${icon} <span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'slide-in 0.3s reverse forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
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
