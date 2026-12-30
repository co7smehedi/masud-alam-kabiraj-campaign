// প্রচারণার গান: public/audio/campaign-song.b64.txt থেকে লোড হয়।
// (mp3 সরাসরি রিপোতে তোলা যায় না বলে টেক্সট আকারে রাখা)
let cached = null

export function getSongBlobUrl() {
  if (!cached) {
    cached = fetch('/audio/campaign-song.b64.txt')
      .then((r) => {
        if (!r.ok) throw new Error('song load failed')
        return r.text()
      })
      .then((b64) => {
        const bin = atob(b64.trim())
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
      })
  }
  return cached
}
