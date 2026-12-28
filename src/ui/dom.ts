type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown>;
type Any = Record<string, unknown>;
const EVENTS = ['onclick', 'oninput', 'onchange', 'onsubmit'];

/** Baut ein Element. Ereignisse liegen als Eigenschaft am Element, damit `swap` sie übertragen kann. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag), x = e as unknown as Any;
  let value: unknown;
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) x[k] = v;
    else if (k === 'class') e.className = v as string;
    else if (k === 'html') { e.innerHTML = v as string; x.__html = v; } // nur für eigene, feste SVG-Zeichnungen
    else if (k === 'value') value = v;
    else if (k === 'checked') x.checked = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  add(e, kids);
  if (value !== undefined) x.value = value; // nach min/max/step und Optionen
  return e;
}
function add(e: Node, kids: Child[]) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(e, k);
    else e.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
const same = (a: Node, b: Node) =>
  a.nodeType === b.nodeType && a.nodeName === b.nodeName && (!(a instanceof HTMLElement) || a.dataset.key === (b as HTMLElement).dataset.key);

/** Gleicht den Inhalt an, ohne Knoten zu ersetzen: Fokus, Rollstand und laufende Klicks bleiben erhalten. */
export function swap(host: HTMLElement, ...kids: Child[]) {
  const f = document.createDocumentFragment();
  add(f, kids);
  children(host, f);
}
function children(host: Node, next: Node) {
  const want = [...next.childNodes];
  want.forEach((n, i) => {
    const old = host.childNodes[i];
    if (!old) host.appendChild(n);
    else if (same(old, n)) node(old, n);
    else host.replaceChild(n, old);
  });
  while (host.childNodes.length > want.length) host.removeChild(host.lastChild!);
}
function node(a: Node, b: Node) {
  if (a.nodeType === Node.TEXT_NODE) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (!(a instanceof HTMLElement) || !(b instanceof HTMLElement)) return;
  for (const n of a.getAttributeNames()) if (!b.hasAttribute(n) && !(n === 'open' && a instanceof HTMLDetailsElement)) a.removeAttribute(n); // Aufgeklapptes bleibt offen
  for (const n of b.getAttributeNames()) { const v = b.getAttribute(n)!; if (a.getAttribute(n) !== v) a.setAttribute(n, v); }
  const x = a as unknown as Any, y = b as unknown as Any;
  for (const e of EVENTS) if (x[e] !== y[e]) x[e] = y[e];
  if (y.__html !== undefined) { if (x.__html !== y.__html) { a.innerHTML = b.innerHTML; x.__html = y.__html; } return; }
  if (x.__html !== undefined) { a.replaceChildren(); x.__html = undefined; }
  if (a instanceof HTMLCanvasElement) return;
  children(a, b);
  if (a instanceof HTMLInputElement) { const c = b as HTMLInputElement; if (a.checked !== c.checked) a.checked = c.checked; if (a !== document.activeElement && a.value !== c.value) a.value = c.value; }
  if (a instanceof HTMLSelectElement && a !== document.activeElement) a.value = (b as HTMLSelectElement).value;
}

export let onLocked: (why: string) => void = () => {};
export const setLocked = (f: typeof onLocked) => { onLocked = f; };
/** Knopf, der bei Sperre seinen Grund nennt. */
export function btn(label: Child, run: () => void, o: { why?: string | null; cls?: string; key?: string; title?: string; name?: string; pressed?: boolean } = {}): HTMLButtonElement {
  return h('button', {
    type: 'button', class: o.cls ?? '', title: o.why ?? o.title, 'data-key': o.key, 'aria-label': o.name,
    'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed), 'aria-disabled': o.why ? 'true' : undefined,
    onclick: () => { if (o.why) onLocked(o.why); else run(); },
  }, label);
}
export const icon = (svg: string, cls = 'ic') => h('span', { class: cls, html: svg });
export const bar = (v: number, cls = '', mark?: number) =>
  h('span', { class: 'bar ' + cls }, h('i', { style: `width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%` }), mark !== undefined && h('b', { style: `left:${Math.round(mark * 100)}%` }));
