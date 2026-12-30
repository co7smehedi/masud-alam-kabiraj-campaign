// সমর্থক পোস্টার ডাউনলোড: ব্রাউজারে তৈরি ছবিটা সার্ভার থেকে
// attachment হিসেবে ফেরত পাঠায়, যাতে Android/Messenger-এর ভেতরের
// ব্রাউজারেও শেয়ার মেনু ছাড়া সরাসরি ডাউনলোড হয়। ছবি কোথাও সেভ হয় না।

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed')
    return
  }
  try {
    let body = req.body
    if (Buffer.isBuffer(body)) body = body.toString('utf8')
    let data = ''
    if (typeof body === 'string') {
      const params = new URLSearchParams(body)
      data = params.get('data') || ''
      if (!data) {
        try { data = JSON.parse(body).data || '' } catch { /* ignore */ }
      }
    } else if (body && typeof body === 'object') {
      data = body.data || ''
    }
    const base64 = String(data).replace(/^data:image\/png;base64,/, '')
    if (!base64 || base64.length > 6_000_000) {
      res.status(400).send('Bad image')
      return
    }
    const buf = Buffer.from(base64, 'base64')
    // PNG কিনা যাচাই
    if (buf.length < 8 || buf[0] !== 0x89 || buf[1] !== 0x50) {
      res.status(400).send('Bad image')
      return
    }
    res.setHeader('Content-Type', 'image/png')
    res.setHeader('Content-Disposition', 'attachment; filename="masud-alam-supporter-poster.png"')
    res.setHeader('Content-Length', buf.length)
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).send(buf)
  } catch {
    res.status(500).send('Download failed')
  }
}
