// Ri: verse search (keyword + optional semantic), optional in-browser AI, and voice.
import { GREETING } from "./ri.js";
import { popup } from "./popup.js";
import { makeSearch } from "./search.js";
import { searchRamayana, ramCard, loadRamayana, loadLibrary, loadLibraryMeta, libraryReady, searchLibrary, passageCard } from "./library.js";
const $ = (s) => document.querySelector(s);
const WEBLLM = "https://esm.run/@mlc-ai/web-llm@0.2.89";

let VERSES = [];          // {id, ch, v, speaker, sa, tr, meaning, themes}
let byId = new Map();
let embedder = null, verseVecs = null, llm = null;

const EXAMPLES = [
  "I work hard but never get credit and feel like giving up",
  "I am scared of failing my exams",
  "I lost someone I love and cannot stop grieving",
  "I get angry very quickly",
  "I can't decide between my career and my family",
  "My mind keeps wandering and I can't focus",
];

const CRISIS = /(suicid|kill myself|end my life|end it all|want to die|wish i was dead|self[- ]?harm|hurt myself|cut myself|no reason to live|better off without me|aatmahatya|atmahatya|marna chahta|marna chahti|jeena nahi|आत्महत्या|मरना चाहत|जीना नहीं|આત્મહત્યા|મરવું છે)/i;
// In a crisis, never run open search (it can surface harsh verses). Show only these, chosen by hand.
const CRISIS_VERSES = ["bg.6.5", "bg.6.40", "bg.9.22", "bg.2.14", "bg.18.66"];

// ---------- data ----------
async function loadData() {
  const res = await fetch("data/gita.json");
  VERSES = await res.json();
  VERSES.forEach((v) => byId.set(v.id, v));
  buildIndex();
}

// ---------- search (shared with the evaluation in tools/eval.mjs) ----------
let engine = null;
function buildIndex() { engine = makeSearch(VERSES); }

// ---------- semantic search (verse vectors are precomputed; only the question is embedded, in a worker) ----------
let worker = null, pending = new Map(), seq = 0;
async function loadEmbedder() {
  try {
    const d = await (await fetch("data/gita_vecs.json")).json();
    const pos = new Map(d.ids.map((id, i) => [id, i]));
    verseVecs = VERSES.map((v) => d.vecs[pos.get(v.id)].map((x) => x / 127));
    engine = makeSearch(VERSES, verseVecs);
    worker = new Worker("embed-worker.js", { type: "module" });
    worker.onmessage = (e) => {
      if (e.data.type === "ready") embedder = true;
      if (e.data.type === "error") console.warn("Semantic search unavailable", e.data.error);
      if (e.data.type === "result") { pending.get(e.data.id)?.(e.data.vec); pending.delete(e.data.id); }
    };
  } catch (e) { console.warn("Semantic search unavailable, using keyword search only", e); }
}
function embedQuery(text) {
  return new Promise((res) => {
    const id = ++seq; pending.set(id, res); worker.postMessage({ id, text });
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); res(null); } }, 8000);
  });
}
let lastQv = null;
async function search(q, k = 5) {
  const qv = embedder && verseVecs ? await embedQuery(q) : null;
  lastQv = qv;
  return engine.rank(q, qv, k, 0.5);   // 0.5 scored best on eval/search_tests.json
}
async function showExtras(q) {
  const qv = lastQv;
  const rams = await searchRamayana(q, qv, 3);
  $("#ram-block").hidden = !rams.length; $("#ram-list").innerHTML = ""; rams.forEach((c) => $("#ram-list").appendChild(ramCard(c)));
  $("#lib-list").innerHTML = "";
  if (libraryReady()) { (await searchLibrary(qv, 4, ["Scripture", "Literature", "Folklore"])).forEach((p) => $("#lib-list").appendChild(passageCard(p))); $("#lib-more").hidden = true; }
}

// ---------- rendering ----------
const ref = (v) => `${v.ch}.${v.v}`;
function verseCard(v) {
  const el = document.createElement("article");
  el.className = "verse"; el.id = "v-" + v.id;
  el.innerHTML = `
    <div class="v-head"><span class="v-ref">Bhagavad Gita ${ref(v)}</span>
      <span class="v-actions"><span class="v-speaker">${v.speaker}</span>
      <button class="mini" data-say="${v.id}" aria-label="Listen to verse ${ref(v)}">▶</button></span></div>
    <a class="sa-link" href="https://heritage.iitk.ac.in/SBG/${v.ch}.${v.v}" target="_blank" rel="noopener">Read the Sanskrit ↗</a>
    <p class="v-meaning"></p>${v.situations?.length ? `<p class="v-sit">Speaks to: ${v.situations.map((x)=>x.replace(/[<>&]/g,"")).join(" · ")}</p>` : ""}
    <div class="v-tags">${v.themes.map((t) => `<span class="tag">${t}</span>`).join("")}</div>`;
  el.querySelector(".v-meaning").textContent = v.meaning;
  return el;
}
function linkCites(text) {
  // turn "2.47" or "BG 2.47" into links to the verse card, only for verses that exist
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  return esc(text).replace(/\b(?:(?:BG|Gita) )?(\d{1,2})\.(\d{1,2})\b/g, (m, c, v) =>
    byId.has(`bg.${c}.${v}`) ? `<a class="cite" href="#v-bg.${c}.${v}">BG ${c}.${v}</a>` : m);
}
function plainAnswer(q, vs) {
  const k = vs.filter((v) => v.speaker === "Krishna");
  const main = k[0] || vs[0];
  const parts = [`The verse closest to your situation is ${ref(main)}. ${main.meaning}`];
  const more = (k.length > 1 ? k.slice(1, 3) : vs.slice(1, 3));
  if (more.length) parts.push("Related teaching: " + more.map((v) => `${ref(v)}: ${v.meaning}`).join(" "));
  parts.push("Read each verse below in full, and think about how it applies to you.");
  return parts;
}
async function aiAnswer(q, vs, onToken) {
  const context = vs.map((v) => `BG ${ref(v)} (${v.speaker}): ${v.meaning}`).join("\n");
  const messages = [
    { role: "system", content: "You explain the Bhagavad Gita kindly and simply. Use ONLY the verses given. Cite each verse you use as BG chapter.verse, for example BG 2.47. Never invent verses or quotes. Do not give medical, legal or financial instructions. If the verses do not fit the problem, say so. Answer in 120-180 words, in the language of the question." },
    { role: "user", content: `My problem: ${q}\n\nVerses:\n${context}\n\nExplain what these verses teach about my situation and one practical step I could take.` },
  ];
  let text = "";
  const stream = await llm.chat.completions.create({ messages, stream: true, temperature: 0.4, max_tokens: 400 });
  for await (const chunk of stream) { text += chunk.choices[0]?.delta?.content || ""; onToken(text); }
  return text;
}

async function ask(q) {
  q = q.trim(); if (!q) return;
  const crisis = CRISIS.test(q);
  $("#crisis").hidden = !crisis;
  if (crisis) {
    const vs = CRISIS_VERSES.map((id) => byId.get(id)).filter(Boolean);
    $("#answer").hidden = false;
    $("#verses").innerHTML = ""; vs.forEach((v) => $("#verses").appendChild(verseCard(v)));
    $("#answer-text").innerHTML = "<p>What you are feeling matters, and you deserve support right now. Please call one of the numbers above, or tell someone you trust how you feel.</p><p>The Gita also says that no one who tries to do good ever comes to a bad end (" + linkCites("6.40") + "), and that you can lift yourself up and be your own friend (" + linkCites("6.5") + "). Pain like this can pass (" + linkCites("2.14") + ").</p>";
    $("#crisis").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (GREETING.test(q.replace(/’/g, "'"))) {   // small talk has no matching verse
    $("#verses").innerHTML = ""; $("#ram-block").hidden = true; $("#lib-list").innerHTML = "";
    $("#answer-text").innerHTML = '<p>Hello! Tell me what is troubling you, and I will find verses that fit.</p><p>If you would rather just talk, Ri will listen.</p><p><button type="button" class="primary" data-view="ri">Talk to Ri</button></p>';
    $("#answer").hidden = false;
    return;
  }
  const vs = await search(q, 5);
  const box = $("#answer"), out = $("#answer-text"), list = $("#verses");
  box.hidden = false; list.innerHTML = ""; vs.forEach((v) => list.appendChild(verseCard(v)));
  if (!vs.length) { out.innerHTML = "<p>I couldn't find a verse that matches. Try describing the feeling or situation in other words.</p>"; return; }
  if (llm) {
    out.innerHTML = '<p class="loading">Thinking…</p>';
    try {
      const t = await aiAnswer(q, vs, (t) => (out.innerHTML = t.split(/\n\n+/).map((p) => `<p>${linkCites(p)}</p>`).join("")));
      // guard: drop citations to verses that were not retrieved
      const allowed = new Set(vs.map(ref));
      const bad = [...t.matchAll(/(\d{1,2})\.(\d{1,2})/g)].map((m) => m[0]).filter((r) => !allowed.has(r) && byId.has("bg." + r));
      if (bad.length) out.insertAdjacentHTML("beforeend", `<p class="loading">Note: the AI also mentioned ${[...new Set(bad)].join(", ")}, which is not among the verses shown. Check it before relying on it.</p>`);
    } catch (e) { out.innerHTML = plainAnswer(q, vs).map((p) => `<p>${linkCites(p)}</p>`).join(""); }
  } else {
    out.innerHTML = plainAnswer(q, vs).map((p) => `<p>${linkCites(p)}</p>`).join("");
  }
  box.scrollIntoView({ behavior: "smooth", block: "start" });
  showExtras(q);
}

// ---------- AI model (WebLLM, runs in the browser on WebGPU) ----------
async function loadAI() {
  const status = $("#ai-status"), bar = $("#ai-progress"), btn = $("#ai-load");
  if (!navigator.gpu) { status.textContent = "needs WebGPU"; popup({ title: "AI can't run in this browser", text: "Try a recent Chrome or Edge on a computer. The guide still works without AI." }); return; }
  btn.disabled = true; bar.hidden = false; status.textContent = "loading";
  try {
    const webllm = await import(WEBLLM);
    llm = await webllm.CreateMLCEngine($("#model").value, {
      initProgressCallback: (p) => { bar.firstElementChild.style.width = Math.round((p.progress || 0) * 100) + "%"; status.textContent = p.text?.slice(0, 40) || "loading"; },
    });
    status.textContent = "on"; status.classList.add("on"); btn.textContent = "AI is on";
  } catch (e) {
    console.error(e); status.textContent = "failed"; btn.disabled = false;
    popup({ title: "The AI model didn't load", text: "This device may not have enough graphics memory. The guide still works without it." });
  } finally { bar.hidden = true; }
}

// ---------- voice ----------
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
function setupMic() {
  const mic = $("#mic");
  if (!Rec) { mic.title = "Voice input is not supported in this browser"; mic.disabled = true; mic.style.opacity = .4; return; }
  let rec = null;
  mic.addEventListener("click", () => {
    if (rec) { rec.stop(); return; }
    rec = new Rec(); rec.lang = $("#lang").value; rec.interimResults = true;
    const base = $("#q").value ? $("#q").value + " " : "";
    rec.onresult = (e) => { $("#q").value = base + [...e.results].map((r) => r[0].transcript).join(""); };
    rec.onend = () => { mic.classList.remove("listening"); rec = null; if ($("#q").value.trim()) ask($("#q").value); };
    rec.onerror = () => mic.classList.remove("listening");
    mic.classList.add("listening"); rec.start();
  });
}
function speak(text, lang) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = 0.95;
  const voice = speechSynthesis.getVoices().find((v) => v.lang === lang) || speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  u.onend = () => { $("#stop").hidden = true; };
  $("#stop").hidden = false;
  speechSynthesis.speak(u);
}

// ---------- reader ----------
const KANDAS = ["Bala", "Ayodhya", "Aranya", "Kishkindha", "Sundara", "Yuddha", "Uttara"];
function setupReader() {
  const sel = $("#chapter"), work = $("#work");
  const fill = () => {
    sel.innerHTML = "";
    if (work.value === "gita") for (let c = 1; c <= 18; c++) sel.add(new Option(`Chapter ${c}`, c));
    else KANDAS.forEach((k, i) => sel.add(new Option(`${k} Kanda`, i + 1)));
  };
  const draw = async () => {
    const r = $("#reader"); r.innerHTML = "";
    if (work.value === "gita") VERSES.filter((v) => v.ch === +sel.value).forEach((v) => r.appendChild(verseCard(v)));
    else (await loadRamayana()).filter((c) => c.kanda === +sel.value).forEach((c) => r.appendChild(ramCard(c)));
  };
  work.addEventListener("change", () => { fill(); draw(); });
  fill();
  sel.addEventListener("change", draw);
  draw();
}

// ---------- wiring ----------
function show(view) {
  document.querySelectorAll(".view").forEach((s) => (s.hidden = s.id !== "view-" + view));
  document.querySelectorAll(".link").forEach((b) => b.dataset.view === view ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.view) show(t.dataset.view);
  if (t.dataset.say) { const v = byId.get(t.dataset.say); speak(v.meaning, "en-IN"); }
});
document.addEventListener("click", (e) => {
  const a = e.target.closest("a.cite"); if (!a) return;
  const el = document.querySelector(a.getAttribute("href").replace(/\./g, "\\.")); if (!el) return;
  e.preventDefault(); el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1500);
});
// clicking the site name opens Talk to Ri (brand-home)
const brand = $(".brand");
if (brand) {
  brand.setAttribute("role", "link"); brand.setAttribute("tabindex", "0"); brand.style.cursor = "pointer";
  brand.title = "Talk to Ri";
  const goHome = () => { show(document.getElementById("view-ri") ? "ri" : "ask"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  brand.addEventListener("click", goHome);
  brand.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goHome(); } });
}
$("#ask-form").addEventListener("submit", (e) => { e.preventDefault(); ask($("#q").value); });
$("#q").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask($("#q").value); } });
$("#speak").addEventListener("click", () => speak($("#answer-text").innerText, $("#lang").value));
$("#stop").addEventListener("click", () => { speechSynthesis.cancel(); $("#stop").hidden = true; });
$("#ai-load").addEventListener("click", loadAI);
EXAMPLES.forEach((x) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = x; b.onclick = () => { $("#q").value = x; ask(x); }; $("#examples").appendChild(b); });

// phone menu: closes after choosing a page, on Escape, and on a tap outside
const setMenu = (open) => { $(".top").classList.toggle("menu-open", open); $("#menu").setAttribute("aria-expanded", String(open)); };
$("#menu").addEventListener("click", () => setMenu(!$(".top").classList.contains("menu-open")));
document.addEventListener("click", (e) => { if (!e.target.closest(".top") || e.target.closest("nav [data-view]")) setMenu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $(".top").classList.contains("menu-open")) { setMenu(false); $("#menu").focus(); } });

// colour theme: Auto follows the device; Light is cream, Dark is warm brown
const THEMES = [["auto", "◐ Auto"], ["light", "☀ Light"], ["dark", "☾ Dark"]];
function applyTheme(t) {
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  $("#theme").textContent = THEMES.find((x) => x[0] === t)[1];
  try { t === "auto" ? localStorage.removeItem("theme") : localStorage.setItem("theme", t); } catch (e) {}
}
let themeNow = (() => { try { return localStorage.getItem("theme") || "auto"; } catch (e) { return "auto"; } })();
applyTheme(themeNow);
$("#theme").addEventListener("click", () => { const i = THEMES.findIndex((x) => x[0] === themeNow); themeNow = THEMES[(i + 1) % 3][0]; applyTheme(themeNow); });

// ---------- library ----------
async function ensureLibrary(barSel) {
  if (libraryReady()) return;
  const bar = $(barSel); if (bar) bar.hidden = false;
  await loadLibrary((f) => { if (bar) bar.firstElementChild.style.width = Math.round(f * 100) + "%"; });
  if (bar) bar.hidden = true;
}
$("#lib-more").addEventListener("click", async () => {
  $("#lib-more").textContent = "Loading the library…"; $("#lib-more").disabled = true;
  await ensureLibrary(null); $("#lib-more").hidden = true;
  if ($("#q").value.trim()) showExtras($("#q").value);
});
$("#lib-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("#lq").value.trim(); if (!q) return;
  const out = $("#lib-results"); out.innerHTML = '<p class="loading">Searching…</p>';
  await ensureLibrary("#lib-progress");
  const qv = embedder ? await embedQuery(q) : null;
  if (!qv) { out.innerHTML = "<p>The search model is still loading. Try again in a moment.</p>"; return; }
  const cols = [...document.querySelectorAll("#lib-form input[type=checkbox]:checked")].map((x) => x.value);
  const res = await searchLibrary(qv, 8, cols);
  out.innerHTML = ""; res.forEach((p) => out.appendChild(passageCard(p)));
  if (!res.length) out.innerHTML = "<p>Nothing found. Try other words.</p>";
});
loadLibraryMeta().then((books) => {
  const groups = {};
  books.forEach((b) => (groups[b.collection] ||= []).push(b));
  $("#book-list").innerHTML = Object.entries(groups).map(([g, bs]) => `<h4>${g}</h4><ul>${bs.map((b) => `<li><a href="${b.source}" target="_blank" rel="noopener">${b.title.replace(/[<>&]/g, "")}</a> <span class="muted">${b.by.replace(/[<>&]/g, "")}</span></li>`).join("")}</ul>`).join("");
});

loadData().then(() => { setupReader(); setupMic(); loadEmbedder(); });
