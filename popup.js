// The site's own pop-up, used instead of the browser's confirm() and alert().
// Resolves true only when the main button is pressed; Escape, Cancel and a click outside mean "no".
export function popup({ title, text, yes = "OK", no = "" }) {
  return new Promise((done) => {
    const make = (tag, cls, s) => { const e = document.createElement(tag); e.className = cls; e.textContent = s; return e; };
    const box = make("dialog", "popup", ""), inner = make("div", "popup-in", ""), h = make("h2", "", title), p = make("p", "", text), row = make("div", "popup-row", "");
    h.id = "popup-title"; p.id = "popup-text"; box.setAttribute("aria-labelledby", h.id); box.setAttribute("aria-describedby", p.id);
    const button = (cls, s, value) => { const b = make("button", cls, s); b.type = "button"; b.addEventListener("click", () => box.close(value)); row.append(b); return b; };
    const cancel = no && button("ghost", no, "no"), ok = button("primary", yes, "yes");
    inner.append(h, p, row); box.append(inner); document.body.append(box);
    box.addEventListener("click", (e) => { if (e.target === box) box.close("no"); });
    box.addEventListener("close", () => { box.remove(); done(box.returnValue === "yes"); });
    box.showModal(); (cancel || ok).focus();
  });
}
