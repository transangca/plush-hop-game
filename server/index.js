import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { config, ROOT } from './config.js'
import { ensureAdmin, initSchema } from './db.js'
import { initSettings } from './settings.js'
import { HttpError } from './errors.js'
import { json } from './response.js'
import { securityHeaders, originAllowed, checkRateLimit } from './http.js'
import { routes } from './api.js'

await initSchema()
await ensureAdmin()
await initSettings()

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
}

const STATIC_DIRS = {
  '/admin': path.join(ROOT, 'admin', 'landing.html'),
  '/': path.join(ROOT, 'dist'),
}

function serveStatic(req, res, pathname) {
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  const base = isAdmin ? path.join(ROOT, 'admin') : STATIC_DIRS['/']
  let rel = isAdmin ? pathname.slice('/admin'.length) : pathname
  if (isAdmin && (rel === '' || rel === '/')) {
    rel = '/landing.html'
  } else if (!isAdmin && (rel === '' || rel === '/')) {
    rel = '/index.html'
  }
  const full = isAdmin && rel === '/landing.html'
    ? path.join(ROOT, 'admin', 'landing.html')
    : path.resolve(base, '.' + rel)
  if (!full.startsWith(base + path.sep) && full !== base && full !== STATIC_DIRS['/admin']) {
    throw new HttpError(403, 'Truy cập bị từ chối')
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new HttpError(404, 'Không tìm thấy tệp')
  const ext = path.extname(full).toLowerCase()
  const body = fs.readFileSync(full)
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    'content-length': body.length,
  })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  try {
    securityHeaders(req, res)
    if (req.method === 'OPTIONS') {
      if (!originAllowed(req.headers.origin)) throw new HttpError(403, 'Origin không được phép')
      res.writeHead(204, {
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'Content-Type, X-CSRF-Token, X-Payment-Signature',
        'access-control-allow-credentials': 'true',
        'vary': 'Origin',
      })
      return res.end()
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    const pathname = decodeURIComponent(url.pathname)
    const ip = (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() || req.socket.remoteAddress || 'local'
    if (!await checkRateLimit(req.method + ':' + ip)) throw new HttpError(429, 'Quá nhiều yêu cầu, thử lại sau')

    if (pathname.startsWith('/api/')) {
      const raw = req.method === 'POST' ? await readRaw(req) : ''
      let body = {}
      if (raw) {
        try { body = JSON.parse(raw) } catch { throw new HttpError(400, 'JSON không hợp lệ') }
        if (!body || typeof body !== 'object' || Array.isArray(body)) body = {}
        body._raw = raw
      }
      return await routes(req, res, pathname, body)
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Không hỗ trợ phương thức này')
    return serveStatic(req, res, pathname)
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500
    if (status === 500) console.error(err)
    if (!res.headersSent) json(res, status, { ok: false, error: err.message || 'Lỗi máy chủ', code: err.code })
    else res.end()
  }
})

function readRaw(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', chunk => {
      size += chunk.length
      if (size > limit) { reject(new HttpError(413, 'Dữ liệu gửi lên quá lớn')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

server.listen(config.port, () => {
  console.log(`Plush Hop payment server: http://localhost:${config.port}`)
  console.log(`  Game:  http://localhost:${config.port}/`)
  console.log(`  Admin: http://localhost:${config.port}/admin`)
})
