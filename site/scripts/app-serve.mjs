// A local static server for a built copy of the app (web/dist), for the site's pictures of the app's screens
// (site/scripts/tour-shots.mjs): its files, and index.html for any other path, as the app's Worker serves the SPA.
// The app's own server is not run: the screens' requests to i-muslim-next are answered by Playwright from next.
//   node site/scripts/app-serve.mjs <dist> [port]
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.caf': 'audio/x-caf', '.ogg': 'audio/ogg', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.bin': 'application/octet-stream', '.gz': 'application/gzip' }
export function appServer(dist) {
  return http.createServer((req, res) => {
    const u = new URL(req.url ?? '/', 'http://x')
    let p = path.join(dist, decodeURIComponent(u.pathname))
    if (!p.startsWith(dist)) return res.writeHead(403).end()
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = fs.existsSync(path.join(p, 'index.html')) ? path.join(p, 'index.html') : path.join(dist, 'index.html')
    const body = fs.readFileSync(p)
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] ?? 'application/octet-stream', 'content-length': body.length, 'cache-control': 'no-store' })
    res.end(body)
  })
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = path.resolve(process.argv[2]), port = Number(process.argv[3] ?? 8861)
  appServer(dist).listen(port, '127.0.0.1', () => console.log(`app on http://127.0.0.1:${port}`))
}
