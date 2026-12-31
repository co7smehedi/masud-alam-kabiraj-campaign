import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase, supabaseReady } from './supabase'
import { DEFAULT_SETTINGS, DEFAULT_PLEDGES, DEFAULT_MEDIA, DEFAULT_NEWS } from './defaults'
import AdminPage from './Admin.jsx'
import SupporterPosterPage from './SupporterPoster.jsx'
import BackgroundMusic from './BackgroundMusic.jsx'
import { mediaEmbed, youtubeThumb, isFacebookLink } from './mediaUtils'

const bn = (n) => Number(n).toLocaleString('bn-BD')

function useCountdown(dateStr) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const target = useMemo(() => new Date(`${dateStr}T08:00:00+06:00`).getTime(), [dateStr])
  const diff = Math.max(0, target - now)
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff / 3600000) % 24),
    mins: Math.floor((diff / 60000) % 60),
    secs: Math.floor((diff / 1000) % 60),
  }
}

export default function App() {
  const [page, setPage] = useState(() => location.hash.replace('#/', '') || 'home')
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [pledges, setPledges] = useState(DEFAULT_PLEDGES)
  const [media, setMedia] = useState(DEFAULT_MEDIA)
  const [news, setNews] = useState(DEFAULT_NEWS)
  const [comments, setComments] = useState([])
  const homeScroll = useRef(0)

  const go = useCallback((p) => {
    if (page === 'home' && p !== 'home') homeScroll.current = window.scrollY
    location.hash = `#/${p}`
  }, [page])

  useEffect(() => {
    const onHash = () => {
      const p = location.hash.replace('#/', '') || 'home'
      setPage(p)
      requestAnimationFrame(() => {
        if (p === 'home') window.scrollTo({ top: homeScroll.current, behavior: 'instant' })
        else window.scrollTo({ top: 0, behavior: 'instant' })
      })
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const loadData = useCallback(async () => {
    if (!supabase) return
    const [{ data: s }, { data: m }, { data: n }, { data: c }] = await Promise.all([
      supabase.from('settings').select('key,value'),
      supabase.from('media_items').select('*').eq('visible', true).order('created_at', { ascending: false }),
      supabase.from('news_posts').select('*').eq('visible', true).order('created_at', { ascending: false }),
      supabase.from('news_comments').select('*').eq('visible', true).order('created_at', { ascending: true }),
    ])
    if (s) {
      const map = Object.fromEntries(s.map((r) => [r.key, r.value]))
      if (map.site) setSettings({ ...DEFAULT_SETTINGS, ...map.site })
      if (Array.isArray(map.pledges) && map.pledges.length) setPledges(map.pledges)
    }
    if (m && m.length) setMedia([...m, ...DEFAULT_MEDIA.filter((d) => !m.some((x) => x.url === d.url))])
    if (n) setNews(n)
    if (c) setComments(c)
  }, [])

  const addComment = useCallback((comment) => {
    setComments((prev) => [...prev, comment])
  }, [])

  useEffect(() => { loadData() }, [loadData])

  useEffect(() => {
    const els = document.querySelectorAll('.section, .pledge, .news-card, .card')
    if (!('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } })
    }, { threshold: 0.08 })
    els.forEach((el) => { el.classList.add('reveal'); io.observe(el) })
    return () => io.disconnect()
  }, [page, media, news])

  const rallyPhotos = media.filter((x) => x.kind === 'photo' && x.category === 'rally')
  const rallyVideos = media.filter((x) => x.kind === 'video' && x.category === 'rally')
  const campaignMedia = media.filter((x) => x.category !== 'rally').sort((a, b) => (['seed-campaign-video-2026-12-31', 'seed-campaign-2026-12-31'].indexOf(a.id) + 1 || 99) - (['seed-campaign-video-2026-12-31', 'seed-campaign-2026-12-31'].indexOf(b.id) + 1 || 99))
  const focusedMediaId = (prefix) => (page.startsWith(`${prefix}/`)
    ? decodeURIComponent(page.slice(prefix.length + 1)) : '')

  return (
    <div className="app">
      <Header s={settings} go={go} />
      <main key={page} className="page-anim">
        {page === 'home' && (
          <Home s={settings} pledges={pledges} rallyPhotos={rallyPhotos} rallyVideos={rallyVideos}
            campaignMedia={campaignMedia} news={news}
            comments={comments} onComment={addComment} go={go} />
        )}
        {page === 'slip' && <SlipPage s={settings} go={go} />}
        {page === 'complaint' && <ComplaintPage go={go} />}
        {page === 'vote-rules' && <VoteRulesPage s={settings} go={go} />}
        {page === 'support' && <SupporterPosterPage go={go} />}
        {(page === 'campaign' || page.startsWith('campaign/')) && (
          <GalleryPage title="প্রচারণা" items={campaignMedia} focusedId={focusedMediaId('campaign')} go={go} />
        )}
        {(page === 'photos' || page.startsWith('photos/')) && (
          <GalleryPage title="সমাবেশের ছবি" items={rallyPhotos} focusedId={focusedMediaId('photos')} go={go} />
        )}
        {(page === 'videos' || page.startsWith('videos/')) && (
          <GalleryPage title="সমাবেশের ভিডিও" items={rallyVideos} focusedId={focusedMediaId('videos')} go={go} video />
        )}
        {page === 'pledges' && <PledgesPage pledges={pledges} go={go} />}
        {(page === 'news' || page.startsWith('news/')) && (
          <NewsPage news={news} comments={comments} onComment={addComment}
            focusedId={page.startsWith('news/') ? decodeURIComponent(page.slice(5)) : ''} go={go} />
        )}
        {page === 'admin' && (
          <AdminPage
            settings={settings} pledges={pledges} media={media} news={news}
            reload={loadData} go={go}
          />
        )}
      </main>
      <BackgroundMusic />
      <Footer s={settings} go={go} />
      <BottomNav page={page} go={go} />
    </div>
  )
}

function Header({ s, go }) {
  return (
    <header className="topbar">
      <button className="brand" onClick={() => go('home')}>
        <img className="brand-photo" src={s.profilePhoto} alt={s.candidateName} />
        <span className="brand-text">
          <strong>{s.candidateName}</strong>
          <small>{s.post} · {s.ward}</small>
        </span>
      </button>
      <div className="symbol-badge" title={s.symbolConfirmed ? `প্রতীক: ${s.symbolName}` : `সম্ভাব্য প্রতীক: ${s.symbolName}`}>
        {s.symbolImage ? <img src={s.symbolImage} alt={s.symbolName} /> : <span className="symbol-emoji">🐓</span>}
        <small>{s.symbolConfirmed ? 'প্রতীক' : 'সম্ভাব্য প্রতীক'}: {s.symbolName}</small>
      </div>
    </header>
  )
}

function Home({ s, pledges, rallyPhotos, rallyVideos, campaignMedia, news, comments, onComment, go }) {
  const cd = useCountdown(s.electionDate)
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">— নির্বাচনী এলাকা — {s.ward} —</p>
          <h1>{s.candidateName}</h1>
          <p className="hero-post">{s.post}</p>
          <p className="hero-badge">{s.candidateTitle}</p>
          <p className="hero-area">{s.union} · {s.ward}</p>
          <blockquote>{s.slogan}</blockquote>
          <p className="hero-intro">{s.intro}</p>
          <button className="big-btn gold" onClick={() => go('slip')}>
            🔍 ভোটার স্লিপ খুঁজুন
            <small>নাম (বাংলা/ইংরেজি), ক্রমিক বা ভোটার নম্বর দিয়ে</small>
          </button>
          <button className="big-btn outline" onClick={() => go('complaint')}>
            💬 অভিযোগ জানান
            <small>এলাকার যেকোনো সমস্যা জানান</small>
          </button>
          <button className="big-btn outline" onClick={() => go('vote-rules')}>
            🗳️ ভোট দেওয়ার নিয়ম
            <small>ধাপে ধাপে সহজ করে দেখুন</small>
          </button>
          <button
            className="big-btn"
            onClick={() => go('support')}
            style={{ background: 'linear-gradient(135deg, #e01a3c, #c8102e)', color: '#fff', borderColor: '#c8102e' }}
          >
            🤝 মাসুদ আলমকে সমর্থন করুন
            <small>নিজের ছবি ও নাম দিয়ে পোস্টার বানিয়ে ডাউনলোড করুন</small>
          </button>
        </div>
        <div className="hero-photo-wrap">
          <img className="hero-photo" src={s.heroPhoto} alt={s.candidateName} />
        </div>
      </section>

      <section className="card countdown">
        <h2>ভোটের এখনো বাকি আছে</h2>
        <div className="cd-grid">
          <div><strong>{bn(cd.days)}</strong><span>দিন</span></div>
          <div><strong>{bn(cd.hours)}</strong><span>ঘণ্টা</span></div>
          <div><strong>{bn(cd.mins)}</strong><span>মিনিট</span></div>
          <div><strong>{bn(cd.secs)}</strong><span>সেকেন্ড</span></div>
        </div>
        <p>ভোটের তারিখ: {new Date(`${s.electionDate}T00:00:00`).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p>কেন্দ্র: {s.pollingCentre || 'শীঘ্রই জানানো হবে'} · সময়: {s.electionTime || 'শীঘ্রই জানানো হবে'}</p>
        {s.pollingMap && (
          <a className="big-btn gold map-btn" href={s.pollingMap} target="_blank" rel="noreferrer">
            📍 গুগল ম্যাপে কেন্দ্র দেখুন
          </a>
        )}
      </section>

      <section className="section">
        <h2>আমার অঙ্গীকার</h2>
        <PledgeList pledges={pledges.slice(0, 5)} />
        <button className="link-btn" onClick={() => go('pledges')}>সব অঙ্গীকার দেখুন →</button>
      </section>

      <section className="section">
        <h2>প্রচারণা ভিডিও</h2>
        <video className="reel" src="/video/campaign-reel.mp4" controls playsInline preload="metadata" poster={s.heroPhoto} />
        <p className="note">ভিডিওটি AI-সহায়তায় তৈরি; কণ্ঠ প্রার্থীর নিজের নয়।</p>
      </section>

      <section className="section">
        <h2>প্রচারণা</h2>
        <MediaGrid items={campaignMedia.slice(0, 6)} />
        <button className="link-btn" onClick={() => go('campaign')}>আরো দেখুন →</button>
      </section>

      <section className="section">
        <h2>সমাবেশের ছবি</h2>
        <MediaGrid items={rallyPhotos.slice(0, 6)} />
        <button className="link-btn" onClick={() => go('photos')}>আরো দেখুন →</button>
      </section>

      {rallyVideos.length > 0 && (
        <section className="section">
          <h2>সমাবেশের ভিডিও</h2>
          <MediaGrid items={rallyVideos.slice(0, 6)} video />
          <button className="link-btn" onClick={() => go('videos')}>আরো দেখুন →</button>
        </section>
      )}

      <section className="section">
        <h2>সংবাদ ও আপডেট</h2>
        {news.length === 0
          ? <p className="empty">এখনো কোনো সংবাদ দেওয়া হয়নি। শীঘ্রই আপডেট আসবে।</p>
          : news.slice(0, 3).map((n) => (
            <NewsCard key={n.id} n={n} comments={comments.filter((c) => c.news_id === n.id)} onComment={onComment} />
          ))}
        <button className="link-btn" onClick={() => go('news')}>সব সংবাদ দেখুন →</button>
      </section>

      <section className="section">
        <h2>নির্বাচনের ফলাফল</h2>
        <p className="empty">{s.resultsText}</p>
      </section>

      <section className="section contact">
        <h2>যোগাযোগ</h2>
        <img className="contact-photo" src={s.contactPhoto} alt={s.contactName} />
        <h3>{s.contactName}</h3>
        <p>{s.contactRole}</p>
        <ContactButtons s={s} />
      </section>

      <section className="section slip-again">
        <button className="big-btn gold" onClick={() => go('slip')}>🔍 ভোটার স্লিপ খুঁজুন</button>
      </section>
    </>
  )
}

function ContactButtons({ s }) {
  const phone = (s.phone || '').replace(/[^+\d]/g, '')
  const wa = (s.whatsapp || '').replace(/\D/g, '')
  if (!phone && !wa && !s.email) {
    return (
      <div className="contact-btns">
        <button disabled>WhatsApp<br /><small>নম্বর শীঘ্রই দেওয়া হবে</small></button>
        <button disabled>কল করুন<br /><small>নম্বর শীঘ্রই দেওয়া হবে</small></button>
        <button disabled>ইমেইল<br /><small>শীঘ্রই দেওয়া হবে</small></button>
      </div>
    )
  }
  return (
    <div className="contact-btns">
      {wa && <a className="cbtn" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp</a>}
      {phone && <a className="cbtn" href={`tel:${phone}`}>কল করুন</a>}
      {s.email && <a className="cbtn" href={`mailto:${s.email}`}>ইমেইল</a>}
    </div>
  )
}

function PledgeList({ pledges }) {
  const [open, setOpen] = useState(-1)
  return (
    <div className="pledges">
      {pledges.map((p, i) => (
        <article key={i} className="pledge">
          <h3>{p.icon && <span className="pledge-icon" aria-hidden="true">{p.icon}</span>} {p.title}</h3>
          <p>{p.summary}</p>
          {open === i && <p className="pledge-detail">{p.detail}</p>}
          <button className="link-btn" onClick={() => setOpen(open === i ? -1 : i)}>
            {open === i ? 'বন্ধ করুন' : 'বিস্তারিত আরও দেখুন'}
          </button>
        </article>
      ))}
    </div>
  )
}


// .b64.txt আকারে রাখা ভিডিওকে blob URL বানিয়ে চালানো
function useResolvedVideoUrl(url) {
  const [resolved, setResolved] = useState(url && url.endsWith('.b64.txt') ? '' : url)
  useEffect(() => {
    if (!url || !url.endsWith('.b64.txt')) { setResolved(url); return }
    let alive = true
    let objectUrl = ''
    const m = url.match(/^(.*)\.(\d+)\.b64\.txt$/)
    const load = m
      ? Promise.all(Array.from({ length: Number(m[2]) }, (_, i) => fetch(`${m[1]}.b64.txt.part${i + 1}`).then((r) => r.text()))).then((ps) => ps.join(''))
      : fetch(url).then((r) => r.text())
    load.then((b64) => {
      if (!alive) return
      const bin = atob(b64.trim())
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))
      setResolved(objectUrl)
    }).catch(() => {})
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url])
  return resolved
}

function VideoPlayer({ m, auto }) {
  const videoUrl = useResolvedVideoUrl(m.url)
  const embed = mediaEmbed(m.url)
  if (embed) return <iframe className={`video-embed${embed.kind === 'post' ? ' post' : ''}`}
    src={embed.src + (auto && embed.src.includes('youtube') ? '&autoplay=1' : '')}
    title={m.title || 'ভিডিও'} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" />
  return videoUrl ? <video src={videoUrl} controls playsInline preload="metadata" autoPlay={auto} poster="/images/candidate.jpg" /> : <p className="empty">ভিডিও লোড হচ্ছে…</p>
}

function mediaShareUrl(m) {
  const route = m.category === 'rally' ? (m.kind === 'video' ? 'videos' : 'photos') : 'campaign'
  return `${window.location.origin}/share/${route}/${encodeURIComponent(m.id)}`
}

function MediaShare({ m }) {
  const [msg, setMsg] = useState('')
  const url = mediaShareUrl(m)
  const title = m.title || 'মাস্টার মাসুদ আলম কবিরাজের প্রচারণা'
  async function share() {
    setMsg('')
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url })
        return
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
    }
    setMsg(await copyText(url) ? '✅ লিংক কপি হয়েছে।' : 'লিংক কপি হয়নি।')
  }
  async function copyLink() {
    setMsg(await copyText(url) ? '✅ লিংক কপি হয়েছে।' : 'লিংক কপি হয়নি।')
  }
  return (
    <div className="media-share">
      <button type="button" className="share-btn small main" onClick={share}>↗ শেয়ার করুন</button>
      <button type="button" className="share-btn small" onClick={copyLink}>🔗 লিংক কপি</button>
      {msg && <span className="share-msg" role="status">{msg}</span>}
    </div>
  )
}

function MediaThumb({ m, onOpen }) {
  const embed = mediaEmbed(m.url)
  // Facebook লিংক হলে প্রিভিউটাই কার্ডে দেখাবে (থাম্বনেলসহ)
  if (embed && isFacebookLink(m.url)) {
    return (
      <iframe className={`media-embed${embed.kind === 'post' ? ' post' : ''}`} src={embed.src}
        title={m.title || 'Facebook প্রিভিউ'} loading="lazy" allowFullScreen
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
    )
  }
  if (m.kind === 'video') {
    const thumb = youtubeThumb(m.url)
    return (
      <button className="media-thumb" onClick={onOpen} aria-label={m.title || 'ভিডিও খুলুন'}>
        <span className="video-thumb-wrap">
          {thumb
            ? <img src={thumb} alt={m.title || ''} loading="lazy" />
            : m.url.endsWith('.b64.txt')
              ? <img src="/images/candidate.jpg" alt={m.title || ''} loading="lazy" />
              : <video src={`${m.url}#t=0.5`} muted playsInline preload="auto"
                poster={(m.url.includes('campaign-reel') || m.url.endsWith('.b64.txt')) ? '/images/candidate.jpg' : undefined} />}
          <span className="play-badge" aria-hidden="true">▶</span>
        </span>
      </button>
    )
  }
  return (
    <button className="media-thumb" onClick={onOpen} aria-label={m.title || 'ছবি খুলুন'}>
      <img src={m.url} alt={m.title || ''} loading="lazy" />
    </button>
  )
}

function MediaGrid({ items, video, focusedId = '' }) {
  const [light, setLight] = useState(null)
  const trackRef = useRef(null)
  const [idx, setIdx] = useState(0)
  const [inView, setInView] = useState(false)
  const pausedUntil = useRef(0)
  const slide = (dir) => {
    const el = trackRef.current
    pausedUntil.current = Date.now() + 8000
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.82, behavior: 'smooth' })
  }
  const onScroll = () => {
    const el = trackRef.current
    if (!el || !el.children.length) return
    let best = 0
    let bestDist = Infinity
    ;[...el.children].forEach((child, i) => {
      const d = Math.abs(child.offsetLeft - el.scrollLeft)
      if (d < bestDist) { bestDist = d; best = i }
    })
    setIdx(best)
  }
  // অটো স্লাইড: পর্দায় থাকলে প্রতি ৩.৫ সেকেন্ডে পরেরটায় ঘুরবে, শেষ হলে আবার প্রথম থেকে
  useEffect(() => {
    const el = trackRef.current
    if (!el || !('IntersectionObserver' in window)) { setInView(true); return }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => setInView(e.isIntersecting)),
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [items.length])
  const lastMove = useRef(Date.now())
  useEffect(() => { lastMove.current = Date.now() }, [idx])
  useEffect(() => {
    if (items.length < 2 || light || !inView) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => {
      const el = trackRef.current
      if (!el || document.hidden) return
      if (Date.now() < pausedUntil.current) return
      if (Date.now() - lastMove.current < 3500) return
      lastMove.current = Date.now()
      const next = (idx + 1) % items.length
      const child = el.children[next]
      if (child) el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' })
    }, 500)
    return () => clearInterval(t)
  }, [idx, items.length, light, inView])
  useEffect(() => {
    if (!light) return
    const y = window.scrollY
    const prev = document.body.style.cssText
    document.body.style.position = 'fixed'
    document.body.style.top = `-${y}px`
    document.body.style.left = '0'
    document.body.style.right = '0'
    const esc = (e) => e.key === 'Escape' && setLight(null)
    window.addEventListener('keydown', esc)
    return () => {
      document.body.style.cssText = prev
      window.scrollTo(0, y)
      window.removeEventListener('keydown', esc)
    }
  }, [light])
  if (!items.length) return <p className="empty">শীঘ্রই ছবি/ভিডিও যোগ করা হবে।</p>
  return (
    <>
      <div className="slider-wrap">
        <button className="slide-btn prev" aria-label="আগেরটি" onClick={() => slide(-1)}>‹</button>
        <div className="media-grid slider" ref={trackRef} onScroll={onScroll}
          onTouchStart={() => { pausedUntil.current = Date.now() + 8000 }}
          onMouseEnter={() => { pausedUntil.current = Date.now() + 8000 }}>
        {items.map((m) => (
          <figure key={m.id} className={`media-item${m.id === focusedId ? ' focused' : ''}`}>
            <MediaThumb m={m} onOpen={() => setLight(m)} />
            {(m.title || m.place) && <figcaption>{m.title}{m.place ? ` · ${m.place}` : ''}</figcaption>}
            <MediaShare m={m} />
          </figure>
        ))}
        </div>
        <button className="slide-btn next" aria-label="পরেরটি" onClick={() => slide(1)}>›</button>
      </div>
      <div className="slide-dots">{items.map((m, i) => (
        <span key={m.id} className={i === idx ? 'on' : ''} />
      ))}</div>
      {light && createPortal(
        <div className="lightbox" onClick={() => setLight(null)}>
          <button className="lightbox-close" aria-label="বন্ধ করুন">✕</button>
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            {light.kind === 'video' || mediaEmbed(light.url)
              ? <VideoPlayer m={light} auto />
              : <img src={light.url} alt={light.title || ''} />}
            {light.title && <p>{light.title}</p>}
            <MediaShare m={light} />
          </div>
        </div>, document.body)}
    </>
  )
}

function newsShareUrl(id) {
  return `${window.location.origin}/share/news/${encodeURIComponent(id)}`
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try { ok = document.execCommand('copy') } catch { ok = false }
    ta.remove()
    return ok
  }
}

function NewsCard({ n, comments = [], onComment, focused = false }) {
  const [shareMsg, setShareMsg] = useState('')
  const [open, setOpen] = useState(focused)
  const [form, setForm] = useState(() => ({ name: localStorage.getItem('commentName') || '', body: '' }))
  const [sending, setSending] = useState(false)
  const [commentMsg, setCommentMsg] = useState('')
  const url = newsShareUrl(n.id)

  async function share() {
    setShareMsg('')
    if (navigator.share) {
      try {
        await navigator.share({ title: n.title, text: n.title, url })
        return
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
    }
    setShareMsg(await copyText(url) ? '✅ লিংক কপি হয়েছে। এখন যেখানে চান পাঠাতে পারবেন।' : 'লিংক কপি হয়নি। আবার চেষ্টা করুন।')
  }

  async function copyLink() {
    setShareMsg(await copyText(url) ? '✅ লিংক কপি হয়েছে।' : 'লিংক কপি হয়নি। আবার চেষ্টা করুন।')
  }

  async function submitComment(e) {
    e.preventDefault()
    const name = form.name.trim()
    const body = form.body.trim()
    setCommentMsg('')
    if (name.length < 2) { setCommentMsg('আপনার নাম লিখুন।'); return }
    if (!body) { setCommentMsg('মন্তব্য লিখুন।'); return }
    if (/https?:\/\/|www\./i.test(body)) { setCommentMsg('মন্তব্যে লিংক দেওয়া যাবে না।'); return }
    if (!supabase) { setCommentMsg('মন্তব্য এখনো চালু হয়নি।'); return }
    setSending(true)
    const { data, error } = await supabase
      .from('news_comments')
      .insert({ news_id: n.id, name, body })
      .select('*')
      .single()
    setSending(false)
    if (error) {
      setCommentMsg('মন্তব্য পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।')
      return
    }
    localStorage.setItem('commentName', name)
    onComment?.(data)
    setForm({ name, body: '' })
    setCommentMsg('✅ আপনার মন্তব্য প্রকাশ হয়েছে। ধন্যবাদ।')
  }

  return (
    <article className={`news-card${focused ? ' focused' : ''}`} id={`news-${n.id}`}>
      <h3>{n.title}</h3>
      {n.created_at && <small>{new Date(n.created_at).toLocaleDateString('bn-BD')}</small>}
      <p>{n.body}</p>

      <div className="news-actions">
        <button type="button" className="share-btn small main" onClick={share}>↗ শেয়ার করুন</button>
        <button type="button" className="share-btn small" onClick={copyLink}>🔗 লিংক কপি</button>
        <button type="button" className="share-btn small comment-toggle" onClick={() => setOpen(!open)}>
          💬 মন্তব্য ({bn(comments.length)})
        </button>
      </div>
      {shareMsg && <p className="share-msg" role="status">{shareMsg}</p>}

      {open && (
        <div className="comments">
          <h4>মন্তব্য</h4>
          {comments.length === 0
            ? <p className="empty">এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্য করুন।</p>
            : comments.map((c) => (
              <div key={c.id} className="comment">
                <strong>{c.name}</strong>
                {c.created_at && <small>{new Date(c.created_at).toLocaleString('bn-BD', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</small>}
                <p>{c.body}</p>
              </div>
            ))}
          <form className="form comment-form" onSubmit={submitComment}>
            <label>আপনার নাম
              <input value={form.name} maxLength={60} required placeholder="নাম লিখুন"
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label>আপনার মন্তব্য
              <textarea rows="3" value={form.body} maxLength={1000} required placeholder="মন্তব্য লিখুন"
                onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </label>
            <p className="note">নামসহ আপনার মন্তব্য সবার কাছে দেখা যাবে।</p>
            {commentMsg && <p className={commentMsg.startsWith('✅') ? 'success' : 'empty'} role="status">{commentMsg}</p>}
            <button className="big-btn gold" type="submit" disabled={sending}>
              {sending ? 'পাঠানো হচ্ছে…' : 'মন্তব্য পাঠান'}
            </button>
          </form>
        </div>
      )}
    </article>
  )
}

function SubPage({ title, go, children }) {
  return (
    <section className="subpage">
      <button className="back-btn" onClick={() => go('home')}>← হোমে ফিরুন</button>
      <h1>{title}</h1>
      {children}
    </section>
  )
}

function PledgesPage({ pledges, go }) {
  return <SubPage title="আমার অঙ্গীকার" go={go}><PledgeList pledges={pledges} /></SubPage>
}

function GalleryPage({ title, items, go, video, focusedId = '' }) {
  const [count, setCount] = useState(6)
  const ordered = focusedId
    ? [...items].sort((a, b) => (b.id === focusedId) - (a.id === focusedId))
    : items
  return (
    <SubPage title={title} go={go}>
      <MediaGrid items={ordered.slice(0, count)} video={video} focusedId={focusedId} />
      {count < items.length && (
        <button className="big-btn gold" onClick={() => setCount(count + 6)}>আরো দেখুন</button>
      )}
    </SubPage>
  )
}

function NewsPage({ news, comments, onComment, focusedId, go }) {
  const ordered = focusedId
    ? [...news].sort((a, b) => (b.id === focusedId) - (a.id === focusedId))
    : news
  return (
    <SubPage title="সংবাদ ও আপডেট" go={go}>
      {news.length === 0
        ? <p className="empty">এখনো কোনো সংবাদ দেওয়া হয়নি।</p>
        : ordered.map((n) => (
          <NewsCard key={n.id} n={n} focused={n.id === focusedId}
            comments={comments.filter((c) => c.news_id === n.id)} onComment={onComment} />
        ))}
    </SubPage>
  )
}


const BN_MONTHS = {
  'জানুয়ারি': 1, 'জানুয়ারি': 1, 'ফেব্রুয়ারি': 2, 'ফেব্রুয়ারি': 2, 'মার্চ': 3, 'এপ্রিল': 4,
  'মে': 5, 'জুন': 6, 'জুলাই': 7, 'আগস্ট': 8, 'সেপ্টেম্বর': 9, 'অক্টোবর': 10, 'নভেম্বর': 11, 'ডিসেম্বর': 12,
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
}
function parseDob(text) {
  if (!text) return ''
  let t = String(text).trim().toLowerCase()
  t = t.replace(/[০-৯]/g, (d) => '0123456789'['০১২৩৪৫৬৭৮৯'.indexOf(d)])
  let day, month, year
  const monthName = Object.keys(BN_MONTHS).find((m) => t.includes(m))
  const nums = (t.match(/\d+/g) || []).map(Number)
  if (monthName) {
    month = BN_MONTHS[monthName]
    if (nums.length !== 2) return null
    ;[day, year] = nums
  } else if (nums.length === 1 && String(nums[0]).length === 8) {
    const str = String(nums[0])
    day = +str.slice(0, 2); month = +str.slice(2, 4); year = +str.slice(4)
  } else if (nums.length === 3) {
    if (nums[0] > 31) { ;[year, month, day] = nums } else { ;[day, month, year] = nums }
  } else return null
  if (year < 100) year += year > 30 ? 1900 : 2000
  if (!day || !month || month > 12 || day > 31 || year < 1900 || year > new Date().getFullYear()) return null
  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
function DobInput({ value, onChange, required }) {
  const dateRef = useRef(null)
  function openCalendar() {
    const el = dateRef.current
    if (!el) return
    if (el.showPicker) { try { el.showPicker(); return } catch { /* fall through */ } }
    el.focus(); el.click()
  }
  function picked(e) {
    const v = e.target.value
    if (!v) return
    const [y, m, d] = v.split('-')
    onChange(`${d}/${m}/${y}`)
  }
  const iso = parseDob(value) || ''
  return (
    <span className="dob-box">
      <input value={value} onChange={(e) => onChange(e.target.value)} required={required}
        inputMode="text" placeholder="দিন/মাস/বছর — যেমন ১৫/০৬/১৯৯৮" />
      <button type="button" className="dob-cal" onClick={openCalendar} aria-label="ক্যালেন্ডার থেকে বাছুন" title="ক্যালেন্ডার থেকে বাছুন">📅</button>
      <input ref={dateRef} type="date" className="dob-hidden" value={iso} onChange={picked} tabIndex={-1} aria-hidden="true" />
    </span>
  )
}

function SlipPage({ s, go }) {
  const [mode, setMode] = useState('slip')
  const [form, setForm] = useState({ slip: '', name: '', dob: '', nid: '' })
  const [state, setState] = useState({ status: 'idle' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function search(e) {
    e.preventDefault()
    if (!supabase) {
      setState({ status: 'nodata' })
      return
    }
    const dobIso = form.dob.trim() ? parseDob(form.dob) : ''
    if ((mode === 'dob' || form.dob.trim()) && !dobIso) {
      setState({ status: 'error', message: 'জন্মতারিখ ঠিকভাবে লিখুন — যেমন ১৫/০৬/১৯৯৮, 15-06-1998, 15 06 1998 অথবা ১৫ জুন ১৯৯৮। চাইলে পাশের 📅 ক্যালেন্ডার থেকেও বাছতে পারবেন।' })
      return
    }
    setState({ status: 'loading' })
    const { data, error } = await supabase.rpc('voter_search', {
      p_mode: mode,
      p_slip: form.slip.trim(),
      p_name: form.name.trim(),
      p_dob: dobIso || null,
      p_nid: form.nid.replace(/\D/g, ''),
    })
    setForm({ slip: '', name: '', dob: '', nid: '' })
    if (error) setState({ status: 'error', message: 'খুঁজতে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।' })
    else if (!data || data.length === 0) setState({ status: 'empty' })
    else setState({ status: 'found', rows: data })
  }

  return (
    <SubPage title="ভোটার স্লিপ খুঁজুন" go={go}>
      <ol className="steps">
        <li>১. পদ্ধতি বাছুন</li>
        <li>২. তথ্য লিখুন</li>
        <li>৩. খুঁজুন চাপুন</li>
      </ol>
      <div className="tabs">
        <button className={mode === 'slip' ? 'on' : ''} onClick={() => setMode('slip')}>স্লিপ নম্বর</button>
        <button className={mode === 'name' ? 'on' : ''} onClick={() => setMode('name')}>নাম দিয়ে</button>
        <button className={mode === 'dob' ? 'on' : ''} onClick={() => setMode('dob')}>জন্মতারিখ</button>
        <button className={mode === 'nid' ? 'on' : ''} onClick={() => setMode('nid')}>NID নম্বর</button>
      </div>
      <form className="form" onSubmit={search}>
        {mode === 'slip' && (
          <label>ভোটার স্লিপ / ভোটার নম্বর
            <input value={form.slip} onChange={set('slip')} required inputMode="numeric" placeholder="নম্বর লিখুন" />
          </label>
        )}
        {mode === 'name' && (
          <>
            <label>আপনার নাম
              <input value={form.name} onChange={set('name')} required placeholder="বাংলা বা ইংরেজিতে নাম লিখুন" />
            </label>
            <label>জন্মতারিখ (না দিলেও চলবে)
              <DobInput value={form.dob} onChange={(v) => setForm({ ...form, dob: v })} />
              <small>টাইপ করুন (১৫/০৬/১৯৯৮) অথবা 📅 ক্যালেন্ডার থেকে বাছুন।</small>
            </label>
          </>
        )}
        {mode === 'dob' && (
          <label>আপনার জন্মতারিখ
            <DobInput value={form.dob} onChange={(v) => setForm({ ...form, dob: v })} required />
            <small>এভাবে টাইপ করতে পারবেন: ১৫/০৬/১৯৯৮ · 15-06-1998 · 15 06 1998 · ১৫ জুন ১৯৯৮। চাইলে বক্সের পাশের 📅 ক্যালেন্ডার থেকেও বেছে নিতে পারবেন।</small>
            <small>শুধু জন্মতারিখ দিলেই খোঁজা যাবে। একই জন্মতারিখে একাধিক ভোটার থাকলে সবাই আসবে, নাম ও বাবা-মায়ের নাম দেখে নিজেরটা বেছে নিন।</small>
          </label>
        )}
        {mode === 'nid' && (
          <label>জাতীয় পরিচয়পত্র (NID) নম্বর
            <input value={form.nid} onChange={set('nid')} required inputMode="numeric" placeholder="NID নম্বর লিখুন" />
          </label>
        )}
        <button className="big-btn gold" type="submit" disabled={state.status === 'loading'}>
          {state.status === 'loading' ? 'খোঁজা হচ্ছে…' : 'খুঁজুন'}
        </button>
      </form>
      <p className="note">আপনার দেওয়া NID/জন্মতারিখ সংরক্ষণ করা হয় না; ফলাফলে NID ঢাকা থাকে।</p>
      {state.status === 'nodata' && <p className="empty">ভোটার তালিকা এখনো যুক্ত হয়নি। তালিকা যুক্ত হলেই এখানে খোঁজা যাবে।</p>}
      {state.status === 'empty' && <p className="empty">কোনো তথ্য পাওয়া যায়নি। তথ্য ঠিক আছে কিনা দেখে আবার চেষ্টা করুন। ভোটার তালিকা এখনো যুক্ত না হয়ে থাকলেও এমন দেখাতে পারে।</p>}
      {state.status === 'error' && <p className="empty">{state.message}</p>}
      {state.status === 'found' && state.rows.map((r, i) => (
        <article key={i} className="result-card">
          <h3>{r.name}</h3>
          {r.serial ? <p>ক্রমিক নম্বর: {r.serial} ({r.gender === 'female' ? 'মহিলা' : 'পুরুষ'})</p> : null}
          <p>ভোটার নম্বর: {r.voter_no || '—'}</p>
          {r.father ? <p>পিতা: {r.father}</p> : null}
          {r.mother ? <p>মাতা: {r.mother}</p> : null}
          <p>কেন্দ্র: {r.centre || s.pollingCentre || 'শীঘ্রই জানানো হবে'}</p>
          <p>ওয়ার্ড: {r.ward || s.ward}</p>
        </article>
      ))}
    </SubPage>
  )
}

function ComplaintPage({ go }) {
  const [form, setForm] = useState({ name: '', mobile: '', area: '', category: 'রাস্তা ও যোগাযোগ', details: '' })
  const [tracking, setTracking] = useState('')
  const [err, setErr] = useState('')
  const [check, setCheck] = useState({ tracking: '', mobile: '' })
  const [status, setStatus] = useState(null)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!supabase) { setErr('অনলাইন জমা এখনো চালু হয়নি।'); return }
    supabase.rpc('cleanup_complaints').then(() => {}, () => {});
    const { data, error } = await supabase.rpc('submit_complaint', {
      p_name: form.name, p_mobile: form.mobile, p_area: form.area,
      p_category: form.category, p_details: form.details,
    })
    if (error) setErr('জমা দিতে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।')
    else setTracking(data)
  }

  async function checkStatus(e) {
    e.preventDefault(); setStatus(null)
    if (!supabase) return
    const { data, error } = await supabase.rpc('complaint_status', {
      p_tracking: check.tracking.trim(), p_mobile: check.mobile.trim(),
    })
    if (error || !data || !data.length) setStatus({ error: 'ট্র্যাকিং নম্বর বা মোবাইল নম্বর মিলছে না।' })
    else setStatus(data[0])
  }

  return (
    <SubPage title="অভিযোগ জানান" go={go}>
      {tracking ? (
        <>
          <p className="success">✅ আপনার অভিযোগ জমা হয়েছে। ধন্যবাদ।</p>
          <p className="tracking-box">আপনার ট্র্যাকিং নম্বর:<br /><strong>{tracking}</strong><br />
            <small>এই নম্বরটি সেভ করে রাখুন। পরে মোবাইল নম্বরসহ দিলে অভিযোগের অবস্থা দেখতে পাবেন।</small></p>
        </>
      ) : (
        <>
          <p>এলাকার যেকোনো সমস্যা জানান। আমরা বিষয়টি পর্যালোচনা করব।</p>
          <form className="form" onSubmit={submit}>
            <label>আপনার নাম<input value={form.name} onChange={set('name')} required /></label>
            <label>মোবাইল নম্বর<input value={form.mobile} onChange={set('mobile')} required inputMode="tel" /></label>
            <label>গ্রাম / এলাকা<input value={form.area} onChange={set('area')} required /></label>
            <label>সমস্যার ধরন
              <select value={form.category} onChange={set('category')}>
                <option>রাস্তা ও যোগাযোগ</option><option>পানি ও জলাবদ্ধতা</option>
                <option>ভাতা ও সরকারি সহায়তা</option><option>শিক্ষা</option>
                <option>স্বাস্থ্য</option><option>অন্যান্য</option>
              </select>
            </label>
            <label>বিস্তারিত লিখুন<textarea rows="5" value={form.details} onChange={set('details')} required /></label>
            {err && <p className="empty">{err}</p>}
            <button className="big-btn gold" type="submit">অভিযোগ জমা দিন</button>
          </form>
        </>
      )}
      <section className="section">
        <h2>অভিযোগের অবস্থা দেখুন</h2>
        <form className="form" onSubmit={checkStatus}>
          <label>ট্র্যাকিং নম্বর<input value={check.tracking} required placeholder="CMP-1001"
            onChange={(e) => setCheck({ ...check, tracking: e.target.value })} /></label>
          <label>মোবাইল নম্বর<input value={check.mobile} required inputMode="tel"
            onChange={(e) => setCheck({ ...check, mobile: e.target.value })} /></label>
          <button className="big-btn outline" type="submit">অবস্থা দেখুন</button>
        </form>
        {status?.error && <p className="empty">{status.error}</p>}
        {status && !status.error && (
          <article className="result-card">
            <h3>{status.tracking_no} — অবস্থা: {status.status}</h3>
            {status.admin_note && <p>আপডেট: {status.admin_note}</p>}
            {(status.timeline || []).map((t, i) => (
              <p key={i}>• {t.status}{t.note ? ` — ${t.note}` : ''}<br />
                <small>{new Date(t.created_at).toLocaleString('bn-BD')}</small></p>
            ))}
          </article>
        )}
      </section>
    </SubPage>
  )
}

function VoteRulesPage({ s, go }) {
  const steps = [
    ['🪪', 'ভোটার স্লিপ ও NID নিন', 'ভোটের দিন ভোটার স্লিপ আর জাতীয় পরিচয়পত্র (NID) সাথে নিয়ে নিজের ভোটকেন্দ্রে যান।'],
    ['🚶', 'লাইনে দাঁড়ান', 'কেন্দ্রে পৌঁছে শান্তভাবে লাইনে দাঁড়ান। কর্মকর্তাদের নির্দেশনা মেনে চলুন।'],
    ['✅', 'পরিচয় যাচাই', 'কর্মকর্তা আপনার নাম ও পরিচয় যাচাই করবেন। নাম মিললে স্বাক্ষর বা টিপসই দিতে হতে পারে।'],
    ['📄', 'ব্যালট পেপার নিন', 'যাচাই শেষে ব্যালট পেপার বুঝে নিন। ব্যালটে কোনো দাগ বা ছেঁড়া থাকলে সাথে সাথে কর্মকর্তাকে জানান।'],
    ['🗳️', 'গোপন বুথে সিল দিন', 'গোপন বুথে গিয়ে আপনার পছন্দের প্রার্থীর প্রতীকের পাশের ঘরে স্পষ্ট করে সিল দিন। একটি ব্যালটে একটিই সিল দেবেন।'],
    ['📦', 'ভাঁজ করে বাক্সে ফেলুন', 'সিল দেওয়ার পর ব্যালটটি ভাঁজ করে নির্দিষ্ট ব্যালট বাক্সে ফেলুন।'],
    ['☝️', 'আঙুলে কালি', 'ভোট শেষে আঙুলে অমোচনীয় কালি দেওয়া হবে। এরপর শান্তভাবে কেন্দ্র ত্যাগ করুন।'],
  ]
  return (
    <SubPage title="ভোট দেওয়ার নিয়ম" go={go}>
      <p className="note">ধাপে ধাপে সহজ নিয়ম — প্রতিটি ধাপের পাশে ছবি দেখে বুঝে নিন।</p>
      {steps.map(([icon, title, body], i) => (
        <article key={title} className="vote-step" style={{ animationDelay: `${i * 0.12}s` }}>
          <div className="vote-anim" aria-hidden="true"><span>{icon}</span></div>
          <div>
            <h3>{bn(i + 1)}. {title}</h3>
            <p>{body}</p>
          </div>
        </article>
      ))}
      {s.pollingCentre && (
        <p className="empty">আপনার ভোটকেন্দ্র: <strong>{s.pollingCentre}</strong>
          {s.pollingMap && <> — <a href={s.pollingMap} target="_blank" rel="noreferrer">📍 গুগল ম্যাপে দেখুন</a></>}
        </p>
      )}
      <p className="empty">মনে রাখবেন: ভোট আপনার অধিকার। কেউ জোর করে ভোট চাইলে বা বাধা দিলে কেন্দ্রের দায়িত্বপ্রাপ্ত কর্মকর্তাকে জানান।</p>
    </SubPage>
  )
}

function VisitorStats() {
  const [stats, setStats] = useState(null)
  const [shown, setShown] = useState({ total: 0, today: 0 })
  useEffect(() => {
    if (!supabase) return
    let alive = true
    const load = async (count) => {
      const { data } = await supabase.rpc(count ? 'increment_visit' : 'get_visits')
      if (alive && data?.[0]) setStats(data[0])
    }
    const counted = sessionStorage.getItem('visitCounted')
    load(!counted)
    if (!counted) sessionStorage.setItem('visitCounted', '1')
    const t = setInterval(() => load(false), 30000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  useEffect(() => {
    if (!stats) return
    const from = { ...shown }
    const start = performance.now()
    let raf
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 900)
      setShown({
        total: Math.round(from.total + (stats.total - from.total) * k),
        today: Math.round(from.today + (stats.today - from.today) * k),
      })
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats])
  if (!stats) return null
  return (
    <div className="visitor-stats">
      <div><strong>{bn(shown.total)}</strong><small>মোট ভিজিটর</small></div>
      <div><strong>{bn(shown.today)}</strong><small>আজকের ভিজিটর</small></div>
    </div>
  )
}

function Footer({ s, go }) {
  return (
    <footer className="footer">
      <VisitorStats />
      <div className="creator">
        <img src={s.creatorPhoto} alt={s.creatorName} />
        <div>
          <p>Design and developed by</p>
          <strong>{s.creatorName}</strong>
          {s.creatorFacebook && (
            <p className="follow-row">আমাকে ফলো করুন{' '}
              <a className="fb-link" href={s.creatorFacebook} target="_blank" rel="noreferrer" aria-label="Facebook">f</a>
            </p>
          )}
        </div>
      </div>
      <p className="disclaimer">এটি প্রার্থীর ব্যক্তিগত প্রচারণা ওয়েবসাইট; সরকারি ওয়েবসাইট নয়।</p>
      <button className="link-btn" onClick={() => go('admin')}>অ্যাডমিন প্রবেশ</button>
    </footer>
  )
}

function BottomNav({ page, go }) {
  const items = [
    ['home', '🏠', 'হোম'],
    ['slip', '🔍', 'ভোটার স্লিপ'],
    ['complaint', '💬', 'অভিযোগ'],
    ['photos', '📷', 'ছবি'],
    ['videos', '🎥', 'ভিডিও'],
  ]
  return (
    <nav className="bottom-nav">
      {items.map(([p, icon, label]) => (
        <button key={p} className={page === p ? 'on' : ''} onClick={() => go(p)}>
          <span>{icon}</span>{label}
        </button>
      ))}
    </nav>
  )
}
