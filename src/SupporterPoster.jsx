import { useEffect, useRef, useState } from 'react'

// সমর্থক পোস্টার — আলাদা মডিউল। সরাতে চাইলে এই ফাইল আর App.jsx-এর
// import / route / বাটন — এই তিন জায়গা মুছলেই আগের ওয়েবসাইট হুবহু ফিরে আসবে।
const W = 1080
const H = 1350
const CIRCLE = { x: 820, y: 715, r: 175 }
const NAVY = '#0a1633'
const NAVY2 = '#12224d'
const GOLD = '#d9a93b'
const GOLD2 = '#f0c75e'
const IVORY = '#fbf6ea'
const RED = '#c8102e'
const SERIF = `'Noto Serif Bengali', serif`
const SANS = `'Hind Siliguri', sans-serif`

function fitFont(ctx, text, maxWidth, base, weight, family) {
  let size = base
  ctx.font = `${weight} ${size}px ${family}`
  while (ctx.measureText(text).width > maxWidth && size > 18) {
    size -= 2
    ctx.font = `${weight} ${size}px ${family}`
  }
  return size
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawPoster(ctx, candidate, supporter, name, zoom, offset) {
  ctx.clearRect(0, 0, W, H)
  // পেছনের রং
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#fdfaf1')
  bg.addColorStop(1, '#f3ead2')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // বামে প্রার্থীর ছবি (ওয়েবসাইটের ছবিটাই)
  const photoW = 552
  const photoH = 1010
  if (candidate) {
    // বামদিক থেকে কাটা, যাতে পেছনের ব্যানারের লেখা অর্ধেক কেটে ভুল বানান না লাগে
    const sw = candidate.naturalHeight * (photoW / photoH)
    const sx = 0
    ctx.drawImage(candidate, sx, 0, sw, candidate.naturalHeight, 0, 0, photoW, photoH)
  } else {
    ctx.fillStyle = NAVY2
    ctx.fillRect(0, 0, photoW, photoH)
  }
  const shade = ctx.createLinearGradient(0, photoH - 260, 0, photoH)
  shade.addColorStop(0, 'rgba(10,22,51,0)')
  shade.addColorStop(1, 'rgba(10,22,51,.55)')
  ctx.fillStyle = shade
  ctx.fillRect(0, photoH - 260, photoW, 260)
  // ছবি আর লেখার মাঝে সোনালি রেখা
  ctx.fillStyle = GOLD
  ctx.fillRect(photoW, 0, 6, photoH)

  // ডানদিকের লেখা
  const cx = 820
  const maxW = 472
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = RED
  fitFont(ctx, 'দুর্নীতিমুক্ত, স্বচ্ছতা ও জবাবদিহিতা', maxW, 31, 700, SANS)
  ctx.fillText('দুর্নীতিমুক্ত, স্বচ্ছতা ও জবাবদিহিতা', cx, 64)
  ctx.fillStyle = NAVY
  fitFont(ctx, 'নিশ্চিতের লক্ষ্যে', maxW, 31, 600, SANS)
  ctx.fillText('নিশ্চিতের লক্ষ্যে', cx, 104)

  ctx.fillStyle = NAVY
  ctx.font = `600 36px ${SANS}`
  ctx.fillText('আসন্ন', cx, 152)

  ctx.fillStyle = RED
  fitFont(ctx, '১২ নং চান্দ্রা', maxW, 62, 800, SERIF)
  ctx.fillText('১২ নং চান্দ্রা', cx, 218)

  ctx.fillStyle = NAVY
  fitFont(ctx, 'ইউনিয়ন পরিষদ নির্বাচনে', maxW, 38, 700, SANS)
  ctx.fillText('ইউনিয়ন পরিষদ নির্বাচনে', cx, 268)

  // ওয়ার্ডের গোল ব্যানার
  ctx.fillStyle = GOLD
  roundRect(ctx, cx - 190, 288, 380, 58, 29)
  ctx.fill()
  ctx.fillStyle = NAVY
  ctx.font = `700 38px ${SANS}`
  ctx.fillText('২ নং ওয়ার্ড থেকে', cx, 330)

  ctx.fillStyle = RED
  fitFont(ctx, 'মেম্বার', maxW, 88, 800, SERIF)
  ctx.fillText('মেম্বার', cx, 440)
  ctx.fillStyle = NAVY
  fitFont(ctx, 'পদপ্রার্থী', maxW, 68, 800, SERIF)
  ctx.fillText('পদপ্রার্থী', cx, 514)

  // সমর্থকের গোল ছবি
  ctx.save()
  ctx.beginPath()
  ctx.arc(CIRCLE.x, CIRCLE.y, CIRCLE.r, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  if (supporter) {
    const base = Math.max((CIRCLE.r * 2) / supporter.naturalWidth, (CIRCLE.r * 2) / supporter.naturalHeight)
    const dw = supporter.naturalWidth * base * zoom
    const dh = supporter.naturalHeight * base * zoom
    ctx.drawImage(supporter, CIRCLE.x - dw / 2 + offset.x, CIRCLE.y - dh / 2 + offset.y, dw, dh)
  } else {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(CIRCLE.x - CIRCLE.r, CIRCLE.y - CIRCLE.r, CIRCLE.r * 2, CIRCLE.r * 2)
    ctx.fillStyle = '#d8cfae'
    ctx.beginPath()
    ctx.arc(CIRCLE.x, CIRCLE.y - 66, 48, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(CIRCLE.x, CIRCLE.y + 84, 82, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.88)'
    roundRect(ctx, CIRCLE.x - 100, CIRCLE.y + 98, 200, 54, 27)
    ctx.fill()
    ctx.fillStyle = NAVY
    ctx.font = `700 32px ${SANS}`
    ctx.fillText('আপনার ছবি', CIRCLE.x, CIRCLE.y + 135)
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc(CIRCLE.x, CIRCLE.y, CIRCLE.r, 0, Math.PI * 2)
  ctx.lineWidth = 8
  ctx.strokeStyle = GOLD
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(CIRCLE.x, CIRCLE.y, CIRCLE.r + 10, 0, Math.PI * 2)
  ctx.lineWidth = 3
  ctx.strokeStyle = NAVY
  ctx.stroke()

  // সৌজন্যে ও সমর্থকের নাম
  ctx.fillStyle = NAVY
  ctx.font = `600 30px ${SANS}`
  ctx.fillText('সৌজন্যে:', cx, 930)
  const shownName = name.trim() || 'আপনার নাম'
  ctx.fillStyle = name.trim() ? RED : '#9a9176'
  fitFont(ctx, shownName, maxW, 44, 700, SANS)
  ctx.fillText(shownName, cx, 982)

  // নিচের লাল ব্যান্ড
  ctx.fillStyle = RED
  ctx.fillRect(0, 1010, W, 128)
  ctx.fillStyle = '#ffffff'
  fitFont(ctx, 'মোঃ মাসুদ আলম কবিরাজকে', W - 70, 70, 800, SERIF)
  ctx.fillText('মোঃ মাসুদ আলম কবিরাজকে', W / 2, 1096)

  // নিচের নেভি ব্যান্ড
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 1138, W, 122)
  ctx.fillStyle = GOLD2
  fitFont(ctx, 'মেম্বার হিসেবে দেখতে চাই', W - 70, 54, 700, SANS)
  ctx.fillText('মেম্বার হিসেবে দেখতে চাই', W / 2, 1194)
  ctx.fillStyle = IVORY
  fitFont(ctx, 'আপনার মূল্যবান ভোট দিয়ে ২ নং ওয়ার্ডের উন্নয়নের সুযোগ করে দিন', W - 60, 33, 500, SANS)
  ctx.fillText('আপনার মূল্যবান ভোট দিয়ে ২ নং ওয়ার্ডের উন্নয়নের সুযোগ করে দিন', W / 2, 1240)

  // সবার নিচে প্রচারের লাইন
  ctx.fillStyle = GOLD
  ctx.fillRect(0, 1260, W, 5)
  ctx.fillStyle = NAVY
  fitFont(ctx, 'প্রচারে: ১২ নং চান্দ্রা ইউনিয়নের ২ নং ওয়ার্ডের সর্বস্তরের জনগণ', W - 60, 33, 600, SANS)
  ctx.fillText('প্রচারে: ১২ নং চান্দ্রা ইউনিয়নের ২ নং ওয়ার্ডের সর্বস্তরের জনগণ', W / 2, 1318)
}

export default function SupporterPosterPage({ go }) {
  const canvasRef = useRef(null)
  const dragRef = useRef(null)
  const [candidate, setCandidate] = useState(null)
  const [supporter, setSupporter] = useState(null)
  const [name, setName] = useState('')
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [fontsReady, setFontsReady] = useState(false)
  const [msg, setMsg] = useState('')
  const [savedUrl, setSavedUrl] = useState('')

  useEffect(() => {
    const img = new Image()
    img.onload = () => setCandidate(img)
    img.src = '/images/candidate.jpg'
    if (document.fonts?.ready) {
      Promise.all([
        document.fonts.load(`800 70px ${SERIF}`),
        document.fonts.load(`700 40px ${SANS}`),
      ]).then(() => setFontsReady(true)).catch(() => setFontsReady(true))
    } else setFontsReady(true)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    drawPoster(canvas.getContext('2d'), candidate, supporter, name, zoom, offset)
  }, [candidate, supporter, name, zoom, offset, fontsReady])

  const onPhoto = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setSupporter(img)
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      setMsg('')
    }
    img.onerror = () => setMsg('এই ছবিটা খোলা যাচ্ছে না, অন্য ছবি বেছে নিন।')
    img.src = url
  }

  const canvasPoint = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    }
  }

  const onPointerDown = (e) => {
    if (!supporter) return
    const p = canvasPoint(e)
    if (Math.hypot(p.x - CIRCLE.x, p.y - CIRCLE.y) > CIRCLE.r + 30) return
    dragRef.current = { start: p, offset }
    canvasRef.current.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e) => {
    if (!dragRef.current) return
    const p = canvasPoint(e)
    const clamp = (v) => Math.max(-CIRCLE.r, Math.min(CIRCLE.r, v))
    setOffset({
      x: clamp(dragRef.current.offset.x + p.x - dragRef.current.start.x),
      y: clamp(dragRef.current.offset.y + p.y - dragRef.current.start.y),
    })
  }
  const endDrag = () => { dragRef.current = null }

  const makeFile = () => new Promise((resolve) => {
    canvasRef.current.toBlob((blob) => {
      resolve(blob ? new File([blob], 'masud-alam-supporter-poster.png', { type: 'image/png' }) : null)
    }, 'image/png')
  })

  const showSaved = (dataUrl, message) => {
    setSavedUrl(dataUrl)
    setMsg(message)
    requestAnimationFrame(() => {
      document.getElementById('poster-saved')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const download = async () => {
    const dataUrl = canvasRef.current.toDataURL('image/png')
    const ua = navigator.userAgent
    const isIOS = /iPhone|iPad|iPod/.test(ua)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const inApp = /FBAN|FBAV|Messenger|Instagram/.test(ua)

    // Messenger/Facebook-এর ভেতরের ব্রাউজারে ডাউনলোড আটকে যায় —
    // তৈরি ছবিটা দেখিয়ে চেপে ধরে সেভ করতে বলা হয়, এটা ওখানেই কাজ করে।
    if (inApp) {
      showSaved(dataUrl, 'নিচে তৈরি পোস্টারটা দেওয়া হলো। ছবির ওপর চেপে ধরে “ছবি সংরক্ষণ করুন / Save Image” চাপ দিলেই গ্যালারিতে সেভ হয়ে যাবে।')
      return
    }

    // iPhone ওয়েবসাইট থেকে সরাসরি গ্যালারিতে সেভ করতে দেয় না,
    // তাই সেখানে সেভের মেনু; Android-এ কোনো শেয়ার মেনু নয়।
    if (isIOS) {
      const file = await makeFile()
      if (file && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'মাসুদ আলম কবিরাজ — সমর্থক পোস্টার' })
          setMsg('মেনু থেকে “ছবি সংরক্ষণ করুন / Save Image” চাপ দিলেই পোস্টার ফোনে সেভ হবে।')
          return
        } catch { /* বাতিল করলে নিচের ছবি থেকে সেভ করা যাবে */ }
      }
      showSaved(dataUrl, 'নিচে তৈরি পোস্টারটা দেওয়া হলো। ছবির ওপর চেপে ধরে “ছবি সংরক্ষণ করুন / Save Image” চাপ দিলেই ফোনে সেভ হয়ে যাবে।')
      return
    }

    // Android/কম্পিউটার: সার্ভার থেকে সরাসরি ডাউনলোড, শেয়ার মেনু আসবে না।
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = '/api/poster-download'
    form.target = '_blank'
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = 'data'
    input.value = dataUrl
    form.appendChild(input)
    document.body.appendChild(form)
    form.submit()
    form.remove()
    showSaved(dataUrl, 'ডাউনলোড শুরু হয়েছে — ফোনের গ্যালারি বা ডাউনলোডে পোস্টারটা পাবেন। না পেলে নিচের ছবির ওপর চেপে ধরে “ছবি সংরক্ষণ করুন / Save Image” চাপ দিন।')
  }

  return (
    <section className="subpage">
      <button className="back-btn" onClick={() => go('home')}>← হোমে ফিরুন</button>
      <h1>মাসুদ আলমকে সমর্থন করুন</h1>
      <p className="note">নিজের ছবি আর নাম দিয়ে সমর্থনের পোস্টার বানান, তারপর ডাউনলোড করে ফেসবুকে দিন। ছবি আপনার ফোনেই থাকবে, কোথাও আপলোড হবে না।</p>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          width: '100%', maxWidth: 520, display: 'block', margin: '18px auto',
          borderRadius: 18, border: `3px solid ${GOLD}`,
          boxShadow: '0 16px 40px rgba(10,22,51,.28)',
          touchAction: supporter ? 'none' : 'auto',
          background: IVORY,
        }}
        aria-label="সমর্থক পোস্টারের নমুনা"
      />

      <div className="form">
        <label>
          ১) আপনার ছবি বেছে নিন
          <input type="file" accept="image/*" onChange={onPhoto} />
        </label>
        {supporter && (
          <>
            <label>
              ছবি ছোট-বড় করুন
              <input
                type="range" min="1" max="3" step="0.01" value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                style={{ width: '100%', height: 44 }}
              />
            </label>
            <p className="note">ছবি সরাতে পোস্টারের গোল অংশে আঙুল দিয়ে টানুন।</p>
          </>
        )}
        <label>
          ২) আপনার নাম লিখুন
          <input
            value={name}
            maxLength={60}
            placeholder="এখানে আপনার নাম লিখুন"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      </div>

      <button
        className="big-btn"
        onClick={download}
        style={{ background: `linear-gradient(135deg, #e01a3c, ${RED})`, color: '#fff', borderColor: RED, textAlign: 'center' }}
      >
        ৩) পোস্টার ডাউনলোড করুন
      </button>
      {msg && <p className="empty">{msg}</p>}
      {savedUrl && (
        <img
          id="poster-saved"
          src={savedUrl}
          alt="তৈরি সমর্থক পোস্টার"
          style={{
            width: '100%', maxWidth: 520, display: 'block', margin: '18px auto',
            borderRadius: 18, border: `3px solid ${GOLD}`,
          }}
        />
      )}
    </section>
  )
}
