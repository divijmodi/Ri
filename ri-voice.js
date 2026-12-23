// Ri's voice: recordings of Ri's own lines, made once with Kokoro (voice "Bella"). Nothing is sent anywhere.
// A reply is cut into pieces that were recorded. Names and the person's own words were never recorded, so they are not spoken.
const sentences = (t) => t.match(/[^.!?]+[.!?]+["']*\s*|[^.!?]+$/g) || [];
export function pieces(text, known) {                       // known: texts, longest first. Returns [{ text, ok }]
  const out = [];
  for (let p of text.split(/\n+/)) for (p = p.trim(); p;) {
    const hit = known.find((k) => p.startsWith(k)), text = hit || sentences(p)[0].trim();
    out.push({ text, ok: !!hit }); p = p.slice(text.length).trim();
  }
  return out;
}
export function clipName(text) { let a = 0x811c9dc5, b = 0x1000193; for (const c of text) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 0x01000193) >>> 0; b = Math.imul(b ^ n, 0x5bd1e995) >>> 0; b ^= b >>> 13; } return a.toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0"); }

export class Voice {
  constructor(base, { level, state }) { this.base = base; this.level = level; this.state = state; this.turn = 0; }
  // Call from a click or key press: browsers only allow sound after one
  unlock() { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; if (!this.ctx) { this.ctx = new AC(); this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 512; this.meter.connect(this.ctx.destination); } if (this.ctx.state !== "running") this.ctx.resume(); return true; }
  async lines() { return (this.known ??= (async () => { const r = await fetch(this.base + "lines.json"); if (!r.ok) throw new Error("voice"); return (await r.json()).sort((a, b) => b.length - a.length); })().catch((e) => { this.known = null; throw e; })); }
  async clip(text) { const r = await fetch(this.base + clipName(text) + ".mp3"); if (!r.ok) throw new Error("voice"); return this.ctx.decodeAudioData(await r.arrayBuffer()); }
  stop() { this.turn++; try { this.src?.stop(); } catch { /* already over */ } this.src = null; this.level(0); this.state("quiet"); }
  async say(text) {
    this.stop(); if (!text || !this.unlock()) return; const mine = this.turn; this.state("speaking");
    try {
      const list = pieces(text, await this.lines()).filter((p) => p.ok); let next = list.length ? this.clip(list[0].text) : null; next?.catch(() => {});
      for (let i = 0; i < list.length; i++) {
        const buf = await next; if (mine !== this.turn) return;
        next = i + 1 < list.length ? this.clip(list[i + 1].text) : null; next?.catch(() => {});   // the next line loads while this one plays
        await new Promise((done) => { const s = this.src = this.ctx.createBufferSource(); s.buffer = buf; s.connect(this.meter); s.onended = done; s.start(); this.watch(mine); });
        if (mine !== this.turn) return;
        await new Promise((r) => setTimeout(r, 160)); if (mine !== this.turn) return;
      }
      this.stop();
    } catch { if (mine === this.turn) { this.stop(); this.state("failed"); } }
  }
  watch(mine) { const d = new Uint8Array(this.meter.fftSize), src = this.src, tick = () => { if (mine !== this.turn || src !== this.src) return; this.meter.getByteTimeDomainData(d); let sum = 0; for (const x of d) sum += (x - 128) ** 2; this.level(Math.min(1, Math.sqrt(sum / d.length) / 26)); setTimeout(tick, 40); }; tick(); }
}
