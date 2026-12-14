/* Test harness: runs the diary's own script from index.html inside Node,
   with a small fake page, so tests exercise the real code (not a copy).

   - The start-up block at the bottom of the script ("init") is left out;
     each test sets up `state` itself.
   - The clock can be set: app.setNow("2026-12-09T20:00:00").
   - Storage is in memory: app.localStorage and an IndexedDB stand-in whose
     writes can be made to hang or fail.
   - No dependencies: node:vm only. Run with `npm test`. */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function appScript(htmlPath) {
  const html = readFileSync(htmlPath || join(root, "index.html"), "utf8");
  const m = html.match(/<script>\n"use strict";([\s\S]*?)<\/script>/);
  if (!m) throw new Error("app script not found in index.html");
  const cut = m[1].indexOf("/* ---------- init ---------- */");
  if (cut < 0) throw new Error("init marker not found");
  return m[1].slice(0, cut);
}

/* ---- a tiny DOM: enough for el(), the cards and clicking buttons ---- */
class FakeNode {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.listeners = {};
    this.style = {};
    this.dataset = {};
    this.className = "";
    this.value = "";
    this.checked = false;
    this.id = "";
    const self = this;
    this.classList = {
      add: (...c) => { const s = new Set(self.className.split(/\s+/).filter(Boolean)); c.forEach(x => s.add(x)); self.className = [...s].join(" "); },
      remove: (...c) => { self.className = self.className.split(/\s+/).filter(x => x && !c.includes(x)).join(" "); },
      toggle: (c, on) => { (on ?? !self.classList.contains(c)) ? self.classList.add(c) : self.classList.remove(c); },
      contains: c => self.className.split(/\s+/).includes(c),
    };
  }
  get textContent() { return this._text != null ? this._text : this.children.map(c => c.textContent).join(""); }
  set textContent(v) { this.children = []; this._text = String(v); }
  set innerHTML(v) { this.children = []; this._text = v ? String(v) : null; }
  get innerHTML() { return this._text || ""; }
  append(...kids) {
    for (const k of kids) {
      const n = (k && k.nodeType) ? k : new FakeText(String(k));
      n.parentNode = this; this._text = null; this.children.push(n);
    }
  }
  appendChild(k) { this.append(k); return k; }
  prepend(...kids) { const save = this.children; this.children = []; this.append(...kids); this.children.push(...save); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); }
  replaceWith(n) { const p = this.parentNode; if (!p) return; const i = p.children.indexOf(this); n.parentNode = p; p.children[i] = n; this.parentNode = null; }
  setAttribute(k, v) { this.attributes[k] = String(v); if (k === "id") this.id = String(v); if (k === "value") this.value = String(v); if (k === "checked") this.checked = true; }
  getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
  hasAttribute(k) { return k in this.attributes; }
  removeAttribute(k) { delete this.attributes[k]; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  dispatch(type, ev = {}) { (this.listeners[type] || []).forEach(fn => fn({ target: this, preventDefault() {}, ...ev })); }
  click() { this.dispatch("click"); }
  focus() { this.ownerDocument.activeElement = this; }
  blur() {} scrollIntoView() {} select() {}
  get firstElementChild() { return this.children.find(c => c.nodeType === 1) || null; }
  get nextElementSibling() {
    if (!this.parentNode) return null;
    const sib = this.parentNode.children.filter(c => c.nodeType === 1);
    return sib[sib.indexOf(this) + 1] || null;
  }
  /* simple selectors: tag, .class, #id, [attr] / [attr='v'], descendant
     spaces and commas; anything fancier matches nothing */
  matches(sel) { return sel.split(",").some(s => matchChain(this, s.trim().split(/\s+/))); }
  closest(sel) { let n = this; while (n) { if (n.nodeType === 1 && n.matches(sel)) return n; n = n.parentNode; } return null; }
  *walk() { for (const c of this.children) { if (c.nodeType === 1) { yield c; yield* c.walk(); } } }
  querySelectorAll(sel) { return [...this.walk()].filter(n => n.matches(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  /* test helpers */
  buttons() { return this.querySelectorAll("button"); }
  button(text) {
    return this.buttons().find(b => (text instanceof RegExp ? text.test(b.textContent.trim()) : b.textContent.trim() === text)) || null;
  }
}
class FakeText { constructor(t) { this.nodeType = 3; this._t = t; this.children = []; } get textContent() { return this._t; } *walk() {} }
/* descendant combinator only: "a b" = b inside some a */
function matchChain(n, parts) {
  if (!matchOne(n, parts.at(-1))) return false;
  let rest = parts.slice(0, -1), p = n.parentNode;
  while (rest.length && p && p.nodeType === 1) { if (matchOne(p, rest.at(-1))) rest = rest.slice(0, -1); p = p.parentNode; }
  return rest.length === 0;
}
function matchOne(n, s) {
  const m = s.match(/^([a-zA-Z0-9]*)((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)$/);
  if (!m) return false;
  const [, tag, rest, attrs] = m;
  if (tag && n.tagName !== tag.toUpperCase()) return false;
  for (const p of rest.match(/[.#][\w-]+/g) || []) {
    if (p[0] === "." && !n.classList.contains(p.slice(1))) return false;
    if (p[0] === "#" && n.id !== p.slice(1)) return false;
  }
  for (const a of attrs.match(/\[[^\]]+\]/g) || []) {
    const [k, v] = a.slice(1, -1).split("=");
    if (!n.hasAttribute(k)) return false;
    if (v !== undefined && n.getAttribute(k) !== v.replace(/^['"]|['"]$/g, "")) return false;
  }
  return true;
}

class FakeDocument {
  constructor() {
    this.listeners = {};
    this.visibilityState = "visible";
    this.activeElement = null;
    this.body = new FakeNode("body", this);
    this.byId = {};
  }
  createElement(t) { return new FakeNode(t, this); }
  createElementNS(ns, t) { return new FakeNode(t, this); }
  createTextNode(t) { return new FakeText(String(t)); }
  /* any "#id" (and "main") gets a stand-in element, so the app's view
     containers exist; other selectors search what the app built */
  querySelector(sel) {
    const id = sel.match(/^#([\w-]+)$/);
    if (id || sel === "main") {
      const k = id ? id[1] : "main";
      return this.byId[k] ||= Object.assign(new FakeNode("div", this), { id: k });
    }
    if (sel === "nav.tabs button.active") return { dataset: { tab: "diary" } };
    if (sel === "nav.tabs") return new FakeNode("nav", this);
    for (const k in this.byId) { const f = this.byId[k].querySelector(sel); if (f) return f; }
    return null;
  }
  querySelectorAll() { return []; }
  getElementById(id) { return this.querySelector("#" + id); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  dispatch(type) { (this.listeners[type] || []).forEach(fn => fn({})); }
  createRange() { return { selectNodeContents() {} }; }
}

/* IndexedDB stand-in: a Map behind the app's idbOpen(). mode "ok" stores,
   "hang" never finishes (the page dies mid-write), "fail" errors. */
function fakeIndexedDB(store) {
  return {
    mode: "ok",
    open() {
      const req = {};
      const idb = this;
      setTimeout(() => {
        req.result = {
          close() {},
          transaction() {
            const tx = {
              objectStore: () => ({
                put(v, k) {
                  if (idb.mode === "hang") return;
                  setTimeout(() => {
                    if (idb.mode === "fail") { tx.error = new Error("quota"); tx.onerror && tx.onerror(); return; }
                    store.set(k, v); tx.oncomplete && tx.oncomplete();
                  }, 0);
                },
                get(k) {
                  const r = {};
                  setTimeout(() => { r.result = store.get(k); r.onsuccess && r.onsuccess(); }, 0);
                  return r;
                },
              }),
            };
            return tx;
          },
          createObjectStore() {},
        };
        req.onsuccess && req.onsuccess();
      }, 0);
      return req;
    },
  };
}

export function loadApp(opts = {}) {
  const RealDate = Date;
  let nowMs = null;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length === 0 && nowMs != null) super(nowMs); else super(...a); }
    static now() { return nowMs != null ? nowMs : RealDate.now(); }
  }
  const document = new FakeDocument();
  const ls = new Map();
  const idbStore = new Map();
  const localStorage = {
    throws: false,
    getItem: k => (ls.has(k) ? ls.get(k) : null),
    setItem(k, v) { if (this.throws) throw new Error("quota"); ls.set(k, String(v)); },
    removeItem: k => ls.delete(k),
  };
  const windowListeners = {};
  const toasts = [], confirms = [];
  let confirmAnswer = true;
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
    structuredClone, JSON, Math, Promise, Object, Array, Number, String, Set, Map, Error,
    Date: FakeDate, Intl, encodeURIComponent, decodeURIComponent, isNaN, parseInt, parseFloat,
    document, localStorage, indexedDB: fakeIndexedDB(idbStore),
    navigator: { onLine: true, storage: {}, serviceWorker: { register: async () => ({}) } },
    location: { search: "", hash: "", pathname: "/", origin: "http://localhost" },
    history: { replaceState() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    Event: class { constructor(t) { this.type = t; } },
    Blob: class { constructor(p) { this.parts = p; } },
    URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
    confirm: msg => { confirms.push(msg); return confirmAnswer; },
    alert() {}, print() {}, scrollTo() {}, scrollBy() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener: (t, fn) => { (windowListeners[t] ||= []).push(fn); },
  };
  if (opts.capacitor) ctx.Capacitor = opts.capacitor;
  ctx.window = ctx;
  ctx.top = ctx; ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  /* `let`/`const` at the top of a script are not properties of the global,
     so expose the ones tests need through accessors */
  const expose = `
;globalThis.__app = {
  get state(){ return state; }, set state(v){ state = v; },
  get rnEdit(){ return rnEdit; }, set rnEdit(v){ rnEdit = v; },
  get editing(){ return editing; }, set editing(v){ editing = v; },
  get openForm(){ return openForm; }, set openForm(v){ openForm = v; },
  get newEntryDate(){ return newEntryDate; }, set newEntryDate(v){ newEntryDate = v; },
  get saveTimer(){ return saveTimer; },
  get dataTooNew(){ return dataTooNew; },
  STORE_KEY, KV, MAX_MISSING, isAutoSkip,
};`;
  vm.runInContext(`"use strict";` + appScript(opts.html) + expose, ctx, { filename: "index.html" });
  /* capture toasts without the DOM timer */
  ctx.toast = msg => toasts.push(msg);
  vm.runInContext("toast = globalThis.toast;", ctx);

  const app = ctx.__app;
  /* a plain object literal: Object.assign would copy the getters' values once */
  return {
    ctx, document, toasts, confirms, localStorage, idbStore,
    idb: ctx.indexedDB,
    get state() { return app.state; }, set state(v) { app.state = v; },
    get rnEdit() { return app.rnEdit; }, set rnEdit(v) { app.rnEdit = v; },
    get editing() { return app.editing; }, set editing(v) { app.editing = v; },
    get openForm() { return app.openForm; }, set openForm(v) { app.openForm = v; },
    get newEntryDate() { return app.newEntryDate; }, set newEntryDate(v) { app.newEntryDate = v; },
    get saveTimer() { return app.saveTimer; },
    get dataTooNew() { return app.dataTooNew; },
    STORE_KEY: app.STORE_KEY, KV: app.KV,
    fn: name => ctx[name],
    setNow(iso) { nowMs = iso == null ? null : new RealDate(iso).getTime(); },
    answerConfirm(v) { confirmAnswer = v; },
    fire(type) { (windowListeners[type] || []).forEach(fn => fn({})); document.dispatch(type); },
    storageEvent(ev) { (windowListeners.storage || []).forEach(fn => fn(ev)); },
    view(name = "diary") { return document.querySelector("#view-" + name); },
    /* a fresh diary with one child, optionally with entries */
    fresh(entries = [], settings = {}) {
      const s = ctx.blankState();
      Object.assign(s.children.c1.settings, settings);
      entries.forEach(e => { s.children.c1.entries[e.date] = JSON.parse(JSON.stringify(e)); });
      app.state = s;
      return s;
    },
  };
}

export const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
