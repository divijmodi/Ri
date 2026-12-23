// Ri's brain and memory: safety first, then understand, remember and answer like a friend.
// Pure logic with no page code, so tests/ri.test.mjs can run it in Node. Nothing here uses the network.

// ---------- safety: fixed replies only ----------
const CRISIS = new RegExp([
  "suicid|kill(?:ing)? (?:myself|my self)|end(?:ing)? (?:my life|it all)|want(?:ed)? to die|wanna die|wish i (?:was|were) dead",
  "self[- ]?harm|(?:hurt|harm|cut)(?:ting|ing)? (?:myself|my self)|no reason to live|(?:don'?t|do not) want to (?:live|be alive|exist)",
  "better off without me|better off dead|can'?t go on living|aa?tmahat?ya|khudkh?ushi|mar(?:na)? (?:chahta|chahti|jana chaht)|mar ja(?:u|o)n?\\b",
  "jee?na nahi|jeene ka mann nahi|आत्महत्या|मरना चाहत|मर जाऊ|जीना नहीं|આત્મહત્યા|મરવું છે|જીવવું નથી"].join("|"), "i");
const ABUSE = new RegExp([
  "\\b(?:beats?|hits?|slaps?|slapped|beaten|raped?|molest\\w*|assault\\w*|abus(?:e|es|ed|ing))\\b.{0,25}\\b(?:me|us)\\b",
  "\\b(?:raped|molested|abused|blackmail(?:ed|ing)?)\\b|touch(?:es|ed)? me (?:wrongly|badly|without)|mujhe? maar(?:ta|te|ti|a)\\b|not safe at home"].join("|"), "i");
export const HELP = {
  crisis: [["Tele-MANAS (mental health, free, 24x7)", "14416"], ["Emergency", "112"]],
  abuse: [["Emergency", "112"], ["Women's helpline", "181"], ["Childline (under 18)", "1098"], ["Tele-MANAS (someone to talk to)", "14416"]],
};
const CRISIS_FIRST = `I'm really glad you told me. What you're feeling is serious, and you shouldn't have to hold it alone.

Are you safe right now? If you might hurt yourself, please call 112, or Tele-MANAS on 14416. It's free, it's open all day and night, and you can speak in your own language. Outside India, call your local emergency number.

If you can, move away from anything you could hurt yourself with, and go sit near someone you trust. You can say just this: "I'm not okay, please stay with me."

I'm an AI, so I can't come to you, and that's why I want a real person with you now. Who is the closest person you could call?`;
const CRISIS_NEXT = `Thank you for staying and talking to me. I still want a real person beside you for this.

Please call Tele-MANAS on 14416 now, or 112 if you're in danger. If talking feels too hard, send someone this: "I'm having a very bad time. Can you call me?"

Is anyone near you right now?`;
const CRISIS_AFTER = `I'm glad you're here. I haven't forgotten what you told me, and I still care more about you being safe than about anything else.

Keep 14416 close, even if things feel a little calmer. Have you been able to tell one person about it?`;
const ABUSE_REPLY = `I'm so sorry this is happening. It is not your fault, and you don't have to earn being safe.

If you're in danger now, call 112. The women's helpline is 181, and Childline is 1098 if you're under 18. If calling isn't safe, try to get to a neighbour, a relative or any place with people.

This message is not saved, but it stays on the screen until you close or reload the page. Is there one person outside this situation who you trust?`;

// ---------- understanding ----------
const plain = (t) => (t || "").replace(/[’‘`]/g, "'");
const words = (t) => plain(t).toLowerCase().replace(/'/g, "").match(/[a-z]+/g) || [];
function near(a, b) {                                   // same word, or one typing slip in a longer word
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const A = a.slice(i), B = b.slice(i);
  return A.slice(1) === B.slice(1) || A === B.slice(1) || A.slice(1) === B || (A.length > 1 && A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2));
}
const WEAK = new Set(["mind", "thoughts", "family", "mother", "father", "mom", "mum", "dad", "papa", "brother", "sister", "parents", "ghar", "maa", "mummy", "college", "study", "studies", "result", "paper", "marks", "career", "relationship", "ex", "nobody", "choice", "interview", "rent", "salary", "kt", "soch", "nahi hua", "no one"]);
const BOOST = { grief: 2, heartbreak: 1.5, failure: 1.2, overthinking: 0.9, family: 0.9 };
const GOOD = /\b(i passed|got selected|got the job|feeling (?:much )?better|feel (?:much )?better|it went well|good news|we patched up|i did it|sorted out|accha lag raha|ab theek|ho gaya selection|so happy|cleared it|i cleared)\b/i;
const NOT_GOOD = /\b(not|never|don'?t|isn'?t|no)\b[^.!?]{0,15}\b(better|well|good news|happy)\b/i;
// The whole message is small talk, with no problem in it. The verse page uses this too.
export const GREETING = /^(?:(?:hi+|he+y+|hello+|namaste|namaskar|yo|sup|good (?:morning|evening|night|afternoon)|kaise ho|kem cho|how are (?:you|u)|how r u|what'?s up|whats up|ri|bro|yaar|there|buddy|friend|नमस्ते|નમસ્તે)[\s,!.?]*)+$/i;
const HELLO = /^\s*(hi+|hey+|hello+|namaste|yo|good (?:morning|evening|night|afternoon)|kaise ho|kem cho|sup)\b[\s\w,!.?]{0,20}$/i;
const HOW = /\b(how are (?:you|u)|how r u|kaise ho|kem cho|what'?s up|whats up|sup)\b/i;
const THANKS = /^\s*(thanks?|thank you|thank u|thx|shukriya|dhanyavaad)\b[\s\w,!.]{0,20}$/i;
const OKAY = /^\s*(ok(?:ay)?|hmm+|k|fine|achha|accha|theek hai|i see|got it)[\s,!.]*$/i;
// Short messages that only make sense because of what was said just before
const YES = /^\s*(yes|yeah|yep|yup|ya|haan?|ji|true|exactly|right|correct|i think so|maybe)\b[\s\w,!.']{0,25}$/i;
const NO = /^\s*(no|nope|nah|nahi|na|not really|i don'?t think so)\b[\s\w,!.']{0,25}$/i;
const WHY = /^\s*(?:but |and |so )?(?:why|kyu|kyun|kyon)\b[^\n]{0,80}$/i;
const WHAT_NOW = /\b(what (?:should|can|do|must) i do|what now|how (?:do|can|should) i\b|kya karu|kya karoon|su karu|any (?:advice|suggestion|tip))/i;
const FAILED_STEP = /\b((?:didn'?t|doesn'?t|did not|does not|not) (?:work|help)(?:ing)?|(?:already )?tried (?:that|it|this)|can'?t do (?:that|it|this)|something else|another (?:one|idea|way))\b/i;
const CUES = [[/\b(my fault|i should(?:n'?t)? have|should'?ve|i ruined)\b/i, "You're judging yourself with what you know today. Back then, you didn't have that."],
  [/\b(at night|every night|nights?|raat|can'?t sleep)\b/i, "Nights are often the hardest. It's quiet, and there's nothing else to hold your attention."],
  [/\b(everyone|people|they (?:will )?(?:say|think|laugh)|log kya)\b/i, "What other people think can feel very loud when you're already hurting."],
  [/\b(don'?t know|dont know|not sure|pata nahi|confused)\b/i, "It's okay not to know. You don't have to explain it perfectly to me."],
  [/\b(months?|years?|long time|always|every day|daily)\b/i, "That's a long time to carry something."],
  [/\b(parents?|mom|mum|mother|dad|father|papa|mummy|family|ghar)\b/i, "When family is part of it, it goes deeper, because they matter to you."]];
const INNER = new Set(["overthinking", "tired", "confidence", "guilt", "fear"]);
const MORE = ["What would make tomorrow even a little easier?", "Is there someone in your life who knows about this?", "If a friend told you this same thing, what would you say to them?", "What do you need most right now: to talk it out, or to find a next step?"];
const KEEP = /^\s*(?:ri,?\s+)?(?:please\s+)?remember\s+(?!when\b|how\b)(?:that\s+)?([\s\S]{4,300})$/i;
const RECALL = /\bwhat (?:do|did) you (?:remember|know) about me\b|\bdo you remember (?:me|what i told you)\b/i;
const WANTS_STORY = /\b(story|example|kahani|verse|shlok|gita)\b/i;
const FOLLOW = ["Thank you for telling me more. I'm following you, and it makes sense that this is still sitting with you.",
  "Okay, that helps me understand it better. This isn't small, and you're explaining it honestly.",
  "I hear you. Take your time, there's no right way to say it."];

// ---------- memory ----------
const NAME = /\b(?:my name is|call me|mera naam|maru naam)\s+([A-Za-z\u0900-\u097f\u0a80-\u0aff]{2,20})/i;
const FACTS = [/\b(i(?: a|')?m (?:a |an )?(?:student|teacher|engineer|developer|nurse|doctor|freelancer|designer|manager|housewife|homemaker)\b[^.!?\n]{0,60})/ig,
  /\b(i(?: am|'m)? (?:study|studying|work|working|live|living) (?:in|at|as|for|with)\b[^.!?\n]{2,60})/ig,
  /\b(my (?:best friend|friend|brother|sister|wife|husband|boyfriend|girlfriend|son|daughter|boss|teacher)(?:'s name)? is [^.!?\n]{2,50})/ig,
  /\b(my (?:exam|interview|surgery|wedding|result|deadline)[^.!?\n]{0,20} is (?:on|in|next|tomorrow|this)\b[^.!?\n]{0,40})/ig];
const cut = (t, n) => { t = t.trim().split(/\s+/).join(" "); if (t.length <= n) return t; const s = t.slice(0, n), i = s.lastIndexOf(" "); return (i > 0 ? s.slice(0, i) : s) + "…"; };
export const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function ago(day, now) {
  const n = Math.round((Date.parse(dayOf(now)) - Date.parse(day)) / 864e5);
  return n <= 0 ? "earlier today" : n === 1 ? "yesterday" : n < 14 ? `${n} days ago` : n < 60 ? `about ${Math.round(n / 7)} weeks ago` : `about ${Math.round(n / 30)} months ago`;
}
const EMPTY = () => ({ v: 1, on: true, name: "", facts: [], struggles: [], chat: [] });

export class Memory {
  // store: something like localStorage (getItem, setItem, removeItem), or null to keep nothing
  constructor(store, key = "ri-memory") {
    this.store = store; this.key = key; this.d = EMPTY(); this.crisisLeft = 0; this.saved = true;
    try {
      const x = JSON.parse(store?.getItem(key) || "null");
      if (x && typeof x === "object") {
        const list = (a) => (Array.isArray(a) ? a.filter((i) => i && typeof i === "object") : []);
        this.d = { v: 1, on: x.on !== false, name: String(x.name || "").slice(0, 30), facts: list(x.facts), chat: list(x.chat), struggles: list(x.struggles).filter((s) => Array.isArray(s.quotes) && s.quotes.length) };
      }
    } catch { /* unreadable memory: start fresh */ }
  }
  save() {
    try { this.store.setItem(this.key, JSON.stringify(this.d.on ? { ...this.d, chat: this.d.chat.filter((m) => !m.safe).slice(-120) } : { v: 1, on: false })); this.saved = true; }
    catch { this.saved = false; }
  }
  find(topic) { return this.d.struggles.find((s) => s.topic === topic); }
  past(topic, now) {
    const q = this.find(topic)?.quotes || [], today = dayOf(now), old = q.filter((x) => x.day < today);
    return !old.length || q.some((x) => x.day === today) ? null : { when: ago(old.at(-1).day, now), quote: old.at(-1).text };
  }
  latestOpen(now) {
    const s = this.d.struggles.filter((x) => x.status === "open").sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0))[0];
    if (!s) return null;
    const w = ago(s.last, now); return { topic: s.topic, when: w[0].toUpperCase() + w.slice(1) + "," };
  }
  lastReply() { return this.d.chat.findLast((m) => m.role === "ri"); }
  current(now) { const m = this.lastReply(); return m?.topics?.length && now - m.at < 3 * 36e5 ? m.topics : null; }
  addFact(text, day) {
    text = text.trim().split(/\s+/).join(" ").replace(/[ .]+$/, "").slice(0, 300);
    if (text && !this.d.facts.some((f) => f.text.toLowerCase() === text.toLowerCase())) this.d.facts = [...this.d.facts, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text, day }].slice(-60);
  }
  learn(text, p, reply, now) {
    const day = dayOf(now), safe = p.kind === "crisis" || p.kind === "abuse", t = plain(text);
    if (p.kind === "crisis") this.crisisLeft = p.again ? this.crisisLeft - 1 : 3;
    if (this.d.on && !safe) {
      const nm = t.match(NAME); if (nm) this.d.name = nm[1][0].toUpperCase() + nm[1].slice(1);
      if (p.kind === "remember") this.addFact(t.match(KEEP)[1], day);
      else for (const rx of FACTS) for (const m of [...t.matchAll(rx)].slice(0, 2)) this.addFact(m[1], day);
      if (p.kind === "talk") p.topics.slice(0, 2).forEach((topic, i) => {
        let s = this.find(topic);
        if (!s) this.d.struggles.push(s = { topic, first: day, last: day, count: 0, answers: 0, status: "open", quotes: [] });
        s.last = day; s.status = "open"; s.count++; if (i === 0) s.answers++;
        if (!p.followup || !s.quotes.length) s.quotes = [...s.quotes, { day, text: cut(text, 140) }].slice(-6);
      });
      if (p.kind === "good") for (const topic of p.topics) { const s = this.find(topic); if (s) { s.status = "better"; s.last = day; } }
    }
    const topics = p.kind === "talk" ? p.topics : p.keep || [];   // small talk does not end the subject
    this.d.chat = [...this.d.chat, { role: "me", text, at: +now, safe }, { role: "ri", text: reply, at: +now, safe, topics, turn: p.turn || 0, kind: p.kind }].slice(-200);
    this.save();
  }
  setOn(on) { this.d = on ? { ...this.d, on: true } : { ...EMPTY(), on: false }; this.save(); }
  forget(what, id) {
    if (what === "all") { this.d = { ...EMPTY(), on: this.d.on }; this.crisisLeft = 0; }
    if (what === "chat") this.d.chat = [];
    if (what === "fact") this.d.facts = this.d.facts.filter((f) => f.id !== id);
    if (what === "struggle") this.d.struggles = this.d.struggles.filter((s) => s.topic !== id);
    this.save();
  }
}

// ---------- replies ----------
export class Ri {
  constructor(data, verses, memory) {
    this.sit = new Map(data.situations.map((s) => [s.id, { ...s, kw: s.keys.map((k) => [k, words(k)]) }]));
    this.stories = new Map(data.stories.map((s) => [s.id, s])); this.verses = new Map(verses.map((v) => [v.id, v])); this.mem = memory;
  }
  understand(text) {
    const ws = words(text), joined = ` ${ws.join(" ")} `, out = [];
    for (const s of this.sit.values()) {
      let n = 0;
      for (const [k, kw] of s.kw) if (kw.length > 1 ? joined.includes(` ${kw.join(" ")} `) : ws.some((w) => near(w, kw[0]))) n += WEAK.has(k) ? 1 : 2 + (kw.length > 1);
      if (n) out.push([s.id, n]);
    }
    if (!out.some(([, n]) => n >= 2)) return [];          // one everyday word ("sister", "result") is not a problem: ask instead
    return out.map(([id, n]) => [id, n * (BOOST[id] || 1)]).sort((a, b) => b[1] - a[1]);
  }
  kind(raw) {
    const t = plain(raw);
    if (CRISIS.test(t)) return "crisis";
    if (ABUSE.test(t)) return "abuse";
    if (KEEP.test(t)) return "remember";
    if (RECALL.test(t)) return "recall";
    if (GOOD.test(t) && !NOT_GOOD.test(t)) return "good";
    if ((HELLO.test(t) || GREETING.test(t.replace(/’/g, "'").trim())) && !this.understand(t).length) return HOW.test(t) ? "how" : "hello";
    if (THANKS.test(t) && !this.understand(t).length) return "thanks";
    if (OKAY.test(t)) return "okay";
    return "talk";
  }
  plan(text, now = new Date()) {
    const m = this.mem, k = this.kind(text), p = { kind: k, topics: [], name: m.d.name };
    if (k === "crisis" || (m.crisisLeft > 0 && k !== "abuse")) return { ...p, kind: "crisis", again: k !== "crisis", repeat: k === "crisis" && m.crisisLeft > 0 };
    if (k !== "talk") {
      p.open = m.latestOpen(now); p.again = m.d.chat.some((c) => c.role === "me" && now - c.at < 3 * 36e5);
      if (k !== "good") { p.keep = m.current(now)?.filter((t) => this.sit.has(t)); p.turn = m.lastReply()?.turn || 0; }
      if (k === "good") { const f = this.understand(text).map(([id]) => id); p.topics = f.length ? f : p.open ? [p.open.topic] : []; }
      return p;
    }
    let found = this.understand(text).map(([id]) => id); const going = m.current(now)?.filter((t) => this.sit.has(t));
    if (!found.length && going?.length) { found = going; p.followup = true; }
    else if (found.length && going?.includes(found[0])) p.followup = true;
    else if (going?.length && INNER.has(found[0]) && words(text).length <= 14) { found = [going[0], ...found]; p.followup = true; }   // a short answer about a feeling stays on the subject
    if (!found.length) { const l = m.lastReply(); return { ...p, kind: "unclear", turn: l?.kind === "unclear" ? l.turn + 1 : 0, low: /\b(bad|sad|low|not (?:good|okay|ok|fine|great)|awful|terrible|upset)\b/i.test(plain(text)) }; }
    if (going?.length && !p.followup) p.bridge = going[0];
    p.topics = found.slice(0, 3);
    const t = plain(text), short = words(text).length <= 14;
    if (p.followup) p.intent = WANTS_STORY.test(t) ? "story" : !short ? "more" : FAILED_STEP.test(t) ? "failed" : WHAT_NOW.test(t) ? "step" : WHY.test(t) ? "why" : YES.test(t) ? "yes" : NO.test(t) ? "no" : "more";
    p.cue = CUES.find(([rx]) => rx.test(t))?.[1];
    if (p.followup && p.intent === "more" && found[0] !== "confidence" && words(text).length >= 3) p.said = cut(t, 90).replace(/["“”]/g, "'").replace(/[ .,!?]+$/, "");
    const s = p.situation = this.sit.get(found[0]), n = p.n = Math.max(m.find(s.id)?.answers || 0, p.followup ? (m.lastReply()?.turn || 0) + 1 : 0), pick = (a) => a[n % a.length];
    p.past = m.past(s.id, now); p.turn = p.followup ? (m.lastReply()?.turn || 0) + 1 : 0;
    if (!p.followup || WANTS_STORY.test(text)) { p.story = this.stories.get(pick(s.stories)); p.verse = this.verses.get(pick(s.verses)); }
    return { ...p, step: pick(s.steps), ask: pick(s.asks), mirror: pick(s.mirror) };
  }
  hello(now = new Date()) { return this.write({ kind: "hello", name: this.mem.d.name, open: this.mem.latestOpen(now) }); }
  label(id) { return this.sit.get(id)?.label || id; }
  // p.voice: the same reply for reading aloud, without the person's name, dates or own words
  write(p) {
    const name = p.name, o = p.open && this.sit.has(p.open.topic) ? p.open : null;
    switch (p.kind) {
      case "crisis": return p.again ? CRISIS_AFTER : p.repeat ? CRISIS_NEXT : CRISIS_FIRST;
      case "abuse": return ABUSE_REPLY;
      case "remember": return this.mem.d.on ? "Got it. I'll remember that. You can see or delete it any time under \"What Ri remembers\"." : "My memory is switched off right now, so I can't keep that. You can turn it on under \"What Ri remembers\".";
      case "recall": {
        const st = this.mem.d.struggles.filter((s) => s.status === "open" && this.sit.has(s.topic)).slice(-4).map((s) => this.label(s.topic)), f = this.mem.d.facts.slice(-12).map((x) => x.text).join("; ");
        if (p.voice && (st.length || f)) return "Here's what I remember about you. Is there anything I should update?";
        const bits = [st.length && `You've told me about ${st.join(", ")}.`, f && `In your own words: ${f}.`].filter(Boolean);
        return bits.length ? bits.join(" ") + " Is there anything I should update?" : "Not much yet. Tell me about yourself, or say \"remember that...\" and I'll keep it.";
      }
      case "how": return `I'm good, and I'm glad you're here${name ? `, ${name}` : ""}. I'm an AI, so I don't really have bad days. But you might.\n\n${p.keep?.length ? `We were talking about ${this.label(p.keep[0])}. How is that feeling right now?` : "So how are you, honestly? Not the polite answer."}`;
      case "okay": return p.keep?.length ? `No rush. We can stay with ${this.label(p.keep[0])}, or I can tell you a story about it, or we can just stop here for today. What feels right?` : "I'm here. Whenever you feel like it, tell me what's on your mind.";
      case "hello": if (p.keep?.length) return `Hey${name ? ` ${name}` : ""}, I'm still here. We were talking about ${this.label(p.keep[0])}. Do you want to carry on with that, or is it something else?`;
        if (p.again) return "Hey again! What's on your mind? Even one line is enough to start.";
        if (p.greeted) return `Hi${name ? ` ${name}` : ""}! I'm glad you came. ${o ? `Do you want to talk about ${this.label(o.topic)}, or is it something else today?` : "How has your day been, honestly?"}`;
        return `${name ? `Hey ${name}!` : "Hey!"} ${o ? `Good to see you. ${p.voice ? "You" : `${o.when} you`} told me about ${this.label(o.topic)}. How is that sitting with you now?` : "I'm Ri. Tell me what's going on, as long or as messy as you like. I'll listen first."}`;
      case "thanks": return "Always. I'm here whenever you want to talk. Go easy on yourself today.";
      case "good": return `${name ? `${name}, that` : "That"} makes me so happy to hear!${o ? ` I remember how heavy ${this.label(o.topic)} felt when you told me about it.` : ""} Enjoy this one properly, you earned it. What do you think made the difference?`;
      case "unclear": if (p.turn >= 2) return "I'm sorry, I'm still not getting it, and I don't want to guess. Which one is closest: studies, work, money, family, a relationship, losing someone, or your own thoughts? Tell me one, and we'll start there.";
        if (p.turn === 1) return "Thank you for telling me. I want to get this right. Who or what is this mostly about, and what is the part that hurts?";
        if (p.low) return `I'm sorry it's like that right now${name ? `, ${name}` : ""}. You don't have to make it sound okay for me.\n\nWhat happened?`;
        return `I'm listening${name ? `, ${name}` : ""}. I want to understand this properly before I say anything.\n\nTell me a little more. What happened, and what is the feeling that stays with you after it?`;
    }
    const s = p.situation, out = [];
    if (p.followup) {
      const q = p.turn % 2 ? p.ask : MORE[(p.turn >> 1) % MORE.length];
      if (p.intent === "why") return [p.cue, s.why2 || s.why, q].filter(Boolean).join("\n\n");
      if (p.intent === "step") return ["Let's keep it small, so it's actually possible today.", p.step, "Does that feel doable, or is it too much right now?"].join("\n\n");
      if (p.intent === "failed") return ["That's okay. It doesn't mean you did it wrong. It just wasn't the right one for you.", "Maybe try this one. " + p.step, "What got in the way last time?"].join("\n\n");
      if (p.intent === "yes") return ["Okay. I'm glad you could say that.", p.cue, q].filter(Boolean).join("\n\n");
      if (p.intent === "no") return ["Fair enough, then I had that part wrong. Help me understand it better.", q].join("\n\n");
      if (p.intent === "story") out.push("Of course. This one fits what you've been telling me.");
      else {
        out.push([p.said && (p.voice ? "I hear you." : `"${p.said}." I hear you.`), p.cue || (!p.said && FOLLOW[(p.turn - 1) % FOLLOW.length])].filter(Boolean).join(" "));
        if (p.turn === 1 && p.n <= 1 && p.topics.length > 1) out.push(`It sounds like ${this.label(p.topics[1])} is part of this too.`);
        if (p.turn % 2 === 0) out.push("Maybe try this one. " + p.step);
        out.push(q); return out.join("\n\n");
      }
    } else out.push((p.bridge ? `I'm still thinking about what you said about ${this.label(p.bridge)}, and this sounds connected to it. ` : name ? `${name}, I'm here. ` : "") + p.mirror + (p.topics.length > 1 && p.topics[1] !== p.bridge ? ` And it sounds like ${this.label(p.topics[1])} is part of it too.` : ""));
    if (p.past) out.push(`I remember you told me about ${s.label} ${p.voice ? "as well." : `${p.past.when} as well: "${p.past.quote}"`} So this isn't just one bad day. You've been carrying it for a while.`);
    if (p.story) {
      if (!p.followup) out.push(s.why);
      const v = p.verse, lead = ["There's a line in the Gita I'd like to leave with you", "Something Krishna says fits here", "This one from the Gita made me think of you"][p.n % 3];
      out.push(p.story.text, p.voice ? `${lead}.\n${v.meaning}` : `${lead} (${v.ch}.${v.v}): "${v.meaning}"`);
    }
    out.push((p.story ? "One small thing for today. " : "Maybe try this one. ") + p.step, p.ask);
    return out.join("\n\n");
  }
  answer(text, now = new Date()) { const p = this.plan(text, now); if (p.kind === "hello") p.greeted = true; const reply = this.write(p), spoken = HELP[p.kind] ? "" : this.write({ ...p, name: "", voice: true });   // replies about suicide or abuse are never read aloud: someone may be listening
    this.mem.learn(text, p, reply, now); return { ...p, reply, spoken, help: HELP[p.kind] }; }
}
