// server/routes/online.js — Search Online (UltimateGuitar, WorshipTogether, E-Chords)
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');

/**
 * Decode HTML Entities
 */
function decodeHTMLEntities(text) {
  if (!text) return '';
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

/**
 * Clean & convert tab content into ChordPro format
 */
function convertUGContentToChordPro(content) {
  if (!content) return '';
  let cleaned = decodeHTMLEntities(content);

  // Convert [ch]C[/ch] -> [C]
  cleaned = cleaned.replace(/\[ch\](.*?)\[\/ch\]/gi, '[$1]');

  // Remove [tab] and [/tab] tags
  cleaned = cleaned.replace(/\[tab\]/gi, '').replace(/\[\/tab\]/gi, '');

  return cleaned.trim();
}

// Rate limiting map for scraper requests (30 requests per minute per IP)
const scraperRateMap = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const userHistory = scraperRateMap.get(ip) || [];
  const validHistory = userHistory.filter(t => now - t < 60000);
  if (validHistory.length >= 30) {
    return false;
  }
  validHistory.push(now);
  scraperRateMap.set(ip, validHistory);
  return true;
}

/**
 * Robust fetch with 8s timeout and 3x retry with exponential backoff (1s, 2s, 4s)
 */
async function fetchWithRetry(url, options = {}, retries = 3) {
  let delay = 1000;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      
      if (response && response.ok) return response;
    } catch (err) {
      console.warn(`[Scraper] Attempt ${attempt} failed for ${url}: ${err.message}`);
    }
    
    if (attempt < retries) {
      await new Promise(r => setTimeout(r, delay));
      delay *= 2;
    }
  }
  return null;
}

/**
 * Search Ultimate Guitar
 */
async function searchUltimateGuitar(query, instrument = 'all') {
  let typeParam = '';
  if (instrument === 'ukulele') {
    typeParam = '&type[]=800';
  } else if (instrument === 'bass') {
    typeParam = '&type[]=400';
  } else if (instrument === 'guitar') {
    typeParam = '&type[]=300';
  }

  const url = `https://www.ultimate-guitar.com/search.php?title=${encodeURIComponent(query)}${typeParam}`;
  const response = await fetchWithRetry(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9'
    }
  });

  if (!response || !response.ok) return [];

  const html = await response.text();
  const match = html.match(/class="js-store"\s+data-content="([^"]+)"/);
  if (!match) return [];

  try {
    const jsonStr = decodeHTMLEntities(match[1]);
    const data = JSON.parse(jsonStr);
    const results = data.store?.page?.data?.results || [];

    // Filter out official / paid Pro tabs, keep free public tab URLs
    return results
      .filter(r => r.tab_access_type === 'public' && r.tab_url && r.tab_url.includes('tabs.ultimate-guitar.com'))
      .map(r => ({
        id: `ug_${r.id || r.tab_id}`,
        title: r.song_name || r.localized_song_name || 'Unknown Song',
        artist: r.artist_name || r.localized_artist_name || 'Unknown Artist',
        site: 'UltimateGuitar',
        type: r.type === 'Ukulele' ? 'Ukulele' : r.type === 'Bass' ? 'Bass' : 'Guitar',
        key: r.tonality_name || '',
        rating: r.rating ? Number(r.rating).toFixed(1) : null,
        votes: r.votes || 0,
        version: r.version || 1,
        url: r.tab_url
      }));
  } catch (err) {
    console.error('[Search Online] Error parsing UG search results:', err);
    return [];
  }
}

/**
 * Search WorshipTogether using DuckDuckGo fallback
 */
async function searchWorshipTogether(query) {
  try {
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent('site:worshiptogether.com/songs/ ' + query)}`;
    const response = await fetchWithRetry(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    if (!response || !response.ok) return [];
    const html = await response.text();
    const matches = [...html.matchAll(/class="result__url"[^>]*href="([^"]+)"/gi)];
    const results = [];

    for (const match of matches) {
      let rawUrl = match[1];
      if (rawUrl.includes('uddg=')) {
        const urlMatch = rawUrl.match(/uddg=([^&]+)/);
        if (urlMatch) rawUrl = decodeURIComponent(urlMatch[1]);
      }

      if (rawUrl.includes('worshiptogether.com/songs/') && !rawUrl.endsWith('/songs/')) {
        // Extract title from slug
        const slug = rawUrl.split('/songs/')[1]?.replace(/\/$/, '') || '';
        const parts = slug.split('-');
        const cleanTitle = parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');

        results.push({
          id: `wt_${Buffer.from(rawUrl).toString('base64').slice(0, 16)}`,
          title: cleanTitle,
          artist: 'WorshipTogether',
          site: 'WorshipTogether',
          type: 'Guitar',
          key: '',
          rating: null,
          url: rawUrl
        });
      }
    }

    return results.slice(0, 15);
  } catch (err) {
    console.error('[Search Online] Error searching WorshipTogether:', err);
    return [];
  }
}

/**
 * GET /api/online/search
 * Query params: q (string), site (ug|worshiptogether|all), instrument (guitar|ukulele|bass|all)
 */
router.get('/search', requireAuth, async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress;
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Rate limit exceeded — max 30 search requests per minute' });
  }

  const query = req.query.q ? req.query.q.trim() : '';
  const site = req.query.site || 'all';
  const instrument = req.query.instrument || 'all';

  if (!query) {
    return res.status(400).json({ error: 'Search query parameter "q" is required' });
  }

  try {
    let results = [];

    if (site === 'all' || site === 'ultimateguitar' || site === 'ug') {
      const ugResults = await searchUltimateGuitar(query, instrument);
      results = results.concat(ugResults);
    }

    if ((site === 'all' || site === 'worshiptogether' || site === 'wt') && instrument !== 'ukulele' && instrument !== 'bass') {
      const wtResults = await searchWorshipTogether(query);
      results = results.concat(wtResults);
    }

    res.json({ results });
  } catch (err) {
    console.error('[Search Online] Search error:', err);
    res.status(500).json({ error: 'Unable to search online. Please check internet connection or try again.' });
  }
});

/**
 * GET /api/online/fetch
 * Query params: url (string), site (string)
 */
router.get('/fetch', requireAuth, async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress;
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Rate limit exceeded — max 30 requests per minute' });
  }

  const songUrl = req.query.url;
  const site = req.query.site || '';

  if (!songUrl) {
    return res.status(400).json({ error: 'Song URL parameter "url" is required' });
  }

  try {
    const parsedUrl = new URL(songUrl);
    const host = parsedUrl.hostname.toLowerCase();
    const isUG = host === 'ultimate-guitar.com' || host.endsWith('.ultimate-guitar.com');
    const isWT = host === 'worshiptogether.com' || host.endsWith('.worshiptogether.com');

    if (!isUG && !isWT) {
      return res.status(400).json({ error: 'Disallowed or untrusted domain URL' });
    }

    if (site === 'UltimateGuitar' || isUG) {
      const response = await fetchWithRetry(songUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });

      if (!response || !response.ok) {
        return res.status(502).json({ error: 'Unable to fetch chord content from online source. Please try again.' });
      }

      const html = await response.text();
      const match = html.match(/class="js-store"\s+data-content="([^"]+)"/);

      if (!match) {
        return res.status(404).json({ error: 'Could not extract chord content from Ultimate Guitar page' });
      }

      const jsonStr = decodeHTMLEntities(match[1]);
      const data = JSON.parse(jsonStr);
      const tabView = data.store?.page?.data?.tab_view;
      const tabData = data.store?.page?.data?.tab;

      const rawContent = tabView?.wiki_tab?.content || '';
      const formattedContent = convertUGContentToChordPro(rawContent);

      return res.json({
        title: tabData?.song_name || 'Unknown Title',
        artist: tabData?.artist_name || 'Unknown Artist',
        key: tabView?.meta?.tonality_name || tabData?.tonality_name || '',
        content: formattedContent
      });
    } else if (site === 'WorshipTogether' || isWT) {
      const response = await fetchWithRetry(songUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      if (!response || !response.ok) {
        return res.status(502).json({ error: 'Unable to fetch chord content from WorshipTogether. Please try again.' });
      }
      const html = await response.text();

      // Extract title and artist
      const titleMatch = html.match(/<h1[^>]*class="[^"]*song-title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : 'Unknown Title';

      const artistMatch = html.match(/class="[^"]*artist-name[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || html.match(/Writer[s]?:?\s*([^<]+)/i);
      const artist = artistMatch ? artistMatch[1].replace(/<[^>]+>/g, '').trim() : 'WorshipTogether';

      const keyMatch = html.match(/Key:?\s*<[^>]+>([^<]+)/i) || html.match(/Original Key:?\s*([A-G][b#]?m?)/i);
      const key = keyMatch ? keyMatch[1].trim() : '';

      // Extract chord lines from chord-pro-line containers
      const lineMatches = [...html.matchAll(/<div class="chord-pro-line"[^>]*>([\s\S]*?)<\/div>/gi)];
      let lines = [];

      if (lineMatches.length > 0) {
        for (const lm of lineMatches) {
          const segMatches = [...lm[1].matchAll(/<div class="chord-pro-segment"[^>]*>([\s\S]*?)<\/div>/gi)];
          let lineText = '';

          for (const sm of segMatches) {
            const noteMatch = sm[1].match(/<div class="chord-pro-note"[^>]*>([\s\S]*?)<\/div>/i);
            const lyricMatch = sm[1].match(/<div class="chord-pro-lyric"[^>]*>([\s\S]*?)<\/div>/i);

            const note = noteMatch ? noteMatch[1].replace(/&nbsp;/g, '').replace(/<[^>]+>/g, '').trim() : '';
            const lyric = lyricMatch ? lyricMatch[1].replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '') : '';

            if (note) {
              lineText += `[${note}]${lyric}`;
            } else {
              lineText += lyric;
            }
          }
          lines.push(lineText);
        }
      } else {
        // Fallback: search for pre tag
        const preMatch = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
        if (preMatch) {
          lines.push(preMatch[1].replace(/<[^>]+>/g, ''));
        }
      }

      return res.json({
        title,
        artist,
        key,
        content: lines.join('\n').trim()
      });
    } else {
      return res.status(400).json({ error: 'Unsupported site for online song fetch' });
    }
  } catch (err) {
    console.error('[Search Online] Fetch song error:', err);
    res.status(500).json({ error: 'Failed to fetch song content' });
  }
});

module.exports = router;
