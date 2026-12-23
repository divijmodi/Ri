// Runs the small embedding model off the main thread, so the page never freezes.
import { pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2";

let embedder = null;
const ready = pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", { dtype: "q8" })
  .then((e) => { embedder = e; self.postMessage({ type: "ready" }); })
  .catch((err) => self.postMessage({ type: "error", error: String(err) }));

self.onmessage = async (e) => {
  await ready;
  if (!embedder) return self.postMessage({ type: "result", id: e.data.id, vec: null });
  const out = await embedder([e.data.text], { pooling: "mean", normalize: true });
  self.postMessage({ type: "result", id: e.data.id, vec: out.tolist()[0] });
};
