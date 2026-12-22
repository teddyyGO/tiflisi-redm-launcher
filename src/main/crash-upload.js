// Crash reports for staff: packs one crash (report, end of the log, memory dump) into a zip and sends it to the
// server owner's receiver (config.crashUploadUrl, see crash-server/). main.js only calls this after the player agreed.
const fs = require("fs")
const path = require("path")
const zlib = require("zlib")
const { promisify } = require("util")
const deflate = promisify(zlib.deflateRaw)

const LOG_TAIL = 2 * 1024 * 1024 // logs can pass 100 MB; the crash is at the end
const MAX_DUMP = 64 * 1024 * 1024
const MAX_ZIP = 25 * 1024 * 1024 // same limit as the receiver

// HTTPS only: a dump is a copy of the game's memory. Plain http is for a receiver on this PC (testing).
function validUrl(u) {
  u = String(u || "")
  return /^https:\/\/[^\s"'()<>@]+$/i.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s"'()<>@]*)?$/i.test(u) ? u : ""
}

// Text files only. A dump is binary and can't be cleaned, which is why the player is asked first.
function scrub(text) {
  return String(text)
    .replace(/([a-z]:[\\/]+users[\\/]+)[^\\/\r\n"'<>|:*?]+/gi, "$1USER")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .replace(/\b((?:license2?|steam|discord|fivem|live|xbl|ip):)[a-z0-9]{6,}/gi, "$1[id]")
    .replace(/\beyJ[\w-]{10,}(\.[\w-]+)*/g, "[token]")
    .replace(/((?:token|password|passwd|secret|ticket|authorization|api_?key)["']?\s*[=:]\s*["']?)(?:(?:bearer|basic)\s+)?[^\s"',;&]+/gi, "$1[hidden]")
}

async function tail(file, max) {
  const h = await fs.promises.open(file, "r")
  try {
    const { size } = await h.stat()
    const buf = Buffer.alloc(Math.min(size, max))
    const { bytesRead } = await h.read(buf, 0, buf.length, size - buf.length)
    let text = buf.subarray(0, bytesRead).toString("utf8")
    if (size > max) text = text.slice(text.indexOf("\n") + 1) // starts mid-line, where scrub could miss half a path
    return text
  } finally { await h.close() }
}

// The dumps this game session wrote (it can leave two), newest first. `since`: when the session's log was created.
function dumps(dir, since) {
  let names
  try { names = fs.readdirSync(dir) } catch (e) { return [] }
  return names.filter((n) => /^[\w-]+\.dmp$/i.test(n)).map((n) => {
    try { const s = fs.statSync(path.join(dir, n)); return { n, t: s.mtimeMs, size: s.size } } catch (e) { return null }
  }).filter((d) => d && d.t >= since && d.size <= MAX_DUMP).sort((a, b) => b.t - a.t).slice(0, 2).map((d) => path.join(dir, d.n))
}

// A plain zip: files = [{ name, data }], ASCII names.
async function zip(files) {
  const parts = [], central = []
  let at = 0
  for (const { name, data } of files) {
    const n = Buffer.from(name, "ascii"), body = await deflate(data)
    const h = Buffer.alloc(26) // the fields both headers share, from "version needed" to "extra length"
    h.writeUInt16LE(20, 0)
    h.writeUInt16LE(8, 4) // deflate
    h.writeUInt16LE(0x21, 8) // 1980-01-01, the format's zero date
    h.writeUInt32LE(zlib.crc32(data), 10)
    h.writeUInt32LE(body.length, 14)
    h.writeUInt32LE(data.length, 18)
    h.writeUInt16LE(n.length, 22)
    const tailPart = Buffer.alloc(14)
    tailPart.writeUInt32LE(at, 10)
    parts.push(Buffer.from("PK\x03\x04", "latin1"), h, n, body)
    central.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), h, tailPart, n)
    at += 30 + n.length + body.length
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22)
  end.write("PK\x05\x06", 0, "latin1")
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(dir.length, 12)
  end.writeUInt32LE(at, 16)
  return Buffer.concat([...parts, dir, end])
}

// c = { log, since }: the crashed session's log file and when it was created.
async function pack(c, crashesDir, report) {
  const text = [
    { name: "report.txt", data: Buffer.from(scrub(report)) },
    { name: "redm.log", data: Buffer.from(scrub(await tail(c.log, LOG_TAIL).catch((e) => "(log unreadable: " + e.code + ")"))) },
  ]
  const bin = []
  for (const f of dumps(crashesDir, c.since)) {
    try { bin.push({ name: path.basename(f), data: await fs.promises.readFile(f) }) } catch (e) { continue }
    try { text.push({ name: path.basename(f) + ".gamelog.txt", data: Buffer.from(scrub(await tail(f + ".gamelog", LOG_TAIL))) }) } catch (e) {}
  }
  // Too big: leave out the older dump, then both. The report and log alone still help.
  for (;;) {
    const z = await zip([...text, ...bin])
    if (z.length <= MAX_ZIP || !bin.length) return z
    bin.pop()
  }
}

// { success, id } or { success: false, error: "busy" | "failed" }. The id is what the player gives to staff.
async function send(url, body, version) {
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/zip", "User-Agent": "open-redm-launcher/" + version },
      body,
      redirect: "error", // the dump goes to the configured address and nowhere else
      signal: AbortSignal.timeout(180000),
    })
    if (r.status === 429 || r.status === 503) return { success: false, error: "busy" }
    const id = r.ok ? (await r.json()).id : ""
    return /^[A-Z0-9-]{4,20}$/.test(id) ? { success: true, id } : { success: false, error: "failed" }
  } catch (e) { return { success: false, error: "failed" } }
}

module.exports = { validUrl, scrub, dumps, zip, pack, send }
