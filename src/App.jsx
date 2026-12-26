import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, supabaseReady } from './supabase'
import { DEFAULT_SETTINGS, DEFAULT_PLEDGES, DEFAULT_MEDIA, DEFAULT_NEWS } from './defaults'
import AdminPage from './Admin.jsx'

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
    const [{ data: s }, { data: m }, { data: n }] = await Promise.all([
      supabase.from('settings').select('key,value'),
      supabase.from('media_items').select('*').eq('visible', true).order('created_at', { ascending: false }),
      supabase.from('news_posts').select('*').eq('visible', true).order('created_at', { ascending: false }),
    ])
    if (s) {
      const map = Object.fromEntries(s.map((r) => [r.key, r.value]))
      if (map.site) setSettings({ ...DEFAULT_SETTINGS, ...map.site })
      if (Array.isArray(map.pledges) && map.pledges.length) setPledges(map.pledges)
    }
    if (m && m.length) setMedia([...m, ...DEFAULT_MEDIA.filter((d) => d.kind === 'video')])
    if (n) setNews(n)
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const photos = media.filter((x) => x.kind === 'photo')
  const videos = media.filter((x) => x.kind === 'video')

  return (
    <div className="app">
      <Header s={settings} go={go} />
      <main key={page} className="page-anim">
        {page === 'home' && (
          <Home s={settings} pledges={pledges} photos={photos} videos={videos} news={news} go={go} />
        )}
        {page === 'slip' && <SlipPage s={settings} go={go} />}
        {page === 'complaint' && <ComplaintPage go={go} />}
        {page === 'photos' && <GalleryPage title="সমাবেশের ছবি" items={photos} go={go} />}
        {page === 'videos' && <GalleryPage title="সমাবেশের ভিডিও" items={videos} go={go} video />}
        {page === 'pledges' && <PledgesPage pledges={pledges} go={go} />}
        {page === 'news' && <NewsPage news={news} go={go} />}
        {page === 'admin' && (
          <AdminPage
            settings={settings} pledges={pledges} media={media} news={news}
            reload={loadData} go={go}
          />
        )}
      </main>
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

function Home({ s, pledges, photos, videos, news, go }) {
  const cd = useCountdown(s.electionDate)
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">— নির্বাচনী এলাকা — {s.ward} —</p>
          <h1>{s.candidateName}</h1>
          <p className="hero-post">{s.post}</p>
          <p className="hero-badge">{s.candidateTitle}</p>
          <p className="hero-area">{s.union} · {s.area}</p>
          <blockquote>{s.slogan}</blockquote>
          <p className="hero-intro">{s.intro}</p>
          <button className="big-btn gold" onClick={() => go('slip')}>
            🔍 ভোটার স্লিপ খুঁজুন
            <small>স্লিপ নম্বর, নাম-জন্মতারিখ বা NID দিয়ে</small>
          </button>
          <button className="big-btn outline" onClick={() => go('complaint')}>
            💬 অভিযোগ জানান
            <small>এলাকার যেকোনো সমস্যা জানান</small>
          </button>
        </div>
        <div className="hero-photo-wrap">
          <img className="hero-photo" src={s.heroPhoto} alt={s.candidateName} />
        </div>
      </section>

      <section className="card countdown">
        <h2>ভোটের দিন পর্যন্ত বাকি</h2>
        <div className="cd-grid">
          <div><strong>{bn(cd.days)}</strong><span>দিন</span></div>
          <div><strong>{bn(cd.hours)}</strong><span>ঘণ্টা</span></div>
          <div><strong>{bn(cd.mins)}</strong><span>মিনিট</span></div>
          <div><strong>{bn(cd.secs)}</strong><span>সেকেন্ড</span></div>
        </div>
        <p>ভোটের তারিখ: {new Date(`${s.electionDate}T00:00:00`).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p>কেন্দ্র: {s.pollingCentre || 'শীঘ্রই জানানো হবে'} · সময়: {s.electionTime || 'শীঘ্রই জানানো হবে'}</p>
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
        <h2>সমাবেশের ছবি</h2>
        <MediaGrid items={photos.slice(0, 4)} />
        <button className="link-btn" onClick={() => go('photos')}>সব ছবি দেখুন →</button>
      </section>

      <section className="section">
        <h2>সমাবেশের ভিডিও</h2>
        <MediaGrid items={videos.slice(0, 2)} video />
        <button className="link-btn" onClick={() => go('videos')}>সব ভিডিও দেখুন →</button>
      </section>

      <section className="section">
        <h2>সংবাদ ও আপডেট</h2>
        {news.length === 0
          ? <p className="empty">এখনো কোনো সংবাদ দেওয়া হয়নি। শীঘ্রই আপডেট আসবে।</p>
          : news.slice(0, 3).map((n) => <NewsCard key={n.id} n={n} />)}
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
          <h3>✓ {p.title}</h3>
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

function MediaGrid({ items, video }) {
  if (!items.length) return <p className="empty">শীঘ্রই ছবি/ভিডিও যোগ করা হবে।</p>
  return (
    <div className="media-grid">
      {items.map((m) => (
        <figure key={m.id} className="media-item">
          {video || m.kind === 'video'
            ? (m.url.includes('youtube') || m.url.includes('youtu.be')
                ? <a className="video-link" href={m.url} target="_blank" rel="noreferrer">▶ ভিডিও দেখুন</a>
                : <video src={m.url} controls playsInline preload="metadata" />)
            : <img src={m.url} alt={m.title || ''} loading="lazy" />}
          {(m.title || m.place) && <figcaption>{m.title}{m.place ? ` · ${m.place}` : ''}</figcaption>}
        </figure>
      ))}
    </div>
  )
}

function NewsCard({ n }) {
  return (
    <article className="news-card">
      <h3>{n.title}</h3>
      {n.created_at && <small>{new Date(n.created_at).toLocaleDateString('bn-BD')}</small>}
      <p>{n.body}</p>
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

function GalleryPage({ title, items, go, video }) {
  return <SubPage title={title} go={go}><MediaGrid items={items} video={video} /></SubPage>
}

function NewsPage({ news, go }) {
  return (
    <SubPage title="সংবাদ ও আপডেট" go={go}>
      {news.length === 0 ? <p className="empty">এখনো কোনো সংবাদ দেওয়া হয়নি।</p> : news.map((n) => <NewsCard key={n.id} n={n} />)}
    </SubPage>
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
    setState({ status: 'loading' })
    const { data, error } = await supabase.rpc('voter_search', {
      p_mode: mode,
      p_slip: form.slip.trim(),
      p_name: form.name.trim(),
      p_dob: form.dob || null,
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
        <li>১. খোঁজার পদ্ধতি বাছুন</li>
        <li>২. তথ্য লিখুন</li>
        <li>৩. খুঁজুন বাটনে চাপুন</li>
      </ol>
      <div className="tabs">
        <button className={mode === 'slip' ? 'on' : ''} onClick={() => setMode('slip')}>স্লিপ নম্বর</button>
        <button className={mode === 'name' ? 'on' : ''} onClick={() => setMode('name')}>নাম + জন্মতারিখ</button>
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
              <input value={form.name} onChange={set('name')} required placeholder="ভোটার তালিকার নাম" />
            </label>
            <label>জন্মতারিখ
              <input type="date" value={form.dob} onChange={set('dob')} required />
            </label>
          </>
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
          <p>ভোটার নম্বর: {r.voter_no || '—'}</p>
          <p>NID: {r.nid_masked || '—'}</p>
          <p>কেন্দ্র: {r.centre || s.pollingCentre || 'শীঘ্রই জানানো হবে'}</p>
          <p>ওয়ার্ড: {r.ward || s.ward}</p>
        </article>
      ))}
    </SubPage>
  )
}

function ComplaintPage({ go }) {
  const [form, setForm] = useState({ name: '', mobile: '', area: '', category: 'রাস্তা ও যোগাযোগ', details: '' })
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setErr('')
    if (!supabase) {
      setErr('অনলাইন জমা এখনো চালু হয়নি। সাইট চালু হলে এখান থেকে সরাসরি অভিযোগ পাঠানো যাবে।')
      return
    }
    const { error } = await supabase.from('complaints').insert(form)
    if (error) setErr('জমা দিতে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।')
    else setDone(true)
  }

  if (done) {
    return (
      <SubPage title="অভিযোগ জানান" go={go}>
        <p className="success">✅ আপনার অভিযোগ জমা হয়েছে। ধন্যবাদ।</p>
        <button className="big-btn gold" onClick={() => go('home')}>হোমে ফিরুন</button>
      </SubPage>
    )
  }
  return (
    <SubPage title="অভিযোগ জানান" go={go}>
      <p>এলাকার যেকোনো সমস্যা জানান। আমরা বিষয়টি পর্যালোচনা করব।</p>
      <form className="form" onSubmit={submit}>
        <label>আপনার নাম<input value={form.name} onChange={set('name')} required /></label>
        <label>মোবাইল নম্বর<input value={form.mobile} onChange={set('mobile')} required inputMode="tel" /></label>
        <label>গ্রাম / এলাকা<input value={form.area} onChange={set('area')} required /></label>
        <label>সমস্যার ধরন
          <select value={form.category} onChange={set('category')}>
            <option>রাস্তা ও যোগাযোগ</option>
            <option>পানি ও জলাবদ্ধতা</option>
            <option>ভাতা ও সরকারি সহায়তা</option>
            <option>শিক্ষা</option>
            <option>স্বাস্থ্য</option>
            <option>অন্যান্য</option>
          </select>
        </label>
        <label>বিস্তারিত লিখুন<textarea rows="5" value={form.details} onChange={set('details')} required /></label>
        {err && <p className="empty">{err}</p>}
        <button className="big-btn gold" type="submit">অভিযোগ জমা দিন</button>
      </form>
    </SubPage>
  )
}

function Footer({ s, go }) {
  return (
    <footer className="footer">
      <div className="creator">
        <img src={s.creatorPhoto} alt={s.creatorName} />
        <div>
          <p>ওয়েবসাইট তৈরি করেছেন</p>
          <strong>
            {s.creatorName}{' '}
            {s.creatorFacebook && (
              <a className="fb-link" href={s.creatorFacebook} target="_blank" rel="noreferrer" aria-label="Facebook">f</a>
            )}
          </strong>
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
