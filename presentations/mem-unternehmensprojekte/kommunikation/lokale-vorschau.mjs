import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from '../../../scripts/lib.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
const privateFiles = new Map([
  ['/_klassenliste', 'lernende.txt'],
  ['/_gruppen', 'gruppen.txt']
])
const maxRosterBytes = 256 * 1024
const { out } = await build(dir, { visualCheck: false })
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
}

async function serve(req, res) {
  if (req.method !== 'GET' || req.headers.host !== `127.0.0.1:${server.address().port}`) {
    res.writeHead(403).end()
    return
  }
  const url = new URL(req.url, 'http://127.0.0.1')
  const privateFile = privateFiles.get(url.pathname)
  if (privateFile) {
    if (req.headers['sec-fetch-site'] !== 'same-origin') {
      res.writeHead(403).end()
      return
    }
    const privatePath = path.join(dir, privateFile)
    const info = await fs.stat(privatePath).catch(error => {
      if (error.code !== 'ENOENT') throw error
      return null
    })
    if (!info) {
      res.writeHead(204, { 'Cache-Control': 'no-store' }).end()
      return
    }
    if (!info.isFile() || info.size > maxRosterBytes) {
      res.writeHead(404).end()
      return
    }
    const text = await fs.readFile(privatePath)
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff'
    }).end(text)
    return
  }

  const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1))
  const file = path.resolve(out, relative)
  if (!file.startsWith(out + path.sep)) {
    res.writeHead(403).end()
    return
  }
  const ext = path.extname(file)
  const body = ext === '.html'
    ? (await fs.readFile(file, 'utf8')).replace('<html ', '<html data-lokale-listen ')
    : await fs.readFile(file)
  res.writeHead(200, {
    'Content-Type': contentTypes[ext] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff'
  }).end(body)
}

const server = http.createServer((req, res) => {
  serve(req, res).catch(error => {
    const missing = ['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code)
    res.writeHead(missing ? 404 : 500).end()
  })
})
server.listen(0, '127.0.0.1', () => {
  console.log(`Lokale Präsentation: http://127.0.0.1:${server.address().port}/#/folie-3`)
  console.log('Zum Beenden Strg+C drücken.')
})
