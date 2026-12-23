// Renders src/app/opening-score.ts to public/opening.m4a. macOS with Chrome: node scripts/render-opening.mjs
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname, work = mkdtempSync(join(tmpdir(), "opening-")), sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const code = ts.transpileModule(readFileSync(join(root, "src/app/opening-score.ts"), "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(work, "profile")}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
try {
  const port = join(work, "profile", "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(port); i++) await sleep(100);
  await sleep(200);
  const pages = await (await fetch(`http://127.0.0.1:${readFileSync(port, "utf8").split("\n")[0]}/json`)).json();
  const socket = new WebSocket(pages.find((page) => page.type === "page").webSocketDebuggerUrl);
  await new Promise((done) => { socket.onopen = done; });
  const expression = `(async () => {
    const { compose, END } = await import("data:text/javascript;base64,${Buffer.from(code).toString("base64")}");
    const ctx = new OfflineAudioContext(2, Math.ceil(END * 48000), 48000); compose(ctx);
    const piece = await ctx.startRendering(), left = piece.getChannelData(0), right = piece.getChannelData(1), pcm = new Int16Array(left.length * 2);
    for (let i = 0; i < left.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, left[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, right[i])) * 32767; }
    const bytes = new Uint8Array(pcm.buffer); let text = ""; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text); })()`;
  const answer = await new Promise((done) => { socket.onmessage = ({ data }) => done(JSON.parse(data)); socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } })); });
  if (!answer.result?.result?.value) throw new Error(JSON.stringify(answer).slice(0, 600));
  const pcm = Buffer.from(answer.result.result.value, "base64"), head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(48000, 24); head.writeUInt32LE(192000, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
  const wav = join(work, "opening.wav"), out = join(root, "public/opening.m4a");
  writeFileSync(wav, Buffer.concat([head, pcm]));
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "128000", "-q", "127", wav, out]);
  console.log(`public/opening.m4a, ${Math.round(statSync(out).size / 1024)} KB`);
} finally { chrome.kill(); await sleep(400); rmSync(work, { recursive: true, force: true }); }
