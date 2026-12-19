// Node.js 18+ • 本機試玩，使用固定來源保留瀏覽器存檔。無需 npm 套件。
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { spawn } = require('node:child_process')
const root = fs.realpathSync.native(__dirname)
const host = '127.0.0.1', port = process.argv.includes('--lab') ? 41849 : 41848
const url = 'http://' + host + ':' + port + '/?api=0&localplay=1'
const types = {
  '.css':'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
}

// 僅載入清單中的資源。網址不直接拿來找檔案，也不跟隨符號連結或目錄連接點。
const files = new Set([
  'index.html', 'credits.html', 'favicon.ico', 'manifest.webmanifest',
  'game.js', 'data.js', 'gen.js', 'net.js', 'i18n.js', 'lore.js', 'achieve.js', 'skins.js', 'moon-skins.js', 'art/moon/b-atlas.png',
  'lang/en.js', 'lang/ja.js', 'lang/ko.js', 'lang/zhs.js', 'lang/zhs_page.js',
  'icons/icon-48.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'vendor/Cubic_11.woff2', 'vendor/Cubic_11_sub.woff2', 'vendor/Galmuri11.woff2',
  'vendor/CUBIC11_OFL.txt', 'vendor/Galmuri_OFL.txt', 'vendor/PIXELFX_LICENSE.txt',
  'vendor/peerjs.min.js', 'vendor/blockly/blockly_compressed.js',
  'vendor/blockly/msg/en.js', 'vendor/blockly/msg/zh-hant.js',
  'art/moon/garden.webp', 'art/moon/frost.webp', 'art/moon/forge.webp', 'art/moon/dusk.webp',
  'art/share.jpg', 'art/claude/atlas.json', 'art/claude/manifest.json'
])
if(port===41849) {files.add('trial.js'); files.add('trial.css'); for(const id of ['foxfire','lily','stardust']) files.add('art/claude/player/skin_'+id+'_idle.png')}
function asset(name) {
  if (!files.has(name)) throw new Error('Unknown asset')
  const file = path.join(root, name)
  if (fs.realpathSync.native(file) !== file || !fs.statSync(file).isFile()) throw new Error('Invalid asset')
  return file
}
try {
  asset('index.html')
  asset('game.js')
  const manifest = JSON.parse(fs.readFileSync(asset('art/claude/manifest.json'), 'utf8'))
  const atlas = JSON.parse(fs.readFileSync(asset('art/claude/atlas.json'), 'utf8'))
  for (const name of [...Object.keys(manifest), ...atlas.sheets]) {
    if (/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.png$/.test(name)) files.add('art/claude/' + name)
  }
} catch {
  console.error('Please extract the entire game folder first. Game files or art manifests are missing.')
  process.exit(1)
}
for (const id of ['boom', 'crit', 'pick', 'poof']) files.add('art/claude/pfx/' + id + '.png')
for (const id of ['fire', 'roll', 'skill', 'swap', 'use']) files.add('art/claude/ui/btn_' + id + '.png')
for (const id of ['b1', 'b2', 'b3', 'b4', 'f1', 'f2', 'f3']) files.add('music/' + id + '.mp3')
for (let i = 1; i <= 6; i++) {
  for (const ext of ['mp4', 'jpg', 'zh.vtt', 'en.vtt']) files.add('tut/ch' + i + '.' + ext)
}

const server = http.createServer((req, res) => {
  const fail = status => res.writeHead(status).end()
  if (req.headers.host !== host + ':' + port) return fail(403)
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405)
  const route = req.url.split('?')[0]
  if (!route.startsWith('/')) return fail(404)
  if (route === '/' || route === '/index.html') {
    const query = new URL(req.url, 'http://127.0.0.1').searchParams
    if (query.get('api') !== '0' || query.get('localplay') !== '1' || (port === 41849 && query.get('nettest') !== '1')) {
      query.set('api','0')
      query.set('localplay','1')
      query.set('lang','zh')
      if(port===41849) query.set('nettest','1')
      return res.writeHead(302, {Location:'/?'+query.toString()}).end()
    }
    res.setHeader('Content-Security-Policy', "connect-src 'self' data: blob:; form-action 'none'; frame-ancestors 'none'")
    if(port === 41848){
      const options = {rhythm:query.get('rhythm')!=='0',hint:query.get('hint')!=='0'}
      const html=fs.readFileSync(asset('index.html'),'utf8').replace('<head>', '<head><script>addEventListener("DOMContentLoaded",()=>{if(window.__abyss)__abyss.G.roomLab='+JSON.stringify(options)+'})</script>')
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      return res.end(req.method==='HEAD'?undefined:html)
    }
    if(port === 41849){
      const html = fs.readFileSync(asset('index.html'),'utf8').replace('<head>','<head><link rel="stylesheet" href="trial.css"><script src="trial.js"></script>')
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      return res.end(req.method==='HEAD'?undefined:html)
    }
  }
  let file, size
  try {
    file = asset(route === '/' ? 'index.html' : route.slice(1))
    size = fs.statSync(file).size
  } catch { return fail(404) }
  res.setHeader('Content-Type', types[path.extname(file)])
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Accept-Ranges', 'bytes')
  // 教學影片與背景音樂可跳轉到指定位置。
  let start = 0, end = size - 1
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    if (range[1] && range[2]) end = Math.min(end, Number(range[2]))
    if (start > end) {
      res.setHeader('Content-Range', 'bytes */' + size)
      return fail(416)
    }
    res.statusCode = 206
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD' || !size) return res.end()
  const stream = fs.createReadStream(file, {start, end})
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
})
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE'
    ? 'Port is busy. Close any earlier game server before trying again.'
    : 'Cannot start local play. ' + e.message)
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log('Abyss Rooms\n' + url + '\nKeep this window open while playing. Press Ctrl+C to stop.')
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const exe = path.join(process.env.SystemRoot, 'System32', 'rundll32.exe')
    const browser = spawn(exe, ['url.dll,FileProtocolHandler', url], {stdio: 'ignore', windowsHide: true})
    browser.on('error', () => console.log('Please open the URL above in a browser.'))
    browser.unref()
  }
})
