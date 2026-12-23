// Verse search shared by the app and the evaluation: BM25 keywords + optional embedding similarity.

// Everyday words mapped to the themes on each verse.
export const SYNONYMS = {
  fear: "scared afraid anxious anxiety worry worried nervous panic", grief: "sad sadness lost loss died death mourning crying depressed depression lonely grieving",
  anger: "angry rage furious irritated temper", desire: "want craving cravings greed lust addicted addiction attachment",
  doubt: "unsure confused confusion doubt indecisive lost", decision: "decide choice choose dilemma career option",
  results: "credit reward result outcome success failure failing exam exams marks promotion recognition", work: "job work career office boss exam study",
  "self-control": "control habit discipline phone lazy procrastinate procrastinating", mind: "focus mind thoughts overthinking concentrate restless wandering",
  meditation: "meditate meditation calm breathe stillness", duty: "duty responsibility role obligation purpose", family: "family parents mother father brother sister wife husband children relatives",
  ego: "pride proud ego jealous jealousy insult insulted respect compare", equanimity: "stress pressure balance calm stable insult praise",
  purpose: "purpose meaning pointless why life direction", devotion: "god pray prayer faith devotion", death: "death dying die mortal",
  relationships: "friend friendship relationship breakup", courage: "courage brave weak give up quit", suffering: "pain suffering hurt hopeless",
  food: "eat eating food diet healthy", renunciation: "leave quit renounce everything",
};
const STOP = new Set("i me my a an the and or but to of in on at for is am are was be been it this that with as so not no do does did have has can cant feel very really just about from".split(" "));
export const tokenize = (s) => (s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]+/g) || [];

function expand(words) {
  const out = [...words];
  for (const [theme, syn] of Object.entries(SYNONYMS)) {
    const s = syn.split(" ");
    if (words.some((w) => s.includes(w) || w === theme)) out.push(...theme.split("-"), theme.replace("-", ""));
  }
  return out.filter((w) => !STOP.has(w));
}
const norm = (a) => { const mx = Math.max(...a), mn = Math.min(...a); return a.map((x) => (mx > mn ? (x - mn) / (mx - mn) : 0)); };

export function makeSearch(verses, vecs = null) {
  const docs = verses.map((v) => {
    const toks = tokenize(v.meaning + " " + v.themes.join(" ") + " " + v.themes.join(" ") + " " + (v.situations || []).join(" "));
    const tf = new Map(); toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    return { tf, len: toks.length };
  });
  const df = new Map();
  docs.forEach((d) => d.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
  const avg = docs.reduce((a, d) => a + d.len, 0) / docs.length, N = docs.length;

  function keyword(q) {
    const terms = expand(tokenize(q)), k1 = 1.4, b = 0.75;
    return docs.map((d) => terms.reduce((s, t) => {
      const f = d.tf.get(t); if (!f) return s;
      const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
      return s + idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avg));
    }, 0));
  }
  // qv: the question's embedding, or null for keyword-only. w: weight of the embedding score.
  function rank(q, qv = null, k = 5, w = 0.5) {
    const kw = norm(keyword(q));
    const score = qv && vecs ? norm(vecs.map((v) => v.reduce((s, x, i) => s + x * qv[i], 0))).map((s, i) => w * s + (1 - w) * kw[i]) : kw;
    // Krishna's lines answer problems; Arjuna's and Sanjaya's mostly describe them.
    return verses.map((v, i) => ({ v, s: score[i] * (v.speaker === "Krishna" ? 1 : 0.6) * (v.situations?.length ? 1 : 0.85) }))
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k).map((x) => x.v);
  }
  return { rank, keyword };
}
