// Ultimi video del canale, letti dal feed pubblico di YouTube (nessuna API key)
const FEED_URL = 'https://www.youtube.com/feeds/videos.xml?channel_id=UCUrG9HhuuIpoEzt6Ri1x9ow';
const MAX_VIDEOS = 5;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

let lastGood = null;

function decodeXml(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, name) => {
    if (name[0] !== '#') return ENTITIES[name] || match;
    const hex = name[1] === 'x' || name[1] === 'X';
    return String.fromCodePoint(parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10));
  });
}

function tag(entry, name) {
  const match = entry.match(new RegExp(`<${name}>([^<]*)</${name}>`));
  return match ? match[1] : '';
}

// Gli Shorts nel feed hanno il link /shorts/ invece di /watch
function parseFeed(xml) {
  return xml.split('<entry>').slice(1)
    .filter(entry => !entry.includes('youtube.com/shorts/'))
    .map(entry => ({
      id: tag(entry, 'yt:videoId'),
      title: decodeXml(tag(entry, 'title')),
      published: tag(entry, 'published')
    }))
    .filter(video => /^[\w-]{11}$/.test(video.id))
    .slice(0, MAX_VIDEOS);
}

async function latestVideos(req, res) {
  try {
    const response = await fetch(FEED_URL, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Feed YouTube: HTTP ${response.status}`);
    lastGood = parseFeed(await response.text());
  } catch (err) {
    console.error('Error fetching latest videos:', err.message);
    if (!lastGood) return res.status(502).json({ error: 'Video non disponibili' });
  }
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  res.json(lastGood);
}

module.exports = { latestVideos, parseFeed };
