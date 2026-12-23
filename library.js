// Ramayana episodes and the Library of public-domain translations. Both load only when first needed.
const dot = (a, b, off = 0) => { let s = 0; for (let i = 0; i < 384; i++) s += a[off + i] * b[i]; return s; };

// ---------- Ramayana (one record per canto, with a plain-English summary) ----------
let RAM = null, ramVecs = null;
export async function loadRamayana() {
  if (RAM) return RAM;
  try {
    const [r, v] = await Promise.all([fetch("data/ramayana.json").then((x) => x.json()), fetch("data/ramayana_vecs.json").then((x) => x.json())]);
    const pos = new Map(v.ids.map((id, i) => [id, i]));
    RAM = r; ramVecs = r.map((c) => v.vecs[pos.get(c.id)].map((x) => x / 127));
  } catch (e) { console.warn("Ramayana not available", e); RAM = []; }
  return RAM;
}
export async function searchRamayana(q, qv, k = 3) {
  await loadRamayana();
  if (!RAM.length || !qv) return [];
  const words = (q.toLowerCase().match(/[a-z]+/g) || []).filter((w) => w.length > 3);
  return RAM.map((c, i) => {
    const kw = words.filter((w) => (c.summary + " " + c.themes.join(" ") + " " + c.situations.join(" ")).toLowerCase().includes(w)).length;
    return { c, s: dot(ramVecs[i], qv) + 0.03 * kw + (c.situations.length ? 0.03 : 0) };
  }).sort((a, b) => b.s - a.s).slice(0, k).filter((x) => x.s > 0.25).map((x) => x.c);
}
export function ramCard(c) {
  const el = document.createElement("article");
  el.className = "verse episode";
  el.innerHTML = `<div class="v-head"><span class="v-ref">Ramayana, ${c.kanda_name} Kanda, canto ${c.canto}</span><span class="v-speaker"></span></div>
    <p class="v-title"></p><p class="v-meaning"></p>
    <div class="v-tags">${c.themes.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
    <details class="more"><summary>Read the canto (${c.translator})</summary><div class="passage"></div>
    <a class="sa-link" href="${c.source}" target="_blank" rel="noopener">Full translation ↗</a></details>`;
  el.querySelector(".v-speaker").textContent = c.characters.slice(0, 3).join(", ");
  el.querySelector(".v-title").textContent = c.title;
  el.querySelector(".v-meaning").textContent = c.summary;
  el.querySelector(".passage").textContent = c.text;
  return el;
}

// ---------- Library (78 books, ~40,000 passages) ----------
let BOOKS = null, ROWS = null, VECS = null, loading = null;
const textCache = new Map();
export async function loadLibraryMeta() {
  if (!BOOKS) BOOKS = await fetch("library/books.json").then((x) => x.json()).catch(() => []);
  return BOOKS;
}
export function loadLibrary(onProgress) {
  if (!loading) loading = (async () => {
    await loadLibraryMeta();
    ROWS = await fetch("library/rows.json").then((x) => x.json());
    const res = await fetch("library/vecs.bin");
    // size from the row count: servers may compress the file, so Content-Length is not the real size
    const total = ROWS.length * 384, reader = res.body.getReader();
    const buf = new Int8Array(total); let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; if (got + value.length > total) throw new Error("library vectors larger than expected"); buf.set(new Int8Array(value.buffer, value.byteOffset, value.length), got); got += value.length; onProgress?.(got / total); }
    VECS = buf;
  })();
  return loading;
}
export const libraryReady = () => !!VECS;
async function passageText(book, i) {
  if (!textCache.has(book)) textCache.set(book, fetch(`library/text/${book}.json`).then((x) => x.json()));
  return (await textCache.get(book))[i];
}
export async function searchLibrary(qv, k = 5, collections = null) {
  if (!VECS || !qv) return [];
  const q8 = qv.map((x) => x * 127), keep = collections ? new Set(BOOKS.filter((b) => collections.includes(b.collection)).map((b) => b.key)) : null;
  const pool = [], wide = k * 8;
  for (let r = 0; r < ROWS.length; r++) {
    if (keep && !keep.has(ROWS[r][0])) continue;
    const s = dot(VECS, q8, r * 384) / 16129;
    if (pool.length < wide || s > pool[pool.length - 1].s) { pool.push({ r, s }); pool.sort((a, b) => b.s - a.s); if (pool.length > wide) pool.pop(); }
  }
  // at most two passages from any one book, so large books don't crowd out the rest
  const per = new Map(), best = [];
  for (const x of pool) { const b = ROWS[x.r][0]; if ((per.get(b) || 0) < 2) { per.set(b, (per.get(b) || 0) + 1); best.push(x); } if (best.length === k) break; }
  const byKey = new Map(BOOKS.map((b) => [b.key, b]));
  return Promise.all(best.map(async ({ r, s }) => ({ book: byKey.get(ROWS[r][0]), i: ROWS[r][1], score: s, text: await passageText(ROWS[r][0], ROWS[r][1]) })));
}
export function passageCard(p) {
  const el = document.createElement("article");
  el.className = "verse passage-card";
  el.innerHTML = `<div class="v-head"><span class="v-ref"></span><span class="v-speaker"></span></div><p class="v-meaning passage-text"></p>
    <a class="sa-link" target="_blank" rel="noopener">Source ↗</a>`;
  el.querySelector(".v-ref").textContent = p.book.title;
  el.querySelector(".v-speaker").textContent = `${p.book.collection} · ${p.book.by}`;
  el.querySelector(".passage-text").textContent = p.text.length > 900 ? p.text.slice(0, 900) + "…" : p.text;
  el.querySelector("a").href = p.book.source;
  return el;
}
