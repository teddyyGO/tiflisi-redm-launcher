// Receives crash zips from the launcher and lets staff download them. No dependencies: node server.js
//
//   POST /upload      a zip from the launcher; answers { "id": "ABCD-2345" }
//   GET  /            the list, for staff (user "staff", password STAFF_PASSWORD)
//   GET  /r/<id>.zip  one report, for staff
//
// The upload address is public (the launcher is open source, so any key in it would be too). What keeps it
// safe: size, rate and disk limits, only staff can read, and old reports are deleted.
// Run it behind HTTPS (Railway, Caddy, nginx...): the launcher refuses a plain http address.
//
// Environment:
//   STAFF_PASSWORD  required, 12+ characters
//   PORT            8080
//   DATA_DIR        ./data (use a disk that survives restarts)
//   IP_HEADER       header in which YOUR proxy puts the visitor's IP, e.g. x-real-ip. Unset: the connection's own IP.
//                   Only set it behind a proxy that overwrites it, or visitors can fake it.
//   KEEP_DAYS 14, MAX_MB 25 (one report), MAX_TOTAL_MB 2000, PER_HOUR 6 (per IP), ALL_PER_HOUR 300
const http = require("http")
const fs = require("fs")
const path = require("path")
const crypto = require("crypto")
const { pipeline } = require("stream")

const env = process.env
const num = (k, d) => (Number(env[k]) > 0 ? Number(env[k]) : d)
const PASSWORD = env.STAFF_PASSWORD || ""
const DIR = path.resolve(env.DATA_DIR || path.join(__dirname, "data"))
const IP_HEADER = (env.IP_HEADER || "").toLowerCase()
const KEEP_MS = num("KEEP_DAYS", 14) * 86400000
const MAX = num("MAX_MB", 25) * 1048576
const MAX_TOTAL = num("MAX_TOTAL_MB", 2000) * 1048576
const PER_HOUR = num("PER_HOUR", 6)
const ALL_PER_HOUR = num("ALL_PER_HOUR", 300)
const MAX_AT_ONCE = 8
const FILE = /^(\d{13})-([A-Z2-9]{4}-[A-Z2-9]{4})\.zip$/

if (PASSWORD.length < 12) { console.error("Set STAFF_PASSWORD (12+ characters)."); process.exit(1) }
fs.mkdirSync(DIR, { recursive: true })
for (const n of fs.readdirSync(DIR)) if (n.endsWith(".part")) fs.rmSync(path.join(DIR, n), { force: true }) // cut off by a restart

function list() {
  return fs.readdirSync(DIR).map((n) => n.match(FILE)).filter(Boolean)
    .map((m) => ({ file: path.join(DIR, m[0]), at: +m[1], id: m[2], size: fs.statSync(path.join(DIR, m[0])).size }))
    .sort((a, b) => b.at - a.at)
}
function sweep() {
  for (const r of list()) if (Date.now() - r.at > KEEP_MS) fs.rmSync(r.file, { force: true })
}
sweep()
setInterval(sweep, 3600000).unref()

// Counts per hour, by "what:ip". IPs live in memory only and are never written down.
const hits = new Map()
setInterval(() => hits.clear(), 3600000).unref()
const count = (k) => hits.get(k) || 0
const hit = (k) => hits.set(k, count(k) + 1)
const ipOf = (req) => String((IP_HEADER && req.headers[IP_HEADER]) || req.socket.remoteAddress || "?").split(",").pop().trim()

const hash = (s) => crypto.createHash("sha256").update(s).digest()
const WANT = hash("Basic " + Buffer.from("staff:" + PASSWORD).toString("base64"))

const HEADERS = {
  "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
}
function reply(res, status, body, headers) {
  const json = typeof body === "object"
  res.writeHead(status, { ...HEADERS, "Content-Type": json ? "application/json" : "text/html; charset=utf-8", ...headers })
  res.end(json ? JSON.stringify(body) : body)
}

let active = 0, reserved = 0
function upload(req, res) {
  const ip = ipOf(req)
  // Refused before the body is read; closing the connection stops the rest of it.
  const refuse = (status, error) => reply(res, status, { error }, { Connection: "close" })
  if (count("up:" + ip) >= PER_HOUR || count("up") >= ALL_PER_HOUR) return refuse(429, "too_many")
  const size = Number(req.headers["content-length"])
  if (!(size > 0)) return refuse(411, "length_required")
  if (size > MAX) return refuse(413, "too_big")
  if (active >= MAX_AT_ONCE) return refuse(503, "busy")
  if (list().reduce((n, r) => n + r.size, reserved + size) > MAX_TOTAL) return refuse(503, "full")
  hit("up:" + ip); hit("up")
  active++; reserved += size

  const part = path.join(DIR, crypto.randomUUID() + ".part")
  const out = fs.createWriteStream(part, { flags: "wx", mode: 0o600 })
  let head = Buffer.alloc(0), done = false
  const finish = (status, body) => {
    if (done) return
    done = true
    active--; reserved -= size
    if (status !== 200) { out.destroy(); fs.rm(part, { force: true }, () => {}) }
    if (!res.destroyed) reply(res, status, body, status === 200 ? {} : { Connection: "close" })
  }
  req.on("data", (d) => { if (head.length < 4) head = Buffer.concat([head, d.subarray(0, 4)]).subarray(0, 4) })
  req.on("aborted", () => finish(400, { error: "aborted" }))
  req.on("error", () => finish(400, { error: "aborted" }))
  out.on("error", () => finish(500, { error: "disk" }))
  out.on("close", () => {
    if (done) return fs.rm(part, { force: true }, () => {})
    if (head.toString("latin1") !== "PK\x03\x04") return finish(415, { error: "not_a_zip" })
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // 32 letters and digits, none that look alike
    const c = [...crypto.randomBytes(8)].map((b) => abc[b % 32]).join("")
    const id = c.slice(0, 4) + "-" + c.slice(4)
    try { fs.renameSync(part, path.join(DIR, Date.now() + "-" + id + ".zip")) } catch (e) { return finish(500, { error: "disk" }) }
    finish(200, { id })
  })
  req.pipe(out)
}

function staff(req, res) {
  const ip = ipOf(req)
  if (count("bad:" + ip) >= 20) return reply(res, 429, "Too many wrong passwords. Try again in an hour.")
  if (!crypto.timingSafeEqual(hash(req.headers.authorization || ""), WANT)) {
    if (req.headers.authorization) hit("bad:" + ip)
    return reply(res, 401, "Staff only.", { "WWW-Authenticate": 'Basic realm="Crash reports", charset="UTF-8"' })
  }
  const all = list()
  if (req.url === "/") {
    return reply(res, 200, '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Crash reports</title>' +
      "<style>body{font:15px/1.6 system-ui;background:#15110f;color:#f3eee6;max-width:760px;margin:32px auto;padding:0 16px}a{color:#ffb4a8}td{padding:6px 24px 6px 0}</style>" +
      "<h1>Crash reports</h1><p>Deleted after " + KEEP_MS / 86400000 + " days. A dump is a copy of the player's game memory: don't share it. " +
      "Anyone can upload here, so never run a program found in a report.</p><table>" +
      (all.map((r) => `<tr><td><a href="/r/${r.id}.zip">${r.id}</a></td><td>${new Date(r.at).toISOString().slice(0, 16).replace("T", " ")} UTC</td><td>${(r.size / 1048576).toFixed(1)} MB</td></tr>`).join("") ||
        "<tr><td>None yet.</td></tr>") + "</table>")
  }
  const r = all.find((x) => req.url === "/r/" + x.id + ".zip")
  if (!r) return reply(res, 404, "No such report. It may have been deleted.")
  res.writeHead(200, { ...HEADERS, "Content-Type": "application/zip", "Content-Length": r.size, "Content-Disposition": `attachment; filename="crash-${r.id}.zip"` })
  pipeline(fs.createReadStream(r.file), res, () => {}) // also closes the file when a download is cancelled
}

const server = http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/upload") return upload(req, res)
  if (req.method === "GET" && req.url === "/health") return reply(res, 200, { ok: true })
  if (req.method === "GET") return staff(req, res)
  reply(res, 405, { error: "method" }, { Connection: "close" })
})
server.requestTimeout = 180000 // a slow line gets 3 minutes for one report
server.listen(num("PORT", 8080), () => console.log("Crash receiver on port " + server.address().port))
