// Self-check for crash-upload.js against the real receiver (crash-server/server.js) on this PC.
// Run: node test/crash-upload.check.js
const assert = require("assert")
const fs = require("fs")
const os = require("os")
const path = require("path")
const zlib = require("zlib")
const http = require("http")
const { spawn } = require("child_process")
const { validUrl, scrub, dumps, zip, pack, send } = require("../src/main/crash-upload")

// Reads a zip through its central directory, checking every size and checksum on the way.
function unzip(z) {
  const end = z.lastIndexOf("PK\x05\x06", undefined, "latin1"), out = {}
  let p = z.readUInt32LE(end + 16)
  for (let i = 0; i < z.readUInt16LE(end + 10); i++) {
    assert.strictEqual(z.readUInt32LE(p), 0x02014b50, "central header")
    const crc = z.readUInt32LE(p + 16), packed = z.readUInt32LE(p + 20), size = z.readUInt32LE(p + 24), n = z.readUInt16LE(p + 28), at = z.readUInt32LE(p + 42)
    const name = z.toString("ascii", p + 46, p + 46 + n)
    assert.strictEqual(z.readUInt32LE(at), 0x04034b50, "local header")
    assert.strictEqual(z.toString("ascii", at + 30, at + 30 + n), name)
    const data = zlib.inflateRawSync(z.subarray(at + 30 + n, at + 30 + n + packed))
    assert.strictEqual(data.length, size)
    assert.strictEqual(zlib.crc32(data), crc)
    out[name] = data
    p += 46 + n
  }
  assert.strictEqual(p, end)
  return out
}

assert.strictEqual(validUrl("https://crash.example.com/upload"), "https://crash.example.com/upload")
assert(validUrl("http://127.0.0.1:8080/upload"))
for (const bad of ["", null, "http://crash.example.com/upload", "http://localhost.evil.com/", "http://localhost@evil.com/", "https://u:p@x.com/", "file:///c:/x"]) assert.strictEqual(validUrl(bad), "", String(bad))

const dirty = 'C:\\Users\\Nino Example\\AppData\\x C:/Users/nino/y 203.0.113.7:30120 license:abcdef0123456789 {"token":"s3cr3t-value"} password=hunter22 Authorization: Bearer abc.def eyJhbGciOiJIUzI1NiJ9.eyJzdWIi.c2ln'
for (const s of ["Nino", "nino", "203.0.113.7", "abcdef0123456789", "s3cr3t-value", "hunter22", "abc.def", "eyJ"]) assert(!scrub(dirty).includes(s), "scrubbed: " + s)
assert.strictEqual(scrub("[ 482078] [DumpServer] 11048/ kernelbase.dll+C56CA, driver 32.0.16.2147"), "[ 482078] [DumpServer] 11048/ kernelbase.dll+C56CA, driver 32.0.16.2147", "leaves the useful parts alone")

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "crash-upload-"))
const crashes = path.join(tmp, "crashes"), log = path.join(tmp, "redm.log"), data = path.join(tmp, "data")
fs.mkdirSync(crashes)
const put = (n, body, ageMin) => { const f = path.join(crashes, n); fs.writeFileSync(f, body); const t = new Date(Date.now() - ageMin * 60000); fs.utimesSync(f, t, t) }
const dump = Buffer.concat([Buffer.from("MDMP"), require("crypto").randomBytes(300000)])
put("new-1.dmp", dump, 1); put("new-1.dmp.gamelog", "path C:\\Users\\Nino\\x", 1)
put("old-1.dmp", "MDMP old session", 60)
put("notes.txt", "private", 1)
fs.writeFileSync(log, "FIRST LINE\n" + "x".repeat(99).concat("\n").repeat(30000) + "crash at C:\\Users\\Nino\\RedM\n")
const crash = { log, since: Date.now() - 10 * 60000 }

const PASSWORD = "test-password-1234"
const auth = { Authorization: "Basic " + Buffer.from("staff:" + PASSWORD).toString("base64") }
let child
function start(env) {
  return new Promise((resolve, reject) => {
    child = spawn(process.execPath, [path.join(__dirname, "..", "crash-server", "server.js")], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", DATA_DIR: data, STAFF_PASSWORD: PASSWORD, IP_HEADER: "", ...env }, stdio: ["ignore", "pipe", "inherit"] })
    child.stdout.on("data", (d) => { const m = String(d).match(/port (\d+)/); if (m) resolve("http://127.0.0.1:" + m[1]) })
    child.once("exit", (c) => reject(new Error("receiver exited: " + c)))
  })
}
const freePort = () => new Promise((r) => { const s = http.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(String(p))) }) })
const post = (url, body) => fetch(url + "/upload", { method: "POST", body }).then((r) => r.status)

;(async () => {
  assert.deepStrictEqual(dumps(crashes, crash.since).map((f) => path.basename(f)), ["new-1.dmp"], "this session's dumps only")
  assert.deepStrictEqual(dumps(path.join(tmp, "missing"), 0), [])
  assert.deepStrictEqual(Object.keys(unzip(await zip([{ name: "a.txt", data: Buffer.alloc(0) }]))), ["a.txt"], "empty file")

  const z = await pack(crash, crashes, "Report from C:\\Users\\Nino\\x")
  const f = unzip(z)
  assert.deepStrictEqual(Object.keys(f).sort(), ["new-1.dmp", "new-1.dmp.gamelog.txt", "redm.log", "report.txt"])
  assert(f["new-1.dmp"].equals(dump), "dump unchanged")
  for (const n of ["report.txt", "redm.log", "new-1.dmp.gamelog.txt"]) assert(!f[n].includes("Nino"), n + " has no Windows user name")
  assert(f["redm.log"].includes("crash at") && !f["redm.log"].includes("FIRST LINE"), "the end of a long log")
  assert(unzip(await pack({ log: path.join(tmp, "gone.log"), since: 0 }, path.join(tmp, "missing"), "r"))["report.txt"], "no log and no dump still gives a report")

  // Receiver: round trip, staff only, limits.
  let url = await start({ PORT: await freePort(), PER_HOUR: "4", MAX_MB: "1" })
  const r = await send(url + "/upload", z, "0.0.0")
  assert(r.success, "uploaded: " + JSON.stringify(r))
  assert.match(r.id, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
  assert.strictEqual((await fetch(url + "/")).status, 401)
  assert.strictEqual((await fetch(url + "/r/" + r.id + ".zip")).status, 401, "a player can't read reports, not even with the number")
  assert.strictEqual((await fetch(url + "/", { headers: { Authorization: "Basic " + Buffer.from("staff:wrong").toString("base64") } })).status, 401)
  assert((await (await fetch(url + "/", { headers: auth })).text()).includes(r.id))
  const back = Buffer.from(await (await fetch(url + "/r/" + r.id + ".zip", { headers: auth })).arrayBuffer())
  assert(back.equals(z), "staff download exactly what was sent")
  for (const p of ["/r/..%2Fserver.js", "/r/x.zip", "/data"]) assert.strictEqual((await fetch(url + p, { headers: auth })).status, 404, p)
  assert.strictEqual(await post(url, "<html>not a zip</html>"), 415)
  assert.strictEqual(await post(url, ""), 411)
  // Refused before the body is sent, so read the answer without sending one.
  const early = await new Promise((resolve, reject) => {
    const q = http.request(url + "/upload", { method: "POST", headers: { "Content-Length": 2 * 1048576 } }, (a) => { resolve(a.statusCode); q.destroy() })
    q.on("error", reject); q.flushHeaders()
  })
  assert.strictEqual(early, 413)
  assert.strictEqual(await post(url, z), 200)
  assert.strictEqual(await post(url, z), 200)
  assert.deepStrictEqual(await send(url + "/upload", Buffer.from("PK\x03\x04"), "0"), { success: false, error: "busy" }, "per-IP limit")
  assert(!fs.readdirSync(data).some((n) => n.endsWith(".part")), "no leftovers from refused uploads")
  child.removeAllListeners("exit"); child.kill()

  // Old reports go at start; a full disk budget refuses instead of deleting other reports.
  const old = path.join(data, Date.now() - 15 * 86400000 + "-AAAA-BBBB.zip")
  fs.writeFileSync(old, "x")
  url = await start({ PORT: await freePort(), MAX_TOTAL_MB: "1" })
  assert(!fs.existsSync(old), "deleted after KEEP_DAYS")
  assert.strictEqual(await post(url, z), 503)
  child.removeAllListeners("exit"); child.kill()

  // A redirect must not carry the dump somewhere else.
  let leaked = false
  const evil = http.createServer((q, a) => { if (q.url === "/other") leaked = true; a.writeHead(307, { Location: "/other" }); a.end() })
  await new Promise((r) => evil.listen(0, "127.0.0.1", r))
  assert.deepStrictEqual(await send("http://127.0.0.1:" + evil.address().port + "/upload", z, "0"), { success: false, error: "failed" })
  assert.strictEqual(leaked, false)
  evil.closeAllConnections(); evil.close()
  console.log("crash upload ok")
})().catch((e) => { console.error(e); process.exitCode = 1 }).finally(() => {
  if (child) { child.removeAllListeners("exit"); child.kill() }
  setTimeout(() => { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); process.exit() }, 300)
})
