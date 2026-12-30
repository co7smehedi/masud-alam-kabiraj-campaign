import { useEffect, useRef, useState } from 'react'
import { getSongBlobUrl } from './song'

// ওয়েবসাইটে ঢুকলেই প্রচারণার গান লুপে চলবে, মাঝারি ভলিউমে।
// ব্রাউজার শব্দসহ অটোপ্লে আটকে দিলে প্রথম ছোঁয়াতেই শুরু হবে।
// সরাতে চাইলে এই ফাইল আর App.jsx-এর import/ব্যবহার মুছলেই হবে।
export default function BackgroundMusic() {
  const audioRef = useRef(null)
  const userOffRef = useRef(localStorage.getItem('campaignMusicOff') === '1')
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let audio
    let cancelled = false
    const tryPlay = () => {
      if (!audio || userOffRef.current) return
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    }
    const onFirstTouch = () => tryPlay()
    const onVideoStart = () => { if (audio && !audio.paused) { audio.pause(); setPlaying(false) } }
    const onVideoEnd = () => tryPlay()

    getSongBlobUrl().then((url) => {
      if (cancelled) return
      audio = new Audio(url)
      audio.loop = true
      audio.volume = 0.5
      audio.preload = 'auto'
      audioRef.current = audio
      setReady(true)
      tryPlay()
      window.addEventListener('pointerdown', onFirstTouch)
      window.addEventListener('touchstart', onFirstTouch)
      window.addEventListener('keydown', onFirstTouch)
      window.addEventListener('poster-video-start', onVideoStart)
      window.addEventListener('poster-video-end', onVideoEnd)
    }).catch(() => {})

    return () => {
      cancelled = true
      window.removeEventListener('pointerdown', onFirstTouch)
      window.removeEventListener('touchstart', onFirstTouch)
      window.removeEventListener('keydown', onFirstTouch)
      window.removeEventListener('poster-video-start', onVideoStart)
      window.removeEventListener('poster-video-end', onVideoEnd)
      if (audio) audio.pause()
    }
  }, [])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      userOffRef.current = false
      localStorage.removeItem('campaignMusicOff')
      audio.volume = 0.5
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    } else {
      userOffRef.current = true
      localStorage.setItem('campaignMusicOff', '1')
      audio.pause()
      setPlaying(false)
    }
  }

  if (!ready) return null
  return (
    <button
      onClick={toggle}
      aria-label={playing ? 'গান বন্ধ করুন' : 'গান চালু করুন'}
      style={{
        position: 'fixed', right: 14, bottom: 92, zIndex: 60,
        background: playing ? 'linear-gradient(135deg,#f0c75e,#d9a93b)' : 'rgba(10,22,51,.92)',
        color: playing ? '#0a1633' : '#fbf6ea',
        border: '2px solid #d9a93b', borderRadius: 999,
        padding: '10px 18px', fontSize: 17, fontWeight: 700,
        boxShadow: '0 10px 26px rgba(0,0,0,.35)',
      }}
    >
      {playing ? '🔊 গান চলছে' : '🔇 গান চালু করুন'}
    </button>
  )
}
