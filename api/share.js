// শেয়ার লিংকের প্রিভিউ: Facebook/WhatsApp-এ শেয়ার দিলে ওই ছবি/সংবাদের
// নিজের ছবি ও টাইটেল প্রিভিউতে দেখাবে। মানুষ ক্লিক করলে ওয়েবসাইটের
// ওই আইটেমেই চলে যাবে।

const SITE = 'https://masudalamkabiraj.vercel.app'
const FALLBACK_IMAGE = `${SITE}/images/og-image.jpg`
const FALLBACK_TITLE = 'মাস্টার মাসুদ আলম কবিরাজ | মেম্বার পদপ্রার্থী, ২ নং ওয়ার্ড'
const FALLBACK_DESC = '১২ নং চান্দ্রা ইউনিয়ন, ২ নং ওয়ার্ডের মেম্বার পদপ্রার্থী। মানুষের পাশে সবসময় — উন্নয়ন ও ন্যায়ের পথে।'

// ডেটাবেসে নেই এমন ডিফল্ট আইটেম
const SEED_MEDIA = {
  'seed-banner': { title: 'প্রচারণা ব্যানার', url: '/images/banner.jpg', kind: 'photo' },
  'seed-candidate': { title: 'প্রার্থী', url: '/images/candidate.jpg', kind: 'photo' },
  'seed-nomination': { title: 'মনোনয়ন সংক্রান্ত ভিডিও', url: 'https://www.facebook.com/reel/2208240406467013/', kind: 'video' },
  'seed-reel': { title: 'প্রচারণা ভিডিও', url: '/video/campaign-reel.mp4', kind: 'video' },
  'seed-campaign-2026-12-31': { title: 'মুরব্বিদের দোয়া — আজকের প্রচারণা (৩১ ডিসেম্বর ২০২৬)', url: '/images/candidate.jpg', kind: 'photo' },
  'seed-campaign-video-2026-12-31': { title: 'মুরব্বিদের দোয়া নিয়ে আজকের প্রচারণা (৩১ ডিসেম্বর ২০২৬)', url: '/images/candidate.jpg', kind: 'video' },
}
for (let n = 1; n <= 6; n++) {
  SEED_MEDIA[`seed-rally-${n}`] = { title: 'সমাবেশের ছবি', url: `/images/rally-${n}.jpg`, kind: 'photo' }
}

function esc(s = '') {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

async function supabaseRow(table, id) {
  const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  if (!base || !key) return null
  try {
    const r = await fetch(`${base}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=*`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    if (!r.ok) return null
    const rows = await r.json()
    return rows?.[0] || null
  } catch {
    return null
  }
}

async function facebookPreviewImage(url) {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 4500)
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' },
    })
    clearTimeout(t)
    if (!r.ok) return null
    const html = await r.text()
    const m = html.match(/property="og:image"\s+content="([^"]+)"/)
      || html.match(/content="([^"]+)"\s+property="og:image"/)
    return m ? m[1].replace(/&amp;/g, '&') : null
  } catch {
    return null
  }
}

async function previewImage(item) {
  const url = item?.url || ''
  if (!url) return FALLBACK_IMAGE
  if (url.startsWith('/')) {
    if (/\.(jpe?g|png|webp)$/i.test(url)) return SITE + url
    return `${SITE}/images/candidate.jpg`
  }
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)
  if (yt) return `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`
  if (/facebook\.com|fb\.watch/.test(url)) {
    return (await facebookPreviewImage(url)) || FALLBACK_IMAGE
  }
  if (/\.(jpe?g|png|webp)(\?|$)/i.test(url)) return url
  return FALLBACK_IMAGE
}

export default async function handler(req, res) {
  const q = new URL(req.url, SITE).searchParams
  const type = ['campaign', 'photos', 'videos', 'news'].includes(q.get('type')) ? q.get('type') : 'campaign'
  const id = q.get('id') || ''

  let title = FALLBACK_TITLE
  let desc = FALLBACK_DESC
  let image = FALLBACK_IMAGE

  if (type === 'news') {
    const row = await supabaseRow('news_posts', id)
    if (row) {
      title = row.title || title
      desc = (row.body || desc).slice(0, 180)
    }
  } else {
    const item = SEED_MEDIA[id] || (await supabaseRow('media_items', id))
    if (item) {
      title = item.title || title
      desc = FALLBACK_DESC
      image = await previewImage(item)
    }
  }

  const target = `${SITE}/#/${type}/${encodeURIComponent(id)}`
  const shareUrl = `${SITE}/share/${type}/${encodeURIComponent(id)}`
  const html = `<!doctype html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="মাস্টার মাসুদ আলম কবিরাজ" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${esc(shareUrl)}" />
<meta property="og:image" content="${esc(image)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(desc)}" />
<meta name="twitter:image" content="${esc(image)}" />
</head>
<body style="font-family:sans-serif;text-align:center;padding:24px">
<img src="${esc(image)}" alt="" style="max-width:100%;border-radius:16px" />
<h1>${esc(title)}</h1>
<p><a href="${esc(target)}">ওয়েবসাইটে দেখুন</a></p>
<script>location.replace(${JSON.stringify(target)})</script>
</body>
</html>`

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400')
  res.status(200).send(html)
}
