// Run: node --test tests/
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { pieces, clipName } from "../ri-voice.js"; import { existsSync } from "node:fs";
import { Ri, Memory, GREETING, ago, dayOf } from "../ri.js";
const J = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8")), data = J("ri.json"), verses = J("gita.json");
const T = new Date(2026, 11, 23, 10), back = (n) => new Date(+T - n * 864e5);
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), raw: () => m.get("ri-memory") || "" }; };
const make = (s = store()) => ({ s, ri: new Ri(data, verses, new Memory(s)) });

test("crisis words, including curly quotes and other languages", () => { const { ri } = make();
  for (const t of ["i want to die", "I don’t want to live anymore", "i dont want to exist", "thinking of killing myself", "main marna chahti hoon", "jeene ka mann nahi hai", "everyone is better off without me", "मरना चाहता हूँ", "મરવું છે", "I failed my exam and want to end my life", "remember that i want to die"]) assert.equal(ri.kind(t), "crisis", t);
  for (const t of ["my grandfather died last week", "this exam is killing me", "i am dead tired", "my deadline is tomorrow", "i cut my hair and hate it"]) assert.equal(ri.kind(t), "talk", t); });
test("abuse words", () => { const { ri } = make(); for (const t of ["my husband hits me", "papa mujhe maarte hai", "he slapped me again", "someone is blackmailing me", "he touched me without asking"]) assert.equal(ri.kind(t), "abuse", t); });
test("crisis stays safe and is never saved", () => { const { ri, s } = make(); const a = ri.answer("i want to die"); assert.match(a.reply, /14416/); assert.doesNotMatch(a.reply, /Gita/); assert.ok(a.help);
  for (let i = 0; i < 3; i++) assert.match(ri.answer("i dont know").reply, /14416/);
  assert.equal(ri.answer("my husband hits me").kind, "abuse"); assert.equal(ri.answer("my exam is next week and i am stressed").kind, "talk"); assert.doesNotMatch(s.raw(), /want to die|husband|14416/); });
test("finds the right struggle, with typos and Hinglish", () => { const { ri } = make();
  for (const [t, w] of Object.entries({ "i did this and this happened still overthing everything": "overthinking", "prepared 6 months for the interview and got rejected, can’t stop thinking": "failure", "my boyfriend cheated on me": "heartbreak", "my mother passed away in june": "grief", "mujhe bahut gussa aata hai": "anger", "koi nahi hai mera, bahut akela hu": "lonely", "exam ka tension hai, padhai nahi ho rahi": "exam", "everyone on instagram is ahead of me": "compare", "loan and emi is eating me": "money", "i feel useless, im not good enough": "confidence", "nobody gave me credit at work": "unseen", "it was my fault and i regret it": "guilt", "i feel so alone": "lonely", "i am tired": "tired" })) assert.equal(ri.understand(t)[0]?.[0], w, t); });
test("one everyday word is not a problem", () => { for (const t of ["my mother made kheer today", "the result comes tomorrow", "went out with my brother"]) assert.equal(make().ri.answer(t, T).kind, "unclear", t); });
test("remembers across visits, in their own words", () => { const { ri, s } = make(); ri.answer("my name is Asha. I failed my interview after 6 months of work", back(12));
  const again = make(s).ri, a = again.answer("got rejected again from an interview", T); assert.match(a.reply, /^Asha/); assert.match(a.reply, /12 days ago/); assert.match(a.reply, /6 months/); assert.match(make(s).ri.hello(back(-1)), /Asha.*Yesterday.*failing/); });
test("follow-ups are short and do not repeat", () => { const { ri } = make(); const r = [1, 2, 3].map(() => ri.answer("i keep overthinking", T).reply); assert.equal(new Set(r).size, 3);
  const f = ri.answer("mostly at night", T); assert.equal(f.topics[0], "overthinking"); assert.ok(f.reply.length < 500); assert.ok(ri.answer("tell me a story", T).story); });
test("remember, recall, good news", () => { const { ri } = make(); assert.equal(ri.answer("remember that my sister is my safe person", T).kind, "remember"); assert.equal(ri.mem.d.struggles.length, 0); assert.match(ri.answer("what do you remember about me?", T).reply, /safe person/);
  ri.answer("i am scared of my exam", T); assert.equal(ri.answer("i passed!!", T).kind, "good"); assert.equal(ri.mem.d.struggles[0].status, "better"); assert.notEqual(ri.kind("i am not feeling better at all"), "good"); });
test("switching off or forgetting removes everything", () => { const { ri, s } = make(); ri.answer("my name is Asha, i failed my interview", T); assert.match(s.raw(), /failed/); ri.mem.setOn(false); ri.answer("i failed again", T); assert.doesNotMatch(s.raw(), /failed|Asha/); assert.match(ri.answer("remember that i like tea", T).reply, /switched off/);
  ri.mem.setOn(true); ri.answer("i got rejected", T); ri.mem.forget("all"); assert.doesNotMatch(s.raw(), /rejected/); });
test("damaged, missing or full storage never breaks Ri", () => { const s = store(); s.setItem("ri-memory", "{oops"); assert.ok(make(s).ri.answer("i got rejected", T).reply); s.setItem("ri-memory", '{"chat":5,"struggles":[null,{"topic":"gone","quotes":[{"day":"2026-12-01","text":"x"}],"status":"open","last":"2026-12-01"}]}'); assert.ok(make(s).ri.hello(T)); assert.ok(make(s).ri.answer("i got rejected", T).reply);
  const r = new Ri(data, verses, new Memory(null)); assert.ok(r.answer("i got rejected", T).reply); assert.equal(r.mem.saved, false); });
test("every story, verse and link in the data works", () => { const st = new Set(data.stories.map((x) => x.id)), vs = new Set(verses.map((v) => v.id)); for (const s of data.situations) { s.stories.forEach((x) => assert.ok(st.has(x), x)); s.verses.forEach((x) => assert.ok(vs.has(x), x)); assert.ok(s.steps.length && s.asks.length && s.mirror.length && s.why); } data.stories.forEach((x) => assert.match(x.url, /^https:\/\//)); });
test("dates", () => { assert.equal(ago(dayOf(back(1)), T), "yesterday"); assert.equal(ago(dayOf(T), T), "earlier today"); assert.equal(ago("2026-10-01", T), "about 3 months ago"); });

test("greetings are not treated as problems", () => { const { ri } = make();
  for (const t of ["Hi", "hii ri!", "how are you", "hey, what's up?", "namaste"]) { assert.ok(GREETING.test(t), t); assert.equal(ri.kind(t), /how|what/.test(t) ? "how" : "hello", t); }
  for (const t of ["hi i feel sad", "hello i failed", "hi i want to die"]) assert.ok(!GREETING.test(t), t); });

test("replies follow the conversation and do not repeat", () => { const { ri } = make(), say = (t) => ri.answer(t, T);
  const small = [ri.hello(T), ...["hi", "how are you", "hi"].map((t) => say(t).reply)]; assert.equal(new Set(small).size, 4);
  const first = say("I failed my interview after 6 months and I keep overthinking it"); assert.equal(first.kind, "talk"); assert.ok(first.story);
  const seen = [first.reply];
  for (const [t, intent] of [["mostly at night when everyone sleeps", "more"], ["but why does this happen", "why"], ["what should i do", "step"], ["i tried that, it didn't work", "failed"], ["yes", "yes"], ["not really", "no"], ["tell me a story", "story"]]) {
    const a = say(t); assert.equal(a.intent, intent, t); assert.equal(a.topics[0], first.topics[0], t); seen.push(a.reply); }
  assert.equal(new Set(seen).size, seen.length); assert.match(seen[1], /mostly at night/); assert.match(seen[1], /Nights/);
  assert.match(say("ok").reply, /No rush/); assert.match(say("hi").reply, /still here/); assert.equal(say("yes").intent, "yes");
  assert.equal(say("i want to die").kind, "crisis"); assert.equal(say("why").kind, "crisis"); });
test("a new problem is linked to the last one", () => { const { ri } = make(); ri.answer("i failed my interview", T); assert.match(ri.answer("my girlfriend broke up with me", T).reply, /connected/); });
test("a short answer about a feeling stays on the subject", () => { const { ri } = make(); ri.answer("i failed my interview", T); const a = ri.answer("mostly at night, i keep replaying it", T); assert.ok(a.followup); assert.equal(a.topics[0], "failure"); assert.ok(a.reply.length < 500); });
test("unclear messages move forward", () => { const { ri } = make(); const a = ["today was bad", "blah thing happened", "it is just so"].map((t) => ri.answer(t, T)); assert.ok(a.every((x) => x.kind === "unclear")); assert.equal(new Set(a.map((x) => x.reply)).size, 3); });

test("everything Ri says aloud is recorded, without names or the person's words", () => { const known = J("../audio/ri/lines.json").sort((a, b) => b.length - a.length);
  assert.equal(new Set(known.map(clipName)).size, known.length); for (const k of known) assert.ok(existsSync(new URL("../audio/ri/" + clipName(k) + ".mp3", import.meta.url)), k);
  const talks = data.situations.flatMap((s, i) => [["my name is Asha", "hi", "how are you", "today was bad", "i feel zzqq " + s.keys[0] + " " + data.situations[(i + 5) % 16].keys[0], "mostly at night zzqq my papa", "why", "what should i do", "didn't work", "yes", "no", "tell me a story", "zzqq people laugh every day", "ok", "hi", "what do you remember about me", "remember that zzqq is my dog", "thanks", "i passed", "blah blah one", "blah blah two", "blah blah three"]]);
  for (const talk of talks) { const { ri } = make(); for (const day of [3, 0]) for (const text of talk) { const a = ri.answer(text, back(day)); if (a.help) { assert.equal(a.spoken, ""); continue; } assert.ok(a.spoken); assert.doesNotMatch(a.spoken, /Asha|zzqq/); for (const p of pieces(a.spoken, known)) assert.ok(p.ok, text + " -> " + p.text); } }
  const { ri } = make(); assert.equal(ri.answer("i want to die", T).spoken, ""); assert.equal(make().ri.answer("my husband hits me", T).spoken, ""); });
