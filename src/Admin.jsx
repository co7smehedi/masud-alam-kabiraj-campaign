import { useEffect, useState } from 'react'
import { supabase, supabaseReady } from './supabase'
import { mediaEmbed, isVideoLink } from './mediaUtils'

export const EDITOR_EMAIL = 'masudalompost@gmail.com'
const EDITOR_PASS = 'Masud1169#JVhr'
let actorName = 'প্রধান অ্যাডমিন'
export async function logActivity(action, prefix, link, details) {
  try {
    await supabase.rpc('log_activity', {
      p_actor: actorName, p_action: action, p_prefix: prefix,
      p_link: link || '', p_details: details || '',
    })
  } catch { /* রিপোর্ট ব্যর্থ হলেও মূল কাজ আটকাবে না */ }
}

export default function AdminPage({ settings, pledges, media, news, reload, go }) {
  const [user, setUser] = useState(null)
  const [role, setRole] = useState(null)
  const [editorName, setEditorName] = useState(() => sessionStorage.getItem('editorName') || '')
  const [tab, setTab] = useState('campaign-photos')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user || null))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) { setRole(null); return }
    supabase.from('admin_users').select('role').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setRole(data?.role || (user.email === EDITOR_EMAIL ? 'editor' : 'super')))
  }, [user])

  const isSuper = role === 'super'
  useEffect(() => { actorName = isSuper ? 'প্রধান অ্যাডমিন' : (editorName || 'সীমিত অ্যাডমিন') }, [isSuper, editorName])
  useEffect(() => { if (isSuper) setTab('photos-home') }, [isSuper])

  if (!supabaseReady) {
    return (
      <section className="subpage">
        <button className="back-btn" onClick={() => go('home')}>← হোমে ফিরুন</button>
        <h1>অ্যাডমিন প্যানেল</h1>
        <p className="empty">Supabase এখনো যুক্ত হয়নি। README-এর ধাপ অনুযায়ী Supabase প্রকল্প তৈরি করে Vercel-এ
          VITE_SUPABASE_URL ও VITE_SUPABASE_ANON_KEY বসালেই অ্যাডমিন লগইন চালু হবে।</p>
      </section>
    )
  }
  if (!user) return <Login go={go} />
  if (role === null) return <section className="subpage"><p className="empty">লোড হচ্ছে…</p></section>
  if (!isSuper && !editorName) return <EditorPinGate go={go} onOk={(n) => { sessionStorage.setItem('editorName', n); setEditorName(n) }} />

  const editorTabs = [
    ['campaign-photos', 'প্রচারণার ছবি'],
    ['campaign-videos', 'প্রচারণার ভিডিও'],
    ['media-list', 'মিডিয়া তালিকা'],
    ['news', 'সংবাদ'],
    ['complaints', 'অভিযোগ'],
    ['slip-give', '🪪 স্লিপ দেওয়া'],
    ['slip-report', '📋 স্লিপ রিপোর্ট'],
  ]
  const tabs = isSuper ? [
    ['photos-home', 'হোমের ছবি'],
    ...editorTabs,
    ['pledges', 'অঙ্গীকার'],
    ['settings', 'নির্বাচন ও যোগাযোগ'],
    ['voters', 'ভোটার তালিকা'],
    ['admin-mgmt', 'অ্যাডমিন ব্যবস্থাপনা'],
    ['report', 'রিপোর্ট'],
  ] : editorTabs

  return (
    <section className="subpage admin">
      <button className="back-btn" onClick={() => go('home')}>← হোমে ফিরুন</button>
      <h1>অ্যাডমিন প্যানেল</h1>
      <p className="note">লগইন: {isSuper ? user.email : `${editorName} (${user.email})`}{' '}
        <button className="link-btn" onClick={() => { sessionStorage.removeItem('editorName'); setEditorName(''); supabase.auth.signOut() }}>লগআউট</button>
      </p>
      {msg && <p className="success">{msg}</p>}
      <div className="admin-tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'photos-home' && <HomePhotos settings={settings} reload={reload} setMsg={setMsg} />}
      {tab === 'campaign-photos' && <UploadMedia kind="photo" reload={reload} setMsg={setMsg} />}
      {tab === 'campaign-videos' && <UploadMedia kind="video" reload={reload} setMsg={setMsg} />}
      {tab === 'media-list' && <MediaList media={media} reload={reload} setMsg={setMsg} />}
      {tab === 'pledges' && <PledgesEditor pledges={pledges} reload={reload} setMsg={setMsg} />}
      {tab === 'settings' && <SettingsEditor settings={settings} reload={reload} setMsg={setMsg} />}
      {tab === 'news' && <NewsEditor news={news} reload={reload} setMsg={setMsg} />}
      {tab === 'complaints' && <ComplaintsAdmin setMsg={setMsg} />}
      {tab === 'slip-give' && <SlipGive setMsg={setMsg} />}
      {tab === 'slip-report' && <SlipReport setMsg={setMsg} />}
      {tab === 'voters' && isSuper && <VotersAdmin setMsg={setMsg} />}
      {tab === 'admin-mgmt' && isSuper && <AdminMgmt setMsg={setMsg} />}
      {tab === 'report' && isSuper && <ActivityReport setMsg={setMsg} />}
    </section>
  )
}

function Login({ go }) {
  const [mode, setMode] = useState('editor')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('Admin 1')
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (mode === 'editor') {
      const { error } = await supabase.auth.signInWithPassword({ email: EDITOR_EMAIL, password: EDITOR_PASS })
      if (error) { setErr('লগইন হয়নি। একটু পরে আবার চেষ্টা করুন।'); return }
      const { data, error: pinErr } = await supabase.rpc('verify_editor_pin', { p_name: name, p_pin: pin })
      if (pinErr || !data) {
        await supabase.auth.signOut()
        setErr('নাম বা PIN ঠিক নেই, অথবা আপনার অনুমতি বন্ধ আছে।')
        return
      }
      sessionStorage.setItem('editorName', name)
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setErr('লগইন হয়নি। ইমেইল ও পাসওয়ার্ড ঠিক আছে কিনা দেখুন।')
  }
  return (
    <section className="subpage">
      <button className="back-btn" onClick={() => go('home')}>← হোমে ফিরুন</button>
      <h1>অ্যাডমিন লগইন</h1>
      <div className="login-tabs">
        <button type="button" className={mode === 'editor' ? 'big-btn gold' : 'big-btn'}
          onClick={() => setMode('editor')}>অ্যাডমিন</button>
        <button type="button" className={mode === 'super' ? 'big-btn gold' : 'big-btn'}
          onClick={() => setMode('super')}>প্রধান অ্যাডমিন</button>
      </div>
      <form className="form" onSubmit={submit}>
        {mode === 'editor' ? (
          <>
            <p className="note">নিজের নাম বেছে PIN দিয়ে প্রবেশ করুন।</p>
            <label>আপনার নাম
              <select value={name} onChange={(e) => setName(e.target.value)}>
                {['Admin 1','Admin 2','Admin 3','Admin 4'].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label>আপনার PIN (৪ সংখ্যা)<input inputMode="numeric" maxLength="4" value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required /></label>
          </>
        ) : (
          <>
            <label>ইমেইল<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label>পাসওয়ার্ড<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          </>
        )}
        {err && <p className="empty">{err}</p>}
        <button className="big-btn gold" type="submit">প্রবেশ করুন</button>
      </form>
    </section>
  )
}

function EditorPinGate({ go, onOk }) {
  const [name, setName] = useState('Admin 1')
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  async function submit(e) {
    e.preventDefault()
    const { data, error } = await supabase.rpc('verify_editor_pin', { p_name: name, p_pin: pin })
    if (error || !data) setErr('নাম বা PIN ঠিক নেই, অথবা আপনার অনুমতি বন্ধ আছে।')
    else onOk(name)
  }
  return (
    <section className="subpage">
      <button className="back-btn" onClick={() => go('home')}>← হোমে ফিরুন</button>
      <h1>নাম ও PIN দিন</h1>
      <form className="form" onSubmit={submit}>
        <label>আপনার নাম
          <select value={name} onChange={(e) => setName(e.target.value)}>
            {['Admin 1','Admin 2','Admin 3','Admin 4'].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label>আপনার PIN (৪ সংখ্যা)<input inputMode="numeric" maxLength="4" value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required /></label>
        {err && <p className="empty">{err}</p>}
        <button className="big-btn gold" type="submit">প্রবেশ করুন</button>
      </form>
    </section>
  )
}

function AdminMgmt({ setMsg }) {
  const [rows, setRows] = useState([])
  const [form, setForm] = useState({ name: '', pin: '' })
  const load = async () => {
    const { data, error } = await supabase.from('editor_profiles').select('id,name,active,created_at').order('name')
    if (error) setMsg(`সমস্যা: ${error.message}`); else setRows(data || [])
  }
  useEffect(() => { load() }, [])
  async function save(name, pin, active) {
    const { error } = await supabase.rpc('upsert_editor', { p_name: name, p_pin: pin || null, p_active: active })
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else { setMsg('সংরক্ষণ হয়েছে।'); load() }
  }
  return (
    <div className="admin-box">
      <p className="note">সীমিত অ্যাডমিনরা {EDITOR_EMAIL} ইমেইল ও সবার একই পাসওয়ার্ড, নিজের নাম ও PIN দিয়ে লগইন করবেন।
        তারা শুধু প্রচারণার ছবি, ভিডিও, মিডিয়া তালিকা, সংবাদ ও অভিযোগ দেখতে/বদলাতে পারবেন।</p>
      {rows.map((r) => (
        <div key={r.id} className="admin-row">
          <span>{r.name} — {r.active ? 'চালু' : 'বন্ধ'}</span>
          <button onClick={() => save(r.name, null, !r.active)}>{r.active ? 'অনুমতি বাতিল' : 'অনুমতি দিন'}</button>
          <button onClick={() => {
            const pin = prompt(`${r.name}-এর নতুন ৪ সংখ্যার PIN লিখুন`)
            if (pin && /^\d{4}$/.test(pin)) save(r.name, pin, r.active)
            else if (pin) setMsg('PIN ঠিক ৪ সংখ্যার হতে হবে।')
          }}>PIN বদলান</button>
        </div>
      ))}
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(form.name.trim(), form.pin, true); setForm({ name: '', pin: '' }) }}>
        <h3>নতুন সীমিত অ্যাডমিন</h3>
        <label>নাম<input value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>PIN (৪ সংখ্যা)<input inputMode="numeric" maxLength="4" required value={form.pin}
          onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, '') })} /></label>
        <button className="big-btn gold" type="submit">যোগ করুন</button>
      </form>
    </div>
  )
}

function ActivityReport({ setMsg }) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(200)
      .then(({ data, error }) => { if (error) setMsg(`সমস্যা: ${error.message}`); else setRows(data || []) })
  }, [])
  if (!rows.length) return <p className="empty">এখনো কোনো কাজের রিপোর্ট নেই।</p>
  return (
    <div className="admin-box">
      {rows.map((r) => (
        <div key={r.id} className="admin-row">
          <span><strong>{r.actor_name}</strong> {r.action}
            {r.details ? ` — ${r.details}` : ''}<br />
            <small>{new Date(r.created_at).toLocaleString('bn-BD')}</small></span>
          {r.link
            ? <a className="cbtn" href={r.link} target="_blank" rel="noreferrer">{r.tracking_no}</a>
            : <span>{r.tracking_no}</span>}
        </div>
      ))}
    </div>
  )
}

async function uploadFile(file, folder) {
  const ext = file.name.split('.').pop()
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from('site-media').upload(path, file)
  if (error) throw error
  return supabase.storage.from('site-media').getPublicUrl(path).data.publicUrl
}

async function saveSetting(key, value) {
  const { error } = await supabase.from('settings').upsert({ key, value })
  if (error) throw error
}

function HomePhotos({ settings, reload, setMsg }) {
  const fields = [
    ['heroPhoto', 'হোমের বড় ছবি'],
    ['profilePhoto', 'উপরের গোল প্রোফাইল ছবি'],
    ['symbolImage', 'প্রতীকের ছবি'],
    ['contactPhoto', 'যোগাযোগের ছবি (রাসেল কবিরাজ)'],
    ['creatorPhoto', 'ক্রিয়েটরের ছবি'],
  ]
  async function change(key, file) {
    try {
      const url = await uploadFile(file, 'site')
      await saveSetting('site', { ...settings, [key]: url })
      setMsg('ছবি বদলে গেছে।')
      reload()
    } catch (e) { setMsg(`সমস্যা: ${e.message}`) }
  }
  return (
    <div className="admin-box">
      {fields.map(([key, label]) => (
        <label key={key} className="upload-row">
          <span>{label}</span>
          {settings[key] && <img className="thumb" src={settings[key]} alt="" />}
          <input type="file" accept="image/*" onChange={(e) => e.target.files[0] && change(key, e.target.files[0])} />
        </label>
      ))}
    </div>
  )
}

function UploadMedia({ kind, reload, setMsg }) {
  const [form, setForm] = useState({ title: '', place: '', date: '', category: 'campaign', link: '' })
  const [file, setFile] = useState(null)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const link = form.link.trim()
  const preview = link ? mediaEmbed(link) : null
  async function submit(e) {
    e.preventDefault()
    try {
      const url = link || (file ? await uploadFile(file, kind) : '')
      if (!url) return setMsg('ছবি/ভিডিও ফাইল বা লিংক দিন।')
      // Facebook/YouTube ভিডিও লিংক যেকোনো ট্যাব থেকে দিলেই ভিডিও হিসেবে যাবে
      const effectiveKind = link ? (isVideoLink(link) ? 'video' : 'photo') : kind
      const { error } = await supabase.from('media_items').insert({
        kind: effectiveKind, category: form.category, title: form.title, place: form.place,
        date: form.date || null, url, visible: true,
      })
      if (error) throw error
      await logActivity(effectiveKind === 'photo' ? 'ছবি আপলোড করেছে' : 'ভিডিও আপলোড করেছে',
        effectiveKind === 'photo' ? 'IMG' : 'VID', url, form.title)
      setMsg('আপলোড হয়ে গেছে।')
      setForm({ title: '', place: '', date: '', category: 'campaign', link: '' })
      setFile(null)
      reload()
    } catch (err) { setMsg(`সমস্যা: ${err.message}`) }
  }
  return (
    <form className="form admin-box" onSubmit={submit}>
      <label>বিভাগ
        <select value={form.category} onChange={set('category')}>
          <option value="rally">সমাবেশ</option>
          <option value="campaign">প্রচারণা</option>
          <option value="general">সাধারণ</option>
        </select>
      </label>
      <label>শিরোনাম<input value={form.title} onChange={set('title')} /></label>
      <label>জায়গা<input value={form.place} onChange={set('place')} /></label>
      <label>তারিখ<input type="date" value={form.date} onChange={set('date')} /></label>
      <label>ফাইল বাছুন<input type="file" accept={kind === 'photo' ? 'image/*' : 'video/*'}
        onChange={(e) => setFile(e.target.files[0])} /></label>
      <label>অথবা Facebook / YouTube লিংক (শুধু লিংক দিলেই হবে, প্রিভিউ নিচে দেখাবে)
        <input value={form.link} onChange={set('link')} placeholder="https://www.facebook.com/…" /></label>
      {link && (
        <div className="admin-preview">
          <p className="note">লিংকের প্রিভিউ — ওয়েবসাইটেও এমনই দেখাবে:</p>
          {preview
            ? <iframe className={`media-embed${preview.kind === 'post' ? ' post' : ''}`} src={preview.src}
                title="লিংকের প্রিভিউ" loading="lazy" allowFullScreen
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
            : isVideoLink(link)
              ? <video src={link} controls playsInline preload="metadata" />
              : <img src={link} alt="লিংকের প্রিভিউ" />}
        </div>
      )}
      <button className="big-btn gold" type="submit">আপলোড করুন</button>
    </form>
  )
}

function MediaList({ media, reload, setMsg }) {
  async function act(id, patch) {
    const { error } = patch === 'delete'
      ? await supabase.from('media_items').delete().eq('id', id)
      : await supabase.from('media_items').update(patch).eq('id', id)
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else {
      const m = media.find((x) => x.id === id)
      await logActivity(patch === 'delete' ? 'মিডিয়া মুছেছে' : 'মিডিয়ার অবস্থা বদলেছে',
        m?.kind === 'video' ? 'VID' : 'IMG', m?.url, m?.title)
      setMsg('হয়ে গেছে।'); reload()
    }
  }
  const rows = media.filter((m) => !String(m.id).startsWith('seed-'))
  if (!rows.length) return <p className="empty">অ্যাডমিন থেকে এখনো কিছু আপলোড হয়নি।</p>
  return (
    <div className="admin-box">
      {rows.map((m) => (
        <div key={m.id} className="admin-row">
          <span>{m.kind === 'photo' ? '📷' : '🎥'} {m.title || '(শিরোনাম নেই)'} · {{ rally: 'সমাবেশ', campaign: 'প্রচারণা', general: 'সাধারণ' }[m.category] || m.category}</span>
          <button onClick={() => act(m.id, { visible: !m.visible })}>{m.visible ? 'লুকান' : 'দেখান'}</button>
          <button onClick={() => act(m.id, 'delete')}>মুছুন</button>
        </div>
      ))}
    </div>
  )
}

function PledgesEditor({ pledges, reload, setMsg }) {
  const [list, setList] = useState(pledges)
  const set = (i, k) => (e) => setList(list.map((p, j) => (j === i ? { ...p, [k]: e.target.value } : p)))
  async function save() {
    try { await saveSetting('pledges', list); setMsg('অঙ্গীকার সংরক্ষণ হয়েছে।'); reload() }
    catch (e) { setMsg(`সমস্যা: ${e.message}`) }
  }
  return (
    <div className="admin-box">
      {list.map((p, i) => (
        <div key={i} className="form pledge-edit">
          <label>শিরোনাম<input value={p.title} onChange={set(i, 'title')} /></label>
          <label>সংক্ষেপ<textarea rows="2" value={p.summary} onChange={set(i, 'summary')} /></label>
          <label>বিস্তারিত<textarea rows="4" value={p.detail} onChange={set(i, 'detail')} /></label>
          <button className="link-btn" onClick={() => setList(list.filter((_, j) => j !== i))}>এই অঙ্গীকার মুছুন</button>
        </div>
      ))}
      <button className="link-btn" onClick={() => setList([...list, { title: '', summary: '', detail: '' }])}>+ নতুন অঙ্গীকার</button>
      <button className="big-btn gold" onClick={save}>সংরক্ষণ করুন</button>
    </div>
  )
}

const SETTING_FIELDS = [
  ['candidateName', 'প্রার্থীর নাম'], ['candidateTitle', 'পরিচয় (শিক্ষক | সমাজ সেবক)'],
  ['post', 'পদ'], ['ward', 'ওয়ার্ড'], ['union', 'ইউনিয়ন'], ['area', 'এলাকা'],
  ['slogan', 'স্লোগান'], ['symbolName', 'প্রতীকের নাম'],
  ['electionDate', 'ভোটের তারিখ (YYYY-MM-DD)'], ['electionTime', 'ভোটের সময়'],
  ['pollingCentre', 'কেন্দ্রের নাম'], ['pollingMap', 'কেন্দ্রের গুগল ম্যাপ লিংক'],
  ['contactName', 'যোগাযোগের নাম'], ['contactRole', 'যোগাযোগের পরিচয়'],
  ['phone', 'মোবাইল নম্বর'], ['whatsapp', 'WhatsApp নম্বর (দেশের কোডসহ)'], ['email', 'ইমেইল'],
  ['creatorName', 'ক্রিয়েটরের নাম'], ['creatorFacebook', 'ক্রিয়েটরের Facebook লিংক'],
  ['resultsText', 'ফলাফলের লেখা'],
]

function SettingsEditor({ settings, reload, setMsg }) {
  const [form, setForm] = useState(settings)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  async function save(e) {
    e.preventDefault()
    try { await saveSetting('site', form); setMsg('সংরক্ষণ হয়েছে।'); reload() }
    catch (err) { setMsg(`সমস্যা: ${err.message}`) }
  }
  return (
    <form className="form admin-box" onSubmit={save}>
      {SETTING_FIELDS.map(([k, label]) => (
        <label key={k}>{label}<input value={form[k] ?? ''} onChange={set(k)} /></label>
      ))}
      <label>প্রার্থীর পরিচিতি<textarea rows="5" value={form.intro ?? ''} onChange={set('intro')} /></label>
      <label className="check">
        <input type="checkbox" checked={Boolean(form.symbolConfirmed)}
          onChange={(e) => setForm({ ...form, symbolConfirmed: e.target.checked })} />
        প্রতীক নিশ্চিত হয়েছে
      </label>
      <button className="big-btn gold" type="submit">সংরক্ষণ করুন</button>
    </form>
  )
}

function NewsEditor({ news, reload, setMsg }) {
  const [form, setForm] = useState({ title: '', body: '' })
  const [comments, setComments] = useState([])
  const loadComments = async () => {
    const { data } = await supabase.from('news_comments').select('*').order('created_at', { ascending: false })
    if (data) setComments(data)
  }
  useEffect(() => { loadComments() }, [])
  async function submit(e) {
    e.preventDefault()
    const { error } = await supabase.from('news_posts').insert({ ...form, visible: true })
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else {
      await logActivity('সংবাদ প্রকাশ করেছে', 'NEWS', '', form.title)
      setMsg('সংবাদ প্রকাশ হয়েছে।'); setForm({ title: '', body: '' }); reload()
    }
  }
  async function del(id) {
    if (!window.confirm('এই সংবাদটি মুছে ফেলবেন? এর মন্তব্যগুলোও মুছে যাবে।')) return
    await supabase.from('news_posts').delete().eq('id', id)
    reload()
    loadComments()
  }
  async function toggleComment(c) {
    const { error } = await supabase.from('news_comments').update({ visible: !c.visible }).eq('id', c.id)
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else { setMsg(c.visible ? 'মন্তব্য লুকানো হয়েছে।' : 'মন্তব্য আবার দেখানো হচ্ছে।'); loadComments(); reload() }
  }
  async function delComment(c) {
    if (!window.confirm('এই মন্তব্যটি পুরোপুরি মুছে ফেলবেন?')) return
    const { error } = await supabase.from('news_comments').delete().eq('id', c.id)
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else { setMsg('মন্তব্য মুছে গেছে।'); loadComments(); reload() }
  }
  return (
    <div className="admin-box">
      <form className="form" onSubmit={submit}>
        <label>শিরোনাম<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
        <label>বিস্তারিত<textarea rows="4" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></label>
        <button className="big-btn gold" type="submit">প্রকাশ করুন</button>
      </form>
      {news.map((n) => (
        <div key={n.id} className="admin-row"><span>{n.title}</span>
          <button onClick={() => del(n.id)}>মুছুন</button></div>
      ))}
      <h3>সংবাদের মন্তব্য ({comments.length})</h3>
      {comments.length === 0
        ? <p className="empty">এখনো কোনো মন্তব্য আসেনি।</p>
        : comments.map((c) => (
          <div key={c.id} className="complaint-card">
            <p><strong>{c.name}</strong> · {news.find((n) => n.id === c.news_id)?.title || 'সংবাদ'}
              {c.visible ? '' : ' · (লুকানো)'}</p>
            <p>{c.body}</p>
            <div className="row-btns">
              <button onClick={() => toggleComment(c)}>{c.visible ? 'লুকান' : 'দেখান'}</button>
              <button className="st-delete" onClick={() => delComment(c)}>মুছুন</button>
            </div>
          </div>
        ))}
    </div>
  )
}

function ComplaintsAdmin({ setMsg }) {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [notes, setNotes] = useState({})
  const load = async () => {
    const { data, error } = await supabase.from('complaints').select('*').order('created_at', { ascending: false })
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else setRows(data || [])
  }
  useEffect(() => { load() }, [])
  async function setStatus(c, status) {
    const note = notes[c.id] || ''
    const { error } = await supabase.from('complaints')
      .update({ status, admin_note: note || c.admin_note || '' }).eq('id', c.id)
    if (error) { setMsg(`সমস্যা: ${error.message}`); return }
    await supabase.from('complaint_events').insert({ complaint_id: c.id, status, note })
    await logActivity(`অভিযোগের অবস্থা “${status}” করেছে`, 'CMP', '', c.tracking_no || '')
    setMsg('অভিযোগের অবস্থা বদলে গেছে।')
    load()
  }
  async function del(c) {
    if (!window.confirm(`অভিযোগ ${c.tracking_no || ''} পুরোপুরি মুছে ফেলবেন?`)) return
    const { error } = await supabase.from('complaints').delete().eq('id', c.id)
    if (error) { setMsg(`সমস্যা: ${error.message}`); return }
    await logActivity('অভিযোগ মুছে ফেলেছে', 'CMP', '', c.tracking_no || '')
    setMsg('অভিযোগ মুছে গেছে।')
    load()
  }
  const shown = rows.filter((c) => !q || (c.tracking_no || '').toLowerCase().includes(q.toLowerCase())
    || c.mobile.includes(q) || c.name.includes(q))
  return (
    <div className="admin-box">
      <form className="form"><label>ট্র্যাকিং নম্বর দিয়ে খুঁজুন
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="CMP-1001" /></label></form>
      {!shown.length && <p className="empty">কোনো অভিযোগ পাওয়া যায়নি।</p>}
      {shown.map((c) => (
        <article key={c.id} className="complaint-card">
          <h3>{c.tracking_no || ''} · {c.category} — {c.area}</h3>
          <p>{c.details}</p>
          <small>{c.name} · {c.mobile} · {new Date(c.created_at).toLocaleString('bn-BD')}</small>
          <p><span className={`status-badge st-${c.status}`}>{c.status === 'সম্পন্ন' ? '✅' : c.status === 'বাতিল' ? '❌' : c.status === 'চলমান' ? '🔄' : '🆕'} {c.status}</span></p>
          {c.admin_note && <p>আপডেট: {c.admin_note}</p>}
          <form className="form"><label>আপডেট/জবাব লিখুন
            <input value={notes[c.id] || ''} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} /></label></form>
          <div className="row-btns status-btns">
            {[['চলমান', '🔄'], ['সম্পন্ন', '✅'], ['বাতিল', '❌']].map(([st, icon]) => (
              <button key={st} className={`status-btn st-${st}${c.status === st ? ' on' : ''}`}
                aria-pressed={c.status === st} onClick={() => setStatus(c, st)}>
                {icon} {st}{c.status === st ? ' ✓' : ''}
              </button>
            ))}
            <button className="status-btn st-delete" onClick={() => del(c)}>🗑️ ডিলিট</button>
          </div>
        </article>
      ))}
    </div>
  )
}

function VotersAdmin({ setMsg }) {
  const [count, setCount] = useState(null)
  const [form, setForm] = useState({ name: '', dob: '', nid: '', voter_no: '', centre: '', ward: '২ নং ওয়ার্ড' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const loadCount = async () => {
    const { count: c } = await supabase.from('voters').select('*', { count: 'exact', head: true })
    setCount(c)
  }
  useEffect(() => { loadCount() }, [])

  async function addOne(e) {
    e.preventDefault()
    const { error } = await supabase.from('voters').insert({ ...form, dob: form.dob || null })
    if (error) setMsg(`সমস্যা: ${error.message}`)
    else {
      setMsg('ভোটার যোগ হয়েছে।')
      setForm({ name: '', dob: '', nid: '', voter_no: '', centre: '', ward: '২ নং ওয়ার্ড' })
      loadCount()
    }
  }

  async function importCsv(file) {
    const text = await file.text()
    const lines = text.split(/\r?\n/).filter(Boolean)
    const head = lines[0].split(',').map((h) => h.trim().toLowerCase())
    const idx = (names) => head.findIndex((h) => names.includes(h))
    const cols = {
      name: idx(['name', 'নাম']), dob: idx(['dob', 'জন্মতারিখ']),
      nid: idx(['nid', 'এনআইডি']), voter_no: idx(['voter_no', 'slip', 'স্লিপ']),
      centre: idx(['centre', 'center', 'কেন্দ্র']), ward: idx(['ward', 'ওয়ার্ড']),
    }
    const rows = lines.slice(1).map((line) => {
      const cells = line.split(',').map((c) => c.trim())
      const get = (k) => (cols[k] >= 0 ? cells[cols[k]] || '' : '')
      return {
        name: get('name'), dob: get('dob') || null, nid: get('nid'),
        voter_no: get('voter_no'), centre: get('centre'), ward: get('ward') || '২ নং ওয়ার্ড',
      }
    }).filter((r) => r.name)
    let ok = 0
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase.from('voters').insert(rows.slice(i, i + 500))
      if (error) { setMsg(`সমস্যা: ${error.message}`); break }
      ok += Math.min(500, rows.length - i)
    }
    setMsg(`${ok} জন ভোটারের তথ্য যোগ হয়েছে।`)
    loadCount()
  }

  return (
    <div className="admin-box">
      <p>মোট ভোটার তথ্য: {count === null ? '…' : count} জন</p>
      <p className="note">CSV ফাইলের প্রথম লাইনে কলামের নাম থাকতে হবে: name,dob,nid,voter_no,centre,ward
        (dob ফরম্যাট YYYY-MM-DD)। NID তথ্য সংবেদনশীল — শুধু প্রয়োজনীয় তথ্যই তুলুন।</p>
      <label className="upload-row"><span>CSV ফাইল থেকে ভোটার তালিকা তুলুন</span>
        <input type="file" accept=".csv" onChange={(e) => e.target.files[0] && importCsv(e.target.files[0])} />
      </label>
      <form className="form" onSubmit={addOne}>
        <h3>একজন করে যোগ করুন</h3>
        <label>নাম<input value={form.name} onChange={set('name')} required /></label>
        <label>জন্মতারিখ<input type="date" value={form.dob} onChange={set('dob')} /></label>
        <label>NID<input value={form.nid} onChange={set('nid')} /></label>
        <label>ভোটার/স্লিপ নম্বর<input value={form.voter_no} onChange={set('voter_no')} /></label>
        <label>কেন্দ্র<input value={form.centre} onChange={set('centre')} /></label>
        <label>ওয়ার্ড<input value={form.ward} onChange={set('ward')} /></label>
        <button className="big-btn gold" type="submit">যোগ করুন</button>
      </form>
    </div>
  )
}

function SlipGive({ setMsg }) {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(false)
  const [stats, setStats] = useState(null)
  const loadStats = () => supabase.rpc('slip_report').then(({ data }) => setStats(data))
  useEffect(() => { loadStats() }, [])
  async function search(e) {
    e.preventDefault(); setBusy(true)
    const { data, error } = await supabase.rpc('admin_voter_search', { p_q: q.trim() })
    setBusy(false)
    if (error) setMsg('খুঁজতে সমস্যা হয়েছে।')
    else setRows(data || [])
  }
  async function mark(r) {
    const { error } = await supabase.rpc('mark_slip_given', { p_voter: r.id, p_by: actorName })
    if (error) { setMsg('মার্ক করা যায়নি।'); return }
    setRows(rows.map((x) => x.id === r.id ? { ...x, given_by: actorName, given_at: new Date().toISOString() } : x))
    setMsg(`${r.name} — স্লিপ দেওয়া হয়েছে বলে মার্ক হলো।`); loadStats()
  }
  async function unmark(r) {
    if (!window.confirm(`${r.name}-এর মার্ক তুলে দেবেন?`)) return
    const { error } = await supabase.rpc('unmark_slip_given', { p_voter: r.id })
    if (error) { setMsg('মার্ক তোলা যায়নি।'); return }
    setRows(rows.map((x) => x.id === r.id ? { ...x, given_by: null, given_at: null } : x)); loadStats()
  }
  return (
    <div>
      <h2>🪪 স্লিপ দেওয়া</h2>
      {stats && <p className="note">আজ দেওয়া হয়েছে: <b>{stats.today_given} জন</b> · মোট: <b>{stats.total_given} জন</b> / {stats.total_voters} ভোটার</p>}
      <form className="form" onSubmit={search}>
        <label>নাম (বাংলা/ইংরেজি), বাবার নাম, NID/ভোটার নম্বর বা ক্রমিক নম্বর
          <input value={q} onChange={(e) => setQ(e.target.value)} required placeholder="যেকোনো একটা লিখুন" />
        </label>
        <button className="big-btn gold" type="submit" disabled={busy}>{busy ? 'খোঁজা হচ্ছে…' : 'খুঁজুন'}</button>
      </form>
      {rows && !rows.length && <p className="empty">কাউকে পাওয়া যায়নি।</p>}
      {rows && rows.map((r) => (
        <article key={r.id} className="result-card" style={r.given_by ? { opacity: 0.65 } : undefined}>
          <h3>{r.name}</h3>
          <p>ক্রমিক নম্বর: {r.serial} ({r.gender === 'female' ? 'মহিলা' : 'পুরুষ'}) · ভোটার নম্বর: {r.voter_no}</p>
          <p>পিতা: {r.father || '—'} · মাতা: {r.mother || '—'}</p>
          {r.given_by
            ? <p>✔ দেওয়া হয়েছে · {r.given_by} · {new Date(r.given_at).toLocaleString('bn-BD')}{' '}
                <button className="link-btn" onClick={() => unmark(r)}>মার্ক তুলুন</button></p>
            : <button className="big-btn" style={{ background: '#1F7A55', color: '#fff' }} onClick={() => mark(r)}>✅ হয়েছে — স্লিপ দিয়েছি</button>}
        </article>
      ))}
    </div>
  )
}

function SlipReport({ setMsg }) {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    supabase.rpc('slip_report').then(({ data, error }) => {
      if (error) setMsg('রিপোর্ট আনতে সমস্যা হয়েছে।')
      else setStats(data)
    })
  }, [])
  if (!stats) return <p className="empty">লোড হচ্ছে…</p>
  const pct = stats.total_voters ? Math.round((stats.total_given / stats.total_voters) * 100) : 0
  const max = Math.max(1, ...(stats.by_admin || []).map((a) => a.count))
  return (
    <div>
      <h2>📋 স্লিপ রিপোর্ট</h2>
      <p className="note">মোট স্লিপ দেওয়া: <b>{stats.total_given} জন</b> / {stats.total_voters} ভোটার ({pct}%) · আজ: <b>{stats.today_given} জন</b></p>
      <div style={{ background: '#E7EBF0', borderRadius: 8, height: 16, overflow: 'hidden', margin: '10px 0 18px' }}>
        <div style={{ background: '#D9A93B', height: '100%', width: `${pct}%` }} />
      </div>
      <h3>অ্যাডমিন অনুযায়ী</h3>
      {!(stats.by_admin || []).length && <p className="empty">এখনো কাউকে স্লিপ দেওয়া হয়নি।</p>}
      {(stats.by_admin || []).map((a) => (
        <div key={a.by} style={{ margin: '8px 0' }}>
          <p style={{ margin: '0 0 4px' }}>{a.by} — <b>{a.count} জন</b></p>
          <div style={{ background: '#E7EBF0', borderRadius: 6, height: 10, overflow: 'hidden' }}>
            <div style={{ background: '#14264A', height: '100%', width: `${(a.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <h3>সাম্প্রতিক দেওয়া হয়েছে</h3>
      {!(stats.recent || []).length && <p className="empty">এখনো কিছু নেই।</p>}
      {(stats.recent || []).map((r, i) => (
        <article key={i} className="result-card">
          <h3>{r.name}</h3>
          <p>ক্রমিক: {r.serial} ({r.gender === 'female' ? 'মহিলা' : 'পুরুষ'}) · ভোটার নম্বর: {r.voter_no}</p>
          <p>দিয়েছেন: {r.given_by} · {new Date(r.given_at).toLocaleString('bn-BD')}</p>
        </article>
      ))}
      <p className="note">শুধু অ্যাডমিনদের জন্য — পাবলিক সাইটে দেখা যাবে না।</p>
    </div>
  )
}
