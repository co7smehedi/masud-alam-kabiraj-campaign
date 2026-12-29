// ছবি/ভিডিও লিংক চেনার সাহায্যকারী: Facebook, YouTube ও সরাসরি ফাইল।

export function youtubeId(url = '') {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)
  return m ? m[1] : null
}

export function youtubeThumb(url = '') {
  const id = youtubeId(url)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}

export function isFacebookLink(url = '') {
  return /facebook\.com|fb\.watch/.test(url)
}

export function isFacebookVideoLink(url = '') {
  return /fb\.watch/.test(url) || /facebook\.com\/(reel|watch|videos|share\/v)\b/.test(url)
}

// Facebook/YouTube লিংকের ওয়েবসাইটে বসানোর (embed) ঠিকানা।
// ভিডিও হলে ভিডিও প্লেয়ার, পোস্ট/ছবির লিংক হলে পোস্ট প্রিভিউ।
export function mediaEmbed(url = '') {
  const yt = youtubeId(url)
  if (yt) return { src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, kind: 'video' }
  if (isFacebookVideoLink(url)) {
    return {
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=560`,
      kind: 'video',
    }
  }
  if (isFacebookLink(url)) {
    return {
      src: `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(url)}&show_text=true&width=500`,
      kind: 'post',
    }
  }
  return null
}

export function isVideoLink(url = '') {
  return Boolean(youtubeId(url)) || isFacebookVideoLink(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url)
}
