// Ri's page: chat, sources, helplines and "What Ri remembers". All text is added as text, never as HTML.
import { Ri, Memory } from "./ri.js";
import { makeFace } from "./ri-face.js";
import { Voice } from "./ri-voice.js";
import { popup } from "./popup.js";
const $ = (s) => document.querySelector(s);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const link = (text, href) => { const a = make("a", "", text); a.href = href; if (/^https/.test(href)) { a.target = "_blank"; a.rel = "noopener"; } return a; };
let store = null; try { store = window.localStorage; } catch { /* blocked by the browser: Ri works without saving */ }
let ri = null, face = null;
try { face = makeFace($("#ri-face")); } catch (e) { console.warn(e); }
if (!face) $("#ri-face").classList.add("lost");             // no 3D here: the site icon is shown instead

// ---------- voice ----------
const KEY = "ri-voice", HI = "Hi, I'm Ri. I'll read my replies to you."; let voiceOn = false, talking = false;
try { voiceOn = store?.getItem(KEY) === "on"; } catch { /* keep it off */ }
function voiceButton(failed) { const b = $("#ri-voice"); b.textContent = talking ? "Stop speaking" : failed ? "Voice didn't load" : voiceOn ? "Voice is on" : "Voice is off"; b.setAttribute("aria-pressed", String(voiceOn)); b.classList.toggle("on", voiceOn); }
const voice = new Voice("audio/ri/", { level: (v) => face?.level(v), state: (s) => { talking = s === "speaking"; face?.speaking(talking); voiceButton(s === "failed"); } });
const hush = () => voice.stop(), say = (text) => { if (voiceOn) voice.say(text); };
$("#ri-voice").addEventListener("click", () => {
  if (talking) return hush();
  voiceOn = !voiceOn; try { store?.setItem(KEY, voiceOn ? "on" : "off"); } catch { /* not saved */ }
  voiceButton(); say(HI);
});
voiceButton(); addEventListener("pagehide", hush);
document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-view], .brand"); if (b && b.dataset.view !== "ri") hush(); });

// ---------- chat ----------
// The room fills what is left of the screen, so the chat scrolls inside it and the page stays put.
const room = $(".ri-room"), chat = $("#ri-chat");
const fit = () => { if (room.offsetParent) room.style.setProperty("--ri-top", Math.round(room.getBoundingClientRect().top + scrollY) + "px"); };
new ResizeObserver(fit).observe($(".top")); addEventListener("resize", fit); fit();
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function show(el, smooth) { chat.scrollTo({ top: el ? el.offsetTop - 12 : chat.scrollHeight, behavior: smooth && !calm.matches ? "smooth" : "instant" }); }

function fill(el, text) { el.replaceChildren(...text.split(/\n\n+/).map((p) => make("p", "", p))); }
function bubble(role, text) { const e = make("div", "ri-msg " + (role === "me" ? "ri-me" : "ri-says")); role === "me" ? (e.textContent = text) : fill(e, text); chat.append(e); return e; }
function sources(a) {
  const d = make("details", "ri-from"), s = make("p", "", `${a.story.title}. ${a.story.kind}. ${a.story.source}. `), v = make("p", "", `Gita ${a.verse.ch}.${a.verse.v}, spoken by ${a.verse.speaker}. The meaning is a short one written with AI help. `);
  s.append(link("Open the source", a.story.url)); v.append(link("Read the Sanskrit", `https://heritage.iitk.ac.in/SBG/${a.verse.ch}.${a.verse.v}`));
  d.append(make("summary", "", "Where this comes from"), s, v); return d;
}
function send(text) {
  text = text.trim(); if (!text || !ri) return;
  const mine = bubble("me", text), a = ri.answer(text), el = bubble("ri", a.reply);
  if (a.story) el.append(sources(a));
  if (a.help) { $("#ri-help").replaceChildren(...a.help.map(([n, t]) => { const s = make("span", "", n + ": "); s.append(link(t, "tel:" + t)); return s; })); $("#ri-help").hidden = false; }
  $("#ri-q").value = ""; grow(); memory();
  show(mine, true); face?.care(!["hello", "how", "good", "thanks", "okay", "remember", "recall"].includes(a.kind));
  a.help ? hush() : say(a.spoken);
}
function grow() { const q = $("#ri-q"); q.style.height = "auto"; q.style.height = q.scrollHeight + "px"; }

function memory() {
  const d = ri.mem.d, cap = (s) => s[0].toUpperCase() + s.slice(1);
  const row = (title, note, what, id) => { const li = make("li"), t = make("div"), b = make("button", "ghost", "Forget"); t.append(make("p", "", title)); if (note) t.append(make("p", "ri-muted", note)); b.type = "button"; b.setAttribute("aria-label", "Forget: " + title); b.onclick = () => { ri.mem.forget(what, id); memory(); $("#ri-memory summary").focus(); }; li.append(t, b); return li; };
  $("#ri-name").value = d.name; $("#ri-on").checked = d.on;
  $("#ri-struggles").replaceChildren(...(d.struggles.length ? d.struggles.map((s) => row(cap(ri.label(s.topic)) + (s.status === "better" ? " (feeling better)" : ""), `Since ${s.first}. You said: “${s.quotes.at(-1).text}”`, "struggle", s.topic)) : [make("li", "ri-muted", "Nothing yet.")]));
  $("#ri-facts").replaceChildren(...(d.facts.length ? d.facts.map((f) => row(f.text, "", "fact", f.id)) : [make("li", "ri-muted", "Nothing yet. You can write “remember that…” to Ri.")]));
  $("#ri-saved").textContent = !d.on ? "Memory is off. Ri will forget this talk when you close or reload the page." : ri.mem.saved ? "Ri remembers you in this browser only. Nothing you type is sent anywhere." : "This browser isn't letting Ri save, so Ri will forget this talk when you close or reload the page.";
}
function draw() { $("#ri-chat").replaceChildren(); ri.mem.d.chat.slice(-30).forEach((m) => bubble(m.role, String(m.text || ""))); bubble("ri", ri.hello()); memory(); show(); }

async function start() {
  const get = async (f) => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.json(); };
  const [data, verses] = await Promise.all([get("data/ri.json"), get("data/gita.json")]);
  ri = new Ri(data, verses, new Memory(store)); ri.mem.save(); draw(); $("#ri-send").disabled = false;
}
$("#ri-form").addEventListener("submit", (e) => { e.preventDefault(); send($("#ri-q").value); });
$("#ri-q").addEventListener("input", grow);
$("#ri-q").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send($("#ri-q").value); } });
$("#ri-name-form").addEventListener("submit", (e) => { e.preventDefault(); if (!ri) return; ri.mem.d.name = $("#ri-name").value.trim().slice(0, 30); ri.mem.save(); draw(); });
$("#ri-on").addEventListener("change", async (e) => {
  const box = e.target; if (!ri) return;
  if (!box.checked) { box.checked = true; if (!await popup({ title: "Switch memory off?", text: "Ri will also forget everything it knows about you. This can't be undone.", yes: "Switch off", no: "Keep it on" })) return; box.checked = false; }
  ri.mem.setOn(box.checked); draw();
});
document.querySelectorAll("[data-ri-forget]").forEach((b) => b.addEventListener("click", async () => {
  if (!ri || !await popup(b.dataset.riForget === "all" ? { title: "Forget everything?", text: "Ri will forget all it knows about you, and this chat. This can't be undone.", yes: "Forget everything", no: "Keep it" } : { title: "Delete this chat?", text: "What Ri has learned about you stays.", yes: "Delete chat", no: "Keep it" })) return;
  hush(); ri.mem.forget(b.dataset.riForget); $("#ri-help").hidden = true; draw(); }));
start().catch(() => { bubble("ri", "I couldn't load properly. Please reload the page. If you need someone right now, call Tele-MANAS on 14416, or 112 in an emergency."); });
