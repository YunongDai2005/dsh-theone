window.__ModuleLoader__.load({id:"dsh-theone",factory:(require)=>{var module={exports:{}};var exports=module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.ts
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react2 = require("react");

// src/client-session-visibility.ts
var SessionVisibility = class {
  constructor(read, changed) {
    this.read = read;
    this.changed = changed;
  }
  snapshot = { sessionIds: [], mainSessionIds: [], hideTopicSessions: false };
  request = 0;
  disposed = false;
  hiddenIds(currentMain) {
    return [.../* @__PURE__ */ new Set([
      ...this.snapshot.hideTopicSessions ? this.snapshot.sessionIds : this.snapshot.mainSessionIds,
      ...currentMain ? [currentMain] : []
    ])];
  }
  async refresh() {
    if (this.disposed) return;
    const request = ++this.request;
    try {
      const value = await this.read();
      if (this.disposed || request !== this.request) return;
      this.snapshot = { ...value, mainSessionIds: value.mainSessionIds ?? [], hideTopicSessions: value.hideTopicSessions === true };
      this.changed();
    } catch {
    }
  }
  /** Invalidate immediately, even when the next read is debounced. */
  invalidate() {
    this.request++;
  }
  dispose() {
    this.disposed = true;
    this.invalidate();
  }
};

// src/settings-types.ts
var EDITABLE_SETTINGS_KEYS = [
  "workerProvider",
  "workerModel",
  "routerMode",
  "historyCatalog",
  "catalogIntervalMs",
  "maxDescriptorChars",
  "maxResponseChars",
  "linkScope",
  "routeNotice",
  "contextsPath",
  "notices",
  "hideTopicSessions",
  "factLinks",
  "factExtraction",
  "persistentWork"
];

// src/client-navigation.ts
var GatewayNavigation = class {
  constructor(host, storage, key, uuid) {
    this.host = host;
    this.storage = storage;
    this.key = key;
    this.uuid = uuid;
  }
  pending;
  listeners = /* @__PURE__ */ new Set();
  getSnapshot = () => this.storage.getItem(this.key);
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  /** Main chat's id once it is open, or undefined when a later navigation took over first. */
  async open() {
    const signal = this.host.beginNavigation();
    this.pending ??= this.ensure().finally(() => {
      this.pending = void 0;
    });
    const id = await this.pending;
    if (signal.aborted) return void 0;
    this.host.open(id);
    return id;
  }
  async ensure() {
    let id = this.getSnapshot();
    if (!id) {
      const known = await this.host.current().catch(() => void 0);
      id = known && await this.host.exists(known) ? known : this.uuid();
      this.storage.setItem(this.key, id);
      for (const listener of this.listeners) listener();
    }
    if (!await this.host.exists(id)) await this.host.create(id);
    await this.host.prepare(id);
    return id;
  }
};

// src/client-foam.ts
var NS = "http://www.w3.org/2000/svg";
var MAX_VISIBLE = 14;
var N = 48;
var GAP = 2;
var SOFT = 2.2;
var MINI = 0.32;
var MARK_R = 7.4;
var STRIP = 18;
var TOP_GAP = 8;
var fx = (v) => v.toFixed(2);
var clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
var ease = (v, target, rate, dt) => v + (target - v) * Math.min(1, dt * rate);
var now = () => performance.now();
function foamContour(p, minY = -Infinity) {
  const n = p.length;
  let low = Infinity;
  if (Number.isFinite(minY)) for (let i = 0; i < n; i++) {
    const y0 = p[(i + n - 1) % n][1], y1 = p[i][1], y2 = p[(i + 1) % n][1], y3 = p[(i + 2) % n][1];
    low = Math.min(low, y1, y1 + (y2 - y0) / 6, y2 - (y3 - y1) / 6);
  }
  const offsetY = Math.ceil(Math.max(0, minY - low) * 100) / 100;
  if (offsetY) p = p.map(([x, y]) => [x, y + offsetY]);
  let d = `M${fx(p[0][0])} ${fx(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i + n - 1) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    d += `C${fx(p1[0] + (p2[0] - p0[0]) / 6)} ${fx(p1[1] + (p2[1] - p0[1]) / 6)} ${fx(p2[0] - (p3[0] - p1[0]) / 6)} ${fx(p2[1] - (p3[1] - p1[1]) / 6)} ${fx(p2[0])} ${fx(p2[1])}`;
  }
  return { path: d + "Z", points: p, offsetY };
}
var smin = (a, b, k) => {
  const h3 = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h3 * h3 * k / 4;
};
function polygonArea(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}
function bridge(c1, r1, c2, r2, reach = r2 * 2.5, v = 0.5, hs = 2.4) {
  const d = Math.hypot(c2.x - c1.x, c2.y - c1.y), maxD = r1 + reach;
  if (r1 <= 0 || r2 <= 0 || d > maxD || d <= Math.abs(r1 - r2)) return null;
  let u1 = 0, u2 = 0;
  if (d < r1 + r2) {
    u1 = Math.acos(clamp((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d), -1, 1));
    u2 = Math.acos(clamp((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d), -1, 1));
  }
  const ab = Math.atan2(c2.y - c1.y, c2.x - c1.x), spread = Math.acos(clamp((r1 - r2) / d, -1, 1));
  const a1 = ab + u1 + (spread - u1) * v, a2 = ab - u1 - (spread - u1) * v;
  const a3 = ab + Math.PI - u2 - (Math.PI - u2 - spread) * v, a4 = ab - Math.PI + u2 + (Math.PI - u2 - spread) * v;
  const P = (c, a, r) => [c.x + r * Math.cos(a), c.y + r * Math.sin(a)];
  const p1 = P(c1, a1, r1), p2 = P(c1, a2, r1), p3 = P(c2, a3, r2), p4 = P(c2, a4, r2);
  const tot = r1 + r2, k = Math.min(v * hs, Math.hypot(p1[0] - p3[0], p1[1] - p3[1]) / tot) * Math.min(1, d * 2 / tot);
  const H = (p, a, r) => [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)];
  const h1 = H(p1, a1 - Math.PI / 2, r1 * k), h22 = H(p2, a2 + Math.PI / 2, r1 * k), h3 = H(p3, a3 + Math.PI / 2, r2 * k), h4 = H(p4, a4 - Math.PI / 2, r2 * k);
  const s = (p) => fx(p[0]) + " " + fx(p[1]);
  return {
    edge: `M${s(p1)}C${s(h1)} ${s(h3)} ${s(p3)}M${s(p4)}C${s(h4)} ${s(h22)} ${s(p2)}`,
    fill: `M${s(p1)}C${s(h1)} ${s(h3)} ${s(p3)}L${s(p4)}C${s(h4)} ${s(h22)} ${s(p2)}Z`
  };
}
function foamShortName(title, label) {
  if (label?.trim()) return label.trim();
  const head = title.split(/[，,。.？?！!：:；;、（）()【】[\]—\-|/]/).map((part) => part.trim()).find(Boolean);
  return head ?? title.trim();
}
function foamLabel(name, radius) {
  const chars = [...name.trim()], big = radius >= 25 ? 10.5 : 9.5, small = radius >= 25 ? 9.5 : 8.8;
  const width = (s) => s.reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : 0.6), 0);
  const open = `(\\[{<"'\u201C\u2018\u300C\u300E\uFF08\u300A\u3008\u3010\u3014\uFF3B\uFF5B`, close = `,.;:!?)\\]}>"'\u201D\u2019\u300D\u300F\uFF0C\u3002\u3001\uFF1B\uFF1A\uFF01\uFF1F\uFF09\u300B\u3009\u3011\u3015\uFF3D\uFF5D\u2026`;
  const piece = new RegExp(`(\\s*)([${open}]*(?:[\\p{Script=Latin}\\p{Nd}][\\p{Script=Latin}\\p{M}\\p{Nd}'\u2019.\\-+&_]*|[^\\s${open}])[${close}]*|[${open}]+)`, "gu");
  const raw = [...name.trim().matchAll(piece)].map((m) => ({ text: m[2], gap: m[1].length > 0 }));
  const opening = new RegExp(`^[${open}\\s]+$`), bare = (t) => !/[\p{L}\p{N}]/u.test(t.text);
  const tokens = [];
  for (const t of raw) {
    const last = tokens[tokens.length - 1];
    if (last && opening.test(last.text) && !(bare(t) && !opening.test(t.text))) {
      last.text += (t.gap ? " " : "") + t.text;
      continue;
    }
    if (last && bare(t) && !opening.test(t.text)) {
      last.text += (t.gap ? " " : "") + t.text;
      continue;
    }
    tokens.push({ ...t });
  }
  const lineOf = (ts) => ts.map((t, i) => (i && t.gap ? " " : "") + t.text).join("");
  const balance = (n) => {
    let best = [], bestW = Infinity;
    const cut = (from, left, acc) => {
      if (left === 1) {
        const all = [...acc, lineOf(tokens.slice(from))], w = Math.max(...all.map((l) => width([...l])));
        if (w <= bestW + 1e-9) {
          best = all;
          bestW = w;
        }
        return;
      }
      for (let k = from + 1; k <= tokens.length - left + 1; k++) cut(k, left - 1, [...acc, lineOf(tokens.slice(from, k))]);
    };
    cut(0, n, []);
    return best;
  };
  const tries = [[1, big], [1, small], [2, big], [2, small], [3, small]];
  for (const [lines, font] of tries) {
    if (lines === 1 && font === small && width(chars) > 3 && radius < 25) continue;
    if (lines === 2 && (chars.length < 4 || width(chars) > 8 || tokens.length < 2)) continue;
    if (lines === 3 && (radius < 25 || chars.length < 7 || width(chars) > 9 || tokens.length < 3)) continue;
    const lh = font * 1.18;
    const parts = balance(lines);
    const widest = Math.max(...parts.map((p) => width([...p]))) * font;
    if (widest > 2 * radius * (lines === 1 ? 0.8 : lines === 2 ? 0.74 : 0.7) - 4 || (lines === 3 ? 6 : 9) + parts.length * lh > 2 * radius * 0.86) continue;
    return { lines: parts, font, lh };
  }
  return { lines: [], font: big, lh: 0 };
}
var NEIGHBOUR_NAME = 0.3;
function foamFocus(items, ptr, prev = -1, keep = 3, reach = 8) {
  if (!ptr) return -1;
  const at = (i) => Math.hypot(ptr.x - items[i].x, ptr.y - items[i].y);
  const hit = foamNearest(ptr, items);
  if (prev >= 0 && prev < items.length && at(prev) <= items[prev].r + keep && (hit < 0 || hit === prev || at(hit) > items[hit].r - keep)) return prev;
  if (hit >= 0) return hit;
  let best = -1, gap = reach;
  items.forEach((c, i) => {
    const g = at(i) - c.r;
    if (g < gap) {
      gap = g;
      best = i;
    }
  });
  return best;
}
function foamHitRadii(items, box, min = 12) {
  const floor = items.map((a) => Math.min(Math.max(0, a.floor ?? a.r), box?.top === void 0 ? Infinity : Math.max(0, a.y - box.top)));
  const dist = (i, j) => Math.hypot(items[j].x - items[i].x, items[j].y - items[i].y);
  const h3 = items.map((a, i) => {
    let v = Math.max(a.r, min);
    for (let j = 0; j < items.length; j++) if (j !== i) v = Math.min(v, a.r + (dist(i, j) - a.r - items[j].r) / 2);
    if (box) v = Math.min(v, a.x, box.w - a.x, a.y - (box.top ?? 0), box.h - a.y);
    return Math.max(v, floor[i]);
  });
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const over = h3[i] + h3[j] - dist(i, j), si = h3[i] - floor[i], sj = h3[j] - floor[j];
    if (over <= 0 || si + sj <= 0) continue;
    const k = Math.min(1, over / (si + sj));
    h3[i] -= si * k;
    h3[j] -= sj * k;
  }
  return h3;
}
function foamPoreHits(cells, pores, box, max = 8, need = 5.5) {
  const size = (ps) => foamHitRadii([...cells, ...ps.map((p) => ({ x: p.x, y: p.y, r: 0, floor: 0 }))], box);
  const room = (ps, radii2) => ps.map((p, i) => {
    let r = Math.min(max, radii2[cells.length + i]);
    cells.forEach((c, j) => {
      r = Math.min(r, Math.hypot(p.x - c.x, p.y - c.y) - Math.max(radii2[j], c.reach ?? c.r));
    });
    return r >= (p.shown ? need - 1 : need) ? r : 0;
  });
  let radii = size(pores), out = room(pores, radii);
  if (out.some((r) => !r)) {
    const kept = pores.filter((_, i) => out[i] > 0);
    radii = size(kept);
    const again = room(kept.map((p) => ({ ...p, shown: true })), radii);
    let k = 0;
    out = out.map((r) => r > 0 ? again[k++] : 0);
  }
  return { cells: radii.slice(0, cells.length), pores: out };
}
function foamNotches(a, b, clear = 12) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, ux = dx / d, uy = dy / d;
  const gap = (d - a.reach - b.reach) / 2, mx = a.x + ux * (a.reach + gap), my = a.y + uy * (a.reach + gap);
  const t = Math.max(0, ...[a, b].map((c) => Math.sqrt(Math.max(0, (c.reach + clear) ** 2 - (c.reach + gap) ** 2))));
  return { contact: { x: mx, y: my }, sides: [1, -1].map((s) => ({ x: mx - uy * t * s, y: my + ux * t * s })) };
}
function foamPoreSpot(spots, prev, cells, box, locked = false, shown = true, need = 5.5, max = 8) {
  const room = (p) => Math.min(
    max,
    ...cells.map((c) => (Math.hypot(p.x - c.x, p.y - c.y) - c.reach) / 2),
    ...box ? [p.x, box.w - p.x, p.y - (box.top ?? 0), box.h - p.y] : []
  );
  const rooms = spots.map(room);
  if (prev >= 0 && prev < spots.length && (locked || rooms[prev] >= (shown ? need - 1 : need))) return prev;
  let best = 0;
  rooms.forEach((r, i) => {
    if (r > rooms[best] + 1e-9) best = i;
  });
  return best;
}
function foamNearest(p, items) {
  let best = -1, bestD = Infinity;
  items.forEach((a, i) => {
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    if (d <= a.r && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
function foamPlace(size, anchor, view, opts = {}) {
  const m = opts.margin ?? 8, g = opts.gap ?? 6, { w, h: h3 } = size;
  const above = anchor.top - g - h3, below = anchor.bottom + g;
  const fitsAbove = above >= m, fitsBelow = below + h3 <= view.h - m;
  let side = opts.side ?? "above";
  if (side === "above" ? !fitsAbove : !fitsBelow) {
    if (side === "above" ? fitsBelow : fitsAbove) side = side === "above" ? "below" : "above";
    else side = anchor.top - m >= view.h - m - anchor.bottom ? "above" : "below";
  }
  const top = Math.max(m, Math.min(side === "above" ? above : below, view.h - m - h3));
  let left = opts.align === "start" ? anchor.left : (anchor.left + anchor.right) / 2 - w / 2;
  if (opts.align === "start" && left + w > view.w - m) left = anchor.right - w;
  left = Math.max(m, Math.min(left, view.w - m - w));
  return { left, top, side };
}
function foamClampToViewport(el, anchor, opts = {}) {
  el.style.left = "0px";
  el.style.top = "0px";
  const r = el.getBoundingClientRect(), root = document.documentElement;
  const p = foamPlace({ w: r.width, h: r.height }, anchor, { w: root.clientWidth || innerWidth, h: root.clientHeight || innerHeight }, opts);
  el.style.left = p.left + "px";
  el.style.top = p.top + "px";
  el.dataset.side = p.side;
  return p;
}
function foamMenuKeys(el, close, items = "[role=menuitem]:not([disabled])") {
  const onKey = (e) => {
    const list = Array.from(el.querySelectorAll(items)), at = list.indexOf(document.activeElement);
    const go = (i) => {
      e.preventDefault();
      e.stopPropagation();
      list[(i + list.length) % list.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at < 0 ? 0 : at + 1);
    else if (e.key === "ArrowUp") go(at < 0 ? list.length - 1 : at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if ((e.key === "Enter" || e.key === " ") && at >= 0) {
      e.preventDefault();
      e.stopPropagation();
      list[at].click();
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  el.addEventListener("keydown", onKey);
  return () => el.removeEventListener("keydown", onKey);
}
function foamStatusText(topic, text) {
  const status = topic.status ?? topic.phase;
  const key = status === "routing" ? "statusRouting" : status === "starting" ? "statusStarting" : status === "running" ? "statusRunning" : status === "recovering" ? "statusRecovering" : status === "answered" ? "statusAnswered" : status === "question" ? "statusQuestion" : status === "approval" ? "statusApproval" : status === "waiting" ? "statusWaiting" : status === "failed" ? "statusFailed" : status === "queued" ? topic.queueReason === "capacity" ? "queueCapacity" : topic.queueReason === "topic_busy" ? "queueTopic" : topic.queueReason === "project_busy" ? "queueProject" : "statusQueued" : null;
  const parts = [topic.current ? text("statusCurrent") : "", key ? text(key) : "", topic.aside && !key ? text("statusAside") : ""];
  return parts.filter(Boolean).join(" \xB7 ");
}
function foamOrder(topics) {
  const rank = (t) => t.current ? 0 : t.phase !== "idle" ? 1 : t.aside ? 3 : 2;
  return [...topics].sort((a, b) => rank(a) - rank(b) || (b.lastActive ?? 0) - (a.lastActive ?? 0) || b.weight - a.weight || a.title.localeCompare(b.title) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
function foamFilter(topics, query) {
  const q = query.trim().toLocaleLowerCase();
  return q ? topics.filter((t) => t.title.toLocaleLowerCase().includes(q) || !!t.label?.toLocaleLowerCase().includes(q)) : [...topics];
}
function foamEnterActs(e) {
  return e.key === "Enter" && !e.isComposing && e.keyCode !== 229;
}
function foamMerging(pending, local = []) {
  const out = /* @__PURE__ */ new Set();
  for (const m of pending ?? []) {
    out.add(m.id);
    out.add(m.into);
  }
  for (const [a, b] of local) {
    out.add(a);
    out.add(b);
  }
  return out;
}
function foamMergeReason(error) {
  return error === "MERGE_CONFLICT" ? "mergeConflict" : error === "GATEWAY_BUSY" || error === "TOPIC_BUSY" ? "mergeBusy" : error === "MERGE_EXPIRED" ? "mergeExpired" : "mergeFailed";
}
function createFoam(options) {
  const { host, actions } = options;
  const motion = matchMedia("(prefers-reduced-motion: reduce)"), reduced = () => motion.matches;
  host.classList.add("theone-foam");
  host.classList.toggle("rail", !!options.rail);
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<defs></defs><g data-part="cells"></g><g data-part="necks"></g><g data-part="vesicles"></g>';
  host.appendChild(svg);
  const defs = svg.firstChild, layer = svg.children[1], necks = svg.children[2], vlayer = svg.children[3];
  const threads = document.createElementNS(NS, "g"), pores = document.createElementNS(NS, "g");
  threads.setAttribute("data-part", "threads");
  pores.setAttribute("data-part", "pores");
  layer.before(threads);
  vlayer.before(pores);
  const tip2 = document.createElement("div");
  tip2.className = "theone-foam-tip";
  document.body.appendChild(tip2);
  const list = document.createElement("div");
  list.className = "theone-foam-list";
  list.setAttribute("role", "list");
  host.appendChild(list);
  const keys = /* @__PURE__ */ new Map();
  const entry = document.createElement("button");
  entry.type = "button";
  entry.className = "theone-foam-all";
  entry.hidden = true;
  entry.setAttribute("aria-haspopup", "dialog");
  entry.innerHTML = '<svg viewBox="0 0 22 14" aria-hidden="true"><circle cx="6.2" cy="8.4" r="3.7"/><circle cx="13.6" cy="5.6" r="3.9"/><circle cx="15.4" cy="11.3" r="1.9"/></svg><span></span>';
  const entryCount = entry.lastChild;
  host.appendChild(entry);
  let pop = null;
  const cells = [], ves = [];
  let links = /* @__PURE__ */ new Map(), bonds = [];
  let rail = !!options.rail, sz = rail ? MINI : 1, height = 8, heightTarget = -1, heightV = 0, pulse = 0, folded = 0, uid = 0, first2 = true;
  let L = { x: 0, y: 0 }, ptr = null;
  let drag = null;
  let model = { topics: [] };
  const undo = document.createElement("button");
  undo.type = "button";
  undo.className = "theone-foam-undo";
  document.body.appendChild(undo);
  let undoTimer = 0;
  let target = null;
  let clarifying = null;
  let menu = null, tipOwner = null, raf = 0, last = now(), t = 0;
  const pending = [];
  const gone = /* @__PURE__ */ new Map();
  let rerouteSeq = 0;
  const sizeOf = (c) => c.kind === "more" ? 16 : c.oneOff ? 21 : c.state === "running" || c.state === "done" || c.state === "wait" || c.state === "fail" || c.cur ? 29 : c.state === "queued" ? 24 : 16 + 9 * c.w;
  const named = (c) => c.kind === "more" || c.cur || c.state !== "idle" || c.ask || !!c.offer || c.mode === "bud";
  const busy = (c) => c.state === "running" || c.state === "queued" || c.state === "wait" || c.state === "done";
  const topics = () => cells.filter((c) => c.kind === "topic" && c.mode !== "leave");
  const byId = (id) => cells.find((c) => c.kind === "topic" && c.id === id && c.mode !== "leave");
  const linkW = (c, o) => (c.group && c.group === o.group ? 0.8 : 0) + (links.get(c.id + "|" + o.id) ?? 0);
  const local = (e) => {
    const r = host.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pos = (c) => ({ x: c.cx, y: c.cy });
  const markPos = () => ({ x: L.x, y: L.y });
  function cellAt(x, y, skip, topicsOnly = false) {
    const r = host.getBoundingClientRect();
    const list2 = cells.filter((o) => o !== skip && o.mode === "live" && !o.hidden && o.scale >= 0.02 && (!topicsOnly || o.kind === "topic"));
    const i = foamNearest({ x: x - r.left, y: y - r.top }, list2.map((o) => ({ x: o.cx, y: o.cy, r: Math.max(o.hit, o.vr) })));
    return i < 0 ? void 0 : list2[i];
  }
  let reading, tipWait = 0;
  function read(e) {
    let next;
    if (e && !drag) {
      const r = host.getBoundingClientRect();
      const list2 = cells.filter((o) => o.mode === "live" && !o.hidden && o.scale >= 0.02);
      next = list2[foamFocus(list2.map((o) => ({ x: o.cx, y: o.cy, r: Math.max(o.hit, o.vr) })), { x: e.clientX - r.left, y: e.clientY - r.top }, reading ? list2.indexOf(reading) : -1)];
    }
    if (next !== reading) {
      reading = next;
      clearTimeout(tipWait);
      if (tipOwner && tipOwner !== next && !drag) hideTip();
      if (next) tipWait = window.setTimeout(() => {
        if (!drag && reading === next) showTip(next);
      }, 420);
    }
    return reading;
  }
  function makeCell(id, title, spawn) {
    const gid = `theone-foam-${uid++}`;
    const gr = document.createElementNS(NS, "radialGradient");
    gr.id = gid;
    gr.setAttribute("r", "62%");
    gr.innerHTML = '<stop offset="0%" stop-color="var(--foam-heat)"/><stop offset="100%" stop-color="var(--foam-heat)" stop-opacity="0"/>';
    defs.appendChild(gr);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "theone-cell idle");
    g.innerHTML = `<path data-part="body"/><path data-part="heat" fill="url(#${gid})"/><path data-part="membrane"/><circle data-part="nucleus"/><text></text>`;
    layer.appendChild(g);
    const neck = document.createElementNS(NS, "g");
    neck.setAttribute("class", "theone-neck");
    neck.innerHTML = '<path data-part="fill"/><path data-part="edge"/>';
    necks.appendChild(neck);
    const hc = document.createElementNS(NS, "circle");
    hc.setAttribute("data-part", "hit");
    hc.setAttribute("r", "0");
    const w = host.clientWidth;
    const c = {
      id,
      kind: "topic",
      title,
      state: "idle",
      cur: false,
      ask: false,
      aside: false,
      oneOff: false,
      w: 0.05,
      hc,
      hit: 0,
      vin: 0,
      vr: 0,
      g,
      gr,
      stop: gr.firstChild,
      b: g.children[0],
      h: g.children[1],
      m: g.children[2],
      n: g.children[3],
      label: g.children[4],
      neck,
      nf: neck.children[0],
      ne: neck.children[1],
      mode: spawn ? "bud" : "live",
      age: 0,
      hidden: false,
      away: false,
      rebud: false,
      x: spawn ? L.x : w / 2 + (Math.random() - 0.5) * 90,
      y: spawn ? L.y : 30 + Math.random() * 100,
      vx: 0,
      vy: 0,
      svx: 0,
      svy: 0,
      tx: 0,
      ty: 0,
      R: 20,
      scale: spawn ? 0.12 : 1,
      alpha: 1,
      heat: 0,
      solid: 1,
      kick: 0,
      flash: 0,
      reveal: 0,
      want: 0,
      focus: 1,
      nx: 0,
      ny: 0,
      cx: 0,
      cy: 0,
      phase: Math.random() * 6,
      shownKey: "",
      full: false,
      lay: { lines: [], font: 9.5, lh: 0 },
      showing: false
    };
    g.insertBefore(hc, g.firstChild);
    g.addEventListener("pointerdown", (e) => {
      const o = read(e) ?? cellAt(e.clientX, e.clientY) ?? c;
      if (e.button || drag || o.mode !== "live" || o.kind === "more") return;
      e.preventDefault();
      clearTimeout(tipWait);
      hideTip();
      const p = local(e);
      drag = {
        cell: o,
        dx: p.x - o.x,
        dy: p.y - o.y,
        trail: [{ x: e.clientX, y: e.clientY, t: now() }],
        started: false,
        last: { x: e.clientX, y: e.clientY },
        origin: { x: e.clientX, y: e.clientY },
        pointer: e.pointerId
      };
      o.tx = o.x;
      o.ty = o.y;
      try {
        o.g.setPointerCapture(e.pointerId);
      } catch {
      }
    });
    g.addEventListener("click", (e) => {
      const at = cellAt(e.clientX, e.clientY) ?? c;
      if (at.kind === "more" && !drag) openAll(activeOrNull(), at.m.getBoundingClientRect());
    });
    g.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      clearTimeout(tipWait);
      hideTip();
      openMenu(e.clientX, e.clientY, read(e) ?? cellAt(e.clientX, e.clientY) ?? c);
    });
    cells.push(c);
    return c;
  }
  const more = makeCell("", "+0", false);
  more.kind = "more";
  more.g.classList.add("more");
  more.hidden = true;
  more.scale = 0;
  function setState(c, state) {
    if (c.state === state) return;
    c.g.classList.remove(c.state);
    c.state = state;
    c.g.classList.add(state);
  }
  function light(c, related = []) {
    c.flash = 1;
    c.kick = 1;
    c.g.classList.add("lit");
    window.setTimeout(() => c.g.classList.remove("lit"), 900);
    for (const o of related) {
      o.flash = Math.max(o.flash, 0.45);
      o.kick = Math.max(o.kick, 0.5);
    }
  }
  function vesicle(from, to, arrive, dur = 0.7, hold = 0) {
    if (reduced() && !hold) dur = 0.01;
    const el = document.createElementNS(NS, "g");
    el.setAttribute("class", "theone-vesicle");
    el.innerHTML = '<circle data-part="membrane" r="3.4"/><circle data-part="nucleus" r="1.3"/>';
    vlayer.appendChild(el);
    const v = { el, from, to, arrive, t: reduced() ? 1 : 0, dur, hold, toMark: false };
    ves.push(v);
    return v;
  }
  function routeTo(c, related) {
    pulse = Math.max(pulse, 0.55);
    if (c.hidden || c.scale < 0.3) {
      c.rebud = true;
      c.onBorn = () => light(c, related);
      return;
    }
    vesicle(markPos, () => pos(c), () => light(c, related));
  }
  function fuse(c, into) {
    if (c.mode !== "live" && c.mode !== "bud") return;
    c.mode = "leave";
    c.into = into;
    c.g.style.pointerEvents = "none";
    bonds = bonds.filter((b) => b[0] !== c && b[1] !== c);
  }
  function fade(c) {
    if (c.mode === "leave") return;
    c.mode = "leave";
    c.into = void 0;
    c.g.style.pointerEvents = "none";
    bonds = bonds.filter((b) => b[0] !== c && b[1] !== c);
  }
  function revive(id) {
    const c = cells.find((o) => o.kind === "topic" && o.id === id && o.mode === "leave");
    if (!c) return void 0;
    c.mode = "live";
    c.into = void 0;
    c.alpha = 1;
    c.scale = Math.max(c.scale, reduced() ? 1 : 0.3);
    c.g.style.pointerEvents = "";
    c.g.style.opacity = "1";
    return c;
  }
  function apply2(event2) {
    if (event2.kind === "route") {
      const c = byId(event2.to);
      if (!c) return false;
      if (clarifying) {
        apply2({ kind: "resolve", to: event2.to });
        return true;
      }
      routeTo(c, (event2.related ?? []).map(byId).filter((o) => !!o && o !== c));
      if (event2.messageId) {
        for (const o of cells) if (o.offer && o.offer.messageId !== event2.messageId) clearOffer(o);
      }
      for (const o of (event2.alternates ?? []).map(byId)) if (o && o !== c && !o.hidden) {
        o.flash = Math.max(o.flash, 0.3);
        o.g.classList.add("ask");
        if (event2.messageId) o.offer = { messageId: event2.messageId, until: now() + 6e4 };
        else window.setTimeout(() => {
          if (!o.ask && !o.offer) o.g.classList.remove("ask");
        }, 1400);
      }
    } else if (event2.kind === "supplement") {
      const c = byId(event2.to);
      if (!c) return false;
      clearOffers();
      if (!c.hidden) {
        const v = vesicle(markPos, () => pos(c), () => {
          c.kick = Math.max(c.kick, 0.5);
        }, 0.55);
        v.el.setAttribute("data-small", "true");
      }
    } else if (event2.kind === "create") {
      const c = byId(event2.to);
      if (!c) return false;
      clearOffers();
      pulse = Math.max(pulse, 0.55);
      if (c.mode === "bud") c.onBorn = () => light(c);
      else light(c);
    } else if (event2.kind === "clarify") {
      const list2 = event2.candidates.map(byId).filter((c) => !!c && !c.hidden).slice(0, 3);
      if (list2.length < 2) return true;
      endClarify();
      pulse = Math.max(pulse, 0.55);
      const mid = () => ({ x: list2.reduce((s, c) => s + c.cx, 0) / list2.length, y: list2.reduce((s, c) => s + c.cy, 0) / list2.length - 4 });
      clarifying = { cells: list2 };
      for (const c of list2) {
        c.ask = true;
        c.g.classList.add("ask");
      }
      clarifying.ves = vesicle(markPos, mid, () => {
      }, 0.7, () => !clarifying || clarifying.cells !== list2);
    } else if (event2.kind === "resolve") {
      const held = clarifying?.ves, from = held ? { x: held.el.transform.baseVal.consolidate()?.matrix.e ?? L.x, y: held.el.transform.baseVal.consolidate()?.matrix.f ?? L.y } : markPos();
      endClarify();
      const c = event2.to ? byId(event2.to) : void 0;
      if (c) vesicle(() => from, () => pos(c), () => light(c), 0.45);
    } else if (event2.kind === "correct") {
      const a = byId(event2.from), b = byId(event2.to);
      if (!b) return false;
      if (event2.messageId) {
        for (const o of cells) if (o.offer?.messageId === event2.messageId) clearOffer(o);
      } else clearOffers();
      if (a && !a.hidden) {
        a.flash = 0;
        a.kick = 0.6;
        vesicle(() => pos(a), () => pos(b), () => light(b), 0.6);
      } else routeTo(b, []);
    } else if (event2.kind === "merged") {
      const a = byId(event2.id), b = byId(event2.into);
      if (b && event2.undo) offerUndo(event2.id, b);
      if (a && a.mode === "leave") return true;
      if (a && b) fuse(a, b);
      else if (a) fade(a);
    } else if (event2.kind === "unmerged") {
      gone.delete(event2.id);
      const a = byId(event2.id) ?? revive(event2.id), b = byId(event2.into);
      if (!a) return !model.topics.some((t2) => t2.id === event2.id);
      light(a, b ? [b] : []);
    } else if (event2.kind === "mergeEnded") {
      const a = byId(event2.id), b = byId(event2.into);
      bonds = bonds.filter((x) => x[0] !== a);
      if (event2.failed && b) tipAt(b, text(foamMergeReason(event2.error)));
    }
    return true;
  }
  function clearOffers() {
    for (const o of cells) if (o.offer) clearOffer(o);
  }
  function clearOffer(o) {
    o.offer = void 0;
    o.reroute = void 0;
    o.g.classList.remove("offer", "pending");
    if (!o.ask) o.g.classList.remove("ask");
  }
  function endClarify() {
    if (!clarifying) return;
    for (const c of clarifying.cells) {
      c.ask = false;
      c.g.classList.remove("ask");
    }
    clarifying = null;
  }
  function update(next) {
    model = next;
    const seen = /* @__PURE__ */ new Set(), T = now();
    for (const [id, until] of gone) if (T > until || !model.topics.some((t2) => t2.id === id)) gone.delete(id);
    for (const topic of model.topics) {
      seen.add(topic.id);
      let c = byId(topic.id);
      if (!c && gone.has(topic.id)) continue;
      if (!c) c = revive(topic.id) ?? makeCell(topic.id, topic.title, !first2 && !reduced());
      const was = c.state;
      c.title = topic.title;
      c.short = topic.label;
      c.w = clamp(topic.weight);
      c.group = topic.group;
      c.aside = !!topic.aside;
      c.oneOff = !!topic.oneOff;
      c.startedAt = topic.startedAt;
      c.ask = c.ask || !!topic.asking;
      c.g.classList.toggle("ask", c.ask);
      if (c.cur !== !!topic.current) {
        c.cur = !!topic.current;
        c.g.classList.toggle("cur", c.cur);
      }
      const state = topic.phase === "answered" ? "done" : topic.phase === "waiting" ? "wait" : topic.phase === "failed" ? "fail" : topic.phase;
      if (was === "done" && state !== "done" && !c.hidden) {
        c.showing = true;
        vesicle(() => pos(c), markPos, () => {
          pulse = 1;
          c.showing = false;
        }, 0.6).toMark = true;
      }
      if (was !== "running" && state === "running") c.kick = Math.max(c.kick, 0.8);
      if (was === "running" && state === "done") c.kick = 1;
      setState(c, state);
    }
    for (const c of topics()) if (!seen.has(c.id)) fade(c);
    links = /* @__PURE__ */ new Map();
    for (const link of model.links ?? []) {
      links.set(link.a + "|" + link.b, link.weight);
      links.set(link.b + "|" + link.a, link.weight);
    }
    bonds = (model.pendingMerges ?? []).map((m) => [byId(m.id), byId(m.into)]).filter((b) => !!b[0] && !!b[1]);
    syncDups();
    first2 = false;
    syncList();
    syncEntry();
    if (pop?.kind === "detail") renderDetail();
    else if (pop) renderAll();
    for (let i = 0; i < pending.length; ) {
      if (apply2(pending[i])) pending.splice(i, 1);
      else i++;
    }
    if (pending.length > 20) pending.splice(0, pending.length - 20);
  }
  const topicOf = (id) => model.topics.find((t2) => t2.id === id);
  function describe(c) {
    const t2 = topicOf(c.id), status = t2 ? foamStatusText(t2, text) : "";
    return status ? c.title + " \xB7 " + status : c.title;
  }
  function syncList() {
    const shown = topics().filter((c) => !c.aside || busy(c));
    let lost = false;
    for (const [id, el] of keys) if (!shown.some((c) => c.id === id)) {
      lost ||= el === document.activeElement;
      el.parentElement?.remove();
      keys.delete(id);
    }
    if (lost && !entry.hidden) entry.focus();
    for (const c of shown) {
      let el = keys.get(c.id);
      if (!el) {
        const item = document.createElement("div"), b = el = document.createElement("button");
        item.setAttribute("role", "listitem");
        item.appendChild(b);
        b.type = "button";
        b.setAttribute("aria-haspopup", "dialog");
        b.addEventListener("focus", () => c.g.classList.add("fuse"));
        b.addEventListener("blur", () => c.g.classList.remove("fuse"));
        b.addEventListener("click", () => {
          const live = byId(c.id);
          if (live) openDetail(live, b);
        });
        b.addEventListener("keydown", (e) => {
          if (e.key === "ContextMenu" || e.shiftKey && e.key === "F10") {
            e.preventDefault();
            const r = c.m.getBoundingClientRect();
            openMenu(r.left + r.width / 2, r.bottom, c, true);
          }
        });
        keys.set(c.id, b);
        list.appendChild(item);
      }
      el.textContent = describe(c);
      el.setAttribute("aria-current", c.cur ? "true" : "false");
    }
  }
  function entryLabel() {
    const waiting = model.topics.filter((t2) => t2.phase === "waiting").length;
    return waiting ? text("allTopics") + " \xB7 " + text("allWaiting", { n: waiting }) : text("allTopics");
  }
  function syncEntry() {
    const waiting = model.topics.filter((t2) => t2.phase === "waiting").length;
    entry.hidden = !model.topics.length;
    entry.classList.toggle("need", waiting > 0);
    entryCount.textContent = waiting ? String(waiting) : "";
    entry.setAttribute("aria-label", entryLabel());
  }
  function event(e) {
    if (!apply2(e)) pending.push(e);
    if (pop?.kind === "detail") renderDetail();
  }
  function text(key, vars) {
    return actions.text(key, vars);
  }
  function tipText(c) {
    if (c.kind === "more") return text("more", { n: folded });
    const who = c.full ? "" : c.title + " \xB7 ";
    const b = bonds.find((x) => x[0] === c || x[1] === c);
    if (b) return who + text("bond", { name: (b[0] === c ? b[1] : b[0]).title });
    if (c.offer) return who + text("offer");
    if (c.ask) return who + text("asking");
    if (c.state === "wait") return who + text("waiting");
    if (c.state === "fail") return who + text("failed");
    if (c.state === "queued") return who + text("queued");
    if (c.state === "done") return who + text("answered");
    if (c.state === "running") return who + text("running", { s: Math.max(0, Math.round((Date.now() - (c.startedAt ?? Date.now())) / 1e3)) });
    const dup = dupsOf(c)[0];
    if (dup) return who + text("dupTip", { name: (dup.a === c ? dup.b : dup.a).title });
    return c.full ? "" : c.title;
  }
  function placeTip(anchor, s) {
    if (!s) {
      tip2.classList.remove("on");
      return;
    }
    tip2.textContent = s;
    foamClampToViewport(tip2, anchor, { side: "above", align: "center", gap: 6 });
    tip2.classList.add("on");
  }
  const pointerBox = (x, y) => ({ left: x, right: x, top: y - 2, bottom: y + 18 });
  function showTip(c) {
    tipOwner = c;
    placeTip(c.m.getBoundingClientRect(), tipText(c));
  }
  function hideTip() {
    tipOwner = null;
    tip2.classList.remove("on");
  }
  const tipTimer = window.setInterval(() => {
    if (tipOwner) showTip(tipOwner);
  }, 500);
  let menuOf = null;
  function closeMenu(restore = false) {
    const was = menuOf, had = menu;
    menu?.remove();
    menu = null;
    menuOf = null;
    if (!had || !was) return;
    was.unkeys();
    if (!restore) return;
    const usable = (el) => el instanceof HTMLElement && el.isConnected && el !== document.body && !had.contains(el) && !el.closest("[hidden]");
    const alive = was.cell.kind === "topic" && !!byId(was.cell.id);
    const row = alive && restore === true ? keys.get(was.cell.id) : void 0;
    const to = [restore === true ? was.back : null, restore === "gone" && was.prev === keys.get(was.cell.id) ? null : was.prev, row, entry].find(usable);
    if (to) to.focus();
    else if (had.contains(document.activeElement)) document.activeElement.blur();
  }
  function menuItems(c, mid = c.offer?.messageId) {
    const id = c.id;
    const items = c.kind === "more" ? [[text("menuWorkspace"), actions.openWorkspace, "menuWorkspace"]] : c.state === "running" ? [[text("menuOpen"), () => actions.open(id), "menuOpen"], null, [text("menuStop"), () => actions.stop(id), "menuStop"]] : c.state === "queued" ? [[text("menuOpen"), () => actions.open(id), "menuOpen"], [text("menuCancel"), () => actions.cancelQueued(id), "menuCancel"]] : c.state === "done" ? [[text("menuShowNow"), () => actions.showAnswer(id), "menuShowNow"], [text("menuOpen"), () => actions.open(id), "menuOpen"]] : c.state === "wait" ? [[text("menuAnswer"), () => actions.answer(id), "menuAnswer"], [text("menuOpen"), () => actions.open(id), "menuOpen"]] : [
      [text("menuContinue"), () => actions.mount(id), "menuContinue"],
      [text("menuOpen"), () => actions.open(id), "menuOpen"],
      ...c.cur ? [] : [[text("menuAside"), () => void actions.putAside(id).then((ok) => {
        if (!ok) tipAt(c, text("actionFailed"));
      }), "menuAside"]],
      null,
      [text("menuDelete"), () => actions.remove(id), "menuDelete"]
    ];
    if (c.kind === "topic") {
      if (mid && c.offer?.messageId === mid) items.unshift([text("menuReroute"), () => rerouteTo(c, mid), "menuReroute"], null);
      const extra = [];
      for (const d of dupsOf(c)) extra.push([text("dupMenu", { name: (d.a === c ? d.b : d.a).title }), () => openDup(d.s.id, c), "dupMenu"]);
      const queued = (model.pendingMerges ?? []).find((m) => m.id === id && m.state === "queued" && m.operationId);
      if (queued) extra.push([text("menuCancelMerge"), () => void actions.cancelMerge(queued.operationId).then((ok) => {
        if (!ok) tipAt(c, text("actionFailed"));
      }), "menuCancelMerge"]);
      if (!rail && model.topics.length > 1 && !merging().has(c.id)) extra.push([text("menuMergeInto"), () => openAll(activeOrNull(), c.m.getBoundingClientRect(), c.id), "menuMergeInto"]);
      for (const m of (model.merges ?? []).filter((m2) => m2.targetId === id).slice(0, 3)) extra.push([text("menuUnmerge", { name: m.title }), () => undoMerge(m.sourceId, c), "menuUnmerge"]);
      if (extra.length) items.push(null, ...extra);
    }
    return items;
  }
  function openMenu(x, y, c, fromKeyboard = false) {
    const prev = document.activeElement;
    closeMenu();
    closePop();
    const items = menuItems(c);
    const el = menu = document.createElement("div");
    el.className = "theone-foam-menu";
    el.setAttribute("role", "menu");
    for (const item of items) {
      if (!item) {
        el.appendChild(document.createElement("hr"));
        continue;
      }
      const row = document.createElement("button");
      row.type = "button";
      row.setAttribute("role", "menuitem");
      row.textContent = item[0];
      row.onclick = () => {
        closeMenu(true);
        item[1]();
      };
      el.appendChild(row);
    }
    document.body.appendChild(el);
    const anchor = fromKeyboard ? c.m.getBoundingClientRect() : { left: x, right: x, top: y, bottom: y };
    foamClampToViewport(el, anchor, fromKeyboard ? { side: "below", align: "center", gap: 6 } : { side: "below", align: "start", gap: 2 });
    menuOf = { cell: c, back: fromKeyboard ? keys.get(c.id) ?? null : null, prev, unkeys: foamMenuKeys(el, () => closeMenu(true)) };
    el.querySelector("button")?.focus();
  }
  const outside = (e) => {
    const at = e.target;
    if (menu && !menu.contains(at)) closeMenu();
    if (pop && !pop.el.contains(at) && !(pop.kind === "all" && entry.contains(at))) closePop();
  };
  const keydown = (e) => {
    if (e.key !== "Escape" || e.isComposing) return;
    if (pop?.el.contains(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      const input = e.target instanceof HTMLInputElement ? e.target : null;
      if (input?.value) {
        input.value = "";
        pop.query = "";
        renderAll();
      } else closePop(true);
    } else if (pop) {
      e.preventDefault();
      e.stopPropagation();
      closePop();
    }
    if (menu) {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    }
    if (drag) {
      e.preventDefault();
      cancelDrag();
    }
  };
  const activeOrNull = () => {
    const a = document.activeElement;
    return a instanceof HTMLElement && a !== document.body ? a : null;
  };
  function closePop(restore = false, toEntry = false) {
    if (!pop) return;
    const { el, back } = pop;
    const had = el.contains(document.activeElement);
    pop = null;
    el.remove();
    if (restore || had) (!toEntry && back?.isConnected && !back.closest("[hidden]") ? back : entry.hidden ? null : entry)?.focus();
  }
  entry.addEventListener("click", () => {
    if (pop?.kind === "all") closePop(true);
    else openAll(entry);
  });
  entry.addEventListener("pointerenter", () => {
    if (drag) return;
    placeTip(entry.getBoundingClientRect(), entryLabel());
  });
  entry.addEventListener("pointerleave", () => hideTip());
  function placePop(el, a, tall = innerHeight - 16) {
    el.style.maxHeight = Math.max(120, Math.min(tall, innerHeight - 16)) + "px";
    const b = el.getBoundingClientRect();
    let left = a.right + 8;
    if (left + b.width > innerWidth - 8) left = a.left - 8 - b.width;
    const top = Math.max(a.top - 6, host.getBoundingClientRect().top);
    el.style.left = Math.max(8, Math.min(left, innerWidth - b.width - 8)) + "px";
    el.style.top = Math.max(8, Math.min(top, innerHeight - b.height - 8)) + "px";
  }
  function popNav(e) {
    if (!pop || e.isComposing || e.keyCode === 229) return;
    const all = [...pop.el.querySelectorAll("input, button:not([disabled])")].filter((x) => !x.closest("[hidden]"));
    const i = all.indexOf(document.activeElement), inInput = document.activeElement instanceof HTMLInputElement;
    const next = e.key === "ArrowDown" ? (i + 1) % all.length : e.key === "ArrowUp" ? i <= 0 ? all.length - 1 : i - 1 : e.key === "Home" && !inInput ? 0 : e.key === "End" && !inInput ? all.length - 1 : -1;
    if (next < 0 || !all.length) return;
    e.preventDefault();
    all[next].focus();
  }
  function makePop(kind, id, back) {
    const el = document.createElement("div");
    el.className = "theone-foam-menu theone-foam-pop " + (kind === "detail" ? "theone-foam-detail" : "theone-foam-all-list");
    el.setAttribute("role", "dialog");
    el.addEventListener("keydown", popNav);
    el.addEventListener("focusout", (e) => {
      const to = e.relatedTarget;
      if (to && pop?.el === el && !el.contains(to) && to !== entry) closePop();
    });
    pop = { el, kind, id, back, sig: "", order: [], query: "" };
    return el;
  }
  const span = (cls, s) => {
    const el = document.createElement("span");
    el.className = cls;
    el.textContent = s;
    return el;
  };
  function popButton(label, run, cls = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (cls) b.className = cls;
    b.onclick = () => {
      closePop();
      run();
    };
    return b;
  }
  function openDetail(c, back) {
    closeMenu();
    hideTip();
    const keep = pop?.kind === "all" ? pop.back ?? entry : back;
    closePop();
    const el = makePop("detail", c.id, keep);
    pop.mid = c.offer?.messageId;
    renderDetail();
    if (pop?.el !== el) return;
    document.body.appendChild(el);
    const onScreen = c.mode === "live" && !c.hidden && c.scale > 0.3;
    placePop(el, (onScreen ? c.m : entry.hidden ? host : entry).getBoundingClientRect());
    el.querySelector("button")?.focus();
  }
  function renderDetail() {
    if (!pop || pop.kind !== "detail") return;
    const c = byId(pop.id), t2 = topicOf(pop.id);
    if (!c || !t2) {
      closePop(false, true);
      return;
    }
    const status = foamStatusText(t2, text);
    const items = menuItems(c, pop.mid).filter((item) => item?.[2] !== "menuContinue");
    while (items[0] === null) items.shift();
    const primary = !t2.current;
    const sig = [c.title, status, primary, pop.mid && c.offer?.messageId === pop.mid ? pop.mid : "", ...items.map((item) => item ? item[0] : "-")].join("\n");
    if (sig === pop.sig) return;
    const el = pop.el, focused = el.contains(document.activeElement) ? document.activeElement?.textContent : null;
    pop.sig = sig;
    el.textContent = "";
    el.setAttribute("aria-label", c.title);
    const head = document.createElement("div");
    head.className = "theone-foam-head";
    head.appendChild(span("theone-foam-name", c.title));
    if (status) head.appendChild(span("theone-foam-status" + (t2.phase === "waiting" ? " need" : ""), status));
    el.appendChild(head);
    if (primary) el.appendChild(popButton(text("menuContinue"), () => actions.mount(c.id), "theone-foam-primary"));
    if (items.length) el.appendChild(document.createElement("hr"));
    for (const item of items) el.appendChild(item ? popButton(item[0], item[1]) : document.createElement("hr"));
    if (focused) [...el.querySelectorAll("button")].find((b) => b.textContent === focused)?.focus();
  }
  function openAll(back, at, pick) {
    closeMenu();
    hideTip();
    closePop();
    const el = makePop("all", "", back);
    el.setAttribute("aria-label", pick ? text("mergeIntoPick") : text("allTopics"));
    pop.pick = pick;
    pop.order = foamOrder(model.topics).map((t2) => t2.id).filter((id) => id !== pick);
    const input = document.createElement("input");
    input.type = "search";
    input.className = "theone-foam-filter";
    input.placeholder = pick ? text("mergeIntoPick") : text("filter");
    input.setAttribute("aria-label", text("filter"));
    input.autocomplete = "off";
    input.spellcheck = false;
    input.addEventListener("input", () => {
      if (pop?.el === el) {
        pop.query = input.value;
        renderAll();
      }
    });
    input.addEventListener("keydown", (e) => {
      if (foamEnterActs(e)) {
        e.preventDefault();
        el.querySelector(".theone-foam-row:not([disabled])")?.click();
      }
    });
    const rows = document.createElement("div");
    rows.className = "theone-foam-rows";
    rows.setAttribute("role", "list");
    const empty = span("theone-foam-empty", text("noMatch"));
    empty.hidden = true;
    el.append(input, rows, empty, ...pick ? [] : [document.createElement("hr"), popButton(text("menuWorkspace"), actions.openWorkspace)]);
    renderAll();
    if (pop?.el !== el) return;
    document.body.appendChild(el);
    placePop(el, at ?? (entry.hidden ? host : entry).getBoundingClientRect(), 440);
    input.focus();
  }
  function renderAll() {
    if (!pop || pop.kind !== "all") return;
    const known = new Map(model.topics.map((t2) => [t2.id, t2]));
    if (pop.pick && (!byId(pop.pick) || merging().has(pop.pick))) {
      closePop(false, true);
      return;
    }
    for (const t2 of foamOrder(model.topics)) if (!pop.order.includes(t2.id) && t2.id !== pop.pick) pop.order.push(t2.id);
    pop.order = pop.order.filter((id) => known.has(id));
    const shown = foamFilter(pop.order.map((id) => known.get(id)), pop.query);
    const held = pop.pick ? merging() : /* @__PURE__ */ new Set();
    const sig = pop.query + "\n" + shown.map((t2) => [t2.id, t2.title, t2.current, foamStatusText(t2, text), held.has(t2.id)].join("	")).join("\n");
    if (sig === pop.sig) return;
    pop.sig = sig;
    const el = pop.el, rows = el.querySelector(".theone-foam-rows"), empty = el.querySelector(".theone-foam-empty");
    const focused = document.activeElement?.closest?.(".theone-foam-row")?.getAttribute("data-id");
    rows.textContent = "";
    for (const t2 of shown) {
      const item = document.createElement("div"), b = document.createElement("button"), blocked = held.has(t2.id);
      const status = blocked ? text("pickMerging") : foamStatusText(t2, text);
      item.setAttribute("role", "listitem");
      b.type = "button";
      b.className = "theone-foam-row";
      b.setAttribute("data-id", t2.id);
      if (!pop.pick) b.setAttribute("aria-haspopup", "dialog");
      if (blocked) b.disabled = true;
      if (t2.current) b.setAttribute("aria-current", "true");
      b.appendChild(span("theone-foam-name", t2.title));
      if (status) b.appendChild(span("theone-foam-status" + (t2.phase === "waiting" && !blocked ? " need" : ""), status));
      const pick = pop.pick;
      b.onclick = () => {
        const c = byId(t2.id);
        if (!c) return;
        if (!pick) {
          openDetail(c, null);
          return;
        }
        const from = byId(pick);
        closePop(true);
        if (!from || from === c) return;
        const busyNow = merging();
        if (busyNow.has(from.id) || busyNow.has(c.id)) {
          tipAt(c, text("mergeConflict"));
          return;
        }
        mergeInto(from, c);
      };
      item.appendChild(b);
      rows.appendChild(item);
      if (t2.id === focused) b.focus();
    }
    empty.hidden = shown.length > 0;
  }
  function cancelDrag() {
    if (!drag) return;
    const { cell: cell2, pointer } = drag;
    cell2.g.classList.remove("drag");
    drag = null;
    hideTip();
    setTarget(null);
    try {
      if (cell2.g.hasPointerCapture(pointer)) cell2.g.releasePointerCapture(pointer);
    } catch {
    }
  }
  const blur = (e) => {
    if (e instanceof PointerEvent && drag && e.pointerId !== drag.pointer) return;
    cancelDrag();
  };
  const hiddenPage = () => {
    if (document.visibilityState !== "visible") cancelDrag();
  };
  const scrolled = () => {
    if (drag?.started) cancelDrag();
  };
  function undoMerge(sourceId, near) {
    hideUndo();
    void actions.unmerge(sourceId).then((ok) => {
      if (ok) gone.delete(sourceId);
      else if (cells.includes(near)) tipAt(near, text("actionFailed"));
    });
  }
  function offerUndo(sourceId, near) {
    clearTimeout(undoTimer);
    undo.textContent = text("undo");
    const r = near.m.getBoundingClientRect();
    undo.style.left = r.left + r.width / 2 + "px";
    undo.style.top = r.bottom + 6 + "px";
    undo.onclick = () => undoMerge(sourceId, near);
    undo.classList.add("on");
    undoTimer = window.setTimeout(hideUndo, 6e3);
  }
  function hideUndo() {
    clearTimeout(undoTimer);
    undo.classList.remove("on");
    undo.onclick = null;
  }
  function tipAt(c, s) {
    placeTip(c.m.getBoundingClientRect(), s);
    window.setTimeout(hideTip, 1800);
  }
  const dups = /* @__PURE__ */ new Map();
  const answering = /* @__PURE__ */ new Set();
  let dupPanel = null, keyboard = false;
  const dupsOf = (c) => [...dups.values()].filter((d) => (d.a === c || d.b === c) && !answering.has(d.s.id));
  const shownCell = (d) => [d.a, d.b].find((c) => !c.hidden && c.mode === "live") ?? d.a;
  function syncDups() {
    const seen = /* @__PURE__ */ new Set();
    for (const s of model.suggestions ?? []) {
      const a = byId(s.a), b = byId(s.b);
      if (!a || !b || a === b) continue;
      seen.add(s.id);
      let d = dups.get(s.id);
      if (!d) {
        const thread = document.createElementNS(NS, "path");
        thread.setAttribute("class", "theone-dup-thread");
        threads.appendChild(thread);
        const pore = document.createElementNS(NS, "g");
        pore.setAttribute("class", "theone-dup");
        pore.innerHTML = '<circle data-part="hit" r="8"/><circle data-part="ring" r="3.2"/>';
        pores.appendChild(pore);
        const id = s.id;
        pore.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
        });
        pore.addEventListener("click", () => {
          if (dupPanel?.id === id) closeDup();
          else openDup(id);
        });
        pore.addEventListener("pointerenter", () => {
          const it = dups.get(id);
          if (it) it.hover = true;
          if (drag) return;
          placeTip(pore.getBoundingClientRect(), text("dupTitle"));
        });
        pore.addEventListener("pointerleave", () => {
          const it = dups.get(id);
          if (it) it.hover = false;
          if (!tipOwner) tip2.classList.remove("on");
        });
        d = { s, a, b, thread, pore, hit: pore.firstChild, alpha: 0, px: null, py: 0, room: false, spot: -1, hover: false, path: "", stalk: "" };
        dups.set(id, d);
      }
      d.s = s;
      d.a = a;
      d.b = b;
    }
    for (const [id, d] of dups) if (!seen.has(id)) {
      d.thread.remove();
      d.pore.remove();
      dups.delete(id);
    }
    for (const id of answering) if (!seen.has(id)) answering.delete(id);
    if (dupPanel && !dups.has(dupPanel.id)) closeDup();
  }
  function dupBetween(c, into) {
    for (const d of dupsOf(c)) {
      if (d.a !== into && d.b !== into) continue;
      const direction = d.s.directions.find((x) => x.sourceId === c.id && x.targetId === into.id);
      if (direction) return { id: d.s.id, direction };
    }
    return void 0;
  }
  function drawDups(dt, box) {
    let outlines = null;
    for (const d of dups.values()) {
      const { a, b } = d;
      const show = !answering.has(d.s.id) && sz > 0.7 && [a, b].every((c) => cells.includes(c) && c.mode === "live" && !c.hidden && c.scale > 0.5) && !(drag?.started && (drag.cell === a || drag.cell === b));
      d.alpha = reduced() ? show ? 1 : 0 : ease(d.alpha, show ? 1 : 0, show ? 1.4 : 6, dt);
      d.px = null;
      if (d.alpha < 0.02) {
        d.thread.setAttribute("d", "");
        d.pore.style.display = "none";
        d.spot = -1;
        continue;
      }
      outlines ??= cells.filter((c) => c.mode === "live" && !c.hidden && c.scale > 0.02).map((c) => ({ c, x: c.cx, y: c.cy, reach: Math.max(c.vr, c.R * c.scale) }));
      const ra = a.R * a.scale, rb = b.R * b.scale, dx = b.cx - a.cx, dy = b.cy - a.cy, dist = Math.hypot(dx, dy) || 0.01, ux = dx / dist, uy = dy / dist;
      const gap = dist - ra - rb;
      const open = dupPanel?.id === d.s.id;
      let path2 = "", spots, from = null;
      const was = d.spot >= 0 ? Math.floor(d.spot / 10) : 0, edge = Math.min(ra, rb) * 1.4;
      const close = was && (open || d.hover) ? was === 1 : gap < edge + (was === 1 ? 4 : was === 2 ? -4 : 0);
      if (close) {
        path2 = bridge(pos(a), ra, pos(b), rb, 1e6, 0.42)?.edge ?? "";
        const n = foamNotches({ x: a.cx, y: a.cy, reach: Math.max(a.vr, ra) }, { x: b.cx, y: b.cy, reach: Math.max(b.vr, rb) });
        spots = n.sides;
        from = n.contact;
      } else {
        const sx = a.cx + ux * (ra + 2), sy = a.cy + uy * (ra + 2), ex = b.cx - ux * (rb + 2), ey = b.cy - uy * (rb + 2);
        const mx = (sx + ex) / 2 - uy * gap * 0.12, my = (sy + ey) / 2 + ux * gap * 0.12;
        path2 = `M${fx(sx)} ${fx(sy)}Q${fx(mx)} ${fx(my)} ${fx(ex)} ${fx(ey)}`;
        spots = [0.5, 0.38, 0.62, 0.26, 0.74].map((k) => ({ x: (1 - k) ** 2 * sx + 2 * k * (1 - k) * mx + k * k * ex, y: (1 - k) ** 2 * sy + 2 * k * (1 - k) * my + k * k * ey }));
      }
      const kind = close ? 1 : 2;
      const pick = foamPoreSpot(spots, was === kind ? d.spot % 10 : -1, outlines, box, open || d.hover, d.room);
      d.spot = kind * 10 + pick;
      const px = spots[pick].x, py = spots[pick].y;
      d.path = path2;
      d.stalk = from ? `M${fx(from.x)} ${fx(from.y)}L${fx(px)} ${fx(py)}` : "";
      const o = d.alpha * (open ? 1 : 0.8 + 0.2 * Math.sin(t * 1.2 + a.phase));
      d.thread.setAttribute("d", path2 + (d.room ? d.stalk : ""));
      d.thread.style.opacity = fx(o * 0.85);
      d.thread.classList.toggle("open", open);
      d.pore.setAttribute("transform", `translate(${fx(px)} ${fx(py)}) scale(${fx(Math.max(0.7, sz))})`);
      d.pore.style.opacity = fx(o);
      d.pore.classList.toggle("open", open);
      d.px = px;
      d.py = py;
      d.hit.style.pointerEvents = drag || !show ? "none" : "";
    }
  }
  function placePores(list2, radii) {
    const scale = Math.max(0.7, sz);
    list2.forEach((d, i) => {
      d.room = radii[i] > 0;
      d.pore.style.display = d.room ? "" : "none";
      d.thread.setAttribute("d", d.path + (d.room ? d.stalk : ""));
      d.hit.setAttribute("r", fx(radii[i] / scale));
    });
    for (const d of dups.values()) if (d.px === null) d.room = false;
  }
  function openDup(id, from) {
    const d = dups.get(id);
    if (!d) return;
    const back = document.activeElement;
    closeMenu();
    closeDup(false);
    hideTip();
    const el = document.createElement("div");
    el.className = "theone-foam-menu theone-foam-dup";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", text("dupTitle"));
    const head = document.createElement("div");
    head.className = "theone-foam-dup-head";
    const title = document.createElement("div");
    title.className = "theone-foam-dup-title";
    title.textContent = text("dupTitle");
    head.appendChild(title);
    for (const c of [d.a, d.b]) {
      const name = document.createElement("div");
      name.className = "theone-foam-dup-name";
      name.textContent = c.title;
      head.appendChild(name);
    }
    el.appendChild(head);
    const row = (label, run) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.onclick = run;
      el.appendChild(button);
    };
    el.appendChild(document.createElement("hr"));
    for (const direction of d.s.directions) {
      const into = direction.targetId === d.a.id ? d.a : d.b;
      row(text("dupInto", { name: into.title }), () => acceptDup(id, direction));
    }
    el.appendChild(document.createElement("hr"));
    row(text("dupNo"), () => declineDup(id));
    row(text("dupLater"), () => laterDup(id));
    el.addEventListener("keydown", (e) => {
      const buttons = [...el.querySelectorAll("button")], at = buttons.indexOf(document.activeElement);
      const by = e.key === "ArrowDown" || e.key === "Tab" && !e.shiftKey ? 1 : e.key === "ArrowUp" || e.key === "Tab" && e.shiftKey ? -1 : 0;
      const jump = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : -1;
      if (!by && jump < 0) return;
      e.preventDefault();
      buttons[jump >= 0 ? jump : (at + by + buttons.length) % buttons.length]?.focus();
    });
    document.body.appendChild(el);
    dupPanel = { el, id, back, from };
    const boxes = [d.a, d.b].filter((c) => !c.hidden && c.scale > 0.3).map((c) => c.m.getBoundingClientRect());
    const hr = host.getBoundingClientRect(), p = el.getBoundingClientRect();
    const left = boxes.length ? Math.min(...boxes.map((r) => r.left)) : hr.left, right = boxes.length ? Math.max(...boxes.map((r) => r.right)) : hr.right;
    const top = boxes.length ? Math.min(...boxes.map((r) => r.top)) : hr.top, bottom = boxes.length ? Math.max(...boxes.map((r) => r.bottom)) : hr.top;
    let y = bottom + 8;
    if (y + p.height > innerHeight - 8) y = Math.max(8, top - p.height - 8);
    el.style.left = clamp((left + right) / 2 - p.width / 2, 8, Math.max(8, innerWidth - p.width - 8)) + "px";
    el.style.top = y + "px";
    el.querySelector("button")?.focus();
  }
  function closeDup(restore = true) {
    if (!dupPanel) return;
    const { el, back, from, id } = dupPanel;
    dupPanel = null;
    el.remove();
    if (!restore) return;
    if (back instanceof HTMLElement && back.isConnected && back !== document.body && !back.closest(".theone-foam-menu")) {
      back.focus();
      return;
    }
    const d = dups.get(id), c = from ?? (d && shownCell(d));
    if (keyboard && c) keys.get(c.id)?.focus();
  }
  function acceptDup(id, direction) {
    const d = dups.get(id);
    if (!d) return;
    closeDup();
    const c = byId(direction.sourceId), into = byId(direction.targetId), near = (into && !into.hidden ? into : void 0) ?? shownCell(d);
    answering.add(id);
    if (c && into && !c.hidden && !into.hidden) bonds = [...bonds.filter((b) => b[0] !== c && b[1] !== c), [c, into]];
    void actions.answerSuggestion(id, "accept", direction).then((result) => {
      if (result === "merged" && c && into) {
        gone.set(c.id, now() + 8e3);
        apply2({ kind: "merged", id: c.id, into: into.id });
        offerUndo(c.id, into);
      } else if (result === "failed") {
        answering.delete(id);
        if (c) bonds = bonds.filter((b) => b[0] !== c);
        tipAt(near, text("mergeFailed"));
      }
    });
  }
  function declineDup(id) {
    const d = dups.get(id);
    if (!d) return;
    closeDup();
    answering.add(id);
    void actions.answerSuggestion(id, "decline").then((result) => {
      if (result === "failed") {
        answering.delete(id);
        tipAt(shownCell(d), text("actionFailed"));
      }
    });
  }
  function laterDup(id) {
    closeDup();
    void actions.answerSuggestion(id, "later");
  }
  const dupPointer = (e) => {
    keyboard = false;
    if (dupPanel && !dupPanel.el.contains(e.target) && !dups.get(dupPanel.id)?.pore.contains(e.target)) closeDup(false);
  };
  const dupKey = (e) => {
    keyboard = true;
    if (e.key === "Escape" && dupPanel) {
      e.preventDefault();
      e.stopPropagation();
      closeDup();
    }
  };
  document.addEventListener("pointerdown", dupPointer, true);
  document.addEventListener("keydown", dupKey, true);
  function dropTarget(e, c) {
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (c.g.contains(el)) continue;
      const mark = options.mark();
      const card2 = mark?.closest("button");
      if (card2?.contains(el)) return { kind: "main" };
      const g = el.closest(".theone-cell"), o = g && (cellAt(e.clientX, e.clientY, c, true) ?? cells.find((x) => x.g === g && x.mode === "live" && x.kind === "topic"));
      if (o && o !== c) {
        if (rail) continue;
        return { kind: "cell", cell: o };
      }
      const row = el.closest('[data-row-key^="session:"]');
      if (row) return { kind: "session", el: row, id: row.getAttribute("data-row-key").slice(8) };
    }
    return null;
  }
  function setTarget(next) {
    const was = target;
    if (was?.kind === next?.kind && was?.cell === next?.cell && was?.el === next?.el) return;
    if (was?.kind === "cell") was.cell.g.classList.remove("fuse");
    if (was?.kind === "session") was.el.removeAttribute("data-theone-drop");
    if (was?.kind === "main") options.mark()?.closest("button")?.removeAttribute("data-theone-drop");
    if (next?.kind === "cell") next.cell.g.classList.add("fuse");
    if (next?.kind === "session") next.el.setAttribute("data-theone-drop", "true");
    if (next?.kind === "main") options.mark()?.closest("button")?.setAttribute("data-theone-drop", "true");
    target = next;
  }
  function dropText(c, hit) {
    if (hit.kind === "main") return c.cur ? "" : text("dropMain", { name: c.title });
    if (hit.kind === "cell") return text(busy(c) || busy(hit.cell) ? "dropMergeLater" : "dropMerge", { name: hit.cell.title });
    return text("dropSession", { name: c.title });
  }
  const REST = 500;
  function aim(e, c) {
    const hit = dropTarget(e, c);
    if (!drag) return hit;
    if (hit?.kind !== "cell") {
      drag.rest = void 0;
      return hit;
    }
    if (drag.rest?.cell !== hit.cell) drag.rest = { cell: hit.cell, since: now() };
    return now() - drag.rest.since >= REST ? hit : null;
  }
  function showAim(c) {
    if (!drag) return;
    const hit = aim({ clientX: drag.last.x, clientY: drag.last.y }, c);
    setTarget(hit);
    const resting = !hit && drag.rest ? text("mergeHold", { name: drag.rest.cell.title }) : "";
    placeTip(pointerBox(drag.last.x, drag.last.y), hit ? dropText(c, hit) : resting);
  }
  const move = (e) => {
    const p = local(e), r = host.getBoundingClientRect();
    ptr = e.clientX > r.left - 24 && e.clientX < r.right + 24 && e.clientY > r.top - 10 && e.clientY < r.bottom + 24 ? p : null;
    read(ptr && e);
    if (!drag || e.pointerId !== drag.pointer) return;
    const c = drag.cell;
    drag.last = { x: e.clientX, y: e.clientY };
    drag.trail.push({ x: e.clientX, y: e.clientY, t: now() });
    if (drag.trail.length > 8) drag.trail.shift();
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.origin.x, e.clientY - drag.origin.y) < 5) return;
      drag.started = true;
      c.g.classList.add("drag");
    }
    c.tx = p.x - drag.dx;
    c.ty = p.y - drag.dy;
    showAim(c);
  };
  const merging = () => foamMerging(model.pendingMerges, bonds.map((b) => [b[0].id, b[1].id]));
  function mergeInto(c, into) {
    const dup = dupBetween(c, into);
    if (dup) {
      acceptDup(dup.id, dup.direction);
      return;
    }
    bonds = [...bonds.filter((b) => b[0] !== c && b[1] !== c), [c, into]];
    void actions.merge(c.id, into.id).then((result) => {
      if (result === "merged") {
        gone.set(c.id, now() + 8e3);
        apply2({ kind: "merged", id: c.id, into: into.id });
        offerUndo(c.id, into);
      } else if (result === "failed") {
        bonds = bonds.filter((b) => b[0] !== c);
        tipAt(into, text("mergeFailed"));
      }
    });
  }
  function rerouteTo(c, messageId) {
    if (c.offer?.messageId !== messageId) {
      tipAt(c, text("rerouteFailed"));
      return;
    }
    if (c.reroute?.messageId === messageId) return;
    const req = ++rerouteSeq;
    c.reroute = { messageId, req };
    c.g.classList.add("pending");
    void actions.reroute(messageId, c.id).then((status) => {
      const latest = c.reroute?.req === req;
      if (latest) {
        c.reroute = void 0;
        c.g.classList.remove("pending");
      }
      if (status >= 200 && status < 300) {
        for (const o of cells) if (o.offer?.messageId === messageId) clearOffer(o);
        light(c);
        return;
      }
      if (!latest || c.offer?.messageId !== messageId) return;
      c.offer.until = Math.max(c.offer.until, now() + 3e4);
      tipAt(c, text(status === 409 ? "rerouteBusy" : "rerouteFailed"));
    });
  }
  const up = (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const c = drag.cell, trail = drag.trail, started = drag.started, resting = !!drag.rest;
    const click = !started && Math.hypot(e.clientX - drag.origin.x, e.clientY - drag.origin.y) < 5;
    drag.last = { x: e.clientX, y: e.clientY };
    trail.push({ x: e.clientX, y: e.clientY, t: now() });
    const hit = started ? aim(e, c) : null;
    const over = started ? dropTarget(e, c) : null;
    c.g.classList.remove("drag");
    drag = null;
    hideTip();
    setTarget(null);
    if (!started) {
      if (click) openDetail(c, activeOrNull());
      return;
    }
    if (hit?.kind === "main") {
      if (!c.cur) actions.mount(c.id);
      return;
    }
    if (hit?.kind === "cell") {
      mergeInto(c, hit.cell);
      return;
    }
    if (hit?.kind === "session") {
      const icon = hit.el.querySelector("svg, img, i") ?? hit.el;
      const box = () => {
        const a = icon.getBoundingClientRect(), b = host.getBoundingClientRect();
        return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top };
      };
      void actions.attach(c.id, hit.id).then((ok) => {
        if (ok) vesicle(box, () => pos(c), () => light(c));
        else tipAt(c, text("actionFailed"));
      });
      return;
    }
    if (rail) return;
    if (resting || over?.kind === "cell") return;
    const lastS = trail[trail.length - 1], recent = trail.filter((s) => lastS.t - s.t <= 100);
    const firstS = recent[0];
    if (!firstS || recent.length < 2) return;
    const dt = Math.max(16, lastS.t - firstS.t) / 1e3, vx = (lastS.x - firstS.x) / dt, vy = (lastS.y - firstS.y) / dt;
    const sr = options.side()?.getBoundingClientRect();
    const out = !!sr && (e.clientX > sr.right + 6 || e.clientX < sr.left - 6);
    const speed = Math.hypot(vx, vy);
    if (speed <= 1100 && !(out && speed > 500)) return;
    if (busy(c) || c.cur) {
      c.vx = -vx * 0.15;
      c.vy = -vy * 0.15;
      c.kick = 1;
      placeTip(pointerBox(e.clientX, e.clientY), text(c.cur ? "currentFling" : "busyFling"));
      window.setTimeout(hideTip, 1300);
      return;
    }
    const k = Math.min(1, 2600 / speed);
    c.mode = "fling";
    c.age = 0;
    c.vx = vx * k;
    c.vy = vy * k;
    c.g.style.pointerEvents = "none";
    c.flung = true;
    bonds = bonds.filter((b) => b[0] !== c && b[1] !== c);
    void actions.putAside(c.id).then((ok) => {
      const waiting = c.flung;
      c.flung = false;
      if (ok || !waiting || !cells.includes(c) || c.mode === "leave" || !model.topics.some((t2) => t2.id === c.id)) return;
      c.mode = "bud";
      c.age = 0;
      c.x = L.x;
      c.y = L.y;
      c.vx = 0;
      c.vy = 0;
      c.scale = 0.12;
      c.alpha = 1;
      c.hidden = false;
      c.away = false;
      c.aside = false;
      c.g.style.pointerEvents = "";
      pulse = Math.max(pulse, 0.6);
      c.onBorn = () => tipAt(c, text("actionFailed"));
    });
  };
  window.addEventListener("pointermove", move);
  const away = () => {
    ptr = null;
    read(null);
  };
  document.documentElement.addEventListener("pointerleave", away);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", blur);
  window.addEventListener("lostpointercapture", blur);
  window.addEventListener("scroll", scrolled, true);
  document.addEventListener("visibilitychange", hiddenPage);
  window.addEventListener("blur", blur);
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", keydown, true);
  const motionChanged = () => {
    if (motion.matches) for (const v of ves) v.t = Math.max(v.t, 1);
  };
  motion.addEventListener("change", motionChanged);
  function step(dt) {
    const T = now();
    options.place?.();
    if (drag?.started && drag.rest && target?.kind !== "cell") showAim(drag.cell);
    const still = reduced();
    sz = still ? rail ? MINI : 1 : ease(sz, rail ? MINI : 1, 4, dt);
    const words = clamp((sz - 0.72) / 0.28);
    const all = topics().filter((c) => c.mode !== "fling");
    const prio = (c) => (c.cur || c.state !== "idle" || c.ask || c.mode === "bud" ? 10 : 0) + c.w;
    const order = all.filter((c) => !c.aside || busy(c) || c.rebud).sort((a, b) => prio(b) - prio(a));
    const keep = new Set(order.length > MAX_VISIBLE ? order.slice(0, MAX_VISIBLE - 1) : order);
    folded = all.filter((c) => !keep.has(c)).length;
    for (const c of all) {
      const isFolded = !keep.has(c), hide = c.mode === "live" && (isFolded || rail && !c.cur && c.state === "idle");
      if (c.hidden && !hide && c.mode === "live" && c.away && c.rebud) {
        c.mode = "bud";
        c.age = 0;
        c.x = L.x;
        c.y = L.y;
        c.scale = 0.12;
        pulse = Math.max(pulse, 0.7);
      }
      if (c.mode === "live") {
        c.hidden = hide;
        c.away = hide && isFolded;
      }
      if (!hide) c.rebud = false;
    }
    more.hidden = !folded || rail;
    const moreName = "+" + folded;
    if (more.title !== moreName) {
      more.title = moreName;
      more.kick = 0.8;
    }
    for (const b of [...bonds]) if (b.some((c) => c.mode !== "live")) bonds.splice(bonds.indexOf(b), 1);
    for (const c of all) if (c.offer) {
      if (T > c.offer.until) clearOffer(c);
      else if (T > c.offer.until - 56e3 && !c.g.classList.contains("offer")) {
        c.g.classList.add("offer");
        if (!c.ask) c.g.classList.remove("ask");
      }
    }
    const live = cells.filter((c) => c.mode === "live" && !c.hidden);
    let top = Infinity, bottom = -Infinity, x0 = Infinity, x1 = -Infinity;
    for (const c of live) if (drag?.cell !== c) {
      top = Math.min(top, c.y - c.R);
      bottom = Math.max(bottom, c.y + c.R);
      x0 = Math.min(x0, c.x - c.R);
      x1 = Math.max(x1, c.x + c.R);
    }
    const strip = entry.hidden ? 0 : STRIP;
    const want = (bottom > top ? Math.min(320, bottom - top + 14 * sz + 4) : 4) + strip;
    if (heightTarget < 0) {
      height = heightTarget = want;
      host.style.height = fx(height) + "px";
      options.onHeight(height);
    }
    if (want > heightTarget + 2 || want < heightTarget - 6) heightTarget = want;
    const hk = 70, hc = 2 * 0.72 * Math.sqrt(hk);
    heightV += (hk * (heightTarget - height) - hc * heightV) * dt;
    if (reduced() || Math.abs(heightTarget - height) < 0.05 && Math.abs(heightV) < 0.05) heightV = 0;
    const nextHeight = reduced() ? heightTarget : heightV ? height + heightV * dt : heightTarget;
    if (Math.abs(nextHeight - height) > 0.01) {
      height = nextHeight;
      host.style.height = fx(height) + "px";
      options.onHeight(height);
    }
    const fr = host.getBoundingClientRect(), mark = options.mark(), mr = mark?.getBoundingClientRect();
    const w = fr.width, h3 = Math.max(height - strip, 8), cx = w / 2, cy = Math.max(14, h3 / 2);
    if (mr) L = { x: mr.left + mr.width / 2 - fr.left, y: mr.top + mr.height / 2 - fr.top };
    const markR = MARK_R + pulse * pulse * 0.8;
    const forces = (dt2) => {
      let top2 = Infinity, bottom2 = -Infinity, x02 = Infinity, x12 = -Infinity;
      for (const c of live) if (drag?.cell !== c) {
        top2 = Math.min(top2, c.y - c.R);
        bottom2 = Math.max(bottom2, c.y + c.R);
        x02 = Math.min(x02, c.x - c.R);
        x12 = Math.max(x12, c.x + c.R);
      }
      const shiftX = x12 > x02 ? (cx - (x02 + x12) / 2) * 3 : 0, shiftY = bottom2 > top2 ? (cy - (top2 + bottom2) / 2) * 2 : 0;
      for (const c of cells) {
        let fx2 = 0, fy2 = 0, damp = 0.06;
        c.age += dt2;
        if (c.mode === "bud") {
          const dx = cx - L.x, dy = cy - L.y, d = Math.hypot(dx, dy) || 1;
          const reach = markR + sizeOf(c) * sz * c.scale * 0.95 + c.age * 9 * sz;
          fx2 = (L.x + dx / d * reach - c.x) * 90;
          fy2 = (L.y + dy / d * reach - c.y) * 90;
          damp = 2e-3;
          if (c.age > 0.8) {
            c.mode = "live";
            c.hidden = false;
            c.away = false;
            c.vx += dx / d * 120;
            c.vy += dy / d * 120;
            c.onBorn?.();
            c.onBorn = void 0;
          }
        } else if (c.mode === "leave") {
          if (c.into && cells.includes(c.into)) {
            fx2 = (c.into.cx - c.x) * 40;
            fy2 = (c.into.cy - c.y) * 40;
            damp = 3e-3;
          }
        } else if (c.mode === "fling") {
          damp = 0.35;
        } else if (c.hidden) {
          fx2 = (cx - c.x) * 4;
          fy2 = (cy - c.y) * 4;
        } else {
          const act = c.cur || c.state !== "idle" ? 1 : c.w;
          const ox = cx - c.x, oy = (cy - c.y) * 1.8, od = Math.hypot(ox, oy) || 1, pull = Math.min(od, 30 * sz) * 1.6;
          fx2 += ox / od * pull + shiftX;
          fy2 += oy / od * pull + shiftY - (28 * (act - 0.45) + (c.cur ? 45 : 0)) * sz;
          const wob = (c.state === "running" ? 14 : c.state === "idle" ? 3 + 4 * c.w : 5) * sz;
          fx2 += wob * Math.sin(t * 0.31 + c.phase) + wob * 0.5 * Math.sin(t * 0.83 + c.phase * 2);
          fy2 += wob * Math.cos(t * 0.27 + c.phase * 1.4);
          for (const o of live) {
            if (o === c) continue;
            const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 0.01, rest = (c.R + o.R) * 0.93, lw = linkW(c, o);
            const f = d < rest ? -(rest - d) * 40 : d < rest * 1.5 ? (d - rest) * Math.max(4, 11 + 12 * lw) : lw > 0 && d < rest * 3.2 ? (d - rest) * 6 * lw : 0;
            fx2 += dx / d * f;
            fy2 += dy / d * f;
          }
          if (ptr && !drag && !still) {
            const dx = ptr.x - c.x, dy = ptr.y - c.y, d = Math.hypot(dx, dy) || 1, reach = 80 * sz;
            if (d < reach) {
              const f = (c.state === "running" ? 16 : 6) * (1 - d / reach);
              fx2 += dx / d * f;
              fy2 += dy / d * f;
            }
          }
          if (drag?.cell !== c) {
            const pad = c.R * 0.8;
            if (c.x < pad) fx2 += (pad - c.x) * 30;
            if (c.x > w - pad) fx2 -= (c.x - (w - pad)) * 30;
            const top3 = c.R * c.scale + TOP_GAP + 1;
            if (c.y < top3) fy2 += (top3 - c.y) * 30;
            if (c.y > h3 - pad * 0.7) fy2 -= (c.y - (h3 - pad * 0.7)) * 30;
          }
        }
        if (drag?.cell === c) {
          fx2 += (c.tx - c.x) * 70;
          fy2 += (c.ty - c.y) * 70;
        } else if (drag?.started && c.mode === "live" && !c.hidden) {
          c.vx = c.vy = 0;
          continue;
        }
        c.vx = (c.vx + fx2 * dt2) * Math.pow(damp, dt2);
        c.vy = (c.vy + fy2 * dt2) * Math.pow(damp, dt2);
        c.x += c.vx * dt2;
        c.y += c.vy * dt2;
      }
      for (const [c, o] of bonds) {
        const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1, f = (d - (c.R + o.R) * 0.9) * 10 * dt2;
        c.vx += dx / d * f;
        c.vy += dy / d * f;
        o.vx -= dx / d * f;
        o.vy -= dy / d * f;
      }
    };
    for (let i = still ? 24 : 1; i > 0; i--) forces(dt);
    for (const c of [...cells]) {
      if (c.mode === "leave") {
        const o = c.into, alive = !!o && cells.includes(o);
        if (still) c.alpha = 0;
        else if (alive) {
          const d2 = Math.hypot(c.x - o.cx, c.y - o.cy);
          c.scale = ease(c.scale, clamp((d2 - o.R * 0.3) / 50, 0.08, 1), 6, dt);
          if (d2 < o.R * 0.45 || c.age > 3) c.alpha = ease(c.alpha, 0, 14, dt);
        } else {
          c.scale = ease(c.scale, 0, 5, dt);
          c.alpha = ease(c.alpha, 0, 4, dt);
        }
        if (c.alpha < 0.04 || c.scale < 0.03) {
          c.g.remove();
          c.neck.remove();
          c.gr.remove();
          cells.splice(cells.indexOf(c), 1);
          if (alive) {
            o.kick = 1;
            o.flash = 0.7;
          }
          continue;
        }
      } else if (c.mode === "fling") {
        const sr = options.side()?.getBoundingClientRect(), gx0 = fr.left + c.x, gy0 = fr.top + c.y;
        const outBy = sr ? Math.max(gx0 - sr.right, sr.left - gx0, gy0 - sr.bottom, sr.top - gy0, 0) : 0;
        c.alpha = clamp(1 - outBy / 90);
        if (c.alpha < 0.03 || c.age > 1.4) {
          c.mode = "live";
          c.aside = true;
          c.hidden = true;
          c.away = true;
          c.alpha = 1;
          c.scale = 0;
          c.vx = c.vy = 0;
          c.x = cx;
          c.y = cy;
          c.g.style.pointerEvents = "";
          more.kick = 1;
          continue;
        }
      } else if (c.mode === "bud") c.scale = still ? 1 : ease(c.scale, 0.2 + c.age * 0.45, 5, dt);
      else c.scale = still ? c.hidden ? 0 : 1 : ease(c.scale, c.hidden ? 0 : 1, c.hidden ? 5 : 2.5, dt);
      c.g.style.display = c.scale < 0.02 ? "none" : "";
      c.g.style.pointerEvents = c.mode === "live" && !c.hidden ? "" : "none";
      if (c.scale < 0.02) {
        c.nf.setAttribute("d", "");
        c.ne.setAttribute("d", "");
        continue;
      }
      c.heat = ease(c.heat, c.state === "running" ? 1 : 0, 1.3, dt);
      c.solid = ease(c.solid, c.state === "queued" ? 0 : 1, 2.2, dt);
      c.kick = Math.max(0, c.kick - dt / 0.9);
      c.flash = Math.max(0, c.flash - dt / 1.4);
      if (c.ask) c.flash = Math.max(c.flash, 0.25 + 0.15 * Math.sin(t * 3));
      const running = c.state === "running", tt = running ? t : 0;
      let near = 0;
      if (c.mode === "live" && c.kind === "topic" && sz > 0.7) {
        if (drag) near = drag.cell === c || drag.rest?.cell === c || target?.kind === "cell" && target.cell === c ? 1 : 0;
        else if (ptr) {
          const d2 = Math.hypot(ptr.x - c.cx, ptr.y - c.cy) - c.R * 0.4;
          near = clamp(1 - d2 / 52);
          near = near * near * (3 - 2 * near);
        }
      }
      c.reveal = ease(c.reveal, near, near > c.reveal ? 9 : 4, dt);
      const r0 = sizeOf(c) * sz * (1 + (still ? 0 : (named(c) ? 0.04 : 0.2) * c.reveal));
      c.svx = ease(c.svx, c.vx, 8, dt);
      c.svy = ease(c.svy, c.vy, 8, dt);
      const speed = Math.hypot(c.svx, c.svy), st = still ? 0 : Math.min(c.mode === "fling" ? 0.2 : 0.12, speed / 1100), ux0 = c.svx / (speed || 1), uy0 = c.svy / (speed || 1);
      const sigh = still ? 1 : 1 + 0.1 * Math.sin(Math.PI * (1 - c.kick)) * (c.kick > 0 ? 1 : 0);
      let pts = [];
      for (let i = 0; i < N; i++) {
        const th = i / N * Math.PI * 2, ux = Math.cos(th), uy = Math.sin(th), along = ux * ux0 + uy * uy0;
        let r = (c.R + (running ? (0.35 * Math.sin(2 * th + tt * 0.5 + c.phase) + 0.25 * Math.sin(3 * th - tt * 0.37 + c.phase)) * sz : 0)) * c.scale * sigh;
        r *= 1 + st * (2 * along * along - 1);
        if (c.mode === "live") for (const o of live) {
          if (o === c || drag?.started && o === drag.cell) continue;
          const ox = o.x - c.x, oy = o.y - c.y, D = Math.hypot(ox, oy);
          if (D < 0.01 || D > c.R + o.R + 4) continue;
          const dot = (ux * ox + uy * oy) / D;
          if (dot <= 0.05) continue;
          r = smin(r, (D / 2 + (c.R * c.R - o.R * o.R) / (2 * D) - GAP / 2) / dot, SOFT * sz);
        }
        r = Math.max(r, c.R * c.scale * 0.35);
        pts.push([c.x + r * ux, c.y + r * uy]);
      }
      const contour = foamContour(pts, c.mode === "fling" || drag?.started && drag.cell === c ? -Infinity : TOP_GAP + 1);
      if (contour.offsetY) {
        pts = contour.points;
        c.y += contour.offsetY;
        c.vy = Math.max(0, c.vy);
        c.svy = Math.max(0, c.svy);
      }
      if (c.mode === "live" && !c.hidden && drag?.cell !== c) {
        const area = polygonArea(pts) / Math.max(0.01, (c.scale * sigh) ** 2);
        c.R = Math.min(ease(c.R, r0 * Math.sqrt(Math.PI * r0 * r0 / Math.max(area, 1)), still ? 15 : 2, dt), r0 * 1.2);
      } else c.R = still ? r0 : ease(c.R, r0, 4, dt);
      let gx = 0, gy = 0;
      for (const p of pts) {
        gx += p[0];
        gy += p[1];
      }
      gx /= N;
      gy /= N;
      c.cx = gx;
      c.cy = gy;
      c.vin = Infinity;
      c.vr = 0;
      for (const p of pts) {
        const r = Math.hypot(p[0] - gx, p[1] - gy);
        c.vin = Math.min(c.vin, r);
        c.vr = Math.max(c.vr, r);
      }
      const d = contour.path;
      c.b.setAttribute("d", d);
      c.h.setAttribute("d", d);
      c.m.setAttribute("d", d);
      c.b.style.fillOpacity = fx(c.solid);
      c.h.style.opacity = fx(Math.min(1, c.heat + c.flash));
      c.stop.setAttribute("stop-opacity", fx(0.18 * (1 + 1.4 * c.flash)));
      if (c.solid < 0.985) c.m.setAttribute("stroke-dasharray", `2.5 ${fx(3.5 * (1 - c.solid))}`);
      else if (c.kind === "topic" && !c.ask) c.m.removeAttribute("stroke-dasharray");
      if (c.heat + c.flash > 0.01) {
        c.gr.setAttribute("cx", fx(50 + 16 * Math.sin(t * 0.23 + c.phase)) + "%");
        c.gr.setAttribute("cy", fx(46 + 13 * Math.sin(t * 0.19 + c.phase * 1.3)) + "%");
      }
      c.g.style.opacity = fx(c.alpha);
      const rr = (c.mode === "live" ? r0 : c.R) * c.scale;
      let lay = c.kind === "more" ? { lines: [c.title], font: 10, lh: 12 } : foamLabel(c.title, rr);
      if (!lay.lines.length && c.kind === "topic") lay = foamLabel(foamShortName(c.title, c.short), rr);
      const key = lay.lines.join("\n") + "|" + lay.font;
      if (key !== c.shownKey) {
        c.shownKey = key;
        c.lay = lay;
        c.label.textContent = "";
        for (const line2 of lay.lines) {
          const span2 = document.createElementNS(NS, "tspan");
          span2.setAttribute("x", "0");
          span2.textContent = line2;
          c.label.appendChild(span2);
        }
        c.label.setAttribute("font-size", String(lay.font));
      }
      c.want = ease(c.want, named(c) ? 1 : 0, 2.5, dt);
      const lit = drag ? c === drag.cell || c === drag.rest?.cell || target?.kind === "cell" && target.cell === c : ptr ? c === reading : void 0;
      const focusTo = lit === void 0 ? c.reveal < 0.01 ? 1 : c.focus : lit ? 1 : NEIGHBOUR_NAME;
      c.focus = ease(c.focus, focusTo, focusTo > c.focus ? 14 : 8, dt);
      const vis = words * clamp((c.scale - 0.6) / 0.4) * (lay.lines.length ? 1 : 0) * Math.max(c.want, c.reveal * c.focus);
      c.full = c.kind === "more" || vis > 0.5 && lay.lines.join("") === c.title;
      c.label.style.opacity = fx(vis);
      c.nx = ease(c.nx, running ? 1.4 * Math.sin(tt * 0.53 + c.phase) + 0.5 * Math.sin(tt * 1.1 + c.phase * 2) : 0, 3, dt);
      c.ny = ease(c.ny, running ? Math.sin(tt * 0.41 + c.phase * 1.7) : 0, 3, dt);
      const nr = c.kind === "more" ? 0 : c.state === "wait" ? 3.4 : c.state === "done" ? 3.2 : c.cur ? 2.9 : running ? 2.6 + 0.15 * Math.sin(tt * 0.6 + c.phase) : c.state === "queued" ? 2.4 : 1.8 + c.w * 0.8;
      const lines = c.lay.lines.length, block = c.kind === "more" ? 0 : lines ? 2 * nr + 4 + lines * c.lay.lh : 0, room = clamp(vis * 1.4);
      const top0 = gy - block / 2 * c.scale;
      c.n.setAttribute("cx", fx(gx + c.nx * sz));
      c.n.setAttribute("cy", fx(gy + ((lines ? top0 + nr * c.scale : gy) - gy) * room + c.ny * sz));
      c.n.setAttribute("r", fx(nr * c.scale * Math.max(0.62, sz)));
      const ty = c.kind === "more" ? gy : top0 + (2 * nr + 4 + c.lay.lh / 2) * c.scale;
      c.label.setAttribute("transform", `translate(${fx(gx)} ${fx(ty)}) scale(${fx(Math.max(0.01, c.scale))})`);
      Array.from(c.label.children).forEach((s, i) => s.setAttribute("y", fx(i * c.lay.lh)));
      let neck = null, other;
      if (c.mode === "bud") neck = bridge(L, markR, { x: gx, y: gy }, rr);
      else if (c.mode !== "fling") {
        other = c.mode === "leave" ? c.into : bonds.find((b) => b[0] === c)?.[1] ?? (drag?.cell === c && target?.kind === "cell" ? target.cell : void 0);
        if (other && cells.includes(other)) neck = bridge(pos(other), other.R * other.scale, { x: gx, y: gy }, rr, c.mode === "leave" ? rr * 1.6 : rr + 6 * sz);
      }
      c.nf.setAttribute("d", neck ? neck.fill : "");
      c.ne.setAttribute("d", neck ? neck.edge : "");
      if (neck) c.nf.style.fill = other?.state === "done" ? "var(--foam-done)" : other && other.state === "idle" && !other.cur ? "var(--foam-bg)" : "var(--foam-tint)";
      c.neck.style.opacity = fx(c.alpha);
    }
    drawDups(dt, { w, h: h3, top: TOP_GAP });
    const pressable = cells.filter((c) => c.mode === "live" && !c.hidden && c.scale >= 0.02 && !(drag?.started && drag.cell === c));
    const porous = [...dups.values()].filter((d) => d.px !== null);
    const hits = foamPoreHits(
      pressable.map((c) => ({ x: c.cx, y: c.cy, r: c.R * c.scale, floor: c.vin, reach: c.vr })),
      porous.map((d) => ({ x: d.px, y: d.py, shown: d.room })),
      { w, h: h3, top: TOP_GAP }
    );
    for (const c of cells) {
      const i = pressable.indexOf(c), r = i < 0 ? 0 : hits.cells[i];
      if (r || c.hit) {
        c.hit = r;
        c.hc.setAttribute("cx", fx(c.cx));
        c.hc.setAttribute("cy", fx(c.cy));
        c.hc.setAttribute("r", fx(r));
      }
    }
    placePores(porous, hits.pores);
    if (menuOf && menuOf.cell.kind === "topic" && (menuOf.cell.mode === "leave" || !cells.includes(menuOf.cell))) closeMenu("gone");
    for (const v of [...ves]) {
      v.t += dt / v.dur;
      const p0 = v.from(), p2 = v.to(), k = v.t >= 1 ? 1 : v.t < 0.5 ? 2 * v.t * v.t : 1 - (-2 * v.t + 2) ** 2 / 2;
      const mx = (p0.x + p2.x) / 2, my = (p0.y + p2.y) / 2, dx = p2.x - p0.x, dy = p2.y - p0.y;
      const c1 = { x: mx - dy * 0.22, y: my + dx * 0.22 };
      let x = (1 - k) ** 2 * p0.x + 2 * (1 - k) * k * c1.x + k * k * p2.x, y = (1 - k) ** 2 * p0.y + 2 * (1 - k) * k * c1.y + k * k * p2.y;
      const holding = typeof v.hold === "function" ? !v.hold() : v.t < 1 + v.hold / v.dur;
      if (v.t >= 1 && v.hold && holding) {
        x += 2.2 * Math.sin(t * 2.1);
        y += 1.6 * Math.sin(t * 2.9);
      }
      const grow = v.hold ? clamp(k / 0.15) : clamp(k / 0.15) * clamp((1 - k) / 0.2 + 0.25);
      v.el.setAttribute("transform", `translate(${fx(x)} ${fx(y)}) scale(${fx(grow * Math.max(0.7, sz) * (v.el.hasAttribute("data-small") ? 0.7 : 1))})`);
      if (v.t >= 1 && !(v.hold && holding)) {
        v.el.remove();
        ves.splice(ves.indexOf(v), 1);
        v.arrive();
      }
    }
    pulse = Math.max(0, pulse - dt * 1.4);
    options.onPulse?.(pulse * pulse);
    void T;
  }
  const frame = (n) => {
    let left = Math.min(4 / 30, Math.max(0, (n - last) / 1e3));
    last = n;
    do {
      const dt = Math.min(1 / 30, left);
      left -= dt;
      if (!reduced()) t += dt;
      step(dt);
    } while (left > 1e-3);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    update,
    event,
    setRail(on) {
      if (on !== rail) cancelDrag();
      rail = on;
      host.classList.toggle("rail", on);
    },
    destroy() {
      cancelAnimationFrame(raf);
      clearInterval(tipTimer);
      clearTimeout(tipWait);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", away);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", blur);
      window.removeEventListener("lostpointercapture", blur);
      window.removeEventListener("scroll", scrolled, true);
      document.removeEventListener("visibilitychange", hiddenPage);
      window.removeEventListener("blur", blur);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", keydown, true);
      motion.removeEventListener("change", motionChanged);
      closeDup(false);
      document.removeEventListener("pointerdown", dupPointer, true);
      document.removeEventListener("keydown", dupKey, true);
      closeMenu();
      closePop();
      hideUndo();
      undo.remove();
      tip2.remove();
      svg.remove();
      list.remove();
      entry.remove();
      host.classList.remove("theone-foam", "rail");
    }
  };
}
var foamCss = `
.theone-foam{position:fixed;left:0;top:0;width:0;height:8px;z-index:20;pointer-events:none;--foam-bg:var(--dsw-specific-sidebar-fill,#f7f7f5);--foam-tint:#fff5ec;--foam-accent:#a75b1e;--foam-heat:#ff7800;--foam-line:#c99267;--foam-done:#ffffff;--foam-idle-line:#d8d3ca;--foam-idle-dot:#cdb8a3;--foam-queue-line:#c4c1b8;--foam-queue-ink:#9a988f;--foam-fail:#b9785f;--foam-text:var(--dsw-alias-label-primary,#2b2b2b);--foam-muted:var(--dsw-alias-label-secondary,#8a8a86)}
[data-ds-dark-theme] .theone-foam{--foam-bg:var(--dsw-specific-sidebar-fill,#1f1f22);--foam-tint:#1d2a37;--foam-accent:#93c8f3;--foam-heat:#80caff;--foam-line:#5d87ab;--foam-done:#2b2b30;--foam-idle-line:#4a515a;--foam-idle-dot:#5a7086;--foam-queue-line:#4d555e;--foam-queue-ink:#7f8a94;--foam-fail:#c98a74}
.theone-foam>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.theone-foam-list{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.theone-cell{cursor:grab;pointer-events:auto}
.theone-cell.drag{cursor:grabbing}
.theone-cell [data-part=hit]{fill:transparent;stroke:none}
.theone-cell [data-part=body]{stroke:none;fill:var(--foam-bg);transition:fill .8s ease}
.theone-cell [data-part=membrane]{fill:none;stroke:var(--foam-idle-line);stroke-width:1.2;stroke-linejoin:round;stroke-linecap:round;transition:stroke .8s ease,stroke-width .4s ease}
.theone-cell [data-part=nucleus]{fill:var(--foam-idle-dot);transition:fill .6s ease,stroke .6s ease}
.theone-cell text{fill:var(--foam-muted);text-anchor:middle;dominant-baseline:middle;pointer-events:none;user-select:none;letter-spacing:.02em;transition:fill .6s ease}
.theone-cell.running [data-part=body],.theone-cell.queued [data-part=body]{fill:var(--foam-tint)}
.theone-cell.running [data-part=membrane]{stroke:var(--foam-line);stroke-width:1.3}
.theone-cell.running [data-part=nucleus],.theone-cell.done [data-part=nucleus]{fill:var(--foam-accent)}
.theone-cell.running text,.theone-cell.done text{fill:var(--foam-text)}
.theone-cell.done [data-part=body]{fill:var(--foam-done)}
.theone-cell.done [data-part=membrane]{stroke:var(--foam-line);stroke-width:1.3}
.theone-cell.queued [data-part=membrane]{stroke:var(--foam-queue-line)}
.theone-cell.queued [data-part=nucleus]{fill:transparent;stroke:var(--foam-queue-ink);stroke-width:1}
.theone-cell.queued text{fill:var(--foam-queue-ink)}
.theone-cell.wait [data-part=body]{fill:var(--foam-tint)}
.theone-cell.wait [data-part=membrane]{stroke:var(--foam-accent);stroke-width:1.4}
.theone-cell.wait [data-part=nucleus]{fill:transparent;stroke:var(--foam-accent);stroke-width:1.4}
.theone-cell.wait text{fill:var(--foam-text)}
.theone-cell.fail [data-part=membrane]{stroke:var(--foam-fail);stroke-dasharray:1.5 2.5}
.theone-cell.fail [data-part=nucleus]{fill:transparent;stroke:var(--foam-fail);stroke-width:1.2}
.theone-cell.fail text{fill:var(--foam-fail)}
.theone-cell.cur [data-part=body]{fill:var(--foam-tint)}
.theone-cell.cur [data-part=membrane]{stroke:var(--foam-accent);stroke-width:1.4}
.theone-cell.cur [data-part=nucleus]{fill:var(--foam-accent)}
.theone-cell.cur text{fill:var(--foam-accent)}
.theone-cell.lit [data-part=membrane]{stroke:var(--foam-accent);stroke-width:1.6;transition-duration:.15s}
.theone-cell.ask [data-part=membrane]{stroke:var(--foam-accent);stroke-dasharray:3 3}
.theone-cell.fuse [data-part=membrane]{stroke:var(--foam-accent);stroke-width:1.6}
.theone-cell.more{cursor:pointer}
.theone-cell.offer{cursor:pointer}
.theone-cell.offer [data-part=membrane]{stroke:var(--foam-line)}
.theone-cell.offer [data-part=nucleus]{fill:var(--foam-accent)}
.theone-cell.pending [data-part=membrane]{stroke:var(--foam-accent);stroke-dasharray:2 3;animation:theone-foam-march 1s linear infinite}
@keyframes theone-foam-march{to{stroke-dashoffset:-10}}
.theone-foam-undo{position:fixed;z-index:1000;transform:translate(-50%,3px);padding:3px 10px;border:.5px solid var(--dsw-alias-border-l2,#8885);border-radius:999px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#2b2b2b);font:inherit;font-size:12px;line-height:1.5;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .15s,transform .15s}
.theone-foam-undo.on{opacity:1;pointer-events:auto;transform:translate(-50%,0)}
.theone-cell.more [data-part=membrane]{stroke-dasharray:1.2 3}
.theone-neck [data-part=edge]{fill:none;stroke:var(--foam-line);stroke-width:1.3;stroke-linecap:round}
.theone-dup-thread{fill:none;stroke:var(--foam-line);stroke-width:1.2;stroke-linecap:round;stroke-dasharray:0 3.4;pointer-events:none}
.theone-dup-thread.open{stroke:var(--foam-accent)}
.theone-dup{cursor:pointer}
.theone-dup [data-part=hit]{fill:none;stroke:none;pointer-events:all}
.theone-dup [data-part=ring]{fill:var(--foam-bg);stroke:var(--foam-line);stroke-width:1.1;stroke-linecap:round;stroke-dasharray:0 2.5;pointer-events:none;transition:stroke .2s ease}
.theone-dup:hover [data-part=ring],.theone-dup.open [data-part=ring]{stroke:var(--foam-accent)}
.theone-foam-dup{width:max-content;max-width:min(260px,calc(100vw - 16px))}
.theone-foam-dup-head{padding:6px 12px 4px}
.theone-foam-dup-title{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#8a8a86)}
.theone-foam-dup-name{font-size:13.5px;line-height:1.4;padding:2px 0;white-space:normal;overflow-wrap:anywhere}
.theone-foam-menu.theone-foam-dup button{height:auto;min-height:34px;padding:7px 12px;line-height:1.35;white-space:normal;overflow-wrap:anywhere}
.theone-vesicle [data-part=membrane]{fill:var(--foam-tint);stroke:var(--foam-accent);stroke-width:1.1}
.theone-vesicle [data-part=nucleus]{fill:var(--foam-accent)}
html[data-theone-foam] button:has(.theone-workspace-entry){display:none}
[data-row-key][data-theone-drop=true]{background:color-mix(in srgb,#ff7800 10%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,#a75b1e 40%,transparent);border-radius:10px}
.theone-foam-tip{position:fixed;z-index:1000;padding:4px 8px;border-radius:7px;background:var(--dsw-alias-label-primary,#2e2d2a);color:var(--dsw-alias-bg-base,#f4f3ef);font-size:11.5px;line-height:1.5;max-width:min(240px,calc(100vw - 16px));box-sizing:border-box;white-space:normal;overflow-wrap:anywhere;pointer-events:none;opacity:0;transform:translateY(3px);transition:opacity .12s,transform .12s}
.theone-foam-tip[data-side=below]{transform:translateY(-3px)}
.theone-foam-tip.on{opacity:1;transform:none}
.theone-foam-menu{position:fixed;z-index:1000;box-sizing:border-box;min-width:168px;max-width:min(320px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow-y:auto;overscroll-behavior:contain;padding:4px;border:.5px solid var(--dsw-alias-border-l2,#8885);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2,#fff));backdrop-filter:blur(24px) saturate(1.4);box-shadow:var(--dsw-elevation-prominent,0 8px 30px #0003);color:var(--dsw-alias-label-primary)}
.theone-foam-menu button{display:flex;width:100%;min-height:34px;align-items:center;padding:7px 12px;line-height:1.4;white-space:normal;overflow-wrap:anywhere;border:0;border-radius:var(--dsw-radius-md,8px);background:none;color:inherit;font:inherit;font-size:13.5px;cursor:pointer;text-align:left}
.theone-foam-menu button:hover,.theone-foam-menu button:focus-visible{background:var(--dsw-alias-interactive-bg-hover,#0000000a);outline:none}
.theone-foam-menu button:disabled{cursor:default;background:none;color:var(--dsw-alias-label-secondary,#8a8a86)}
.theone-foam-menu hr{border:0;border-top:.5px solid var(--dsw-alias-border-l2,#8885);margin:4px 2px}
.theone-foam-all{position:absolute;right:6px;bottom:0;display:flex;align-items:center;gap:2px;height:18px;min-width:24px;padding:0 4px;border:0;border-radius:6px;background:none;color:var(--foam-idle-line);font:inherit;font-size:10.5px;line-height:1;font-variant-numeric:tabular-nums;cursor:pointer;pointer-events:auto;transition:color .3s ease}
.theone-foam-all[hidden]{display:none}
.theone-foam.rail .theone-foam-all{right:auto;left:50%;transform:translateX(-50%)}
.theone-foam-all svg{width:18px;height:12px;overflow:visible}
.theone-foam-all circle{fill:var(--foam-bg);stroke:currentColor;stroke-width:1.1}
.theone-foam-all:hover{color:var(--foam-line)}
.theone-foam-all:focus-visible{outline:1.5px solid var(--foam-accent);outline-offset:1px;color:var(--foam-line)}
.theone-foam-all.need{color:var(--foam-accent)}
.theone-foam-all span:empty{display:none}
.theone-foam-pop{--foam-accent:#a75b1e;width:max-content;max-width:min(280px,calc(100vw - 16px));overflow:auto;overscroll-behavior:contain;box-sizing:border-box}
[data-ds-dark-theme] .theone-foam-pop{--foam-accent:#93c8f3}
.theone-foam-pop button{height:auto;min-height:34px;padding-top:6px;padding-bottom:6px;line-height:1.35}
.theone-foam-head{padding:8px 12px 6px;display:flex;flex-direction:column;gap:2px}
.theone-foam-name{font-size:13.5px;line-height:1.4;white-space:normal;overflow-wrap:anywhere}
.theone-foam-head .theone-foam-name{font-weight:600}
.theone-foam-status{font-size:12px;line-height:1.4;color:var(--dsw-alias-label-secondary,#8a8a86)}
.theone-foam-status.need{color:var(--foam-accent)}
.theone-foam-pop .theone-foam-primary{color:var(--foam-accent);font-weight:600}
.theone-foam-all-list{width:min(280px,calc(100vw - 16px));display:flex;flex-direction:column;overflow:hidden}
.theone-foam-filter{flex:none;width:100%;box-sizing:border-box;height:30px;margin:0 0 4px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2,#8885);border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font:inherit;font-size:13px;outline:none}
.theone-foam-filter:focus-visible{border-color:var(--foam-accent)}
.theone-foam-rows{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}
.theone-foam-pop .theone-foam-row{flex-direction:column;align-items:flex-start;justify-content:center;gap:1px}
.theone-foam-row[aria-current=true] .theone-foam-name{color:var(--foam-accent)}
.theone-foam-empty{display:block;padding:6px 12px;font-size:12.5px;color:var(--dsw-alias-label-secondary,#8a8a86)}
.theone-foam-empty[hidden]{display:none}
.theone-foam-all-list>hr,.theone-foam-all-list>button{flex:none}
@media(prefers-reduced-motion:reduce){.theone-foam-all{transition:none}.theone-cell [data-part=membrane],.theone-cell [data-part=body]{transition:none}.theone-cell.pending [data-part=membrane]{animation:none}.theone-foam-undo,.theone-foam-tip{transition:none}.theone-dup [data-part=ring]{transition:none}}
`;

// src/client-foam-host.ts
var LIVE = /* @__PURE__ */ new Set(["routing", "starting", "running", "recovering"]);
function phaseOf(items) {
  if (items.some((item) => item.phase === "waiting_user" || item.waits?.length)) return "waiting";
  if (items.some((item) => LIVE.has(item.phase))) return "running";
  if (items.some((item) => item.phase === "succeeded" && (item.delivery.phase === "waiting" || item.delivery.phase === "selected"))) return "answered";
  if (items.some((item) => item.phase === "queued")) return "queued";
  if (items.some((item) => (item.phase === "failed" || item.phase === "interrupted") && item.delivery.phase !== "shown")) return "failed";
  return "idle";
}
function statusOf(items, phase) {
  if (phase === "waiting") {
    const kinds = items.flatMap((item) => item.waits ?? []).map((wait) => wait.kind);
    return { status: kinds.includes("question") ? "question" : kinds.includes("approval") ? "approval" : "waiting" };
  }
  if (phase === "running") {
    const live = items.filter((item) => LIVE.has(item.phase)).map((item) => item.phase);
    return { status: live.includes("running") ? "running" : live.includes("recovering") ? "recovering" : live.includes("starting") ? "starting" : "routing" };
  }
  if (phase === "queued") {
    const reason = items.find((item) => item.phase === "queued")?.queueReason;
    return reason ? { status: "queued", queueReason: reason } : { status: "queued" };
  }
  return { status: phase };
}
function modelFromBubbles(snapshot) {
  const now2 = snapshot.serverTime;
  const byTopic = /* @__PURE__ */ new Map();
  for (const item of snapshot.workItems) if (item.contextId) byTopic.set(item.contextId, [...byTopic.get(item.contextId) ?? [], item]);
  const topics = snapshot.topics.map((topic) => {
    const items = byTopic.get(topic.id) ?? [];
    const phase = phaseOf(items);
    const last = topic.usage.lastUsedAt ?? topic.lastActivityAt;
    const recency = last ? Math.pow(0.5, Math.max(0, now2 - last) / (3 * 864e5)) : 0;
    const weight = Math.min(1, 0.65 * recency + 0.35 * Math.min(1, topic.usage.recentCalls / 12));
    const live = items.find((item) => LIVE.has(item.phase));
    const busy = phase !== "idle";
    return {
      id: topic.id,
      title: topic.title,
      label: topic.label ?? void 0,
      phase,
      weight,
      current: topic.current,
      group: topic.groupId ?? void 0,
      aside: !busy && !topic.current && (topic.effectiveDone || topic.archived),
      oneOff: items.length > 0 && items.every((item) => item.temporary?.kind === "model_aside"),
      startedAt: live ? live.updatedAt : void 0,
      ...statusOf(items, phase),
      lastActive: Math.max(topic.lastActivityAt ?? 0, topic.usage.lastUsedAt ?? 0) || void 0
    };
  });
  const links = snapshot.edges.map((edge) => ({ a: edge.a, b: edge.b, weight: edge.relation === "kept_apart" ? -0.3 : Math.max(0, Math.min(1, edge.strength)) }));
  const pendingMerges = (snapshot.merges ?? []).filter((merge) => merge.state === "queued" || merge.state === "executing").map((merge) => ({ id: merge.sourceId, into: merge.targetId, state: merge.state, operationId: merge.operationId }));
  return { topics, links, pendingMerges, suggestions: suggestionsFromBubbles(snapshot) };
}
function suggestionsFromBubbles(snapshot) {
  const shown = new Set(snapshot.topics.map((topic) => topic.id));
  const merging = new Set((snapshot.merges ?? []).filter((merge) => merge.state === "queued" || merge.state === "executing").flatMap((merge) => [merge.sourceId, merge.targetId]));
  const out = [];
  for (const suggestion of snapshot.mergeSuggestions ?? []) {
    const [a, b] = suggestion.pair;
    if (suggestion.state !== "pending" || suggestion.expiresAt <= snapshot.serverTime || a === b) continue;
    if (!shown.has(a) || !shown.has(b) || merging.has(a) || merging.has(b)) continue;
    const directions = suggestion.directions.filter((d) => d.sourceId === a && d.targetId === b || d.sourceId === b && d.targetId === a).map((d) => ({ sourceId: d.sourceId, targetId: d.targetId }));
    if (directions.length) out.push({ id: suggestion.suggestionId, a, b, directions });
  }
  return out;
}
function foamEventsFrom(events, snapshot) {
  const items = new Map(snapshot.workItems.map((item) => [item.id, item]));
  const out = [];
  for (const event of events) {
    if (event.type === "route.assigned") {
      if (event.created) out.push({ kind: "create", to: event.contextId });
      else if (items.get(event.workItemId)?.source === "steering") out.push({ kind: "supplement", to: event.contextId });
      else out.push({ kind: "route", to: event.contextId, alternates: event.alternateIds, messageId: event.messageIds[0] });
    } else if (event.type === "route.blocked" && event.candidateIds.length > 1) out.push({ kind: "clarify", candidates: event.candidateIds });
    else if (event.type === "route.moved") out.push({ kind: "correct", from: event.fromId, to: event.toId, messageId: event.messageId });
    else if (event.type === "topic.merged") out.push({ kind: "merged", id: event.sourceId, into: event.targetId });
    else if (event.type === "topic.unmerged") out.push({ kind: "unmerged", id: event.sourceId, into: event.targetId });
  }
  return settleFoamEvents(out, snapshot);
}
function settleFoamEvents(events, snapshot) {
  const present = new Set(snapshot.topics.map((topic) => topic.id)), last = /* @__PURE__ */ new Map();
  events.forEach((event, i) => {
    if (event.kind === "merged" || event.kind === "unmerged") last.set(event.id, i);
  });
  return events.filter((event, i) => event.kind === "merged" ? last.get(event.id) === i && !present.has(event.id) : event.kind === "unmerged" ? last.get(event.id) === i && present.has(event.id) : true);
}
var TERMINAL = /* @__PURE__ */ new Set(["succeeded", "cancelled", "expired", "failed"]);
function mergeOutcomes(seen, merges) {
  const out = [];
  for (const merge of merges) {
    const was = seen.get(merge.operationId);
    if (was && TERMINAL.has(was)) continue;
    seen.set(merge.operationId, merge.state);
    if (was !== "queued" && was !== "executing") continue;
    if (merge.state === "succeeded") out.push({ kind: "merged", id: merge.sourceId, into: merge.targetId, undo: true });
    else if (TERMINAL.has(merge.state)) out.push({ kind: "mergeEnded", id: merge.sourceId, into: merge.targetId, failed: merge.state !== "cancelled", ...merge.error ? { error: merge.error } : {} });
  }
  return out;
}
var post = async (path2, body, signal) => {
  const response = await fetch(path2, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal, cache: "no-store" });
  return response.ok;
};
function modelFromCatalog(snapshot) {
  const groupOf = /* @__PURE__ */ new Map();
  for (const group of snapshot.groups) for (const id of group.contextIds) groupOf.set(id, group.id);
  const visible = snapshot.contexts.filter((context) => context.hidden !== "orphaned" && context.hidden !== "excluded");
  const topics = visible.map((context) => {
    const status = context.topicStatus;
    const phase = status === "waiting" ? "waiting" : "idle";
    return {
      id: context.id,
      title: context.title,
      phase,
      group: groupOf.get(context.id),
      weight: status === "active" ? 0.7 : status === "dormant" ? 0.15 : 0.4,
      aside: status === "done" || context.hidden === "archived"
    };
  });
  const links = [];
  for (const [id, entry] of Object.entries(snapshot.linkage?.topics ?? {}))
    for (const other of entry.related) if (id < other.id) links.push({ a: id, b: other.id, weight: other.reasons.includes("manual") ? 1 : other.reasons.includes("learned") ? 0.5 : 0.3 });
  return { topics, links };
}
function createWave(button, clip) {
  const K = 210, C = 2 * 0.6 * Math.sqrt(K), SLACK = 4;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let base = 0, wanted = 0, height = 0, started = false, frame = 0, retry = 0, last = 0, clipped = false;
  let pointer;
  const pressed = /* @__PURE__ */ new Set();
  const state = /* @__PURE__ */ new Map();
  const region = () => {
    const next = button.parentElement?.nextElementSibling;
    return next instanceof HTMLElement && next.offsetHeight && next.nextElementSibling ? next : null;
  };
  const rows = () => {
    const list = [];
    for (let row = button.nextElementSibling; row; row = row.nextElementSibling) if (row instanceof HTMLElement && row.offsetHeight) list.push(row);
    const block = region();
    if (block) list.push(block);
    return list;
  };
  const track = (el, y) => {
    let s = state.get(el);
    if (!s) state.set(el, s = { y, v: 0 });
    return s;
  };
  const release = (el) => {
    el.style.removeProperty("translate");
    el.style.removeProperty("clip-path");
    state.delete(el);
  };
  const busy = (list = rows()) => {
    if (pressed.size) return true;
    if (list.some((el) => el.matches('[aria-haspopup][aria-expanded="true"]') || el.querySelector('[aria-haspopup][aria-expanded="true"]'))) return true;
    const active = document.activeElement;
    if (document.hasFocus() && active && active !== document.body && list.some((el) => el.contains(active))) return true;
    if (!pointer) return false;
    return list.some((el) => {
      const r = el.getBoundingClientRect();
      return pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
    });
  };
  const limit = (frozen) => {
    const room = frozen && height + 10 > base ? base - 10 : null;
    if (room === null && !clipped) return;
    clipped = room !== null;
    clip(room);
  };
  function step(now2) {
    frame = 0;
    let dt = Math.min(0.1, (now2 - last) / 1e3 || 1 / 60);
    last = now2;
    const list = rows();
    for (const el of [...state.keys()]) if (!list.includes(el)) release(el);
    if (busy(list)) {
      limit(true);
      clearTimeout(retry);
      retry = window.setTimeout(wake, 400);
      return;
    }
    limit(false);
    if (motion.matches) {
      for (const el of [...state.keys()]) release(el);
      if (wanted !== base) apply2(wanted, list, true);
      return;
    }
    if (wanted !== base) {
      apply2(wanted, list);
      return;
    }
    while (dt > 0) {
      const h3 = Math.min(dt, 1 / 120);
      dt -= h3;
      let above = base;
      for (const el of list) {
        const s = track(el, base);
        s.v += (K * (above - s.y) - C * s.v) * h3;
        s.y += s.v * h3;
        above = s.y;
      }
      hold(list);
    }
    if (draw(list)) frame = requestAnimationFrame(step);
  }
  function hold(list) {
    let above = base, speed = 0;
    for (const el of list) {
      const s = state.get(el);
      if (!s) continue;
      if (s.y < above - SLACK) {
        s.y = above - SLACK;
        s.v = Math.max(s.v, speed);
      }
      above = s.y;
      speed = s.v;
    }
  }
  function draw(list) {
    let moving = false;
    const block = region();
    for (const el of list) {
      const s = state.get(el);
      if (!s) continue;
      if (Math.abs(s.y - base) < 0.1 && Math.abs(s.v) < 0.5) {
        release(el);
        continue;
      }
      moving = true;
      const d = s.y - base;
      el.style.translate = `0 ${d.toFixed(2)}px`;
      if (el === block) el.style.clipPath = d > 0 ? `inset(0 0 ${d.toFixed(2)}px 0)` : "";
    }
    return moving;
  }
  function apply2(next, list = rows(), still = false) {
    const before = base;
    base = next;
    button.style.marginBottom = `${next}px`;
    if (still) {
      for (const el of list) release(el);
      return;
    }
    for (const el of list) track(el, before);
    hold(list);
    if (draw(list) && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  function wake() {
    if (!frame && (wanted !== base || state.size || clipped)) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  const forget = () => {
    pointer = void 0;
    pressed.clear();
    wake();
  };
  const move = (event) => {
    if (event.pointerType !== "touch") pointer = { x: event.clientX, y: event.clientY };
    wake();
  };
  const down = (event) => {
    if (rows().some((el) => el.contains(event.target))) pressed.add(event.pointerId);
  };
  const up = (event) => {
    if (!pressed.delete(event.pointerId) && event.pointerType !== "touch") return;
    if (event.pointerType === "touch") pointer = void 0;
    wake();
  };
  const visible = () => {
    if (document.visibilityState !== "visible") forget();
  };
  const settle = () => {
    if (!motion.matches) return;
    const list = rows();
    if (busy(list)) {
      wake();
      return;
    }
    for (const el of [...state.keys()]) release(el);
    if (wanted !== base) apply2(wanted, list, true);
  };
  document.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);
  document.addEventListener("lostpointercapture", up, true);
  document.documentElement.addEventListener("pointerleave", forget);
  document.addEventListener("focusout", wake);
  document.addEventListener("visibilitychange", visible);
  window.addEventListener("blur", forget);
  motion.addEventListener("change", settle);
  return {
    set(next) {
      height = next;
      const room = Math.round(next * 2) / 2 + 10;
      wanted = room;
      if (room === base) return;
      const list = rows();
      if (started && busy(list)) {
        limit(true);
        wake();
        return;
      }
      if (!started || motion.matches) {
        started = true;
        apply2(room, list, true);
        return;
      }
      apply2(room, list);
    },
    destroy() {
      cancelAnimationFrame(frame);
      clearTimeout(retry);
      for (const el of [...state.keys()]) release(el);
      clip(null);
      button.style.marginBottom = "";
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("lostpointercapture", up, true);
      document.documentElement.removeEventListener("pointerleave", forget);
      document.removeEventListener("focusout", wake);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("blur", forget);
      motion.removeEventListener("change", settle);
    }
  };
}
function mountFoamHost(options) {
  const { button, signal } = options;
  const host = document.createElement("div");
  host.setAttribute("translate", "no");
  document.body.appendChild(host);
  const wave = createWave(button, (room) => {
    host.style.clipPath = room === null ? "" : `inset(-400px -80px ${Math.max(0, host.offsetHeight - room).toFixed(1)}px -80px)`;
  });
  const sessionOf = /* @__PURE__ */ new Map();
  let latest;
  const workOf = (id, queued) => latest?.workItems.find((item) => item.contextId === id && item.stop.allowed && (queued ? item.phase === "queued" : LIVE.has(item.phase) || item.phase === "waiting_user"));
  const stopWork = (id, queued) => {
    const item = workOf(id, queued);
    if (item) void act({ action: "stop", workItemId: item.id });
    else options.openMainChat();
  };
  const act = (body) => post("/api/theone/topics", body, signal).catch(() => false).finally(refresh);
  let undoable = [], shown;
  const mergeStates = /* @__PURE__ */ new Map();
  const actions = {
    mount: (id) => {
      void options.mount(id).finally(refresh);
    },
    merge: async (id, into) => {
      try {
        const response = await fetch("/api/theone/topics", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal,
          cache: "no-store",
          body: JSON.stringify({ action: "merge", id, into, whenIdle: true, requestId: `${id}>${into}:${Date.now().toString(36)}` })
        });
        if (response.status === 200) void readCatalog(false);
        return response.status === 200 ? "merged" : response.status === 202 ? "queued" : "failed";
      } catch {
        return "failed";
      } finally {
        refresh();
      }
    },
    cancelMerge: (operationId) => act({ action: "cancelMerge", operationId }),
    unmerge: async (sourceId) => {
      const ok = await act({ action: "unmerge", id: sourceId });
      if (ok) await readCatalog(false);
      return ok;
    },
    answerSuggestion: async (suggestionId, response, direction) => {
      const requestId = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${suggestionId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const pick = response === "accept" && direction ? { sourceId: direction.sourceId, targetId: direction.targetId, requestId } : {};
      try {
        const res = await fetch("/api/theone/topics", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal,
          cache: "no-store",
          body: JSON.stringify({ action: "mergeSuggestion", suggestionId, response, ...pick })
        });
        if (response !== "accept") return res.ok ? "done" : "failed";
        if (res.status === 200) void readCatalog(false);
        return res.status === 200 ? "merged" : res.status === 202 ? "queued" : "failed";
      } catch {
        return "failed";
      } finally {
        refresh();
      }
    },
    attach: (id, sessionId) => act({ action: "attach", id, sessionId }),
    putAside: (id) => act({ action: "status", id, done: true }),
    open: (id) => {
      const session = sessionOf.get(id);
      if (session) options.openSession(session);
      else void readCatalog(false).then(() => {
        const found = sessionOf.get(id);
        if (found) options.openSession(found);
      });
    },
    stop: (id) => stopWork(id, false),
    cancelQueued: (id) => stopWork(id, true),
    remove: () => options.openWorkspace(),
    showAnswer: () => options.openMainChat(),
    reroute: async (messageId, contextId) => {
      try {
        const response = await fetch("/api/theone/routes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messageId, contextId }), signal, cache: "no-store" });
        refresh();
        return response.status;
      } catch {
        return 0;
      }
    },
    answer: () => options.openMainChat(),
    openWorkspace: options.openWorkspace,
    text: options.text
  };
  const foam = createFoam({
    host,
    actions,
    rail: options.rail,
    mark: () => button.querySelector(".theone-symbol"),
    side: () => button.closest("[data-sidebar-collapsed]") ?? button.closest("nav")?.parentElement ?? null,
    place: () => {
      const r = button.getBoundingClientRect();
      if (!r.width || !button.isConnected) {
        host.style.visibility = "hidden";
        return;
      }
      host.style.visibility = "";
      host.style.left = `${r.left}px`;
      host.style.top = `${r.bottom}px`;
      host.style.width = `${r.width}px`;
    },
    onHeight: (height) => wave.set(height),
    onPulse: (amount) => {
      const mark = button.querySelector(".theone-symbol");
      if (mark) mark.style.transform = amount > 2e-3 ? `scale(${(1 + 0.12 * amount).toFixed(3)})` : "";
    }
  });
  const show = (model) => {
    shown = model;
    foam.update({ ...model, merges: undoable });
    options.onTopics?.(model.topics.length);
  };
  let readingCatalog = false;
  async function readCatalog(feed2) {
    if (readingCatalog || signal.aborted) return;
    readingCatalog = true;
    try {
      const response = await fetch("/api/theone/catalog", { signal, cache: "no-store" });
      if (!response.ok) return;
      const snapshot = await response.json();
      for (const context of snapshot.contexts) sessionOf.set(context.id, context.sourceSessionIds[0] ?? context.workingSessionId);
      undoable = (snapshot.merges ?? []).map((merge) => ({ sourceId: merge.sourceId, targetId: merge.targetId, title: merge.title }));
      if (feed2) show(modelFromCatalog(snapshot));
      else if (shown) show(shown);
    } catch {
    } finally {
      readingCatalog = false;
    }
  }
  let cursor, legacy = false, wake, failures = 0;
  async function feed() {
    while (!signal.aborted && !legacy) {
      wake = new AbortController();
      const hidden = document.visibilityState !== "visible";
      const query = cursor ? `?epoch=${encodeURIComponent(cursor.epoch)}&since=${cursor.version}&after=${cursor.seq}&waitMs=${hidden ? 0 : 25e3}` : "?waitMs=0";
      try {
        const response = await fetch(`/api/theone/bubbles${query}`, { signal: AbortSignal.any([signal, wake.signal]), cache: "no-store" });
        if (response.status === 404) {
          legacy = true;
          break;
        }
        if (!response.ok) throw new Error(String(response.status));
        const body = await response.json();
        failures = 0;
        if (body.kind === "update") {
          latest = body.snapshot;
          for (const topic of body.snapshot.topics) if (topic.openSessionId) sessionOf.set(topic.id, topic.openSessionId);
          const ended = mergeOutcomes(mergeStates, [...body.events.flatMap((event) => event.type === "merge.changed" ? [event] : []), ...body.snapshot.merges ?? [], ...body.snapshot.mergeReceipts ?? []]);
          if (ended.some((event) => event.kind === "merged")) void readCatalog(false);
          for (const event of settleFoamEvents(ended, body.snapshot)) foam.event(event);
          show(modelFromBubbles(body.snapshot));
          if (!body.reset) for (const event of foamEventsFrom(body.events, body.snapshot)) foam.event(event);
          cursor = body.snapshot.cursor;
        } else cursor = body.cursor;
        if (hidden) await pause(8e3);
      } catch {
        if (signal.aborted) break;
        if (wake.signal.aborted) continue;
        failures++;
        await pause(Math.min(3e4, 1e3 * 2 ** Math.min(failures, 5)) * (0.75 + Math.random() * 0.5));
      }
    }
    if (legacy && !signal.aborted) {
      void readCatalog(true);
      legacyTimer = window.setInterval(() => {
        if (document.visibilityState === "visible") void readCatalog(true);
      }, 4e3);
    }
  }
  const pause = (ms) => new Promise((resolve) => {
    const timer = window.setTimeout(resolve, ms);
    wake?.signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
  let legacyTimer = 0;
  function refresh() {
    if (legacy) void readCatalog(true);
    else wake?.abort();
  }
  void readCatalog(false);
  void feed();
  const focus = () => refresh();
  window.addEventListener("focus", focus);
  document.addEventListener("visibilitychange", focus);
  return {
    setRail: (on) => foam.setRail(on),
    refresh,
    destroy() {
      clearInterval(legacyTimer);
      wake?.abort();
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      foam.destroy();
      host.remove();
      wave.destroy();
      button.querySelector(".theone-symbol")?.style.removeProperty("transform");
    }
  };
}

// src/client-season.ts
var halloween = (now2 = /* @__PURE__ */ new Date()) => now2.getMonth() === 9 && now2.getDate() >= 30;

// src/client-tour.ts
var ring = (x, y, r, attributes = "") => `<g class="theone-setup-a" ${attributes}><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${Math.max(1.4, r * 0.16)}"/><circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="currentColor"/></g>`;
var card = `<g class="theone-setup-a"><rect x="44" y="2" width="132" height="24" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/>${ring(58, 14, 5.5)}<rect x="70" y="10.5" width="44" height="7" rx="3.5" fill="currentColor" opacity=".25"/></g>`;
var halo = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" opacity=".12"/>`;
var scene = (name, art) => `<svg class="theone-tour theone-tour-${name}" viewBox="0 0 220 110" fill="none" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`;
var route = (path2) => `<path d="${path2}" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.5 4.5" opacity=".35"/>`;
var line = (x, y, w, h3 = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${h3}" rx="${h3 / 2}" fill="currentColor"/>`;
var paper = `<g stroke="currentColor" stroke-width="var(--theone-paper-weight,2)" fill="var(--s-bg)">
  <path d="M6 0h29l15 15v45a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6Z"/>
  <path d="M35 0v11a4 4 0 0 0 4 4h11"/></g>
  <g opacity=".42">${line(10, 22, 19, 4)}${line(10, 32, 30, 4)}${line(10, 42, 24, 4)}</g>`;
var message = (path2, when) => `<path class="theone-tour-${when}" d="${path2}" pathLength="100" stroke="currentColor" stroke-width="7" stroke-dasharray=".01 110" opacity="0"/>`;
var first = "M60 29Q62 53 82 62";
var aside = "M66 29Q101 31 117 43";
var delivery = "M50 48C80 18 112 18 137 37";
var newsPictures = {
  // One main chat. Two destinations. The third message returns to the first.
  resume: scene("resume", `${card}${route(first)}${route(aside)}
    <g class="theone-tour-home">${halo(100, 67, 23)}${ring(100, 67, 17)}</g>
    <g class="theone-tour-aside">${halo(126, 52, 17)}${ring(126, 52, 12)}</g>
    <g opacity=".56">${ring(114, 92, 11)}${ring(76, 80, 10)}</g>
    <g opacity=".38">${ring(137, 73, 8)}${ring(151, 55, 7.5)}</g>
    ${message(first, "first")}${message(aside, "second")}${message(first, "third")}`),
  // A phrase from the question lights up in the earlier of two replies.
  // Its owner lights up too, even though the other reply is more recent.
  detail: scene("detail", `<g class="theone-tour-owner">${halo(36, 24, 18)}${ring(36, 24, 12)}</g>
    <g opacity=".5">${ring(36, 59, 10)}</g>
    <path d="M64 6v98" stroke="currentColor" stroke-width="1.2" opacity=".2"/>
    <g opacity=".23">${line(80, 14, 78)}${line(80, 26, 54)}
      ${line(80, 49, 106)}${line(80, 61, 68)}</g>
    <g class="theone-tour-match">${line(110, 14, 28)}</g>
    <g class="theone-tour-question"><g opacity=".17">${line(124, 81, 80, 23)}</g>
      ${line(139, 90, 28, 5)}<g opacity=".38">${line(172, 90, 17, 5)}</g></g>`),
  // The original send / catch gesture. The parcel is the attachment itself.
  file: scene("file", `<g class="theone-tour-send">${ring(34, 56, 15)}</g>
    ${route(delivery)}
    <g class="theone-tour-catch">${halo(150, 38, 19)}${ring(150, 38, 13)}</g>
    <g opacity=".7">${ring(151, 66, 12)}</g><g opacity=".45">${ring(174, 49, 10)}${ring(128, 59, 8)}</g>
    <g transform="translate(50 48)"><g class="theone-tour-file-flight" style="--theone-paper-weight:2.8">
      <g transform="scale(.48) translate(-25 -33)">${paper}</g>
    </g></g>`),
  // A pending edit stops short of the document. Nothing is rewound.
  hold: scene("hold", `<g opacity=".45">${ring(28, 71, 9)}${ring(48, 82, 10)}</g>
    ${halo(47, 51, 20)}${ring(47, 51, 14)}${route("M65 51H146")}
    <g transform="translate(152 19)">${paper}</g>
    <g class="theone-tour-stop">${halo(112, 51, 19)}
      <g transform="translate(112 51) rotate(90)">${line(-9, -6, 18, 4)}${line(-9, 2, 18, 4)}</g></g>
    <circle class="theone-tour-pending" cx="86" cy="51" r="4.2" fill="currentColor"/>`)
};
var tourCss = `
.theone-tour-aside{opacity:.58}
.theone-tour-file-flight{transform:translate(45.4px,-23.9px)}
.theone-tour-match{opacity:.8}
@media(prefers-reduced-motion:no-preference){
  .theone-tour [class^="theone-tour-"]{
    transform-box:fill-box;transform-origin:center;
    animation:var(--theone-tour-motion) var(--theone-tour-duration,4.4s) ease-in-out .38s both infinite
  }
  .theone-setup-page[inert] .theone-tour [class^="theone-tour-"]{animation-play-state:paused}
  .theone-tour-resume{--theone-tour-duration:5.4s}
  .theone-tour-home{--theone-tour-motion:theone-tour-home}
  .theone-tour-aside{--theone-tour-motion:theone-tour-aside}
  .theone-tour-first{--theone-tour-motion:theone-tour-first}
  .theone-tour-second{--theone-tour-motion:theone-tour-second}
  .theone-tour-third{--theone-tour-motion:theone-tour-third}
  .theone-tour-owner{--theone-tour-motion:theone-tour-owner}
  .theone-tour-match{--theone-tour-motion:theone-tour-match}
  .theone-tour-question{--theone-tour-motion:theone-tour-question}
  .theone-tour-file{--theone-tour-duration:3.8s}
  .theone-tour-send{--theone-tour-motion:theone-tour-send}
  .theone-tour-catch{--theone-tour-motion:theone-tour-catch}
  .theone-tour-file-flight{--theone-tour-motion:theone-tour-file-flight}
  .theone-tour-pending{--theone-tour-motion:theone-tour-pending}
  .theone-tour-stop{--theone-tour-motion:theone-tour-stop}
}
@keyframes theone-tour-first{0%{opacity:0;stroke-dashoffset:0}4%,17%{opacity:1}20%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-second{0%,30%{opacity:0;stroke-dashoffset:0}34%,47%{opacity:1}50%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-third{0%,60%{opacity:0;stroke-dashoffset:0}64%,77%{opacity:1}80%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-home{0%,15%,46%,74%,100%{transform:none;opacity:.64}21%,81%{transform:scale(1.1);opacity:1}30%,39%,88%,95%{transform:none;opacity:1}}
@keyframes theone-tour-aside{0%,46%,75%,100%{transform:none;opacity:.55}51%{transform:scale(1.13);opacity:1}60%,70%{transform:none;opacity:1}}
@keyframes theone-tour-question{0%,100%{opacity:0;transform:translateY(5px)}18%,88%{opacity:1;transform:none}}
@keyframes theone-tour-match{0%,22%,100%{opacity:0;transform:scaleX(.35)}40%,86%{opacity:.88;transform:none}}
@keyframes theone-tour-owner{0%,36%,100%{opacity:.5;transform:none}47%{opacity:1;transform:scale(1.12)}60%,86%{opacity:1;transform:none}}
@keyframes theone-tour-send{0%,100%{transform:none}8%{transform:scale(1.09)}18%{transform:none}}
@keyframes theone-tour-catch{0%,70%,100%{transform:none;opacity:.68}80%{transform:scale(1.13);opacity:1}90%,95%{transform:none;opacity:1}}
@keyframes theone-tour-file-flight{
  0%{opacity:0;transform:translate(0,0) scale(.3);animation-timing-function:cubic-bezier(.4,0,.8,.5)}
  14%{opacity:1;transform:translate(13.6px,-11.5px) scale(.86);animation-timing-function:cubic-bezier(.25,.55,.6,1)}
  35%,51%{opacity:1;transform:translate(45.4px,-23.9px);animation-timing-function:cubic-bezier(.4,0,.75,.45)}
  68%{opacity:1;transform:translate(71.2px,-20.2px) scale(.86);animation-timing-function:cubic-bezier(.2,.5,.5,1)}
  79%,100%{opacity:0;transform:translate(92px,-11px) scale(.15)}
}
@keyframes theone-tour-pending{0%,100%{opacity:0;transform:translateX(-32px)}14%{opacity:1}44%,84%{opacity:1;transform:none}90%{opacity:0;transform:none}}
@keyframes theone-tour-stop{0%,26%,100%{opacity:.32;transform:scale(.88)}40%,88%{opacity:1;transform:none}}
`;

// src/whats-new.ts
var TOUR_EDITION = "0.6.2";

// src/client-setup.ts
var escape = (text) => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
var multiline = (text) => escape(text).replace(/\n/g, "<br>");
var heroes = {
  sort: (mode) => {
    const crumbs = [[30, 22], [192, 28], [22, 90], [200, 94], [64, 108], [160, 8]];
    return `<svg viewBox="0 0 220 110"><g class="theone-setup-a" style="animation:theone-setup-pulse 3.2s ease-in-out infinite">${ring(110, 55, 28)}</g>${crumbs.map(([x, y], i) => mode === 0 ? `<circle class="theone-setup-a" cx="${x}" cy="${y}" r="5" fill="currentColor" style="--dx:${110 - x}px;--dy:${55 - y}px;animation:theone-setup-absorb 3.2s ${i * 0.45}s cubic-bezier(.5,0,.4,1) infinite;opacity:0"/>` : `<circle class="theone-setup-a" cx="${x}" cy="${y}" r="5" fill="currentColor" opacity=".35" style="--fx:${i % 2 ? 3 : -3}px;--fy:${i % 3 ? -3 : 3}px;animation:theone-setup-drift ${3 + i * 0.4}s ease-in-out infinite"/>`).join("")}</svg>`;
  },
  side: (mode) => `<svg viewBox="0 0 220 110"><rect x="20" y="4" width="180" height="102" rx="14" fill="none" stroke="currentColor" stroke-width="2" opacity=".4"/><path d="M82 4v102" stroke="currentColor" stroke-width="1.5" opacity=".22"/><rect x="32" y="18" width="38" height="8" rx="4" fill="currentColor" opacity=".28"/><rect x="32" y="32" width="30" height="8" rx="4" fill="currentColor" opacity=".28"/>${mode === 0 ? [0, 1, 2].map((i) => `<g class="theone-setup-a" style="animation:theone-setup-slide 3.6s ${0.3 + i * 0.35}s ease-out infinite;opacity:0">${ring(36, 54 + i * 17, 5)}<rect x="46" y="${50 + i * 17}" width="${26 - i * 4}" height="8" rx="4" fill="currentColor"/></g>`).join("") : `<rect x="110" y="24" width="74" height="64" rx="12" fill="none" stroke="currentColor" stroke-width="1.8"/>${[0, 1, 2].map((i) => `<g class="theone-setup-a" style="animation:theone-setup-pop 3.6s ${0.3 + i * 0.3}s ease-out infinite;opacity:0">${ring(126, 41 + i * 17, 5)}<rect x="136" y="${37 + i * 17}" width="${34 - i * 6}" height="8" rx="4" fill="currentColor"/></g>`).join("")}`}</svg>`,
  tag: (mode) => `<svg viewBox="0 0 220 110">${[[30, 10, 96], [30, 44, 120], [30, 78, 84]].map(([x, y, w], i) => {
    const marked = mode === 2 || mode === 1 && i === 2;
    return `<g class="theone-setup-a" style="animation:theone-setup-type 4.2s ${i * 0.5}s ease-out infinite;opacity:0"><rect x="${x}" y="${y}" width="${w}" height="22" rx="11" fill="currentColor" opacity=".2"/></g>${marked ? ring(x + w + 16, y + 11, 7.5, `style="animation:theone-setup-pop 4.2s ${i * 0.5 + 0.25}s ease-out infinite;opacity:0"`) : ""}`;
  }).join("")}</svg>`
};
var icons = {
  absorb: '<circle cx="23" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="23" cy="12" r="2.6" fill="currentColor"/><circle cx="5" cy="6" r="2.2" fill="currentColor"/><circle cx="6" cy="18" r="2.2" fill="currentColor"/>',
  loose: '<circle cx="8" cy="7" r="2.2" fill="currentColor"/><circle cx="18" cy="17" r="2.2" fill="currentColor"/><circle cx="28" cy="8" r="2.2" fill="currentColor"/>',
  sidebar: '<rect x="2" y="2" width="32" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13 2v20" stroke="currentColor" stroke-width="1.3"/><circle cx="7.5" cy="9" r="2" fill="currentColor"/><circle cx="7.5" cy="15.5" r="2" fill="currentColor"/>',
  list: '<rect x="2" y="2" width="32" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13 2v20" stroke="currentColor" stroke-width="1.3"/><rect x="18" y="6" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="24" cy="12" r="2" fill="currentColor"/>',
  some: '<rect x="2" y="5" width="20" height="5" rx="2.5" fill="currentColor" opacity=".5"/><rect x="2" y="14" width="16" height="5" rx="2.5" fill="currentColor" opacity=".5"/><circle cx="25" cy="16.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="25" cy="16.5" r="1.3" fill="currentColor"/>',
  all: '<rect x="2" y="5" width="20" height="5" rx="2.5" fill="currentColor" opacity=".5"/><circle cx="29" cy="7.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="29" cy="7.5" r="1.3" fill="currentColor"/><rect x="2" y="14" width="16" height="5" rx="2.5" fill="currentColor" opacity=".5"/><circle cx="25" cy="16.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="25" cy="16.5" r="1.3" fill="currentColor"/>',
  none: '<rect x="2" y="5" width="20" height="5" rx="2.5" fill="currentColor" opacity=".5"/><rect x="2" y="14" width="16" height="5" rx="2.5" fill="currentColor" opacity=".5"/>'
};
var arrow = '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 7h8m-3-3 3 3-3 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var cell = (size) => `<svg class="theone-setup-cell" width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><circle fill="currentColor"/></svg>`;
var notices = ["switch", "all", "hidden"];
var news = Object.keys(newsPictures);
async function openSetup({ t, cellFrame, signal, onClose, newsOnly = false }) {
  const read = async (path2) => {
    try {
      const response = await fetch(path2, { signal, cache: "no-store" });
      return response.ok ? await response.json() : void 0;
    } catch {
      return void 0;
    }
  };
  const [catalog, settings] = newsOnly ? [void 0, void 0] : await Promise.all([
    read("/api/theone/catalog"),
    read("/api/theone/settings")
  ]);
  if (signal.aborted || document.querySelector(".theone-setup")) return;
  const questions = [];
  if (catalog?.status.consent && catalog.status.consent !== "granted") questions.push({ key: "sort", title: t("setup.sortTitle"), body: t("setup.sortBody"), pick: 1, options: [
    { icon: "absorb", hero: 0, label: t("setup.sortYes"), hint: t("setup.sortYesHint") },
    { icon: "loose", hero: 1, label: t("setup.sortNo"), hint: t("setup.sortNoHint") }
  ] });
  if (settings) {
    questions.push({ key: "side", title: t("setup.sideTitle"), body: t("setup.sideBody"), pick: settings.savedValues.hideTopicSessions ? 1 : 0, options: [
      { icon: "sidebar", hero: 0, label: t("setup.sideShow"), hint: t("setup.sideShowHint") },
      { icon: "list", hero: 1, label: t("setup.sideHide"), hint: t("setup.sideHideHint"), recommended: true }
    ] });
    questions.push({ key: "tag", title: t("setup.tagTitle"), body: t("setup.tagBody"), pick: notices.indexOf(settings.savedValues.routeNotice), options: [
      { icon: "some", hero: 1, label: t("setup.tagSwitch"), hint: t("setup.tagSwitchHint") },
      { icon: "all", hero: 2, label: t("setup.tagAll"), hint: t("setup.tagAllHint") },
      { icon: "none", hero: 0, label: t("setup.tagNone"), hint: t("setup.tagNoneHint"), recommended: true }
    ] });
  }
  const hint = (option) => option.recommended ? `<b>${escape(t("setup.recommended"))}</b>${escape(option.hint)}` : escape(option.hint);
  const dots = (at2) => `<div class="theone-setup-dots" aria-hidden="true">${questions.map((_, i) => `<i data-on="${i === at2}"></i>`).join("")}</div>`;
  const question = (q, index) => `<div class="theone-setup-hero" data-hero="${index}">${heroes[q.key](q.options[q.pick].hero)}</div>
    <h2 class="theone-setup-title" id="theone-setup-q${index}">${escape(q.title)}</h2><p class="theone-setup-body">${escape(q.body)}</p>
    <div class="theone-setup-options" role="radiogroup" aria-labelledby="theone-setup-q${index}" style="grid-template-columns:repeat(${q.options.length},minmax(0,1fr))">${q.options.map((option, i) => `<button type="button" class="theone-setup-option" role="radio" data-question="${index}" data-option="${i}" aria-checked="${q.pick === i}"><svg viewBox="0 0 36 24" aria-hidden="true">${icons[option.icon]}</svg>${escape(option.label)}</button>`).join("")}</div>
    <p class="theone-setup-hint" data-hint="${index}" aria-live="polite">${hint(q.options[q.pick])}</p>
    <div class="theone-setup-space"></div>${dots(index)}<button type="button" class="theone-setup-go" data-next>${escape(t("setup.continue"))}${arrow}</button>`;
  const newsDots = (at2) => `<div class="theone-setup-dots" aria-hidden="true">${news.map((_, i) => `<i data-on="${i === at2}"></i>`).join("")}</div>`;
  const newsPage = (key, index, button) => `<div class="theone-setup-hero theone-setup-hero-big">${newsPictures[key]}</div>
    <h2 class="theone-setup-title">${escape(t(`setup.new.${key}`))}</h2><p class="theone-setup-body">${multiline(t(`setup.new.${key}Hint`))}</p>
    <div class="theone-setup-space"></div>${newsDots(index)}${button}`;
  const next = (label) => `<button type="button" class="theone-setup-go" data-next>${escape(label)}${arrow}</button>`;
  const pages = newsOnly ? [
    { kind: "open", html: `<div class="theone-setup-hero theone-setup-hero-cell theone-setup-hero-news">${cell(80)}<span class="theone-setup-badge">${escape(t("setup.newBadge"))} ${TOUR_EDITION}</span></div>
     <h2 class="theone-setup-title">${escape(t("setup.newTitle"))}</h2><p class="theone-setup-body">${multiline(t("setup.newBody"))}</p><div class="theone-setup-space"></div>
     ${next(t("setup.newGo"))}<button type="button" class="theone-setup-later" data-later>${escape(t("setup.newSkip"))}</button>` },
    ...news.map((key, i) => ({ kind: "news", step: i, html: newsPage(key, i, i === news.length - 1 ? `<button type="button" class="theone-setup-go" data-done>${escape(t("setup.newDone"))}${arrow}</button>` : next(t("setup.newNext"))) }))
  ] : [
    { kind: "open", html: `<div class="theone-setup-hero theone-setup-hero-cell">${cell(92)}</div>
     <h2 class="theone-setup-title theone-setup-welcome">${escape(t("setup.welcome"))} <span class="theone-setup-brand"><span>The</span>One</span></h2>
     <p class="theone-setup-body">${multiline(t("setup.welcomeBody"))}</p><div class="theone-setup-space"></div>
     <button type="button" class="theone-setup-go" data-next>${escape(t("setup.start"))}${arrow}</button><button type="button" class="theone-setup-later" data-later>${escape(t("setup.later"))}</button>` },
    ...questions.map((q, i) => ({ kind: "question", step: i, html: question(q, i) })),
    { kind: "done", html: `<div class="theone-setup-hero theone-setup-hero-cell">${cell(92)}</div><h2 class="theone-setup-title">${escape(t("setup.doneTitle"))}</h2>
     <p class="theone-setup-body">${multiline(t("setup.doneBody"))}</p><p class="theone-setup-hint" data-status>${escape(t("setup.apps"))}</p><div class="theone-setup-space"></div>
     <button type="button" class="theone-setup-go" data-finish>${escape(t("setup.finish"))}${arrow}</button>` }
  ];
  const overlay = document.createElement("div");
  if (newsOnly) overlay.dataset.whatsNew = TOUR_EDITION;
  overlay.className = "theone-setup";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", t(newsOnly ? "setup.newsLabel" : "setup.label"));
  overlay.setAttribute("translate", "no");
  overlay.innerHTML = `<button type="button" class="theone-setup-back" data-back hidden>\u2039 ${escape(t("setup.back"))}</button><p class="theone-setup-sr" aria-live="polite"></p>
    ${newsOnly ? `<button type="button" class="theone-setup-back" data-skip hidden>${escape(t("setup.newSkip"))}</button>` : ""}
    <div class="theone-setup-track">${pages.map((page) => `<section class="theone-setup-page"><div class="theone-setup-column">${page.html}</div></section>`).join("")}</div>`;
  const track = overlay.querySelector(".theone-setup-track"), back = overlay.querySelector("[data-back]");
  const sections = [...overlay.querySelectorAll(".theone-setup-page")], status = overlay.querySelector(".theone-setup-sr");
  const skip = overlay.querySelector("[data-skip]");
  let at = 0;
  const go = (index) => {
    at = index;
    const page = pages[index];
    track.style.transform = `translateX(${-100 * index}%)`;
    sections.forEach((section, i) => {
      section.inert = i !== index;
    });
    animate();
    back.hidden = index === 0 || page.kind === "done";
    if (skip) skip.hidden = index === 0 || index === pages.length - 1;
    sections[index].querySelector(".theone-setup-go")?.focus({ preventScroll: true });
    const title = sections[index].querySelector(".theone-setup-title")?.textContent ?? "";
    const where = page.kind === "news" ? t("setup.progressNews") : page.kind === "question" ? t("setup.progressSetup") : "";
    status.textContent = [title, where.replace("{n}", String((page.step ?? 0) + 1)).replace("{total}", String(page.kind === "news" ? news.length : questions.length))].filter(Boolean).join(" \xB7 ");
  };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  const paint = (time) => {
    const pose = cellFrame(time);
    for (const svg of overlay.querySelectorAll(".theone-setup-cell")) {
      svg.children[0].setAttribute("d", pose.membrane);
      svg.children[1].setAttribute("cx", pose.x.toFixed(3));
      svg.children[1].setAttribute("cy", pose.y.toFixed(3));
      svg.children[1].setAttribute("r", pose.r.toFixed(3));
    }
  };
  const animate = () => {
    cancelAnimationFrame(frame);
    if (pages[at].kind !== "open" && pages[at].kind !== "done") return;
    paint(0);
    if (motion.matches) return;
    let time = 0, last = performance.now();
    frame = requestAnimationFrame(function step(now2) {
      time += Math.min(0.05, (now2 - last) / 1e3) * 0.7;
      paint(time);
      last = now2;
      frame = requestAnimationFrame(step);
    });
  };
  motion.addEventListener("change", animate);
  const before = document.activeElement;
  const behind = [...document.body.children].filter((el) => el instanceof HTMLElement && el !== overlay && !el.inert);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    signal.removeEventListener("abort", close);
    motion.removeEventListener("change", animate);
    document.removeEventListener("keydown", keydown, true);
    for (const el of behind) el.inert = false;
    overlay.remove();
    if (before?.isConnected) before.focus({ preventScroll: true });
    onClose();
  };
  const keydown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const stops = [...back.hidden ? [] : [back], ...skip && !skip.hidden ? [skip] : [], ...sections[at].querySelectorAll("button:not([disabled])")];
    if (!stops.length) return;
    const index = stops.indexOf(document.activeElement);
    event.preventDefault();
    stops[index < 0 ? event.shiftKey ? stops.length - 1 : 0 : (index + (event.shiftKey ? stops.length - 1 : 1)) % stops.length].focus();
  };
  signal.addEventListener("abort", close, { once: true });
  const finish = async (button) => {
    button.disabled = true;
    let failed = false;
    const sort = questions.find((q) => q.key === "sort");
    if (sort) {
      try {
        const response = await fetch("/api/theone/catalog/consent", { method: "POST", signal, cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ consent: sort.pick === 0 }) });
        failed ||= !response.ok;
      } catch {
        failed = true;
      }
    }
    const side = questions.find((q) => q.key === "side"), tag = questions.find((q) => q.key === "tag");
    if (side && tag) {
      const fresh = await read("/api/theone/settings");
      try {
        const response = fresh ? await fetch("/api/theone/settings", {
          method: "PUT",
          signal,
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ values: { ...fresh.savedValues, hideTopicSessions: side.pick === 1, routeNotice: notices[tag.pick] }, revision: fresh.revision })
        }) : void 0;
        failed ||= !response?.ok;
        if (response?.ok) window.dispatchEvent(new Event("theone-settings-changed"));
      } catch {
        failed = true;
      }
    }
    if (signal.aborted) return;
    if (failed) {
      overlay.querySelector("[data-status]").textContent = t("setup.error");
      button.disabled = false;
      button.removeAttribute("data-finish");
      button.setAttribute("data-later", "");
      return;
    }
    close();
  };
  overlay.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.question !== void 0) {
      const index = Number(button.dataset.question), q = questions[index];
      q.pick = Number(button.dataset.option);
      button.parentElement.querySelectorAll("[role=radio]").forEach((radio) => radio.setAttribute("aria-checked", String(radio === button)));
      overlay.querySelector(`[data-hero="${index}"]`).innerHTML = heroes[q.key](q.options[q.pick].hero);
      const hintLine = overlay.querySelector(`[data-hint="${index}"]`);
      hintLine.innerHTML = hint(q.options[q.pick]);
      hintLine.classList.remove("theone-setup-fade");
      void hintLine.offsetWidth;
      hintLine.classList.add("theone-setup-fade");
    } else if ("next" in button.dataset) go(at + 1);
    else if ("back" in button.dataset) go(at - 1);
    else if ("later" in button.dataset || "done" in button.dataset || "skip" in button.dataset) close();
    else if ("finish" in button.dataset) void finish(button);
  });
  overlay.addEventListener("keydown", (event) => {
    const radio = event.target.closest("[role=radio]");
    if (!radio || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const radios = [...radio.parentElement.querySelectorAll("[role=radio]")];
    const next2 = radios[(radios.indexOf(radio) + (event.key === "ArrowLeft" || event.key === "ArrowUp" ? radios.length - 1 : 1)) % radios.length];
    next2.focus();
    next2.click();
  });
  document.addEventListener("keydown", keydown, true);
  document.body.append(overlay);
  for (const el of behind) el.inert = true;
  go(0);
}
var setupCss = `
.theone-setup{--s-bg:var(--dsw-alias-bg-base,#fff);--s-tx:var(--dsw-alias-label-primary,#18181b);--s-mu:var(--dsw-alias-label-tertiary,#6b6f78);--s-cap:var(--dsw-alias-label-caption,#9aa0aa);--s-neutral:var(--dsw-alias-border-l2,#00000014);
  --s-ac:#a75b1e;--s-tint:#fff5ec;--s-line:#eed3bb;--s-glow:0 0 22px 4px #ff6b001c;
  position:fixed;inset:0;z-index:10050;overflow:hidden;background:var(--s-bg);color:var(--s-tx);font-family:var(--dsw-font-family,inherit);animation:theone-setup-in .28s ease}
[data-ds-dark-theme] .theone-setup{--s-ac:#93c8f3;--s-tint:#1d2a37;--s-line:#344d64;--s-glow:0 0 22px 4px #80bae91c}
.theone-setup[data-whats-new]{--s-mu:var(--dsw-alias-label-secondary,#626672);--s-cap:var(--s-mu)}
@keyframes theone-setup-in{from{opacity:0}}
.theone-setup-track{display:flex;height:100%;transition:transform .5s cubic-bezier(.32,.72,0,1)}
.theone-setup-page{flex:0 0 100%;height:100%;box-sizing:border-box;padding:48px 24px 32px;display:flex;align-items:center;justify-content:center;overflow:auto}
/* A fixed-height column, centred: the button keeps the same place on every page however tall the window is. */
.theone-setup-column{width:min(400px,100%);height:min(580px,100%);display:flex;flex-direction:column;align-items:center}
.theone-setup-back{all:unset;position:absolute;left:20px;top:16px;z-index:1;cursor:pointer;color:var(--s-cap);font-size:13px;line-height:20px;padding:4px 8px;border-radius:8px}
.theone-setup-back:hover{color:var(--s-tx)}.theone-setup-back[hidden]{display:none}
.theone-setup-back[data-skip]{left:auto;right:20px}
.theone-setup-hero{flex:none;width:100%;height:150px;display:flex;align-items:center;justify-content:center;color:var(--s-ac)}
.theone-setup-hero>svg{width:220px;height:110px;overflow:visible}
.theone-setup-hero-cell svg{overflow:visible}
.theone-setup-hero-big{height:210px}.theone-setup-hero-big>svg{width:min(330px,100%);height:auto}
.theone-setup-hero-news{flex-direction:column;gap:16px}
.theone-setup-badge{font-size:12px;line-height:18px;color:var(--s-ac);background:var(--s-tint);box-shadow:inset 0 0 0 .5px var(--s-line);border-radius:6px;padding:2px 9px;margin-bottom:14px}
.theone-setup-title{font-size:26px;font-weight:500;letter-spacing:-.6px;line-height:1.3;margin:8px 0 8px;text-wrap:balance;text-align:center;color:var(--s-tx)}
.theone-setup-welcome{font-size:30px}
.theone-setup-brand{color:var(--s-ac)}.theone-setup-brand span{font-weight:400;font-size:.78em;color:var(--s-mu);margin-right:1px}
.theone-setup-body{font-size:14px;line-height:1.7;color:var(--s-mu);text-align:center;margin:0 0 22px;text-wrap:pretty}
.theone-setup[data-whats-new] .theone-setup-body{text-wrap:balance}
.theone-setup-options{display:grid;gap:10px;width:100%}
.theone-setup-option{all:unset;box-sizing:border-box;cursor:pointer;border-radius:12px;border:1px solid var(--s-neutral);padding:13px 6px 11px;display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--s-mu);font-size:13px;line-height:18px;transition:border-color .2s,background .2s,color .2s}
.theone-setup-option svg{width:40px;height:26px;transition:color .2s}
.theone-setup-option:hover{border-color:var(--s-line)}
.theone-setup-option[aria-checked=true]{background:var(--s-tint);border-color:color-mix(in srgb,var(--s-ac) 40%,var(--s-line));color:var(--s-tx)}
.theone-setup-option[aria-checked=true] svg{color:var(--s-ac)}
.theone-setup-hint{min-height:44px;margin:14px 0 0;text-align:center;text-wrap:pretty;font-size:13px;line-height:1.65;color:var(--s-cap)}
.theone-setup-hint b{color:var(--s-tx);font-weight:500}
.theone-setup-fade{animation:theone-setup-fade .3s ease}@keyframes theone-setup-fade{from{opacity:0}}
.theone-setup-space{flex:1;min-height:20px}
.theone-setup-go{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:9px 22px;border-radius:var(--dsw-radius-md,12px);background:var(--s-tint);border:1px solid var(--s-line);color:var(--s-ac);font-size:14px;line-height:20px;font-weight:500;box-shadow:var(--s-glow);transition:border-color .2s}
.theone-setup-go:hover{border-color:color-mix(in srgb,var(--s-ac) 40%,var(--s-line))}
.theone-setup-go:disabled{opacity:.6;cursor:default}
.theone-setup-go svg{width:13px;height:13px}
.theone-setup :is(.theone-setup-go,.theone-setup-option,.theone-setup-back,.theone-setup-later):focus-visible{outline:2px solid var(--s-ac);outline-offset:3px}
.theone-setup-later{all:unset;cursor:pointer;margin-top:14px;font-size:13px;line-height:20px;color:var(--s-cap)}.theone-setup-later:hover{color:var(--s-tx)}
.theone-setup-dots{display:flex;gap:6px;margin-bottom:18px}.theone-setup-dots i{width:5px;height:5px;border-radius:50%;background:var(--s-neutral);transition:all .3s}
.theone-setup-dots i[data-on=true]{background:var(--s-cap);width:14px;border-radius:3px}
.theone-setup-a{transform-box:fill-box;transform-origin:center}
@keyframes theone-setup-absorb{0%{opacity:0;transform:translate(0,0) scale(1)}15%{opacity:.75}75%{opacity:.85;transform:translate(var(--dx),var(--dy)) scale(.35)}85%,100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.2)}}
@keyframes theone-setup-drift{0%,100%{transform:translate(0,0)}50%{transform:translate(var(--fx),var(--fy))}}
@keyframes theone-setup-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes theone-setup-slide{0%{opacity:0;transform:translateX(-10px)}12%,82%{opacity:1;transform:none}94%,100%{opacity:0}}
@keyframes theone-setup-pop{0%,20%{opacity:0;transform:scale(.4)}32%,85%{opacity:1;transform:scale(1)}95%,100%{opacity:0}}
@keyframes theone-setup-type{0%{opacity:0;transform:translateY(5px)}10%,88%{opacity:1;transform:none}98%,100%{opacity:0}}
${tourCss}
@media(prefers-reduced-motion:reduce){.theone-setup,.theone-setup *{animation:none!important;transition:none!important}.theone-setup-a{opacity:1!important}}
@media(max-height:570px){
  .theone-setup-page{padding:40px 20px 22px}
  .theone-setup-hero-big{height:clamp(100px,30vh,165px)}
  .theone-setup-hero-big>svg{max-height:100%}
  .theone-setup-body{margin-bottom:12px}
  .theone-setup-space{min-height:10px}
}
@media(max-height:420px){
  .theone-setup[data-whats-new] .theone-setup-page{padding:36px 16px 16px}
  .theone-setup[data-whats-new] .theone-setup-hero{height:clamp(76px,29vh,120px);gap:6px}
  .theone-setup-hero-news>svg{height:min(19vh,76px)}
  .theone-setup-badge{margin-bottom:0}
  .theone-setup[data-whats-new] .theone-setup-title{font-size:22px;margin:6px 0}
  .theone-setup[data-whats-new] .theone-setup-dots{margin-bottom:12px}
}
.theone-setup-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
`;

// src/client-whats-new.ts
var path = "/api/theone/whats-new";
function ready() {
  if (document.hidden || !document.hasFocus()) return false;
  const editor = document.activeElement?.closest('input,textarea,[contenteditable]:not([contenteditable="false"])');
  if (editor && ("value" in editor ? String(editor.value) : editor.textContent)?.trim()) return false;
  return ![...document.querySelectorAll('dialog[open], [aria-modal="true"], [role="dialog"], .theone-context-menu')].some((element) => element.getClientRects().length);
}
function whatsNew(signal, show) {
  let active = false, busy = false, retired = false, won = false;
  let observer;
  const claim = async () => {
    const response = await fetch(path, {
      method: "POST",
      signal,
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ edition: TOUR_EDITION })
    });
    return response.ok && (await response.json()).show === true;
  };
  const stop = () => {
    if (!observer) return;
    observer.disconnect();
    observer = void 0;
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
    document.removeEventListener("focusout", check);
  };
  const retire = () => {
    retired = true;
    stop();
  };
  const eligible = () => active && !retired && !signal.aborted && ready();
  async function check() {
    if (busy || !eligible()) return;
    busy = true;
    try {
      if (!won) {
        const response = await fetch(path, { signal, cache: "no-store" });
        if (!response.ok) return stop();
        if ((await response.json()).pending !== TOUR_EDITION) return retire();
        if (!eligible()) return;
        won = await claim();
        if (!won) return retire();
      }
      if (!eligible()) return;
      retire();
      show();
    } catch {
      stop();
    } finally {
      busy = false;
    }
  }
  signal.addEventListener("abort", retire, { once: true });
  return {
    visit(inMainChat) {
      if (retired || signal.aborted || active === inMainChat) return;
      active = inMainChat;
      if (!active) return stop();
      window.addEventListener("focus", check);
      document.addEventListener("visibilitychange", check);
      document.addEventListener("focusout", check);
      observer = new MutationObserver(check);
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "aria-hidden"] });
      void check();
    },
    replay(button) {
      if (signal.aborted) return;
      if (!retired && !won) void claim().catch(() => {
      });
      retire();
      show(button);
    }
  };
}

// src/client-locales.ts
var zh = {
  "tasks.title": "\u6301\u7EED\u4EFB\u52A1",
  "tasks.help": "\u5728\u672C\u673A\u5B9A\u671F\u67E5\u770B\u516C\u5F00 GitHub PR \u548C CI \u6458\u8981\u3002\u6709\u65B0\u5931\u8D25\u3001\u901A\u8FC7\u6216\u5173\u95ED\u65F6\u901A\u77E5\u4E3B\u804A\u5929\u3002DSH \u5173\u95ED\u671F\u95F4\u6682\u505C\uFF0C\u542F\u52A8\u540E\u7EE7\u7EED\uFF1B\u4E0D\u4F1A\u6539\u4EE3\u7801\u3002\u5931\u8D25\u5206\u6790\u4F1A\u4F7F\u7528\u5F53\u524D\u540E\u53F0\u6A21\u578B\u3002",
  "tasks.objective": "\u60F3\u8DDF\u8FDB\u4EC0\u4E48",
  "tasks.url": "\u516C\u5F00 PR \u94FE\u63A5",
  "tasks.interval": "\u68C0\u67E5\u95F4\u9694\uFF08\u5206\u949F\uFF09",
  "tasks.budget": "\u6700\u591A\u68C0\u67E5\u6B21\u6570\uFF08\u542B\u5931\u8D25\u5C1D\u8BD5\uFF09",
  "tasks.hours": "\u6700\u591A\u6301\u7EED\u5C0F\u65F6\u6570",
  "tasks.completion": "\u5B8C\u6210\u6761\u4EF6",
  "tasks.closed": "PR \u5408\u5E76\u6216\u5173\u95ED",
  "tasks.passed": "\u5DF2\u8BFB\u53D6\u7684\u68C0\u67E5\u5168\u90E8\u901A\u8FC7\uFF0C\u6216 PR \u5173\u95ED",
  "tasks.create": "\u5F00\u59CB\u8DDF\u8FDB",
  "tasks.empty": "\u8FD8\u6CA1\u6709\u6301\u7EED\u4EFB\u52A1\u3002",
  "tasks.loadError": "\u4EFB\u52A1\u5217\u8868\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u8BF7\u68C0\u67E5 DSH \u8FDE\u63A5\u3002",
  "tasks.actionError": "\u64CD\u4F5C\u672A\u5B8C\u6210\uFF0C\u8BF7\u68C0\u67E5 PR \u94FE\u63A5\u3001\u65F6\u95F4\u548C\u6B21\u6570\u8BBE\u7F6E\uFF1B\u4EFB\u52A1\u72B6\u6001\u53EF\u80FD\u5DF2\u53D8\u5316\u3002",
  "tasks.openMain": "\u8BF7\u5148\u6253\u5F00 TheOne \u4E3B\u804A\u5929\uFF0C\u518D\u91CD\u8BD5\u3002",
  "tasks.used": "\u5DF2\u7528\u68C0\u67E5\u6B21\u6570",
  "tasks.deadline": "\u6700\u665A\u7ED3\u675F",
  "tasks.next": "\u4E0B\u6B21\u68C0\u67E5",
  "tasks.checked": "\u6700\u8FD1\u68C0\u67E5",
  "tasks.exhausted": "\u5DF2\u8FBE\u5230\u6B21\u6570\u6216\u65F6\u95F4\u4E0A\u9650\u3002\u9700\u8981\u7EE7\u7EED\u65F6\uFF0C\u8BF7\u65B0\u5EFA\u4EFB\u52A1\u3002",
  "tasks.failure": "\u672C\u6B21\u8BFB\u53D6\u6216\u5206\u6790\u5931\u8D25\u3002\u7CFB\u7EDF\u6700\u591A\u81EA\u52A8\u91CD\u8BD5\u4E24\u6B21\uFF1B\u4ECD\u5931\u8D25\u65F6\u53EF\u624B\u52A8\u6062\u590D\u3002\u516C\u5F00\u63A5\u53E3\u53EF\u80FD\u6682\u65F6\u9650\u6D41\u3002",
  "tasks.pause": "\u6682\u505C",
  "tasks.resume": "\u6062\u590D",
  "tasks.check": "\u73B0\u5728\u68C0\u67E5",
  "tasks.cancel": "\u53D6\u6D88",
  "tasks.review": "\u5230\u4E3B\u804A\u5929\u8BA8\u8BBA\u65B9\u6848",
  "tasks.state.queued": "\u7B49\u5F85\u68C0\u67E5",
  "tasks.state.running": "\u6B63\u5728\u68C0\u67E5",
  "tasks.state.paused": "\u5DF2\u6682\u505C",
  "tasks.state.waiting": "\u7B49\u5F85\u4F60\u5904\u7406",
  "tasks.state.completed": "\u5DF2\u5B8C\u6210",
  "tasks.state.failed": "\u68C0\u67E5\u5931\u8D25",
  "tasks.state.cancelled": "\u5DF2\u53D6\u6D88",
  "gateway.title": "TheOne \xB7 \u4E3B\u804A\u5929",
  "gateway.label": "\u4E3B\u804A\u5929",
  "gateway.subtitle": "\u60F3\u5230\u54EA\uFF0C\u8BF4\u5230\u54EA",
  "gateway.opening": "\u6B63\u5728\u6253\u5F00 TheOne \u4E3B\u804A\u5929\u2026",
  "gateway.error": "\u4E3B\u804A\u5929\u6682\u65F6\u65E0\u6CD5\u6253\u5F00\uFF0C\u8BF7\u68C0\u67E5 DSH \u8FDE\u63A5\u548C TheOne \u63D2\u4EF6\u72B6\u6001\u3002",
  "retry": "\u91CD\u8BD5",
  "settings.other": "\u5176\u4ED6",
  "settings.sessions": "\u4F1A\u8BDD\u663E\u793A",
  "settings.hideTopicSessions": "\u9690\u85CF\u8BDD\u9898\u4F1A\u8BDD",
  "settings.help.hideTopicSessions": "\u65B0\u5B89\u88C5\u9ED8\u8BA4\u6536\u8D77\u540E\u53F0\u8BDD\u9898\u4F1A\u8BDD\u3002\u5173\u95ED\u540E\u53EF\u5728\u4FA7\u8FB9\u680F\u663E\u793A\u3002\u8BDD\u9898\u5DE5\u4F5C\u533A\u59CB\u7EC8\u53EF\u7528\uFF0C\u666E\u901A DSH \u4F1A\u8BDD\u4E0D\u53D7\u5F71\u54CD\u3002",
  "settings.notices": "\u663E\u793A\u516C\u544A",
  "settings.advanced": "\u9AD8\u7EA7",
  "settings.experimental": "\u6D4B\u8BD5\u529F\u80FD",
  "settings.experimentalIntro": "\u6D4B\u8BD5\u529F\u80FD\uFF0C\u9ED8\u8BA4\u5173\u95ED\u3002\u66F4\u6539\u540E\u9700\u91CD\u542F\u751F\u6548\u3002",
  "settings.factLinks": "\u5171\u4EAB\u5DF2\u786E\u8BA4\u7684\u8981\u70B9",
  "settings.help.factLinks": "\u4EC5\u5728\u672C\u8F6E\u9700\u8981\u65F6\u5F15\u7528\u4F60\u786E\u8BA4\u8FC7\u7684\u8981\u70B9\uFF0C\u9644\u5E26\u7248\u672C\u548C\u51FA\u5904\u3002\u66F4\u65B0\u4E0D\u4F1A\u81EA\u52A8\u6539\u5199\u5176\u4ED6\u8BDD\u9898\u7684\u65E7\u7A3F\u3002",
  "settings.factExtraction": "\u81EA\u52A8\u8BB0\u5F55\u8981\u70B9",
  "settings.help.factExtraction": "\u9700\u5148\u5F00\u542F\u4E0A\u4E00\u9879\u3002\u6BCF\u8F6E\u7ED3\u675F\u540E\u989D\u5916\u8C03\u7528\u4E00\u6B21\u5C0F\u6A21\u578B\uFF0C\u8865\u8BB0\u9057\u6F0F\u7684\u8981\u70B9\uFF0C\u4ECD\u4EC5\u5171\u4EAB\u7ECF\u4F60\u786E\u8BA4\u7684\u5185\u5BB9\u3002",
  "settings.persistentWork": "\u6301\u7EED\u4EFB\u52A1",
  "settings.help.persistentWork": "\u6301\u7EED\u8DDF\u8E2A GitHub PR \u7684\u68C0\u67E5\u7ED3\u679C\uFF0C\u6709\u53D8\u5316\u65F6\u5728\u4E3B\u804A\u5929\u901A\u77E5\u3002\u53EA\u8BFB\uFF0C\u4E0D\u4FEE\u6539\u4EE3\u7801\u3002",
  "settings.help.notices": "\u4EC5\u5728\u8BBE\u7F6E\u9875\u67E5\u770B\u516C\u544A\u3002",
  "notice.label": "\u516C\u544A",
  "notice.more": "\u67E5\u770B\u8BE6\u60C5",
  "notice.ok": "\u77E5\u9053\u4E86",
  "notice.close": "\u5173\u95ED\u8FD9\u6761\u516C\u544A",
  "bg.label": "\u540E\u53F0",
  "bg.follow": "\u9ED8\u8BA4",
  "bg.title": "\u540E\u53F0\u6A21\u578B\uFF1A\u5206\u914D\u8BDD\u9898\u548C\u5E72\u6D3B\u90FD\u7528\u5B83",
  "bg.followItem": "\u8DDF\u968F DSH \u9ED8\u8BA4\u6A21\u578B",
  "bg.hint": "\u540E\u53F0\u6A21\u578B\uFF1A{model}\u3002TheOne \u5206\u914D\u8BDD\u9898\u548C\u540E\u53F0\u5E72\u6D3B\u90FD\u7528\u8FD9\u4E2A\u6A21\u578B\u3002",
  "bg.hintFollow": "\u540E\u53F0\u6A21\u578B\uFF1A{model}\uFF08\u8DDF\u968F DSH \u9ED8\u8BA4\u6A21\u578B\uFF09\u3002\u70B9\u51FB\u53EF\u4EE5\u56FA\u5B9A\u4E3A\u5176\u4ED6\u6A21\u578B\u3002",
  "bg.search": "\u641C\u7D22\u6A21\u578B",
  "bg.none": "\u6CA1\u6709\u5339\u914D\u7684\u6A21\u578B",
  "bg.error": "\u540E\u53F0\u6A21\u578B\u6CA1\u6709\u5207\u6362\u6210\u529F\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "update.available": "\u66F4\u65B0",
  "update.installing": "\u66F4\u65B0\u4E2D\u2026",
  "update.restart": "\u91CD\u542F\u751F\u6548",
  "update.waiting": "\u65B0\u7248\u672C",
  "update.waitingHint": "\u6709\u65B0\u7248\u672C {latest}\uFF0C\u53D1\u5E03\u8FD8\u4E0D\u6EE1 24 \u5C0F\u65F6\u3002\u70B9\u51FB\u67E5\u770B\u5982\u4F55\u73B0\u5728\u5B89\u88C5\u3002",
  "age.title": "\u65B0\u7248\u672C\u53D1\u5E03\u8FD8\u4E0D\u6EE1 24 \u5C0F\u65F6",
  "age.why": "DSH \u7528 pnpm \u5B89\u88C5\u63D2\u4EF6\uFF0C\u5B83\u9ED8\u8BA4\u53EA\u5B89\u88C5\u53D1\u5E03\u6EE1 24 \u5C0F\u65F6\u7684\u7248\u672C\uFF0C\u7528\u6765\u9632\u8303\u88AB\u7BE1\u6539\u7684\u65B0\u5305\u3002TheOne {version} \u521A\u53D1\u5E03\u4E0D\u4E45\uFF0C\u6240\u4EE5\u6682\u65F6\u88C5\u4E0D\u4E0A\u3002",
  "age.allowHow": "\u4F60\u53EF\u4EE5\u53EA\u4E3A TheOne \u653E\u884C\uFF1A\u5728\u8FD9\u4E2A DSH \u914D\u7F6E\u7684 pnpm \u8BBE\u7F6E\uFF08pnpm-workspace.yaml\uFF09\u91CC\u628A dsh-theone \u52A0\u5165\u4F8B\u5916\uFF0C\u7136\u540E\u7ACB\u5373\u5B89\u88C5\u3002\u5176\u4ED6\u63D2\u4EF6\u4ECD\u7136\u53D7 24 \u5C0F\u65F6\u89C4\u5219\u4FDD\u62A4\u3002",
  "age.cannot": "\u5F53\u524D\u65E0\u6CD5\u81EA\u52A8\u4FEE\u6539\u8FD9\u4E2A DSH \u914D\u7F6E\u7684 pnpm \u8BBE\u7F6E\u3002\u53EF\u4EE5\u7B49\u5B83\u6EE1 24 \u5C0F\u65F6\uFF0C\u6216\u6539\u7528 GitHub \u5730\u5740\u91CD\u65B0\u5B89\u88C5\u3002",
  "age.readyAt": "\u4E0D\u653E\u884C\u7684\u8BDD\uFF0C{time} \u4E4B\u540E\u5C31\u80FD\u76F4\u63A5\u66F4\u65B0\u3002",
  "age.wait": "\u7B49\u6EE1 24 \u5C0F\u65F6",
  "age.allow": "\u653E\u884C\u5E76\u66F4\u65B0",
  "age.ok": "\u77E5\u9053\u4E86",
  "update.reloading": "\u6B63\u5728\u91CD\u65B0\u52A0\u8F7D\u2026",
  "update.reloadingHint": "TheOne \u6B63\u5728\u7528\u65B0\u7248\u672C\u91CD\u65B0\u52A0\u8F7D\uFF0CDSH \u4E0D\u9700\u8981\u91CD\u542F\uFF1B\u5B8C\u6210\u540E\u9875\u9762\u4F1A\u81EA\u52A8\u5237\u65B0\u3002",
  "update.busy": "\u6709\u56DE\u590D\u6B63\u5728\u8FDB\u884C\uFF0C\u7B49\u5B83\u7ED3\u675F\u540E\u518D\u70B9\u66F4\u65B0\u3002",
  "update.tooNew": "DSH \u7684\u5B89\u5168\u7B56\u7565\u53EA\u5141\u8BB8\u5B89\u88C5\u53D1\u5E03\u6EE1 24 \u5C0F\u65F6\u7684\u7248\u672C\uFF0C\u8FD9\u4E00\u7248\u8FD8\u592A\u65B0\u3002\u8FC7\u4E00\u9635\u518D\u70B9\u4E00\u6B21\u5373\u53EF\u3002",
  "update.network": "\u8FDE\u4E0D\u4E0A\u4E0B\u8F7D\u6E90\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u70B9\u51FB\u91CD\u8BD5\u3002",
  "update.otherAge": "pnpm \u62D2\u7EDD\u5B89\u88C5\uFF1A{names} \u4E5F\u662F\u53D1\u5E03\u4E0D\u6EE1 24 \u5C0F\u65F6\u7684\u7248\u672C\uFF0C\u4E0D\u5F52 TheOne \u653E\u884C\u3002\u7B49\u5B83\u6EE1 24 \u5C0F\u65F6\u540E\u518D\u70B9\u4E00\u6B21\u3002",
  "update.ageStill": "\u5DF2\u4E3A TheOne \u653E\u884C\uFF0Cpnpm \u4ECD\u7136\u62D2\u7EDD\uFF1A{detail}\u3002\u5B8C\u6574\u65E5\u5FD7\u5728 DSH \u914D\u7F6E\u76EE\u5F55\u7684 .plugin-manager/logs \u91CC\u3002",
  "update.failed": "\u66F4\u65B0\u5931\u8D25",
  "update.hint": "\u5F53\u524D {current}\uFF0C\u53EF\u66F4\u65B0\u5230 {latest}\u3002\u70B9\u51FB\u4E00\u952E\u66F4\u65B0\uFF0C\u4E0D\u7528\u91CD\u542F DSH\u3002",
  "update.manualHint": "\u5F53\u524D {current}\uFF0C\u6700\u65B0 {latest}\u3002\u8FD9\u4EFD\u63D2\u4EF6\u4E0D\u662F\u4ECE GitHub \u6216 npm \u5B89\u88C5\u7684\uFF0C\u8BF7\u5728\u300C\u63D2\u4EF6\u300D\u9875\u9762\u91CD\u65B0\u5B89\u88C5\u3002",
  "update.restartHint": "\u5DF2\u66F4\u65B0\uFF0C\u91CD\u542F DSH \u540E\u751F\u6548\u3002",
  "update.failedHint": "\u66F4\u65B0\u6CA1\u6709\u5B8C\u6210\uFF08{error}\uFF09\u3002\u70B9\u51FB\u91CD\u8BD5\uFF0C\u6216\u5728\u300C\u63D2\u4EF6\u300D\u9875\u9762\u91CD\u65B0\u5B89\u88C5\u3002",
  "settings.title": "TheOne \u8BBE\u7F6E",
  "settings.update": "\u66F4\u65B0",
  "settings.updateCurrent": "\u5F53\u524D\u7248\u672C {current}",
  "settings.updateLatest": "\u5DF2\u662F\u6700\u65B0\u7248\u672C\u3002",
  "settings.updateUnknown": "\u5C1A\u672A\u68C0\u67E5\u66F4\u65B0\u3002",
  "settings.updateChecking": "\u6B63\u5728\u68C0\u67E5\u2026",
  "settings.updateCheckFailed": "\u68C0\u67E5\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002",
  "settings.updateCheck": "\u68C0\u67E5\u66F4\u65B0",
  "settings.updateInstall": "\u66F4\u65B0",
  "settings.weixin": "\u5FAE\u4FE1",
  "settings.weixinIntro": "\u626B\u7801\u7ED1\u5B9A\u4E2A\u4EBA\u5FAE\u4FE1\u3002\u7ED1\u5B9A\u540E\uFF0C\u5FAE\u4FE1\u4E2D\u53D1\u9001\u7684\u6D88\u606F\u7B49\u540C\u4E8E\u4E3B\u804A\u5929\u6D88\u606F\uFF0C\u56DE\u590D\u540C\u6B65\u53D1\u56DE\u5FAE\u4FE1\u3002\u4EC5\u54CD\u5E94\u626B\u7801\u672C\u4EBA\u3002",
  "settings.weixinNote": "\u9700\u4FDD\u6301 DSH \u8FD0\u884C\u3002",
  "settings.weixinBind": "\u626B\u7801\u7ED1\u5B9A",
  "settings.weixinScan": "\u8BF7\u4F7F\u7528\u624B\u673A\u5FAE\u4FE1\u626B\u63CF\u4E8C\u7EF4\u7801\u3002",
  "settings.weixinScanned": "\u5DF2\u626B\u7801\uFF0C\u8BF7\u5728\u624B\u673A\u4E0A\u786E\u8BA4\u3002",
  "settings.weixinVerify": "\u8BF7\u8F93\u5165\u624B\u673A\u4E0A\u663E\u793A\u7684\u9A8C\u8BC1\u7801\uFF1A",
  "settings.weixinVerifySubmit": "\u63D0\u4EA4",
  "settings.weixinCancel": "\u53D6\u6D88",
  "settings.weixinFailed": "\u7ED1\u5B9A\u5931\u8D25\uFF08{reason}\uFF09\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "settings.remoteOnline": "\u5DF2\u8FDE\u63A5 \xB7 \u8D26\u53F7 {account}",
  "settings.remoteConnecting": "\u6B63\u5728\u8FDE\u63A5 \xB7 \u8D26\u53F7 {account}",
  "settings.remotePaused": "\u767B\u5F55\u6682\u88AB\u62D2\u7EDD\uFF0C{minutes} \u5206\u949F\u540E\u81EA\u52A8\u91CD\u8BD5 \xB7 \u8D26\u53F7 {account}",
  "settings.weixinExpired": "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u626B\u7801\u3002",
  "settings.remoteOff": "\u5DF2\u6682\u505C\u63A5\u6536 \xB7 \u8D26\u53F7 {account}",
  "settings.remotePause": "\u6682\u505C\u63A5\u6536",
  "settings.remoteResume": "\u6062\u590D\u63A5\u6536",
  "settings.remoteLogout": "\u9000\u51FA\u767B\u5F55",
  "settings.weixinRescan": "\u91CD\u65B0\u626B\u7801",
  "settings.remoteError": "\u65E0\u6CD5\u8BFB\u53D6\u8FDE\u63A5\u72B6\u6001\u3002",
  "settings.remoteLastError": "\u6700\u8FD1\u9519\u8BEF\uFF1A{error}",
  "settings.remoteConnect": "\u8FDE\u63A5",
  "settings.telegram": "Telegram",
  "settings.telegramIntro": "\u7ED1\u5B9A\u4E2A\u4EBA Telegram \u673A\u5668\u4EBA\u3002\u7ED1\u5B9A\u540E\uFF0C\u53D1\u7ED9\u673A\u5668\u4EBA\u7684\u6D88\u606F\u7B49\u540C\u4E8E\u4E3B\u804A\u5929\u6D88\u606F\uFF0C\u56DE\u590D\u540C\u6B65\u53D1\u56DE Telegram\u3002\u4EC5\u54CD\u5E94\u5B8C\u6210\u914D\u5BF9\u7684\u7528\u6237\u3002",
  "settings.telegramToken": "\u5728 Telegram \u4E2D\u5411 @BotFather \u53D1\u9001 /newbot \u521B\u5EFA\u673A\u5668\u4EBA\uFF0C\u7136\u540E\u7C98\u8D34\u8FD4\u56DE\u7684 token\uFF1A",
  "settings.telegramTokenInvalid": "token \u65E0\u6548\uFF0C\u8BF7\u4ECE @BotFather \u91CD\u65B0\u590D\u5236\u3002",
  "settings.telegramUnreachable": "\u65E0\u6CD5\u8FDE\u63A5 Telegram\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216\u4EE3\u7406\u540E\u91CD\u8BD5\u3002",
  "settings.telegramPair": "\u626B\u63CF\u4E8C\u7EF4\u7801\u6253\u5F00 {bot} \u5E76\u70B9\u51FB\u300C\u5F00\u59CB\u300D\uFF0C\u6216\u5728 Telegram \u4E2D\u5411 {bot} \u53D1\u9001 /start {code}\u3002\u9996\u4E2A\u53D1\u9001\u914D\u5BF9\u7801\u7684\u7528\u6237\u5C06\u6210\u4E3A\u673A\u5668\u4EBA\u7684\u6240\u6709\u8005\u3002",
  "settings.telegramPairScan": "\u626B\u7801\u6253\u5F00\u673A\u5668\u4EBA",
  "settings.telegramWaiting": "\u7B49\u5F85\u914D\u5BF9 \xB7 \u673A\u5668\u4EBA {account}",
  "settings.telegramExpired": "token \u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u586B\u5199\u3002",
  "settings.telegramNote": "token \u4EC5\u4FDD\u5B58\u5728\u672C\u673A\u3002\u9700\u4FDD\u6301 DSH \u8FD0\u884C\u3002",
  "settings.imessage": "iMessage",
  "settings.imessageIntro": "\u5728 Mac \u4E0A\uFF0C\u7528\u624B\u673A\u53F7\u6216 Apple ID \u5411\u672C\u673A\u53D1\u9001 iMessage\uFF0C\u6D88\u606F\u7B49\u540C\u4E8E\u4E3B\u804A\u5929\u6D88\u606F\uFF0C\u56DE\u590D\u901A\u8FC7\u300C\u4FE1\u606F\u300D\u53D1\u56DE\u3002\u4EC5\u54CD\u5E94\u586B\u5199\u7684\u53F7\u7801\u3002",
  "settings.imessageUnsupported": "iMessage \u4EC5\u652F\u6301 macOS\uFF0C\u9700\u5728\u5DF2\u767B\u5F55\u300C\u4FE1\u606F\u300D\u7684 Mac \u4E0A\u8FD0\u884C DSH\u3002",
  "settings.imessageHandle": "\u7528\u4E8E\u53D1\u9001\u6D88\u606F\u7684\u624B\u673A\u53F7\u6216 Apple ID\uFF1A",
  "settings.imessageHandleInvalid": "\u8BF7\u8F93\u5165\u624B\u673A\u53F7\u6216\u90AE\u7BB1\u5F62\u5F0F\u7684 Apple ID\u3002",
  "settings.imessageNoAccess": "\u65E0\u6CD5\u8BFB\u53D6\u300C\u4FE1\u606F\u300D\u6570\u636E\u3002\u8BF7\u5728\u300C\u7CFB\u7EDF\u8BBE\u7F6E \u2192 \u9690\u79C1\u4E0E\u5B89\u5168\u6027 \u2192 \u5B8C\u5168\u78C1\u76D8\u8BBF\u95EE\u6743\u9650\u300D\u4E2D\u5141\u8BB8\u8FD0\u884C DSH \u7684\u7A0B\u5E8F\uFF0C\u7136\u540E\u91CD\u8BD5\u3002",
  "settings.imessageNote": "\u9996\u6B21\u56DE\u590D\u65F6\uFF0C\u8BF7\u5728 macOS \u5F39\u7A97\u4E2D\u5141\u8BB8\u63A7\u5236\u300C\u4FE1\u606F\u300D\u3002Mac \u7761\u7720\u6216 DSH \u9000\u51FA\u65F6\u65E0\u6CD5\u63A5\u6536\u6D88\u606F\u3002",
  "settings.menu": "\u8BBE\u7F6E",
  "settings.save": "\u4FDD\u5B58\u8BBE\u7F6E",
  "settings.saving": "\u6B63\u5728\u4FDD\u5B58\u2026",
  "settings.saved": "\u5DF2\u4FDD\u5B58\u3002",
  "settings.restart": "\u5DF2\u4FDD\u5B58\u3002\u90E8\u5206\u8BBE\u7F6E\u9700\u91CD\u542F DSH \u751F\u6548\u3002",
  "settings.unsaved": "\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539",
  "settings.reset": "\u64A4\u9500\u4FEE\u6539",
  "settings.saveError": "\u4FDD\u5B58\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u548C DSH \u8FDE\u63A5\u540E\u91CD\u8BD5\u3002",
  "settings.conflict": "\u914D\u7F6E\u5DF2\u5728\u5176\u4ED6\u9875\u9762\u4FEE\u6539\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u540E\u518D\u4FDD\u5B58\u3002",
  "settings.contextsUnreadable": "\u65E0\u6CD5\u8BFB\u53D6\u8BDD\u9898\u76EE\u5F55\u6587\u4EF6\uFF0C\u8BF7\u68C0\u67E5\u8DEF\u5F84\u548C JSON \u683C\u5F0F\u3002",
  "settings.reload": "\u91CD\u65B0\u8BFB\u53D6\u914D\u7F6E",
  "settings.llm": "LLM \u667A\u80FD\u5224\u65AD",
  "settings.rules": "\u89C4\u5219\u5224\u65AD",
  "settings.loading": "\u6B63\u5728\u8BFB\u53D6\u914D\u7F6E\u2026",
  "settings.error": "\u65E0\u6CD5\u8BFB\u53D6\u914D\u7F6E\uFF0C\u8BF7\u68C0\u67E5 DSH \u8FDE\u63A5\u3002",
  "settings.follow": "\u8DDF\u968F DSH",
  "settings.none": "\u672A\u8BBE\u7F6E",
  "settings.on": "\u5F00\u542F",
  "settings.off": "\u5173\u95ED",
  "settings.seconds": "{count} \u79D2",
  "settings.secondsUnit": "\u79D2",
  "settings.modelUnavailable": "\u6A21\u578B\u4FE1\u606F\u4E0D\u53EF\u7528\uFF0C\u8BF7\u68C0\u67E5 DSH \u6A21\u578B\u914D\u7F6E\u3002",
  "settings.models": "\u6A21\u578B\u4E0E\u8DEF\u7531",
  "settings.history": "\u5386\u53F2\u6574\u7406",
  "settings.linkage": "\u8BDD\u9898\u8054\u52A8",
  "settings.linkScope": "\u8054\u52A8\u8303\u56F4",
  "settings.help.linkScope": "\u4EC5\u5728\u4F60\u8981\u6C42\u65F6\u501F\u7528\u6307\u5B9A\u5185\u5BB9\uFF0C\u4F8B\u5982\u65E5\u671F\u6216\u683C\u5F0F\u3002\u8BBE\u4E3A\u300C\u4E0D\u5171\u4EAB\u300D\u6216\u89E3\u9664\u5173\u8054\u540E\uFF0C\u5176\u4ED6\u8BDD\u9898\u65E0\u6CD5\u518D\u5F15\u7528\u5B83\u3002",
  "settings.routeNotice": "\u8BDD\u9898\u63D0\u793A",
  "settings.help.routeNotice": "\u4E3B\u804A\u5929\u4E2D\u663E\u793A\u6D88\u606F\u6240\u5C5E\u8BDD\u9898\u7684\u65B9\u5F0F\u3002",
  "settings.scope.off": "\u5173\u95ED",
  "settings.scope.workspace": "\u4EC5\u540C\u4E00\u5DE5\u4F5C\u533A",
  "settings.scope.auto": "\u6309\u672C\u8F6E\u9700\u8981\u5F15\u7528",
  "settings.notice.hidden": "\u9690\u85CF",
  "settings.notice.switch": "\u4EC5\u5207\u6362\u65F6\u663E\u793A",
  "settings.notice.all": "\u5168\u90E8\u663E\u793A",
  "settings.workerProvider": "\u56FA\u5B9A\u6A21\u578B\u670D\u52A1\u5546",
  "settings.workerModel": "\u56FA\u5B9A\u6A21\u578B\u540D\u79F0",
  "settings.routerMode": "\u8DEF\u7531\u5224\u65AD\u65B9\u5F0F",
  "settings.historyCatalog": "\u5141\u8BB8\u6574\u7406\u65E7\u4F1A\u8BDD",
  "settings.catalogIntervalMs": "\u5386\u53F2\u8865\u626B\u95F4\u9694",
  "settings.maxDescriptorChars": "\u8BDD\u9898\u6458\u8981\u957F\u5EA6\u4E0A\u9650",
  "settings.maxResponseChars": "\u5355\u6B65\u56DE\u590D\u957F\u5EA6\u4E0A\u9650",
  "settings.databasePath": "\u8BDD\u9898\u76EE\u5F55\u6570\u636E\u5E93\u4F4D\u7F6E",
  "settings.contextsPath": "\u4EBA\u5DE5\u8BDD\u9898\u76EE\u5F55\u6587\u4EF6",
  "settings.gatewayKey": "\u4E3B\u5165\u53E3\u6807\u8BC6",
  "settings.help.workerProvider": "\u56FA\u5B9A\u540E\u53F0\u4F7F\u7528\u7684\u6A21\u578B\u670D\u52A1\u5546\u3002\u7559\u7A7A\u5219\u8DDF\u968F DSH\u3002",
  "settings.help.workerModel": "\u7528\u4E8E\u8BDD\u9898\u5206\u914D\u548C\u540E\u53F0\u4EFB\u52A1\u7684\u6A21\u578B\u3002",
  "settings.help.routerMode": "\u9009\u62E9\u7531\u6A21\u578B\u6216\u89C4\u5219\u5224\u65AD\u6D88\u606F\u6240\u5C5E\u8BDD\u9898\u3002",
  "settings.help.historyCatalog": "\u5728\u8BDD\u9898\u5DE5\u4F5C\u533A\u6216\u8BBE\u7F6E\u5411\u5BFC\u4E2D\u540C\u610F\u540E\uFF0C\u624D\u4F1A\u6574\u7406\u65E7\u4F1A\u8BDD\u3002\u5173\u95ED\u540E\u4FDD\u7559\u5DF2\u6574\u7406\u7684\u5185\u5BB9\u3002",
  "settings.help.catalogIntervalMs": "\u68C0\u67E5\u65B0\u4F1A\u8BDD\u7684\u95F4\u9694\uFF0C\u6700\u5C11 10 \u79D2\u3002",
  "settings.help.maxDescriptorChars": "\u4F20\u7ED9\u8BDD\u9898\u7684\u8BF4\u660E\u5B57\u6570\u4E0A\u9650\uFF0C\u6700\u5C11 128\u3002",
  "settings.help.maxResponseChars": "\u540E\u53F0\u5355\u6B65\u56DE\u590D\uFF08\u542B\u601D\u8003\uFF09\u7684\u5B57\u6570\u4E0A\u9650\uFF0C\u6700\u5C11 128\u3002",
  "settings.help.databasePath": "\u5B58\u50A8\u8BDD\u9898\u3001\u5206\u7EC4\u548C\u8DEF\u7531\u8BB0\u5F55\uFF0C\u539F\u59CB\u804A\u5929\u7531 DSH \u4FDD\u5B58\u3002\u5982\u9700\u66F4\u6362\u4F4D\u7F6E\uFF0C\u8BF7\u8BBE\u7F6E\u73AF\u5883\u53D8\u91CF THEONE_DATABASE_PATH \u5E76\u91CD\u542F DSH\u3002",
  "settings.help.contextsPath": "\u53EF\u9009\u3002\u5BFC\u5165\u81EA\u5B9A\u4E49\u8BDD\u9898\u76EE\u5F55\uFF08JSON\uFF09\u3002\u6E05\u7A7A\u6B64\u9879\u4E0D\u4F1A\u5220\u9664\u5DF2\u5BFC\u5165\u7684\u8BDD\u9898\u3002",
  "settings.help.gatewayKey": "\u7528\u4E8E\u533A\u5206\u4E3B\u804A\u5929\u5165\u53E3\uFF0C\u901A\u5E38\u4FDD\u6301 default\u3002\u4EC5\u53EF\u901A\u8FC7\u73AF\u5883\u53D8\u91CF THEONE_GATEWAY_KEY \u4FEE\u6539\u3002",
  "gateway.showTopics": "\u663E\u793A\u8BDD\u9898\u6C14\u6CE1",
  "gateway.hideTopics": "\u9690\u85CF\u8BDD\u9898\u6C14\u6CE1",
  "catalog.title": "\u8BDD\u9898\u5DE5\u4F5C\u533A",
  "foam.more": "\u8FD8\u6709 {n} \u4E2A\u8BDD\u9898 \xB7 \u70B9\u5F00\u770B\u5168\u90E8",
  "foam.running": "\u6B63\u5728\u56DE\u7B54 {s} \u79D2",
  "foam.queued": "\u6392\u961F\u4E2D",
  "foam.answered": "\u7B54\u597D\u4E86\uFF0C\u8FD8\u6CA1\u5728\u4E3B\u804A\u5929\u663E\u793A",
  "foam.waiting": "\u5728\u7B49\u4F60\u56DE\u7B54",
  "foam.failed": "\u8FD9\u6B21\u6CA1\u6709\u5B8C\u6210",
  "foam.menuAnswer": "\u6253\u5F00\u4E3B\u804A\u5929",
  "foam.offer": "\u53EF\u80FD\u662F\u8FD9\u4E2A\u8BDD\u9898 \xB7 \u70B9\u5F00\u53EF\u4EE5\u628A\u6D88\u606F\u6362\u8FC7\u6765",
  "foam.rerouteBusy": "TheOne \u6B63\u5FD9\uFF0C\u7A7A\u4E0B\u6765\u540E\u518D\u70B9\u4E00\u6B21",
  "foam.rerouteFailed": "\u6CA1\u6362\u6210\uFF0C\u518D\u70B9\u4E00\u6B21\u8BD5\u8BD5",
  "foam.actionFailed": "\u6CA1\u505A\u6210\uFF0C\u7A0D\u540E\u518D\u8BD5",
  "foam.mergeFailed": "\u8FD9\u6B21\u6CA1\u5408\u5E76\u6210",
  "foam.mergeConflict": "\u548C\u53E6\u4E00\u4E2A\u5408\u5E76\u51B2\u7A81",
  "foam.mergeBusy": "TheOne \u6B63\u5FD9\uFF0C\u6CA1\u5408\u5E76\u6210",
  "foam.mergeExpired": "\u7B49\u5F97\u592A\u4E45\uFF0C\u6CA1\u5408\u5E76\u6210",
  "foam.pickMerging": "\u6B63\u5728\u5408\u5E76",
  "foam.mergeHold": "\u505C\u4F4F\uFF0C\u5C31\u5E76\u8FDB\u300C{name}\u300D",
  "foam.undo": "\u64A4\u9500\u5408\u5E76",
  "foam.menuCancelMerge": "\u53D6\u6D88\u5408\u5E76",
  "foam.menuUnmerge": "\u64A4\u9500\u5408\u5E76\u300C{name}\u300D",
  "foam.asking": "\u4E3B\u804A\u5929\u5728\u95EE\u4F60\u662F\u4E0D\u662F\u8FD9\u4E2A\u8BDD\u9898",
  "foam.bond": "TheOne \u7A7A\u4E0B\u6765\u540E\u548C\u300C{name}\u300D\u5408\u5E76",
  "foam.dropMain": "\u4E3B\u804A\u5929\u63A5\u7740\u804A\u300C{name}\u300D",
  "foam.dropMerge": "\u677E\u624B\uFF0C\u5E76\u8FDB\u300C{name}\u300D",
  "foam.dropMergeLater": "\u677E\u624B\uFF0CTheOne \u7A7A\u4E0B\u6765\u540E\u5E76\u8FDB\u300C{name}\u300D",
  "foam.dropSession": "\u628A\u8FD9\u4E2A\u4F1A\u8BDD\u5173\u8054\u8FDB\u300C{name}\u300D",
  "foam.busyFling": "\u6B63\u5728\u56DE\u7B54\uFF0C\u7B54\u5B8C\u624D\u80FD\u653E\u4E00\u8FB9",
  "foam.currentFling": "\u4E3B\u804A\u5929\u6B63\u5728\u8FD9\u4E2A\u8BDD\u9898\u91CC",
  "foam.menuContinue": "\u5728\u4E3B\u804A\u5929\u63A5\u7740\u804A",
  "foam.menuOpen": "\u6253\u5F00\u8BDD\u9898",
  "foam.menuAside": "\u5148\u653E\u4E00\u8FB9",
  "foam.menuDelete": "\u5220\u9664\u8BDD\u9898",
  "foam.menuStop": "\u505C\u6B62",
  "foam.menuCancel": "\u53D6\u6D88\u6392\u961F",
  "foam.menuShowNow": "\u6253\u5F00\u4E3B\u804A\u5929",
  "foam.menuWorkspace": "\u6253\u5F00\u8BDD\u9898\u5DE5\u4F5C\u533A",
  "foam.menuReroute": "\u628A\u521A\u624D\u7684\u6D88\u606F\u6362\u5230\u8FD9\u91CC",
  "foam.menuMergeInto": "\u5408\u5E76\u5230\u2026",
  "foam.mergeIntoPick": "\u5E76\u8FDB\u54EA\u4E2A\u8BDD\u9898",
  "foam.allTopics": "\u6240\u6709\u8BDD\u9898",
  "foam.allWaiting": "{n} \u4E2A\u5728\u7B49\u4F60",
  "foam.filter": "\u7B5B\u9009\u8BDD\u9898",
  "foam.noMatch": "\u6CA1\u6709\u5BF9\u5F97\u4E0A\u7684\u8BDD\u9898",
  "foam.statusCurrent": "\u4E3B\u804A\u5929\u5728\u8FD9\u4E2A\u8BDD\u9898\u91CC",
  "foam.statusAside": "\u5148\u653E\u5728\u4E00\u8FB9",
  "foam.statusRouting": "\u6B63\u5728\u5206\u914D",
  "foam.statusStarting": "\u6B63\u5728\u5F00\u59CB",
  "foam.statusRunning": "\u6B63\u5728\u56DE\u7B54",
  "foam.statusRecovering": "\u6B63\u5728\u6062\u590D",
  "foam.statusQueued": "\u6392\u961F\u4E2D",
  "foam.queueCapacity": "\u6392\u961F\u4E2D \xB7 \u7B49\u7A7A\u4F4D",
  "foam.queueTopic": "\u6392\u961F\u4E2D \xB7 \u7B49\u8FD9\u4E2A\u8BDD\u9898\u4E0A\u4E00\u6761\u7B54\u5B8C",
  "foam.queueProject": "\u6392\u961F\u4E2D \xB7 \u540C\u4E00\u9879\u76EE\u5728\u5FD9",
  "foam.statusAnswered": "\u7B54\u597D\u4E86\uFF0C\u8FD8\u6CA1\u5728\u4E3B\u804A\u5929\u663E\u793A",
  "foam.statusQuestion": "\u5728\u7B49\u4F60\u56DE\u7B54",
  "foam.statusApproval": "\u5728\u7B49\u4F60\u6279\u51C6",
  "foam.statusWaiting": "\u5728\u7B49\u4F60",
  "foam.statusFailed": "\u8FD9\u6B21\u6CA1\u6709\u5B8C\u6210",
  "foam.dupMenu": "\u53EF\u80FD\u548C\u300C{name}\u300D\u91CD\u590D\u2026",
  "foam.dupTip": "\u53EF\u80FD\u548C\u300C{name}\u300D\u91CD\u590D",
  "foam.dupTitle": "\u53EF\u80FD\u662F\u540C\u4E00\u4EF6\u4E8B",
  "foam.dupInto": "\u5E76\u8FDB\u300C{name}\u300D",
  "foam.dupNo": "\u4E0D\u662F\u4E00\u56DE\u4E8B",
  "foam.dupLater": "\u7A0D\u540E",
  "catalog.subtitle": "\u76F8\u5173\u7684\u4E8B\u653E\u5728\u4E00\u8D77\uFF0C\u56DE\u4E3B\u804A\u5929\u63A5\u7740\u804A\u3002",
  "catalog.figTopics": "\u4E2A\u8BDD\u9898",
  "catalog.figGroups": "\u5DE5\u4F5C\u533A",
  "catalog.figKept": "\u6CA1\u88AB\u66F4\u6B63",
  "catalog.refresh": "\u6574\u7406\u5386\u53F2",
  "link.label": "\u5173\u8054\uFF1A",
  "link.none": "\u6682\u65E0\u5173\u8054\u8BDD\u9898",
  "link.add": "\uFF0B \u5173\u8054\u8BDD\u9898",
  "link.remove": "\u89E3\u9664\u5173\u8054\uFF08\u4EE5\u540E\u4E0D\u518D\u81EA\u52A8\u5173\u8054\uFF09",
  "link.private": "\u4E0D\u5171\u4EAB",
  "link.privateHint": "\u8FD9\u4E2A\u8BDD\u9898\u7684\u5185\u5BB9\u4E0D\u4F1A\u4F5C\u4E3A\u53C2\u8003\u63D0\u4F9B\u7ED9\u5176\u4ED6\u8BDD\u9898",
  "link.clearLearned": "\u6E05\u7A7A\u5B66\u5230\u7684\u5173\u8054",
  "link.clearLearnedHint": "\u5FD8\u8BB0\u81EA\u52A8\u5B66\u5230\u7684\u5173\u8054\uFF0C\u4FDD\u7559\u4F60\u624B\u52A8\u8BBE\u7F6E\u7684\u5173\u8054\u548C\u89E3\u9664",
  "link.off": "\u8BDD\u9898\u8054\u52A8\u5DF2\u5173\u95ED\uFF0C\u53EF\u5728 TheOne \u8BBE\u7F6E\u4E2D\u5F00\u542F\u3002",
  "link.error": "\u5173\u8054\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "link.reason.manual": "\u624B\u52A8\u5173\u8054",
  "link.reason.workspace": "\u540C\u4E00\u8BDD\u9898\u5DE5\u4F5C\u533A",
  "link.reason.project": "\u540C\u4E00\u9879\u76EE\u76EE\u5F55",
  "link.reason.entities": "\u6D89\u53CA\u76F8\u540C\u7684\u4E8B\u7269",
  "link.reason.learned": "\u7ECF\u5E38\u4E00\u8D77\u4F7F\u7528",
  "link.reason.request": "\u540C\u65F6\u88AB\u63D0\u5230",
  "catalog.reading": "\u6B63\u5728\u8BFB\u53D6\u8BDD\u9898\u2026",
  "catalog.counts": "{topics} \u4E2A\u8BDD\u9898 \xB7 {groups} \u4E2A\u5206\u7EC4",
  "catalog.indexing": "\u6B63\u5728\u6574\u7406\u5386\u53F2\u2026",
  "catalog.pending": "\u8FD8\u6709 {count} \u4E2A\u4F1A\u8BDD\u5F85\u6574\u7406",
  "catalog.updated": "\u5386\u53F2\u76EE\u5F55\u5DF2\u66F4\u65B0",
  "catalog.failed": "{count} \u4E2A\u4F1A\u8BDD\u6682\u65F6\u672A\u80FD\u6574\u7406\uFF0C\u7A0D\u540E\u4F1A\u91CD\u8BD5\u3002\u5DF2\u6709\u8BDD\u9898\u4ECD\u53EF\u67E5\u770B\u3002",
  "catalog.searchUnavailable": "\u90E8\u5206\u5386\u53F2\u6682\u65F6\u65E0\u6CD5\u68C0\u7D22\uFF0C\u4ECD\u53EF\u4ECE\u8BDD\u9898\u76EE\u5F55\u7EE7\u7EED\u804A\u5929\u3002",
  "catalog.loadError": "\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u8BDD\u9898\uFF0C\u8BF7\u68C0\u67E5 DSH \u8FDE\u63A5\u3002",
  "catalog.continueError": "\u6682\u65F6\u65E0\u6CD5\u7EE7\u7EED\u8FD9\u4E2A\u8BDD\u9898\uFF0C\u8BF7\u7B49\u5F53\u524D\u804A\u5929\u7ED3\u675F\u540E\u91CD\u8BD5\u3002",
  "catalog.sourceError": "\u539F\u4F1A\u8BDD\u6682\u65F6\u6253\u4E0D\u5F00\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002",
  "catalog.refreshError": "\u6682\u65F6\u65E0\u6CD5\u6574\u7406\u5386\u53F2\uFF0C\u8BF7\u68C0\u67E5 DSH \u6A21\u578B\u914D\u7F6E\u3002",
  "catalog.consentTitle": "\u63A5\u4E0A\u4EE5\u524D\u7684\u804A\u5929",
  "catalog.more": "\u66F4\u591A\u64CD\u4F5C",
  "catalog.filterLabel": "\u6309\u72B6\u6001\u7B5B\u9009",
  "catalog.filterAll": "\u5168\u90E8",
  "catalog.filterWaiting": "\u7B49\u4F60\u5904\u7406",
  "catalog.filterDone": "\u5DF2\u5B8C\u6210",
  "catalog.clearSearch": "\u6E05\u9664\u641C\u7D22",
  "catalog.search": "\u641C\u7D22\u8BDD\u9898",
  "catalog.noMatch": "\u6CA1\u6709\u627E\u5230\u76F8\u5173\u8BDD\u9898\u3002",
  "catalog.emptyTitle": "\u804A\u8FC7\u7684\u4E8B\uFF0C\u4F1A\u6162\u6162\u51FA\u73B0\u5728\u8FD9\u91CC",
  "catalog.emptyIndexingTitle": "\u6B63\u5728\u6574\u7406\u4EE5\u524D\u7684\u804A\u5929",
  "catalog.backToMain": "\u56DE\u4E3B\u804A\u5929",
  "catalog.chooseChatsShort": "\u9009\u62E9\u4F1A\u8BDD",
  "catalog.consentBody": "\u6574\u7406\u5DF2\u6709\u7684 {count} \u4E2A\u4F1A\u8BDD\uFF0C\u4E4B\u540E\u4F60\u63D0\u5230\u4EE5\u524D\u7684\u4E8B\uFF0CTheOne \u5C31\u80FD\u63A5\u4E0A\u3002",
  "catalog.consentKeep": "\u539F\u4F1A\u8BDD\u4E0D\u5220\u4E0D\u6539",
  "catalog.consentQuota": "\u4F7F\u7528\u5F53\u524D\u6A21\u578B\uFF0C\u4F1A\u6D88\u8017\u5C11\u91CF\u989D\u5EA6",
  "catalog.startCount": "\u6574\u7406 {count} \u4E2A\u4F1A\u8BDD",
  "catalog.chooseFirst": "\u9009\u62E9\u4F1A\u8BDD",
  "catalog.doneChoosing": "\u9009\u597D\u4E86",
  "catalog.notNow": "\u6682\u65F6\u8DF3\u8FC7",
  "catalog.declined": "\u4EE5\u524D\u7684\u804A\u5929\u8FD8\u6CA1\u6574\u7406\u3002",
  "catalog.reconsider": "\u73B0\u5728\u6574\u7406",
  "catalog.chooseChats": "\u9009\u62E9\u8981\u6574\u7406\u7684\u4F1A\u8BDD",
  "catalog.chooseHint": "\u52FE\u6389\u7684\u4E0D\u4F1A\u88AB\u8BFB\uFF0C\u968F\u65F6\u53EF\u4EE5\u6539\u3002",
  "catalog.pickerLoading": "\u6B63\u5728\u8BFB\u53D6\u4F1A\u8BDD\u5217\u8868\u2026",
  "catalog.wholeFolder": "\u6574\u4E2A\u6587\u4EF6\u5939",
  "catalog.otherChats": "\u5176\u4ED6\u4F1A\u8BDD",
  "catalog.untitledChat": "\u672A\u547D\u540D\u4F1A\u8BDD",
  "topic.hiddenExcluded": "\u8FD9\u4E2A\u8BDD\u9898\u6765\u81EA\u4F60\u6392\u9664\u7684\u4F1A\u8BDD\uFF0C\u4E0D\u4F1A\u518D\u88AB\u7528\u5230\u3002",
  "catalog.emptyIndexing": "\u6574\u7406\u597D\u7684\u8BDD\u9898\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\uFF0C\u4F60\u53EF\u4EE5\u5148\u56DE\u4E3B\u804A\u5929\u3002",
  "catalog.empty": "\u4ECE\u4E3B\u804A\u5929\u5F00\u59CB\uFF0CTheOne \u4F1A\u66FF\u4F60\u6574\u7406\u8BDD\u9898\u3002",
  "catalog.unassigned": "\u5F85\u6574\u7406",
  "catalog.unassignedSummary": "\u8FD9\u4E9B\u8BDD\u9898\u8FD8\u5728\u7B49\u5F85\u81EA\u52A8\u5F52\u7C7B\u3002",
  "topic.opening": "\u6B63\u5728\u6253\u5F00\u2026",
  "topic.continue": "\u7EE7\u7EED",
  "topic.continueHidden": "\u8FD9\u4E2A\u8BDD\u9898\u7684\u539F\u4F1A\u8BDD\u5DF2\u4ECE\u78C1\u76D8\u4E0A\u6D88\u5931\uFF0C\u6CA1\u6709\u53EF\u4EE5\u63A5\u7740\u804A\u7684\u5185\u5BB9\u3002",
  "topic.source": "\u67E5\u770B\u539F\u4F1A\u8BDD",
  "topic.state": "\u8FDB\u5C55\uFF1A",
  "topic.constraints": "\u7EA6\u675F\uFF1A",
  "topic.project": "\u9879\u76EE\uFF1A",
  "topic.status.waiting": "\u7B49\u4F60\u5904\u7406",
  "topic.status.dormant": "\u6401\u7F6E",
  "topic.status.done": "\u5DF2\u5B8C\u6210",
  "topic.markDone": "\u6807\u4E3A\u5B8C\u6210",
  "topic.reopen": "\u91CD\u65B0\u6253\u5F00",
  "topic.hiddenOrphaned": "\u6765\u6E90\u4F1A\u8BDD\u5DF2\u4ECE\u78C1\u76D8\u4E0A\u6D88\u5931\uFF1A\u672C\u8BDD\u9898\u4E0D\u518D\u53C2\u4E0E\u8DEF\u7531\uFF0C\u5220\u9664\u5373\u53EF\u4ECE\u76EE\u5F55\u79FB\u9664\u3002",
  "topic.hiddenArchived": "\u6765\u6E90\u4F1A\u8BDD\u5DF2\u5F52\u6863\uFF1A\u8BDD\u9898\u53EA\u662F\u6536\u8D77\u6765\u4E86\uFF0C\u63D0\u5230\u5B83\u65F6\u4ECD\u4F1A\u7167\u5E38\u63A5\u4E0A\u3002",
  "manage.open": "\u7BA1\u7406",
  "manage.close": "\u6536\u8D77",
  "manage.title": "\u6807\u9898",
  "manage.summary": "\u6458\u8981",
  "manage.constraintsLabel": "\u7EA6\u675F\uFF08\u76F8\u5173\u8BDD\u9898\u4F7F\u7528\u8FD9\u91CC\u7684\u4FE1\u606F\u65F6\u5FC5\u987B\u9075\u5B88\uFF09",
  "manage.constraintsPlaceholder": "\u4F8B\u5982\uFF1A\u9884\u7B97\u6570\u5B57\u53EA\u7528\u4E8E\u91C7\u8D2D\uFF0C\u4E0D\u8981\u5199\u8FDB\u8BBA\u6587",
  "manage.save": "\u4FDD\u5B58\u4FEE\u6539",
  "manage.workspace": "\u6240\u5728\u5DE5\u4F5C\u533A",
  "manage.unassigned": "\u4E0D\u5F52\u5165\u5DE5\u4F5C\u533A",
  "manage.newWorkspace": "\u65B0\u5DE5\u4F5C\u533A\u2026",
  "manage.newWorkspaceName": "\u65B0\u5DE5\u4F5C\u533A\u540D\u79F0",
  "manage.move": "\u79FB\u52A8",
  "manage.attach": "\u5173\u8054\u5DF2\u6709\u4F1A\u8BDD",
  "manage.attachPick": "\u9009\u62E9\u4E00\u4E2A DSH \u4F1A\u8BDD",
  "manage.loadingSessions": "\u6B63\u5728\u8BFB\u53D6\u4F1A\u8BDD\u2026",
  "manage.attachButton": "\u5173\u8054",
  "manage.attachHint": "\u6574\u6BB5\u4F1A\u8BDD\u4F1A\u6210\u4E3A\u8FD9\u4E2A\u8BDD\u9898\u53EF\u4EE5\u68C0\u7D22\u7684\u5386\u53F2\uFF0C\u539F\u4F1A\u8BDD\u4E0D\u53D7\u5F71\u54CD\u3002",
  "manage.merge": "\u5408\u5E76\u5230\u53E6\u4E00\u4E2A\u8BDD\u9898",
  "manage.mergePick": "\u9009\u62E9\u76EE\u6807\u8BDD\u9898",
  "manage.mergeButton": "\u5408\u5E76",
  "manage.confirm": "\u786E\u8BA4\u5408\u5E76",
  "manage.mergeHint": "\u8FD9\u4E2A\u8BDD\u9898\u7684\u5386\u53F2\u3001\u8FDB\u5C55\u3001\u7EA6\u675F\u548C\u5173\u8054\u4F1A\u5E76\u5165\u76EE\u6807\u8BDD\u9898\uFF0C\u8FD9\u4E2A\u8BDD\u9898\u4ECE\u76EE\u5F55\u91CC\u6536\u8D77\u3002\u4E4B\u540E\u53EF\u4EE5\u5728\u76EE\u6807\u8BDD\u9898\u4E0A\u64A4\u9500\u5408\u5E76\uFF1B\u539F\u4F1A\u8BDD\u4ECD\u4FDD\u7559\u5728 DSH\u3002",
  "topic.mergedFrom": "\u5408\u5E76\u81EA\u300C{title}\u300D",
  "topic.unmerge": "\u64A4\u9500\u5408\u5E76",
  "manage.delete": "\u5220\u9664\u8BDD\u9898",
  "manage.deleteConfirm": "\u786E\u8BA4\u5220\u9664",
  "manage.deleteHint": "\u53EA\u5220\u9664 TheOne \u7684\u76EE\u5F55\u8BB0\u5F55\uFF0C\u539F\u59CB\u4F1A\u8BDD\u4ECD\u4FDD\u7559\u5728 DSH\uFF0C\u4E4B\u540E\u4E5F\u4E0D\u4F1A\u88AB\u91CD\u65B0\u6574\u7406\u51FA\u6765\u3002",
  "manage.error": "\u64CD\u4F5C\u672A\u80FD\u5B8C\u6210\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u540E\u91CD\u8BD5\u3002",
  "manage.busy": "\u6709\u56DE\u590D\u6B63\u5728\u8FDB\u884C\uFF0C\u8BF7\u7B49\u5B83\u7ED3\u675F\u540E\u518D\u8BD5\u3002",
  "manage.create": "\u65B0\u8BDD\u9898",
  "manage.createButton": "\u521B\u5EFA",
  "manage.cancel": "\u53D6\u6D88",
  "routes.title": "\u6700\u8FD1\u7684\u8BDD\u9898\u5206\u914D",
  "routes.hint": "\u5206\u9519\u4E86\u5C31\u5728\u8FD9\u91CC\u6539\uFF0CTheOne \u4F1A\u8BB0\u4F4F\u3002\u5728\u4E3B\u804A\u5929\u91CC\u8BF4\u300C\u5206\u9519\u4E86\u300D\u4E5F\u884C\u3002",
  "routes.stats": "\u6700\u8FD1 {total} \u6761\uFF0C{rate}% \u5206\u5BF9",
  "routes.empty": "\u8FD8\u6CA1\u6709\u5206\u914D\u8BB0\u5F55\u3002",
  "routes.move": "\u6539\u5230\u2026",
  "routes.corrected": "\u5DF2\u6539\u5230 {title}",
  "routes.moveTo": "\u6362\u5230 {title}",
  "routes.undo": "\u64A4\u9500",
  "routes.clarify": "? \u8FFD\u95EE",
  "routes.error": "\u5206\u7C7B\u51FA\u9519\uFF1A{code}",
  "routes.rules": "\u89C4\u5219\u5224\u65AD",
  "routes.removed": "\uFF08\u5DF2\u5220\u9664\u7684\u8BDD\u9898\uFF09",
  "routes.report": "\u62A5\u544A\u95EE\u9898",
  "feedback.open": "\u53CD\u9988",
  "catalog.github": "\u5728 GitHub \u67E5\u770B\u9879\u76EE",
  "start.title": "\u4ECE\u8FD9\u91CC\u5F00\u59CB",
  "start.close": "\u77E5\u9053\u4E86\uFF0C\u4E0D\u518D\u663E\u793A",
  "start.sortTitle": "\u6574\u7406\u4EE5\u524D\u7684\u804A\u5929",
  "start.sortBody": "\u6574\u7406\u4E4B\u540E\uFF0C\u4F60\u63D0\u5230\u4EE5\u524D\u7684\u4E8B\uFF0CTheOne \u5C31\u80FD\u63A5\u4E0A\u3002\u539F\u4F1A\u8BDD\u4E0D\u5220\u4E0D\u6539\u3002",
  "start.topicsTitle": "\u770B\u770B\u8BDD\u9898\u5DE5\u4F5C\u533A",
  "start.topicsBody": "\u6BCF\u4EF6\u4E8B\u90FD\u5728\u8FD9\u91CC\uFF0C\u6709\u81EA\u5DF1\u7684\u8FDB\u5EA6\uFF0C\u968F\u65F6\u53EF\u4EE5\u63A5\u7740\u804A\u3002",
  "start.groupTip": "\u52A0\u5165\u7528\u6237\u7FA4\uFF1A\u70B9\u4E00\u4E0B\u590D\u5236 QQ \u7FA4\u53F7",
  "start.groupCopied": "\u5DF2\u590D\u5236\u7FA4\u53F7\uFF0C\u5728 QQ \u91CC\u641C\u7D22\u5373\u53EF",
  "setup.label": "TheOne \u8BBE\u7F6E\u5411\u5BFC",
  "setup.welcome": "\u6B22\u8FCE\u4F7F\u7528",
  "setup.welcomeBody": "\u4E00\u4E2A\u4E3B\u804A\u5929\uFF0C\u63A5\u7740\u804A\u6BCF\u4EF6\u4E8B\u3002\n\u4F60\u8BF4\u7684\u6BCF\u4EF6\u4E8B\uFF0CTheOne \u90FD\u4F1A\u63A5\u5230\u5BF9\u5E94\u7684\u8BDD\u9898\u4E0A\u3002",
  "setup.start": "\u5F00\u59CB",
  "setup.later": "\u7A0D\u540E\u8BBE\u7F6E",
  "setup.continue": "\u7EE7\u7EED",
  "setup.back": "\u8FD4\u56DE",
  "setup.recommended": "\u63A8\u8350\u3002",
  "setup.sortTitle": "\u6574\u7406\u4EE5\u524D\u7684\u804A\u5929",
  "setup.sortBody": "TheOne \u53EF\u4EE5\u628A\u4F60\u5728 DSH \u91CC\u7684\u5386\u53F2\u4F1A\u8BDD\u6574\u7406\u6210\u8BDD\u9898\u3002",
  "setup.sortYes": "\u6574\u7406",
  "setup.sortYesHint": "\u4E4B\u540E\u63D0\u5230\u4EE5\u524D\u7684\u4E8B\uFF0CTheOne \u4E5F\u80FD\u81EA\u7136\u63A5\u4E0A\u3002\u539F\u4F1A\u8BDD\u4FDD\u6301\u539F\u6837\uFF0C\u4E0D\u4F1A\u88AB\u5220\u9664\u6216\u4FEE\u6539\u3002",
  "setup.sortNo": "\u6682\u65F6\u4E0D\u7528",
  "setup.sortNoHint": "TheOne \u53EA\u4ECE\u73B0\u5728\u5F00\u59CB\u8BB0\u5F55\u3002\u4E4B\u540E\u53EF\u4EE5\u5728\u8BDD\u9898\u5DE5\u4F5C\u533A\u968F\u65F6\u5F00\u542F\u6574\u7406\u3002",
  "setup.sideTitle": "\u8BDD\u9898\u4F1A\u8BDD\u653E\u5728\u54EA\u91CC",
  "setup.sideBody": "\u6BCF\u4E2A\u8BDD\u9898\u90FD\u6709\u4E00\u4E2A\u4E13\u5C5E\u4F1A\u8BDD\uFF0C\u5728\u540E\u53F0\u5EF6\u7EED\u5B83\u7684\u4E0A\u4E0B\u6587\u3002",
  "setup.sideShow": "\u4FA7\u8FB9\u680F",
  "setup.sideShowHint": "\u8BDD\u9898\u4F1A\u8BDD\u548C\u4F60\u7684\u5176\u4ED6\u4F1A\u8BDD\u653E\u5728\u4E00\u8D77\uFF0C\u5728\u4FA7\u8FB9\u680F\u91CC\u968F\u65F6\u6253\u5F00\u3002",
  "setup.sideHide": "\u8BDD\u9898\u5217\u8868",
  "setup.sideHideHint": "\u4FA7\u8FB9\u680F\u53EA\u4FDD\u7559\u4F60\u81EA\u5DF1\u521B\u5EFA\u7684\u4F1A\u8BDD\uFF0C\u8BDD\u9898\u4F1A\u8BDD\u7EDF\u4E00\u6536\u5728\u8BDD\u9898\u5217\u8868\u91CC\u3002",
  "setup.tagTitle": "\u8BDD\u9898\u63D0\u793A",
  "setup.tagBody": "TheOne \u53EF\u4EE5\u5728\u4E3B\u804A\u5929\u91CC\u6807\u51FA\u6BCF\u6761\u6D88\u606F\u63A5\u5230\u4E86\u54EA\u4E2A\u8BDD\u9898\u3002",
  "setup.tagSwitch": "\u5207\u6362\u65F6",
  "setup.tagSwitchHint": "\u53EA\u5728\u8BDD\u9898\u5207\u6362\u65F6\u63D0\u793A\u4E00\u6B21\uFF0C\u4E86\u89E3\u8FDB\u5C55\uFF0C\u53C8\u4E0D\u6253\u6270\u5BF9\u8BDD\u3002",
  "setup.tagAll": "\u6BCF\u6761",
  "setup.tagAllHint": "\u6BCF\u6761\u6D88\u606F\u65C1\u90FD\u6807\u51FA\u6240\u5C5E\u8BDD\u9898\uFF0C\u6E05\u695A\u770B\u5230\u6BCF\u53E5\u8BDD\u7684\u53BB\u5411\u3002",
  "setup.tagNone": "\u4E0D\u63D0\u793A",
  "setup.tagNoneHint": "\u5BF9\u8BDD\u754C\u9762\u4FDD\u6301\u7B80\u6D01\uFF0CTheOne \u5728\u540E\u53F0\u5B89\u9759\u5730\u6574\u7406\u3002",
  "setup.newMenu": "\u65B0\u7248\u4ECB\u7ECD",
  "setup.newBadge": "\u65B0\u7248\u672C",
  "setup.newTitle": "TheOne \u6709\u54EA\u4E9B\u65B0\u53D8\u5316",
  "setup.newBody": "\u804A\u8FC7\u522B\u7684\uFF0C\u4E5F\u66F4\u5BB9\u6613\u63A5\u4E0A\u539F\u6765\u7684\u8BDD\u9898\u4E86\u3002\n\u82B1\u534A\u5206\u949F\u770B\u770B\u600E\u4E48\u7528\u3002",
  "setup.newGo": "\u770B\u770B",
  "setup.newsLabel": "TheOne \u65B0\u7248\u4ECB\u7ECD",
  "setup.progressNews": "\u529F\u80FD\u4ECB\u7ECD {n}/{total}",
  "setup.progressSetup": "\u8BBE\u7F6E {n}/{total}",
  "setup.newSkip": "\u8DF3\u8FC7",
  "setup.newNext": "\u4E0B\u4E00\u9875",
  "setup.newDone": "\u5B8C\u6210",
  "setup.new.resume": "\u9694\u4E86\u51E0\u53E5\uFF0C\u4E5F\u80FD\u63A5\u7740\u804A",
  "setup.new.resumeHint": "\u505A\u5B8C\u4E00\u5F20\u8868\uFF0C\u987A\u53E3\u95EE\u4E86\u5929\u6C14\u3002\n\u518D\u8BF4\u300C\u7B2C\u4E09\u5217\u5220\u6389\u300D\uFF0C\u6539\u7684\u8FD8\u662F\u521A\u624D\u90A3\u5F20\u8868\u3002",
  "setup.new.detail": "\u56DE\u7B54\u91CC\u7684\u7EC6\u8282\u4E5F\u7B97\u7EBF\u7D22",
  "setup.new.detailHint": "\u5148\u540E\u8981\u4E86\u4E24\u4EFD\u4E66\u5355\u3002\u518D\u95EE\u8D77\u5176\u4E2D\u4E00\u672C\u4E66\uFF0C\nTheOne \u4F1A\u6309\u4E66\u540D\u627E\u5230\u5BF9\u5E94\u7684\u90A3\u4E00\u4EFD\u3002",
  "setup.new.file": "\u6587\u4EF6\u53EF\u4EE5\u665A\u70B9\u53D1",
  "setup.new.fileHint": "\u8BF4\u597D\u8981\u6838\u5BF9\u8D26\u5355\uFF0C\u627E\u5230\u540E\u53EA\u53D1\u6587\u4EF6\u5C31\u884C\u3002\n\u4E2D\u95F4\u804A\u8FC7\u522B\u7684\uFF0C\u4E5F\u4E0D\u7528\u518D\u4EA4\u4EE3\u4E00\u904D\u3002",
  "setup.new.hold": "\u52A8\u624B\u524D\u53EF\u4EE5\u53EB\u505C",
  "setup.new.holdHint": "\u8BC6\u522B\u5230\u300C\u5148\u522B\u6539\u300D\u65F6\uFF0C\u540E\u7EED\u4FEE\u6539\u4F1A\u6682\u505C\u3002\n\u5DF2\u7ECF\u53D1\u51FA\u7684\u64CD\u4F5C\u53EF\u80FD\u6765\u4E0D\u53CA\u64A4\u56DE\u3002",
  "setup.doneTitle": "\u4E00\u5207\u5C31\u7EEA",
  "setup.doneBody": "\u73B0\u5728\uFF0C\u76F4\u63A5\u8BF4\u51FA\u4F60\u60F3\u505A\u7684\u4E8B\u5427\u3002\n\u4EE5\u4E0A\u8BBE\u7F6E\u968F\u65F6\u53EF\u4EE5\u5728 TheOne \u8BBE\u7F6E\u4E2D\u66F4\u6539\u3002",
  "setup.apps": "\u8FD8\u53EF\u4EE5\u5728 TheOne \u8BBE\u7F6E\u91CC\u8FDE\u63A5\u5FAE\u4FE1\u3001Telegram \u6216 iMessage\u3002",
  "setup.finish": "\u5F00\u59CB\u4F7F\u7528 TheOne",
  "setup.error": "\u90E8\u5206\u8BBE\u7F6E\u6CA1\u6709\u4FDD\u5B58\u6210\u529F\uFF0C\u53EF\u4EE5\u7A0D\u540E\u5728 TheOne \u8BBE\u7F6E\u4E2D\u8C03\u6574\u3002",
  "settings.weixinBlurb": "\u626B\u7801\u7ED1\u5B9A\uFF0C\u5728\u5FAE\u4FE1\u4E2D\u4F7F\u7528",
  "settings.telegramBlurb": "\u8FDE\u63A5\u4E2A\u4EBA\u673A\u5668\u4EBA",
  "settings.imessageBlurb": "\u5728 Mac \u4E0A\u901A\u8FC7\u4FE1\u606F\u4F7F\u7528",
  "settings.appOnline": "\u5DF2\u8FDE\u63A5",
  "catalog.email": "\u7ED9\u4F5C\u8005\u53D1\u90AE\u4EF6\uFF1A{email}",
  "catalog.emailCopied": "\u5DF2\u590D\u5236\u90AE\u7BB1 {email}",
  "feedback.title": "\u53CD\u9988\u95EE\u9898",
  "feedback.titleMessage": "\u62A5\u544A\u8FD9\u6761\u56DE\u590D\u7684\u95EE\u9898",
  "feedback.intro": "\u8BF4\u8BF4\u53D1\u751F\u4E86\u4EC0\u4E48\u3002\u4E0B\u9762\u80FD\u770B\u5230\u8981\u53D1\u51FA\u7684\u5168\u90E8\u5185\u5BB9\uFF0C\u70B9\u300C\u53D1\u9001\u300D\u4E4B\u524D\u4EC0\u4E48\u90FD\u4E0D\u4F1A\u53D1\u51FA\u3002",
  "feedback.description": "\u53D1\u751F\u4E86\u4EC0\u4E48\uFF1F\u6BD4\u5982\uFF1A\u56DE\u590D\u91CC\u51FA\u73B0\u4E71\u7801\u3001\u5206\u9519\u4E86\u8BDD\u9898\u3001\u67D0\u4E2A\u6309\u94AE\u6CA1\u53CD\u5E94",
  "feedback.contact": "\u8054\u7CFB\u65B9\u5F0F\uFF08\u9009\u586B\uFF09\uFF1A\u90AE\u7BB1\u3001QQ \u6216\u5FAE\u4FE1\uFF0C\u65B9\u4FBF\u4F5C\u8005\u56DE\u590D\u4F60",
  "feedback.includeReply": "\u9644\u4E0A\u8FD9\u6761\u6D88\u606F\u548C\u56DE\u590D\u7684\u539F\u6587\uFF08\u6392\u67E5\u4E71\u7801\u8FD9\u7C7B\u95EE\u9898\u65F6\u9700\u8981\uFF09",
  "feedback.preview": "\u8981\u53D1\u9001\u7684\u5185\u5BB9",
  "feedback.privacy": "\u53D1\u9001\u5230 feedback.yulid.org\uFF0C\u53EA\u7528\u4E8E\u6392\u67E5\u95EE\u9898\uFF0C\u7531 TheOne \u4F5C\u8005\u4FDD\u5B58 90 \u5929\u540E\u81EA\u52A8\u5220\u9664\u3002\u9ED8\u8BA4\u53EA\u542B\u7248\u672C\u3001\u8BBE\u7F6E\u548C\u8DEF\u7531\u7684\u9519\u8BEF\u7801\u4E0E\u8017\u65F6\uFF0C\u4E0D\u542B\u804A\u5929\u5185\u5BB9\u3002",
  "feedback.loading": "\u6B63\u5728\u6574\u7406\u8BCA\u65AD\u4FE1\u606F\u2026",
  "feedback.loadError": "\u8BCA\u65AD\u4FE1\u606F\u6CA1\u6709\u6574\u7406\u51FA\u6765\uFF0C\u4F60\u4ECD\u7136\u53EF\u4EE5\u5199\u4E0B\u95EE\u9898\uFF0C\u590D\u5236\u540E\u53D1\u90AE\u4EF6\u5230 {email}\u3002",
  "feedback.send": "\u53D1\u9001",
  "feedback.sending": "\u6B63\u5728\u53D1\u9001\u2026",
  "feedback.copy": "\u590D\u5236\u5185\u5BB9",
  "feedback.copied": "\u5DF2\u590D\u5236",
  "feedback.email": "\u53D1\u90AE\u4EF6",
  "feedback.cancel": "\u53D6\u6D88",
  "feedback.close": "\u5173\u95ED",
  "feedback.sent": "\u5DF2\u53D1\u9001\uFF0C\u7F16\u53F7 {id}\u3002\u5728\u8BC4\u8BBA\u6216\u90AE\u4EF6\u91CC\u63D0\u5230\u8FD9\u4E2A\u7F16\u53F7\uFF0C\u4F5C\u8005\u5C31\u80FD\u627E\u5230\u5B83\u3002\u8C22\u8C22\uFF01",
  "feedback.fallback": "\u4E5F\u53EF\u4EE5\u70B9\u300C\u590D\u5236\u5185\u5BB9\u300D\uFF0C\u53D1\u90AE\u4EF6\u5230 {email}\u3002",
  "feedback.error.UNREACHABLE": "\u8FDE\u4E0D\u4E0A\u53CD\u9988\u670D\u52A1\u5668\u3002",
  "feedback.error.RATE_LIMITED": "\u53D1\u9001\u5F97\u592A\u9891\u7E41\u4E86\uFF0C\u8BF7\u4E00\u5C0F\u65F6\u540E\u518D\u8BD5\u3002",
  "feedback.error.REJECTED": "\u53CD\u9988\u670D\u52A1\u5668\u6CA1\u6709\u63A5\u6536\u8FD9\u4EFD\u62A5\u544A\u3002",
  "feedback.error.SERVER_ERROR": "\u53CD\u9988\u670D\u52A1\u5668\u6682\u65F6\u51FA\u4E86\u95EE\u9898\u3002",
  "feedback.error.DESCRIPTION_REQUIRED": "\u5148\u5199\u4E00\u53E5\u53D1\u751F\u4E86\u4EC0\u4E48\u3002",
  "feedback.error.TOO_LARGE": "\u5185\u5BB9\u592A\u957F\u4E86\uFF0C\u8BF7\u7F29\u77ED\u63CF\u8FF0\uFF0C\u6216\u53BB\u6389\u56DE\u590D\u539F\u6587\u3002",
  "feedback.error.DIRECT_OFF": "\u8FD9\u4E2A DSH \u5173\u95ED\u4E86\u76F4\u63A5\u53D1\u9001\u3002",
  "feedback.error.other": "\u6CA1\u6709\u53D1\u9001\u6210\u529F\u3002",
  "route.reason.steering": "\u56DE\u590D\u4E2D\u8865\u5145",
  "route.reason.short-continuation": "\u63A5\u7740\u8BF4",
  "route.reason.attachment-only": "\u53EA\u6709\u9644\u4EF6",
  "route.reason.correction": "\u6309\u4F60\u7684\u66F4\u6B63",
  "route.reason.correction-unclear": "\u66F4\u6B63\u65F6\u6CA1\u8BF4\u6E05\u76EE\u6807",
  "route.reason.explicit-new-topic": "\u660E\u786E\u7684\u65B0\u8BDD\u9898",
  "route.reason.no-history-evidence": "\u65B0\u7684\u95EE\u9898",
  "route.reason.unclear-settled": "\u6700\u63A5\u8FD1\u7684\u8BDD\u9898",
  "route.reason.unclear-new": "\u65B0\u7684\u95EE\u9898",
  "route.reason.handback": "\u539F\u8BDD\u9898\u4EA4\u56DE\u540E\u91CD\u65B0\u5206\u914D",
  "route.reason.entity-or-keyword": "\u63D0\u5230\u4E86\u8FD9\u4E2A\u8BDD\u9898",
  "route.reason.keyword-only-switch": "\u63D0\u5230\u4E86\u8FD9\u4E2A\u8BDD\u9898",
  "route.reason.current-reference": "\u63A5\u7740\u5F53\u524D\u8BDD\u9898",
  "route.reason.combined-contexts": "\u7ED3\u5408\u591A\u4E2A\u8BDD\u9898",
  "route.reason.insufficient-evidence": "\u6CA1\u6709\u5339\u914D\u7684\u65E7\u8BDD\u9898",
  "route.reason.multiple-contexts": "\u591A\u4E2A\u8BDD\u9898\u90FD\u53EF\u80FD",
  "route.reason.weak-keyword-match": "\u65B0\u7684\u95EE\u9898",
  "route.reason.no-history-match": "\u65B0\u7684\u95EE\u9898",
  "route.reason.CATALOG_NOT_READY": "\u5386\u53F2\u8FD8\u5728\u6574\u7406",
  "route.reason.CATALOG_REVIEW_LIMIT": "\u6CA1\u6709\u627E\u5230\u660E\u786E\u76F8\u5173\u7684\u65E7\u8BDD\u9898",
  "route.reason.HISTORY_SEARCH_UNAVAILABLE": "\u5386\u53F2\u68C0\u7D22\u6682\u4E0D\u53EF\u7528",
  "route.reason.router-fallback": "\u5206\u7C7B\u6682\u4E0D\u53EF\u7528\uFF0C\u6309\u89C4\u5219\u5224\u65AD"
};
var en = {
  "tasks.title": "Ongoing tasks",
  "tasks.help": "Check public GitHub PRs and CI summaries on this computer. New failures, passes and closure notify main chat. Checks resume when DSH reopens; no code is changed. Failure analysis uses the selected background model.",
  "tasks.objective": "What to follow",
  "tasks.url": "Public PR URL",
  "tasks.interval": "Interval (minutes)",
  "tasks.budget": "Maximum checks (including failed attempts)",
  "tasks.hours": "Maximum hours",
  "tasks.completion": "Completion condition",
  "tasks.closed": "PR merged or closed",
  "tasks.passed": "All retrieved checks pass, or PR closes",
  "tasks.create": "Start following",
  "tasks.empty": "No ongoing tasks yet.",
  "tasks.loadError": "Tasks unavailable. Check your DSH connection.",
  "tasks.actionError": "Could not complete this action. Check the PR URL and limits; the task state may have changed.",
  "tasks.openMain": "Open TheOne main chat first, then retry.",
  "tasks.used": "Checks used",
  "tasks.deadline": "Deadline",
  "tasks.next": "Next check",
  "tasks.checked": "Last checked",
  "tasks.exhausted": "Time or check limit reached. Create a new task to continue.",
  "tasks.failure": "Reading or analysis failed. Up to two retries are automatic; resume manually after that. The public API may be rate limited.",
  "tasks.pause": "Pause",
  "tasks.resume": "Resume",
  "tasks.check": "Check now",
  "tasks.cancel": "Cancel",
  "tasks.review": "Discuss in main chat",
  "tasks.state.queued": "Waiting to check",
  "tasks.state.running": "Checking",
  "tasks.state.paused": "Paused",
  "tasks.state.waiting": "Needs attention",
  "tasks.state.completed": "Completed",
  "tasks.state.failed": "Failed",
  "tasks.state.cancelled": "Cancelled",
  "gateway.title": "TheOne \xB7 Main chat",
  "gateway.label": "Main chat",
  "gateway.subtitle": "One chat for everything",
  "gateway.opening": "Opening TheOne main chat\u2026",
  "gateway.error": "Main chat could not open. Check your DSH connection and TheOne plugin status.",
  "retry": "Retry",
  "settings.other": "Other",
  "settings.sessions": "Session visibility",
  "settings.hideTopicSessions": "Hide topic sessions",
  "settings.help.hideTopicSessions": "Fresh installations hide background topic sessions from the sidebar. Turn this off to show them. Topic workspaces and regular DSH chats remain available.",
  "settings.notices": "Show notices",
  "settings.advanced": "Advanced",
  "settings.experimental": "Experimental",
  "settings.experimentalIntro": "Experimental, off by default. Changes take effect after a restart.",
  "settings.factLinks": "Share confirmed facts",
  "settings.help.factLinks": "Reuse confirmed facts with their version and source when requested. Updates never rewrite earlier drafts automatically.",
  "settings.factExtraction": "Record facts automatically",
  "settings.help.factExtraction": "Requires the option above. After each turn, one extra small-model call records missed facts; still only confirmed facts are shared.",
  "settings.persistentWork": "Ongoing tasks",
  "settings.help.persistentWork": "Track a GitHub PR's checks and notify in main chat when they change. Read-only; never changes code.",
  "settings.help.notices": "View notices inside settings only.",
  "notice.label": "Notice",
  "notice.more": "Read more",
  "notice.ok": "Got it",
  "notice.close": "Close this notice",
  "bg.label": "Background",
  "bg.follow": "Default",
  "bg.title": "Background model: routes and does the work",
  "bg.followItem": "Follow DSH's default model",
  "bg.hint": "Background model: {model}. TheOne routes and does the background work with it.",
  "bg.hintFollow": "Background model: {model} (following DSH's default). Click to pin another model.",
  "bg.search": "Search models",
  "bg.none": "No matching models",
  "bg.error": "The background model was not switched. Try again.",
  "update.available": "Update",
  "update.installing": "Updating\u2026",
  "update.restart": "Restart to apply",
  "update.waiting": "New version",
  "update.waitingHint": "{latest} is out but less than 24 hours old. Click to see how to install it now.",
  "age.title": "This version is less than 24 hours old",
  "age.why": "DSH installs plugins with pnpm, which by default only installs versions published at least 24 hours ago, as a guard against tampered packages. TheOne {version} was published recently, so it cannot be installed yet.",
  "age.allowHow": "You can exempt TheOne only: dsh-theone is added to the exceptions in this DSH profile's pnpm settings (pnpm-workspace.yaml) and installed now. Other plugins keep the 24-hour rule.",
  "age.cannot": "This DSH profile's pnpm settings cannot be changed from here. Wait 24 hours, or reinstall from the GitHub address.",
  "age.readyAt": "Without the exemption, you can update after {time}.",
  "age.wait": "Wait 24 hours",
  "age.allow": "Exempt and update",
  "age.ok": "OK",
  "update.reloading": "Reloading\u2026",
  "update.reloadingHint": "TheOne is reloading with the new version; DSH keeps running, and the page refreshes when it is done.",
  "update.busy": "A reply is in progress. Update once it finishes.",
  "update.tooNew": "DSH only installs versions published at least 24 hours ago, as a safety policy, and this one is newer. Try again later.",
  "update.network": "Could not reach the download source. Check the network and click to retry.",
  "update.otherAge": "pnpm refused: {names} is also less than 24 hours old, and only TheOne is exempted. Try again once it is a day old.",
  "update.ageStill": "TheOne is exempted, but pnpm still refused: {detail}. The full log is in .plugin-manager/logs in the DSH profile folder.",
  "update.failed": "Update failed",
  "update.hint": "You have {current}; {latest} is available. Click to update without restarting DSH.",
  "update.manualHint": "You have {current}; {latest} is available. This copy was not installed from GitHub or npm, so reinstall it from the Plugins page.",
  "update.restartHint": "Updated. Restart DSH to apply it.",
  "update.failedHint": "The update did not finish ({error}). Click to retry, or reinstall from the Plugins page.",
  "settings.title": "TheOne settings",
  "settings.update": "Updates",
  "settings.updateCurrent": "Version {current}",
  "settings.updateLatest": "Up to date.",
  "settings.updateUnknown": "Not checked yet.",
  "settings.updateChecking": "Checking\u2026",
  "settings.updateCheckFailed": "Check failed. Check your network and try again.",
  "settings.updateCheck": "Check for updates",
  "settings.updateInstall": "Update",
  "settings.weixin": "WeChat",
  "settings.weixinIntro": "Scan to link your WeChat. Messages sent there count as main chat messages, and replies are sent back to WeChat. Only the account that scanned is answered.",
  "settings.weixinNote": "Requires DSH to be running.",
  "settings.weixinBind": "Scan to link",
  "settings.weixinScan": "Scan the code with WeChat on your phone.",
  "settings.weixinScanned": "Scanned. Confirm on your phone.",
  "settings.weixinVerify": "Enter the code shown on your phone:",
  "settings.weixinVerifySubmit": "Submit",
  "settings.weixinCancel": "Cancel",
  "settings.weixinFailed": "Linking failed ({reason}). Try again.",
  "settings.remoteOnline": "Connected \xB7 account {account}",
  "settings.remoteConnecting": "Connecting \xB7 account {account}",
  "settings.remotePaused": "Sign-in refused for now; retrying in {minutes} min \xB7 account {account}",
  "settings.weixinExpired": "The login has expired. Scan again.",
  "settings.remoteOff": "Receiving paused \xB7 account {account}",
  "settings.remotePause": "Pause receiving",
  "settings.remoteResume": "Resume receiving",
  "settings.remoteLogout": "Log out",
  "settings.weixinRescan": "Scan again",
  "settings.remoteError": "Can't read the connection status.",
  "settings.remoteLastError": "Last error: {error}",
  "settings.remoteConnect": "Connect",
  "settings.telegram": "Telegram",
  "settings.telegramIntro": "Link your own Telegram bot. Messages sent to it count as main chat messages, and replies are sent back to Telegram. Only the paired user is answered.",
  "settings.telegramToken": "In Telegram, send /newbot to @BotFather to create a bot, then paste the token it returns:",
  "settings.telegramTokenInvalid": "Invalid token. Copy it again from @BotFather.",
  "settings.telegramUnreachable": "Can't reach Telegram. Check your network or proxy and try again.",
  "settings.telegramPair": "Scan the code to open {bot} and tap Start, or send /start {code} to {bot} in Telegram. The first user to send the code becomes the bot's owner.",
  "settings.telegramPairScan": "Scan to open the bot",
  "settings.telegramWaiting": "Waiting for pairing \xB7 bot {account}",
  "settings.telegramExpired": "The token is no longer valid. Enter it again.",
  "settings.telegramNote": "The token is stored only on this computer. Requires DSH to be running.",
  "settings.imessage": "iMessage",
  "settings.imessageIntro": "On a Mac, iMessages sent to this Mac from your phone number or Apple ID count as main chat messages, and replies go back through Messages. Only the number entered is answered.",
  "settings.imessageUnsupported": "iMessage works only on macOS, with DSH running on a Mac signed in to Messages.",
  "settings.imessageHandle": "Phone number or Apple ID you send from:",
  "settings.imessageHandleInvalid": "Enter a phone number or an email-style Apple ID.",
  "settings.imessageNoAccess": "Can't read Messages data. Allow the app running DSH under System Settings \u2192 Privacy & Security \u2192 Full Disk Access, then try again.",
  "settings.imessageNote": "On the first reply, allow control of Messages when macOS asks. Messages can't arrive while the Mac sleeps or DSH is closed.",
  "settings.menu": "Settings",
  "settings.save": "Save settings",
  "settings.saving": "Saving\u2026",
  "settings.saved": "Saved.",
  "settings.restart": "Saved. Some settings take effect after restarting DSH.",
  "settings.unsaved": "Unsaved changes",
  "settings.reset": "Discard changes",
  "settings.saveError": "Couldn't save settings. Check the inputs and DSH connection, then try again.",
  "settings.conflict": "Settings were changed elsewhere. Reload them before saving.",
  "settings.contextsUnreadable": "Can't read the topic list file. Check the path and JSON format.",
  "settings.reload": "Reload settings",
  "settings.llm": "Model-based",
  "settings.rules": "Rule-based",
  "settings.loading": "Loading settings\u2026",
  "settings.error": "Can't read settings. Check the DSH connection.",
  "settings.follow": "Follow DSH",
  "settings.none": "Not set",
  "settings.on": "On",
  "settings.off": "Off",
  "settings.seconds": "{count} seconds",
  "settings.secondsUnit": "s",
  "settings.modelUnavailable": "Model information is unavailable. Check DSH's model settings.",
  "settings.models": "Models and routing",
  "settings.history": "History organization",
  "settings.linkage": "Topic linking",
  "settings.linkScope": "Linking scope",
  "settings.help.linkScope": "Only requested details, such as dates or formatting, can be shared. Private and unlinked topics stay separate.",
  "settings.routeNotice": "Topic notices",
  "settings.help.routeNotice": "How main chat shows which topic a message belongs to.",
  "settings.scope.off": "Off",
  "settings.scope.workspace": "Same workspace only",
  "settings.scope.auto": "On request",
  "settings.notice.hidden": "Hidden",
  "settings.notice.switch": "Only on topic changes",
  "settings.notice.all": "Always",
  "settings.workerProvider": "Fixed model provider",
  "settings.workerModel": "Fixed model name",
  "settings.routerMode": "Routing method",
  "settings.historyCatalog": "Allow organizing earlier chats",
  "settings.catalogIntervalMs": "History scan interval",
  "settings.maxDescriptorChars": "Topic description limit",
  "settings.maxResponseChars": "Per-step reply limit",
  "settings.databasePath": "Topic database location",
  "settings.contextsPath": "Custom topic list file",
  "settings.gatewayKey": "Main entry identifier",
  "settings.help.workerProvider": "Pin the model provider used in the background. Leave empty to follow DSH.",
  "settings.help.workerModel": "The model used for topic routing and background work.",
  "settings.help.routerMode": "Choose whether a model or rules decide which topic a message belongs to.",
  "settings.help.historyCatalog": "Organizing earlier chats requires your consent in the topic workspace or setup guide. Turning this off keeps what is already organized.",
  "settings.help.catalogIntervalMs": "Interval between checks for new chats; at least 10 seconds.",
  "settings.help.maxDescriptorChars": "Maximum length of the description passed to a topic; at least 128.",
  "settings.help.maxResponseChars": "Maximum length of one background reply step, thinking included; at least 128.",
  "settings.help.databasePath": "Stores topics, groups and routing records; DSH keeps the original chats. To change the location, set THEONE_DATABASE_PATH and restart DSH.",
  "settings.help.contextsPath": "Optional. Import a custom topic list (JSON). Clearing this does not remove imported topics.",
  "settings.help.gatewayKey": "Distinguishes main chat entries; usually default. Can only be changed with THEONE_GATEWAY_KEY.",
  "gateway.showTopics": "Show topic bubbles",
  "gateway.hideTopics": "Hide topic bubbles",
  "catalog.title": "Topic workspaces",
  "foam.more": "{n} more topics \xB7 click to see all",
  "foam.running": "Answering \xB7 {s}s",
  "foam.queued": "Queued",
  "foam.answered": "Answered, not yet shown in main chat",
  "foam.waiting": "Waiting for your answer",
  "foam.failed": "Did not finish this time",
  "foam.menuAnswer": "Open main chat",
  "foam.offer": "Maybe this topic \xB7 open it to move the message here",
  "foam.rerouteBusy": "TheOne is busy; click again once it is free",
  "foam.rerouteFailed": "Did not move; click to try again",
  "foam.actionFailed": "Could not do that; try again later",
  "foam.mergeFailed": "Did not merge this time",
  "foam.mergeConflict": "Conflicts with another merge",
  "foam.mergeBusy": "TheOne is busy; did not merge",
  "foam.mergeExpired": "Waited too long; did not merge",
  "foam.pickMerging": "Already merging",
  "foam.mergeHold": 'Hold here to merge into "{name}"',
  "foam.undo": "Undo merge",
  "foam.menuCancelMerge": "Cancel merge",
  "foam.menuUnmerge": 'Undo merging "{name}"',
  "foam.asking": "Main chat is asking whether you mean this one",
  "foam.bond": 'Merges into "{name}" once TheOne is free',
  "foam.dropMain": 'Carry on with "{name}" in main chat',
  "foam.dropMerge": 'Let go to merge into "{name}"',
  "foam.dropMergeLater": 'Let go to merge into "{name}" once TheOne is free',
  "foam.dropSession": 'Attach this chat to "{name}"',
  "foam.busyFling": "Still answering; set it aside afterwards",
  "foam.currentFling": "Main chat is in this topic",
  "foam.menuContinue": "Carry on in main chat",
  "foam.menuOpen": "Open topic",
  "foam.menuAside": "Set aside",
  "foam.menuDelete": "Delete topic",
  "foam.menuStop": "Stop",
  "foam.menuCancel": "Cancel",
  "foam.menuShowNow": "Open main chat",
  "foam.menuWorkspace": "Open Topic workspaces",
  "foam.menuReroute": "Move the last message here",
  "foam.menuMergeInto": "Merge into\u2026",
  "foam.mergeIntoPick": "Merge into which topic",
  "foam.allTopics": "All topics",
  "foam.allWaiting": "{n} waiting for you",
  "foam.filter": "Filter topics",
  "foam.noMatch": "No matching topic",
  "foam.statusCurrent": "Main chat is in this topic",
  "foam.statusAside": "Set aside",
  "foam.statusRouting": "Being routed",
  "foam.statusStarting": "Starting",
  "foam.statusRunning": "Answering",
  "foam.statusRecovering": "Recovering",
  "foam.statusQueued": "Queued",
  "foam.queueCapacity": "Queued \xB7 waiting for a free slot",
  "foam.queueTopic": "Queued \xB7 after this topic's current answer",
  "foam.queueProject": "Queued \xB7 its project is busy",
  "foam.statusAnswered": "Answered, not yet shown in main chat",
  "foam.statusQuestion": "Waiting for your answer",
  "foam.statusApproval": "Waiting for your approval",
  "foam.statusWaiting": "Waiting for you",
  "foam.statusFailed": "Did not finish this time",
  "foam.dupMenu": 'Maybe the same as "{name}"\u2026',
  "foam.dupTip": 'Maybe the same as "{name}"',
  "foam.dupTitle": "Maybe the same thing",
  "foam.dupInto": 'Merge into "{name}"',
  "foam.dupNo": "Not the same",
  "foam.dupLater": "Later",
  "catalog.subtitle": "Related things together. Carry on in main chat.",
  "catalog.figTopics": "topics",
  "catalog.figGroups": "Workspaces",
  "catalog.figKept": "Kept as routed",
  "catalog.refresh": "Organize history",
  "link.label": "Related:",
  "link.none": "No related topics",
  "link.add": "+ Link a topic",
  "link.remove": "Unlink (never link automatically again)",
  "link.private": "Do not share",
  "link.privateHint": "This topic is never given to other topics as reference",
  "link.clearLearned": "Clear learned links",
  "link.clearLearnedHint": "Forget automatically learned links; your own links and unlinks stay",
  "link.off": "Topic linking is off. Turn it on in TheOne settings.",
  "link.error": "The link change was not saved. Try again.",
  "link.reason.manual": "Linked by you",
  "link.reason.workspace": "Same topic workspace",
  "link.reason.project": "Same project folder",
  "link.reason.entities": "Mentions the same things",
  "link.reason.learned": "Often used together",
  "link.reason.request": "Mentioned together",
  "catalog.reading": "Loading topics\u2026",
  "catalog.counts": "{topics} topic{topicSuffix} \xB7 {groups} group{groupSuffix}",
  "catalog.indexing": "Organizing history\u2026",
  "catalog.pending": "{count} session{sessionSuffix} left to organize",
  "catalog.updated": "History catalog is up to date",
  "catalog.failed": "{count} session{sessionSuffix} could not be organized yet. We\u2019ll retry later. Existing topics are still available.",
  "catalog.searchUnavailable": "Some history is temporarily unavailable for search. You can still continue from the topic catalog.",
  "catalog.loadError": "Topics could not load. Check your DSH connection.",
  "catalog.continueError": "This topic could not open. Wait for the current conversation to finish, then try again.",
  "catalog.sourceError": "The original chat could not open. Try again in a moment.",
  "catalog.refreshError": "History could not be organized. Check your DSH model settings.",
  "catalog.consentTitle": "Pick up your earlier chats",
  "catalog.more": "More actions",
  "catalog.filterLabel": "Filter by status",
  "catalog.filterAll": "All",
  "catalog.filterWaiting": "Waiting on you",
  "catalog.filterDone": "Done",
  "catalog.clearSearch": "Clear search",
  "catalog.search": "Search topics",
  "catalog.noMatch": "No matching topics.",
  "catalog.emptyTitle": "What you talk about will show up here",
  "catalog.emptyIndexingTitle": "Organizing your earlier chats",
  "catalog.backToMain": "Back to main chat",
  "catalog.chooseChatsShort": "Choose chats",
  "catalog.consentBody": "Organize your {count} existing chat{sessionSuffix}, and TheOne can pick up whatever you mention from them.",
  "catalog.consentKeep": "Nothing deleted or changed",
  "catalog.consentQuota": "Uses your current model and a little quota",
  "catalog.startCount": "Sort {count} chat{sessionSuffix}",
  "catalog.chooseFirst": "Choose chats",
  "catalog.doneChoosing": "Done",
  "catalog.notNow": "Skip for now",
  "catalog.declined": "Your earlier chats aren't sorted yet.",
  "catalog.reconsider": "Sort them now",
  "catalog.chooseChats": "Choose chats to sort",
  "catalog.chooseHint": "Unticked chats won't be read. You can change this any time.",
  "catalog.pickerLoading": "Loading chats\u2026",
  "catalog.wholeFolder": "Whole folder",
  "catalog.otherChats": "Other chats",
  "catalog.untitledChat": "Untitled chat",
  "topic.hiddenExcluded": "This topic comes from chats you left out, so it won't be used.",
  "catalog.emptyIndexing": "Topics appear here as they are ready. You can go back to main chat meanwhile.",
  "catalog.empty": "Start in main chat; TheOne sorts the topics for you.",
  "catalog.unassigned": "To organize",
  "catalog.unassignedSummary": "These topics are waiting to be grouped.",
  "topic.opening": "Opening\u2026",
  "topic.continue": "Continue",
  "topic.continueHidden": "This topic\u2019s conversations are gone from disk, so there is nothing to continue.",
  "topic.source": "View original chat",
  "topic.state": "Progress:",
  "topic.constraints": "Constraints:",
  "topic.project": "Project:",
  "topic.status.waiting": "Waiting on you",
  "topic.status.dormant": "Set aside",
  "topic.status.done": "Done",
  "topic.markDone": "Mark done",
  "topic.reopen": "Reopen",
  "topic.hiddenOrphaned": "Its conversations are gone from disk: this topic no longer takes part in routing. Delete it to remove it from the directory.",
  "topic.hiddenArchived": "Its conversations are archived: the topic is only put away, and picks up again when you mention it.",
  "manage.open": "Manage",
  "manage.close": "Close",
  "manage.title": "Title",
  "manage.summary": "Summary",
  "manage.constraintsLabel": "Constraints (related topics must follow them when using this information)",
  "manage.constraintsPlaceholder": "For example: budget figures are for purchasing only, keep them out of the paper",
  "manage.save": "Save changes",
  "manage.workspace": "Topic workspace",
  "manage.unassigned": "No workspace",
  "manage.newWorkspace": "New workspace\u2026",
  "manage.newWorkspaceName": "New workspace name",
  "manage.move": "Move",
  "manage.attach": "Attach an existing session",
  "manage.attachPick": "Choose a DSH session",
  "manage.loadingSessions": "Reading sessions\u2026",
  "manage.attachButton": "Attach",
  "manage.attachHint": "The whole session becomes history this topic can search; the session itself is unchanged.",
  "manage.merge": "Merge into another topic",
  "manage.mergePick": "Choose the target topic",
  "manage.mergeButton": "Merge",
  "manage.confirm": "Confirm merge",
  "manage.mergeHint": "This topic's history, progress, constraints and links move into the target topic, and this topic leaves the directory. You can undo the merge from the target topic; DSH keeps the original sessions.",
  "topic.mergedFrom": "Merged from \u201C{title}\u201D",
  "topic.unmerge": "Undo merge",
  "manage.delete": "Delete topic",
  "manage.deleteConfirm": "Confirm delete",
  "manage.deleteHint": "Removes only TheOne's catalog entry. DSH keeps the original sessions, and the catalog will not extract this topic again.",
  "manage.error": "The change could not be made. Check the input and try again.",
  "manage.busy": "A reply is in progress. Try again when it finishes.",
  "manage.create": "New topic",
  "manage.createButton": "Create",
  "manage.cancel": "Cancel",
  "routes.title": "Recent topic routing",
  "routes.hint": 'Wrong topic? Fix it here and TheOne remembers. Saying "wrong topic" in main chat works too.',
  "routes.stats": "Last {total}: {rate}% right",
  "routes.empty": "No routing records yet.",
  "routes.move": "Move to\u2026",
  "routes.corrected": "Moved to {title}",
  "routes.moveTo": "Move to {title}",
  "routes.undo": "Undo",
  "routes.clarify": "? Asked",
  "routes.error": "Classifier error: {code}",
  "routes.rules": "rules",
  "routes.removed": "(deleted topic)",
  "routes.report": "Report a problem",
  "feedback.open": "Feedback",
  "catalog.github": "View the project on GitHub",
  "start.title": "Getting started",
  "start.close": "Got it, don't show again",
  "start.sortTitle": "Sort your earlier chats",
  "start.sortBody": "Once they are sorted, TheOne can pick up what you mention from before. Nothing is deleted or changed.",
  "start.topicsTitle": "Visit Topic workspaces",
  "start.topicsBody": "Every thing you work on lives here with its own progress, ready to pick up.",
  "start.groupTip": "Join the user group (in Chinese): click to copy the QQ group number",
  "start.groupCopied": "Group number copied; search for it in QQ",
  "setup.label": "TheOne setup",
  "setup.welcome": "Welcome to",
  "setup.welcomeBody": "One main chat for everything.\nWhatever you bring up, TheOne picks up the right topic.",
  "setup.start": "Get started",
  "setup.later": "Set up later",
  "setup.continue": "Continue",
  "setup.back": "Back",
  "setup.recommended": "Recommended. ",
  "setup.sortTitle": "Organize earlier chats",
  "setup.sortBody": "TheOne can sort your past DSH conversations into topics.",
  "setup.sortYes": "Organize",
  "setup.sortYesHint": "When you mention something from before, TheOne can pick it up. Your original conversations stay exactly as they are.",
  "setup.sortNo": "Not now",
  "setup.sortNoHint": "TheOne starts from today. You can organize earlier chats any time from the topic workspace.",
  "setup.sideTitle": "Where topic sessions go",
  "setup.sideBody": "Each topic has its own session that carries its context in the background.",
  "setup.sideShow": "Sidebar",
  "setup.sideShowHint": "Topic sessions sit with your other sessions, one click away in the sidebar.",
  "setup.sideHide": "Topic list",
  "setup.sideHideHint": "The sidebar keeps only the sessions you created; topic sessions stay in the topic list.",
  "setup.tagTitle": "Topic labels",
  "setup.tagBody": "In main chat, TheOne can show which topic each message went to.",
  "setup.tagSwitch": "On switch",
  "setup.tagSwitchHint": "A label only when the topic changes: you see where things go without the clutter.",
  "setup.tagAll": "Every message",
  "setup.tagAllHint": "Every message shows its topic, so you can see exactly where each one went.",
  "setup.tagNone": "None",
  "setup.tagNoneHint": "The conversation stays clean while TheOne organizes quietly in the background.",
  "setup.newMenu": "What's New",
  "setup.newBadge": "New version",
  "setup.newTitle": "What's new in TheOne",
  "setup.newBody": "It\u2019s easier to pick up a topic after a detour.\nTake half a minute to see how it works.",
  "setup.newGo": "Show me",
  "setup.newsLabel": "What's new in TheOne",
  "setup.progressNews": "Tour {n} of {total}",
  "setup.progressSetup": "Setup {n} of {total}",
  "setup.newSkip": "Skip",
  "setup.newNext": "Next",
  "setup.newDone": "Done",
  "setup.new.resume": "No need to switch back",
  "setup.new.resumeHint": "You asked for a table, then checked the weather. Say \u201CDrop the third column\u201D and TheOne goes back to the table.",
  "setup.new.detail": "Follow up on a detail",
  "setup.new.detailHint": "Got two reading lists? Mention a book by name and TheOne looks through recent replies for the list it came from.",
  "setup.new.file": "Send the file later",
  "setup.new.fileHint": "Asked for help checking a bill? Drop it into main chat when you find it. No need to repeat your request.",
  "setup.new.hold": "Pause a pending edit",
  "setup.new.holdHint": "If TheOne recognizes \u201CHold off on that edit\u201D in time, it blocks the change. Actions already sent may still go through.",
  "setup.doneTitle": "You're all set",
  "setup.doneBody": "Now just say what you want to do.\nYou can change these any time in TheOne settings.",
  "setup.apps": "You can also connect WeChat, Telegram or iMessage in TheOne settings.",
  "setup.finish": "Start using TheOne",
  "setup.error": "Some choices could not be saved. You can adjust them in TheOne settings.",
  "settings.weixinBlurb": "Scan to link, then use it from WeChat",
  "settings.telegramBlurb": "Connect your own bot",
  "settings.imessageBlurb": "Use Messages on a Mac",
  "settings.appOnline": "Connected",
  "catalog.email": "Email the author: {email}",
  "catalog.emailCopied": "Copied {email}",
  "feedback.title": "Report a problem",
  "feedback.titleMessage": "Report a problem with this reply",
  "feedback.intro": "Tell us what happened. Everything that would be sent is shown below; nothing leaves this computer until you press Send.",
  "feedback.description": "What happened? For example: garbled text in a reply, the wrong topic, a button that does nothing",
  "feedback.contact": "Contact (optional): email or any handle, so the author can reply",
  "feedback.includeReply": "Include this message and its reply as text (needed for problems like garbled replies)",
  "feedback.preview": "What will be sent",
  "feedback.privacy": "Sent to feedback.yulid.org, used only to look into the problem, and deleted by TheOne's author after 90 days. By default it holds versions, settings and routing error codes and timings, no chat content.",
  "feedback.loading": "Gathering diagnostics\u2026",
  "feedback.loadError": "Diagnostics could not be gathered. You can still describe the problem, copy it and email {email}.",
  "feedback.send": "Send",
  "feedback.sending": "Sending\u2026",
  "feedback.copy": "Copy",
  "feedback.copied": "Copied",
  "feedback.email": "Email",
  "feedback.cancel": "Cancel",
  "feedback.close": "Close",
  "feedback.sent": "Sent as {id}. Mention this id in a comment or email and the author can find it. Thank you!",
  "feedback.fallback": "You can also press Copy and email {email}.",
  "feedback.error.UNREACHABLE": "The feedback server cannot be reached.",
  "feedback.error.RATE_LIMITED": "Too many reports in a short time; try again in an hour.",
  "feedback.error.REJECTED": "The feedback server did not accept this report.",
  "feedback.error.SERVER_ERROR": "The feedback server has a problem right now.",
  "feedback.error.DESCRIPTION_REQUIRED": "Say in a sentence what happened first.",
  "feedback.error.TOO_LARGE": "Too long; shorten the description or leave out the reply text.",
  "feedback.error.DIRECT_OFF": "Sending directly is turned off in this DSH.",
  "feedback.error.other": "The report was not sent.",
  "route.reason.steering": "Added during a reply",
  "route.reason.short-continuation": "Continuation",
  "route.reason.attachment-only": "Attachment only",
  "route.reason.correction": "Your correction",
  "route.reason.correction-unclear": "Correction without a target",
  "route.reason.explicit-new-topic": "Explicit new topic",
  "route.reason.no-history-evidence": "New question",
  "route.reason.unclear-settled": "Closest topic",
  "route.reason.unclear-new": "New question",
  "route.reason.handback": "Handed back by the first topic",
  "route.reason.entity-or-keyword": "Mentions this topic",
  "route.reason.keyword-only-switch": "Mentions this topic",
  "route.reason.current-reference": "Continues the current topic",
  "route.reason.combined-contexts": "Combines topics",
  "route.reason.insufficient-evidence": "No matching topic",
  "route.reason.multiple-contexts": "Several topics possible",
  "route.reason.weak-keyword-match": "New question",
  "route.reason.no-history-match": "New question",
  "route.reason.CATALOG_NOT_READY": "History still being catalogued",
  "route.reason.CATALOG_REVIEW_LIMIT": "No clearly related topic found",
  "route.reason.HISTORY_SEARCH_UNAVAILABLE": "History search unavailable",
  "route.reason.router-fallback": "Classifier unavailable; routed by rules"
};

// node_modules/qrcode-generator/dist/qrcode.mjs
var qrcode = function(typeNumber, errorCorrectionLevel) {
  const PAD0 = 236;
  const PAD1 = 17;
  let _typeNumber = typeNumber;
  const _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
  let _modules = null;
  let _moduleCount = 0;
  let _dataCache = null;
  const _dataList = [];
  const _this = {};
  const makeImpl = function(test, maskPattern) {
    _moduleCount = _typeNumber * 4 + 17;
    _modules = (function(moduleCount) {
      const modules = new Array(moduleCount);
      for (let row = 0; row < moduleCount; row += 1) {
        modules[row] = new Array(moduleCount);
        for (let col = 0; col < moduleCount; col += 1) {
          modules[row][col] = null;
        }
      }
      return modules;
    })(_moduleCount);
    setupPositionProbePattern(0, 0);
    setupPositionProbePattern(_moduleCount - 7, 0);
    setupPositionProbePattern(0, _moduleCount - 7);
    setupPositionAdjustPattern();
    setupTimingPattern();
    setupTypeInfo(test, maskPattern);
    if (_typeNumber >= 7) {
      setupTypeNumber(test);
    }
    if (_dataCache == null) {
      _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
    }
    mapData(_dataCache, maskPattern);
  };
  const setupPositionProbePattern = function(row, col) {
    for (let r = -1; r <= 7; r += 1) {
      if (row + r <= -1 || _moduleCount <= row + r) continue;
      for (let c = -1; c <= 7; c += 1) {
        if (col + c <= -1 || _moduleCount <= col + c) continue;
        if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
          _modules[row + r][col + c] = true;
        } else {
          _modules[row + r][col + c] = false;
        }
      }
    }
  };
  const getBestMaskPattern = function() {
    let minLostPoint = 0;
    let pattern = 0;
    for (let i = 0; i < 8; i += 1) {
      makeImpl(true, i);
      const lostPoint = QRUtil.getLostPoint(_this);
      if (i == 0 || minLostPoint > lostPoint) {
        minLostPoint = lostPoint;
        pattern = i;
      }
    }
    return pattern;
  };
  const setupTimingPattern = function() {
    for (let r = 8; r < _moduleCount - 8; r += 1) {
      if (_modules[r][6] != null) {
        continue;
      }
      _modules[r][6] = r % 2 == 0;
    }
    for (let c = 8; c < _moduleCount - 8; c += 1) {
      if (_modules[6][c] != null) {
        continue;
      }
      _modules[6][c] = c % 2 == 0;
    }
  };
  const setupPositionAdjustPattern = function() {
    const pos = QRUtil.getPatternPosition(_typeNumber);
    for (let i = 0; i < pos.length; i += 1) {
      for (let j = 0; j < pos.length; j += 1) {
        const row = pos[i];
        const col = pos[j];
        if (_modules[row][col] != null) {
          continue;
        }
        for (let r = -2; r <= 2; r += 1) {
          for (let c = -2; c <= 2; c += 1) {
            if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
              _modules[row + r][col + c] = true;
            } else {
              _modules[row + r][col + c] = false;
            }
          }
        }
      }
    }
  };
  const setupTypeNumber = function(test) {
    const bits = QRUtil.getBCHTypeNumber(_typeNumber);
    for (let i = 0; i < 18; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
    }
    for (let i = 0; i < 18; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
    }
  };
  const setupTypeInfo = function(test, maskPattern) {
    const data = _errorCorrectionLevel << 3 | maskPattern;
    const bits = QRUtil.getBCHTypeInfo(data);
    for (let i = 0; i < 15; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      if (i < 6) {
        _modules[i][8] = mod;
      } else if (i < 8) {
        _modules[i + 1][8] = mod;
      } else {
        _modules[_moduleCount - 15 + i][8] = mod;
      }
    }
    for (let i = 0; i < 15; i += 1) {
      const mod = !test && (bits >> i & 1) == 1;
      if (i < 8) {
        _modules[8][_moduleCount - i - 1] = mod;
      } else if (i < 9) {
        _modules[8][15 - i - 1 + 1] = mod;
      } else {
        _modules[8][15 - i - 1] = mod;
      }
    }
    _modules[_moduleCount - 8][8] = !test;
  };
  const mapData = function(data, maskPattern) {
    let inc = -1;
    let row = _moduleCount - 1;
    let bitIndex = 7;
    let byteIndex = 0;
    const maskFunc = QRUtil.getMaskFunction(maskPattern);
    for (let col = _moduleCount - 1; col > 0; col -= 2) {
      if (col == 6) col -= 1;
      while (true) {
        for (let c = 0; c < 2; c += 1) {
          if (_modules[row][col - c] == null) {
            let dark = false;
            if (byteIndex < data.length) {
              dark = (data[byteIndex] >>> bitIndex & 1) == 1;
            }
            const mask = maskFunc(row, col - c);
            if (mask) {
              dark = !dark;
            }
            _modules[row][col - c] = dark;
            bitIndex -= 1;
            if (bitIndex == -1) {
              byteIndex += 1;
              bitIndex = 7;
            }
          }
        }
        row += inc;
        if (row < 0 || _moduleCount <= row) {
          row -= inc;
          inc = -inc;
          break;
        }
      }
    }
  };
  const createBytes = function(buffer, rsBlocks) {
    let offset = 0;
    let maxDcCount = 0;
    let maxEcCount = 0;
    const dcdata = new Array(rsBlocks.length);
    const ecdata = new Array(rsBlocks.length);
    for (let r = 0; r < rsBlocks.length; r += 1) {
      const dcCount = rsBlocks[r].dataCount;
      const ecCount = rsBlocks[r].totalCount - dcCount;
      maxDcCount = Math.max(maxDcCount, dcCount);
      maxEcCount = Math.max(maxEcCount, ecCount);
      dcdata[r] = new Array(dcCount);
      for (let i = 0; i < dcdata[r].length; i += 1) {
        dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
      }
      offset += dcCount;
      const rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
      const rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
      const modPoly = rawPoly.mod(rsPoly);
      ecdata[r] = new Array(rsPoly.getLength() - 1);
      for (let i = 0; i < ecdata[r].length; i += 1) {
        const modIndex = i + modPoly.getLength() - ecdata[r].length;
        ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
      }
    }
    let totalCodeCount = 0;
    for (let i = 0; i < rsBlocks.length; i += 1) {
      totalCodeCount += rsBlocks[i].totalCount;
    }
    const data = new Array(totalCodeCount);
    let index = 0;
    for (let i = 0; i < maxDcCount; i += 1) {
      for (let r = 0; r < rsBlocks.length; r += 1) {
        if (i < dcdata[r].length) {
          data[index] = dcdata[r][i];
          index += 1;
        }
      }
    }
    for (let i = 0; i < maxEcCount; i += 1) {
      for (let r = 0; r < rsBlocks.length; r += 1) {
        if (i < ecdata[r].length) {
          data[index] = ecdata[r][i];
          index += 1;
        }
      }
    }
    return data;
  };
  const createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
    const rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
    const buffer = qrBitBuffer();
    for (let i = 0; i < dataList.length; i += 1) {
      const data = dataList[i];
      buffer.put(data.getMode(), 4);
      buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
      data.write(buffer);
    }
    let totalDataCount = 0;
    for (let i = 0; i < rsBlocks.length; i += 1) {
      totalDataCount += rsBlocks[i].dataCount;
    }
    if (buffer.getLengthInBits() > totalDataCount * 8) {
      throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
    }
    if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
      buffer.put(0, 4);
    }
    while (buffer.getLengthInBits() % 8 != 0) {
      buffer.putBit(false);
    }
    while (true) {
      if (buffer.getLengthInBits() >= totalDataCount * 8) {
        break;
      }
      buffer.put(PAD0, 8);
      if (buffer.getLengthInBits() >= totalDataCount * 8) {
        break;
      }
      buffer.put(PAD1, 8);
    }
    return createBytes(buffer, rsBlocks);
  };
  _this.addData = function(data, mode) {
    mode = mode || "Byte";
    let newData = null;
    switch (mode) {
      case "Numeric":
        newData = qrNumber(data);
        break;
      case "Alphanumeric":
        newData = qrAlphaNum(data);
        break;
      case "Byte":
        newData = qr8BitByte(data);
        break;
      case "Kanji":
        newData = qrKanji(data);
        break;
      default:
        throw "mode:" + mode;
    }
    _dataList.push(newData);
    _dataCache = null;
  };
  _this.isDark = function(row, col) {
    if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
      throw row + "," + col;
    }
    return _modules[row][col];
  };
  _this.getModuleCount = function() {
    return _moduleCount;
  };
  _this.make = function() {
    if (_typeNumber < 1) {
      let typeNumber2 = 1;
      for (; typeNumber2 < 40; typeNumber2++) {
        const rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
        const buffer = qrBitBuffer();
        for (let i = 0; i < _dataList.length; i++) {
          const data = _dataList[i];
          buffer.put(data.getMode(), 4);
          buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
          data.write(buffer);
        }
        let totalDataCount = 0;
        for (let i = 0; i < rsBlocks.length; i++) {
          totalDataCount += rsBlocks[i].dataCount;
        }
        if (buffer.getLengthInBits() <= totalDataCount * 8) {
          break;
        }
      }
      _typeNumber = typeNumber2;
    }
    makeImpl(false, getBestMaskPattern());
  };
  _this.createTableTag = function(cellSize, margin) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    let qrHtml = "";
    qrHtml += '<table style="';
    qrHtml += " border-width: 0px; border-style: none;";
    qrHtml += " border-collapse: collapse;";
    qrHtml += " padding: 0px; margin: " + margin + "px;";
    qrHtml += '">';
    qrHtml += "<tbody>";
    for (let r = 0; r < _this.getModuleCount(); r += 1) {
      qrHtml += "<tr>";
      for (let c = 0; c < _this.getModuleCount(); c += 1) {
        qrHtml += '<td style="';
        qrHtml += " border-width: 0px; border-style: none;";
        qrHtml += " border-collapse: collapse;";
        qrHtml += " padding: 0px; margin: 0px;";
        qrHtml += " width: " + cellSize + "px;";
        qrHtml += " height: " + cellSize + "px;";
        qrHtml += " background-color: ";
        qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
        qrHtml += ";";
        qrHtml += '"/>';
      }
      qrHtml += "</tr>";
    }
    qrHtml += "</tbody>";
    qrHtml += "</table>";
    return qrHtml;
  };
  _this.createSvgTag = function(cellSize, margin, alt, title) {
    let opts = {};
    if (typeof arguments[0] == "object") {
      opts = arguments[0];
      cellSize = opts.cellSize;
      margin = opts.margin;
      alt = opts.alt;
      title = opts.title;
    }
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    alt = typeof alt === "string" ? { text: alt } : alt || {};
    alt.text = alt.text || null;
    alt.id = alt.text ? alt.id || "qrcode-description" : null;
    title = typeof title === "string" ? { text: title } : title || {};
    title.text = title.text || null;
    title.id = title.text ? title.id || "qrcode-title" : null;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    let c, mc, r, mr, qrSvg = "", rect;
    rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
    qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
    qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
    qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
    qrSvg += ' preserveAspectRatio="xMinYMin meet"';
    qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
    qrSvg += ">";
    qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
    qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
    qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
    qrSvg += '<path d="';
    for (r = 0; r < _this.getModuleCount(); r += 1) {
      mr = r * cellSize + margin;
      for (c = 0; c < _this.getModuleCount(); c += 1) {
        if (_this.isDark(r, c)) {
          mc = c * cellSize + margin;
          qrSvg += "M" + mc + "," + mr + rect;
        }
      }
    }
    qrSvg += '" stroke="transparent" fill="black"/>';
    qrSvg += "</svg>";
    return qrSvg;
  };
  _this.createDataURL = function(cellSize, margin) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max = size - margin;
    return createDataURL(size, size, function(x, y) {
      if (min <= x && x < max && min <= y && y < max) {
        const c = Math.floor((x - min) / cellSize);
        const r = Math.floor((y - min) / cellSize);
        return _this.isDark(r, c) ? 0 : 1;
      } else {
        return 1;
      }
    });
  };
  _this.createImgTag = function(cellSize, margin, alt) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    let img = "";
    img += "<img";
    img += ' src="';
    img += _this.createDataURL(cellSize, margin);
    img += '"';
    img += ' width="';
    img += size;
    img += '"';
    img += ' height="';
    img += size;
    img += '"';
    if (alt) {
      img += ' alt="';
      img += escapeXml(alt);
      img += '"';
    }
    img += "/>";
    return img;
  };
  const escapeXml = function(s) {
    let escaped = "";
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charAt(i);
      switch (c) {
        case "<":
          escaped += "&lt;";
          break;
        case ">":
          escaped += "&gt;";
          break;
        case "&":
          escaped += "&amp;";
          break;
        case '"':
          escaped += "&quot;";
          break;
        default:
          escaped += c;
          break;
      }
    }
    return escaped;
  };
  const _createHalfASCII = function(margin) {
    const cellSize = 1;
    margin = typeof margin == "undefined" ? cellSize * 2 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max = size - margin;
    let y, x, r1, r2, p;
    const blocks = {
      "\u2588\u2588": "\u2588",
      "\u2588 ": "\u2580",
      " \u2588": "\u2584",
      "  ": " "
    };
    const blocksLastLineNoMargin = {
      "\u2588\u2588": "\u2580",
      "\u2588 ": "\u2580",
      " \u2588": " ",
      "  ": " "
    };
    let ascii = "";
    for (y = 0; y < size; y += 2) {
      r1 = Math.floor((y - min) / cellSize);
      r2 = Math.floor((y + 1 - min) / cellSize);
      for (x = 0; x < size; x += 1) {
        p = "\u2588";
        if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
          p = " ";
        }
        if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
          p += " ";
        } else {
          p += "\u2588";
        }
        ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
      }
      ascii += "\n";
    }
    if (size % 2 && margin > 0) {
      return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
    }
    return ascii.substring(0, ascii.length - 1);
  };
  _this.createASCII = function(cellSize, margin) {
    cellSize = cellSize || 1;
    if (cellSize < 2) {
      return _createHalfASCII(margin);
    }
    cellSize -= 1;
    margin = typeof margin == "undefined" ? cellSize * 2 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max = size - margin;
    let y, x, r, p;
    const white = Array(cellSize + 1).join("\u2588\u2588");
    const black = Array(cellSize + 1).join("  ");
    let ascii = "";
    let line2 = "";
    for (y = 0; y < size; y += 1) {
      r = Math.floor((y - min) / cellSize);
      line2 = "";
      for (x = 0; x < size; x += 1) {
        p = 1;
        if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
          p = 0;
        }
        line2 += p ? white : black;
      }
      for (r = 0; r < cellSize; r += 1) {
        ascii += line2 + "\n";
      }
    }
    return ascii.substring(0, ascii.length - 1);
  };
  _this.renderTo2dContext = function(context, cellSize) {
    cellSize = cellSize || 2;
    const length = _this.getModuleCount();
    for (let row = 0; row < length; row++) {
      for (let col = 0; col < length; col++) {
        context.fillStyle = _this.isDark(row, col) ? "black" : "white";
        context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
      }
    }
  };
  return _this;
};
qrcode.stringToBytes = function(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    bytes.push(c & 255);
  }
  return bytes;
};
qrcode.createStringToBytes = function(unicodeData, numChars) {
  const unicodeMap = (function() {
    const bin = base64DecodeInputStream(unicodeData);
    const read = function() {
      const b = bin.read();
      if (b == -1) throw "eof";
      return b;
    };
    let count = 0;
    const unicodeMap2 = {};
    while (true) {
      const b0 = bin.read();
      if (b0 == -1) break;
      const b1 = read();
      const b2 = read();
      const b3 = read();
      const k = String.fromCharCode(b0 << 8 | b1);
      const v = b2 << 8 | b3;
      unicodeMap2[k] = v;
      count += 1;
    }
    if (count != numChars) {
      throw count + " != " + numChars;
    }
    return unicodeMap2;
  })();
  const unknownChar = "?".charCodeAt(0);
  return function(s) {
    const bytes = [];
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charCodeAt(i);
      if (c < 128) {
        bytes.push(c);
      } else {
        const b = unicodeMap[s.charAt(i)];
        if (typeof b == "number") {
          if ((b & 255) == b) {
            bytes.push(b);
          } else {
            bytes.push(b >>> 8);
            bytes.push(b & 255);
          }
        } else {
          bytes.push(unknownChar);
        }
      }
    }
    return bytes;
  };
};
var QRMode = {
  MODE_NUMBER: 1 << 0,
  MODE_ALPHA_NUM: 1 << 1,
  MODE_8BIT_BYTE: 1 << 2,
  MODE_KANJI: 1 << 3
};
var QRErrorCorrectionLevel = {
  L: 1,
  M: 0,
  Q: 3,
  H: 2
};
var QRMaskPattern = {
  PATTERN000: 0,
  PATTERN001: 1,
  PATTERN010: 2,
  PATTERN011: 3,
  PATTERN100: 4,
  PATTERN101: 5,
  PATTERN110: 6,
  PATTERN111: 7
};
var QRUtil = (function() {
  const PATTERN_POSITION_TABLE = [
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
    [6, 26, 50, 74],
    [6, 30, 54, 78],
    [6, 30, 56, 82],
    [6, 30, 58, 86],
    [6, 34, 62, 90],
    [6, 28, 50, 72, 94],
    [6, 26, 50, 74, 98],
    [6, 30, 54, 78, 102],
    [6, 28, 54, 80, 106],
    [6, 32, 58, 84, 110],
    [6, 30, 58, 86, 114],
    [6, 34, 62, 90, 118],
    [6, 26, 50, 74, 98, 122],
    [6, 30, 54, 78, 102, 126],
    [6, 26, 52, 78, 104, 130],
    [6, 30, 56, 82, 108, 134],
    [6, 34, 60, 86, 112, 138],
    [6, 30, 58, 86, 114, 142],
    [6, 34, 62, 90, 118, 146],
    [6, 30, 54, 78, 102, 126, 150],
    [6, 24, 50, 76, 102, 128, 154],
    [6, 28, 54, 80, 106, 132, 158],
    [6, 32, 58, 84, 110, 136, 162],
    [6, 26, 54, 82, 110, 138, 166],
    [6, 30, 58, 86, 114, 142, 170]
  ];
  const G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
  const G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
  const G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
  const _this = {};
  const getBCHDigit = function(data) {
    let digit = 0;
    while (data != 0) {
      digit += 1;
      data >>>= 1;
    }
    return digit;
  };
  _this.getBCHTypeInfo = function(data) {
    let d = data << 10;
    while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
      d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
    }
    return (data << 10 | d) ^ G15_MASK;
  };
  _this.getBCHTypeNumber = function(data) {
    let d = data << 12;
    while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
      d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
    }
    return data << 12 | d;
  };
  _this.getPatternPosition = function(typeNumber) {
    return PATTERN_POSITION_TABLE[typeNumber - 1];
  };
  _this.getMaskFunction = function(maskPattern) {
    switch (maskPattern) {
      case QRMaskPattern.PATTERN000:
        return function(i, j) {
          return (i + j) % 2 == 0;
        };
      case QRMaskPattern.PATTERN001:
        return function(i, j) {
          return i % 2 == 0;
        };
      case QRMaskPattern.PATTERN010:
        return function(i, j) {
          return j % 3 == 0;
        };
      case QRMaskPattern.PATTERN011:
        return function(i, j) {
          return (i + j) % 3 == 0;
        };
      case QRMaskPattern.PATTERN100:
        return function(i, j) {
          return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
        };
      case QRMaskPattern.PATTERN101:
        return function(i, j) {
          return i * j % 2 + i * j % 3 == 0;
        };
      case QRMaskPattern.PATTERN110:
        return function(i, j) {
          return (i * j % 2 + i * j % 3) % 2 == 0;
        };
      case QRMaskPattern.PATTERN111:
        return function(i, j) {
          return (i * j % 3 + (i + j) % 2) % 2 == 0;
        };
      default:
        throw "bad maskPattern:" + maskPattern;
    }
  };
  _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
    let a = qrPolynomial([1], 0);
    for (let i = 0; i < errorCorrectLength; i += 1) {
      a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
    }
    return a;
  };
  _this.getLengthInBits = function(mode, type) {
    if (1 <= type && type < 10) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 10;
        case QRMode.MODE_ALPHA_NUM:
          return 9;
        case QRMode.MODE_8BIT_BYTE:
          return 8;
        case QRMode.MODE_KANJI:
          return 8;
        default:
          throw "mode:" + mode;
      }
    } else if (type < 27) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 12;
        case QRMode.MODE_ALPHA_NUM:
          return 11;
        case QRMode.MODE_8BIT_BYTE:
          return 16;
        case QRMode.MODE_KANJI:
          return 10;
        default:
          throw "mode:" + mode;
      }
    } else if (type < 41) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 14;
        case QRMode.MODE_ALPHA_NUM:
          return 13;
        case QRMode.MODE_8BIT_BYTE:
          return 16;
        case QRMode.MODE_KANJI:
          return 12;
        default:
          throw "mode:" + mode;
      }
    } else {
      throw "type:" + type;
    }
  };
  _this.getLostPoint = function(qrcode2) {
    const moduleCount = qrcode2.getModuleCount();
    let lostPoint = 0;
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount; col += 1) {
        let sameCount = 0;
        const dark = qrcode2.isDark(row, col);
        for (let r = -1; r <= 1; r += 1) {
          if (row + r < 0 || moduleCount <= row + r) {
            continue;
          }
          for (let c = -1; c <= 1; c += 1) {
            if (col + c < 0 || moduleCount <= col + c) {
              continue;
            }
            if (r == 0 && c == 0) {
              continue;
            }
            if (dark == qrcode2.isDark(row + r, col + c)) {
              sameCount += 1;
            }
          }
        }
        if (sameCount > 5) {
          lostPoint += 3 + sameCount - 5;
        }
      }
    }
    ;
    for (let row = 0; row < moduleCount - 1; row += 1) {
      for (let col = 0; col < moduleCount - 1; col += 1) {
        let count = 0;
        if (qrcode2.isDark(row, col)) count += 1;
        if (qrcode2.isDark(row + 1, col)) count += 1;
        if (qrcode2.isDark(row, col + 1)) count += 1;
        if (qrcode2.isDark(row + 1, col + 1)) count += 1;
        if (count == 0 || count == 4) {
          lostPoint += 3;
        }
      }
    }
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount - 6; col += 1) {
        if (qrcode2.isDark(row, col) && !qrcode2.isDark(row, col + 1) && qrcode2.isDark(row, col + 2) && qrcode2.isDark(row, col + 3) && qrcode2.isDark(row, col + 4) && !qrcode2.isDark(row, col + 5) && qrcode2.isDark(row, col + 6)) {
          lostPoint += 40;
        }
      }
    }
    for (let col = 0; col < moduleCount; col += 1) {
      for (let row = 0; row < moduleCount - 6; row += 1) {
        if (qrcode2.isDark(row, col) && !qrcode2.isDark(row + 1, col) && qrcode2.isDark(row + 2, col) && qrcode2.isDark(row + 3, col) && qrcode2.isDark(row + 4, col) && !qrcode2.isDark(row + 5, col) && qrcode2.isDark(row + 6, col)) {
          lostPoint += 40;
        }
      }
    }
    let darkCount = 0;
    for (let col = 0; col < moduleCount; col += 1) {
      for (let row = 0; row < moduleCount; row += 1) {
        if (qrcode2.isDark(row, col)) {
          darkCount += 1;
        }
      }
    }
    const ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
    lostPoint += ratio * 10;
    return lostPoint;
  };
  return _this;
})();
var QRMath = (function() {
  const EXP_TABLE = new Array(256);
  const LOG_TABLE = new Array(256);
  for (let i = 0; i < 8; i += 1) {
    EXP_TABLE[i] = 1 << i;
  }
  for (let i = 8; i < 256; i += 1) {
    EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
  }
  for (let i = 0; i < 255; i += 1) {
    LOG_TABLE[EXP_TABLE[i]] = i;
  }
  const _this = {};
  _this.glog = function(n) {
    if (n < 1) {
      throw "glog(" + n + ")";
    }
    return LOG_TABLE[n];
  };
  _this.gexp = function(n) {
    while (n < 0) {
      n += 255;
    }
    while (n >= 256) {
      n -= 255;
    }
    return EXP_TABLE[n];
  };
  return _this;
})();
var qrPolynomial = function(num, shift) {
  if (typeof num.length == "undefined") {
    throw num.length + "/" + shift;
  }
  const _num = (function() {
    let offset = 0;
    while (offset < num.length && num[offset] == 0) {
      offset += 1;
    }
    const _num2 = new Array(num.length - offset + shift);
    for (let i = 0; i < num.length - offset; i += 1) {
      _num2[i] = num[i + offset];
    }
    return _num2;
  })();
  const _this = {};
  _this.getAt = function(index) {
    return _num[index];
  };
  _this.getLength = function() {
    return _num.length;
  };
  _this.multiply = function(e) {
    const num2 = new Array(_this.getLength() + e.getLength() - 1);
    for (let i = 0; i < _this.getLength(); i += 1) {
      for (let j = 0; j < e.getLength(); j += 1) {
        num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
      }
    }
    return qrPolynomial(num2, 0);
  };
  _this.mod = function(e) {
    if (_this.getLength() - e.getLength() < 0) {
      return _this;
    }
    const ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
    const num2 = new Array(_this.getLength());
    for (let i = 0; i < _this.getLength(); i += 1) {
      num2[i] = _this.getAt(i);
    }
    for (let i = 0; i < e.getLength(); i += 1) {
      num2[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
    }
    return qrPolynomial(num2, 0).mod(e);
  };
  return _this;
};
var QRRSBlock = (function() {
  const RS_BLOCK_TABLE = [
    // L
    // M
    // Q
    // H
    // 1
    [1, 26, 19],
    [1, 26, 16],
    [1, 26, 13],
    [1, 26, 9],
    // 2
    [1, 44, 34],
    [1, 44, 28],
    [1, 44, 22],
    [1, 44, 16],
    // 3
    [1, 70, 55],
    [1, 70, 44],
    [2, 35, 17],
    [2, 35, 13],
    // 4
    [1, 100, 80],
    [2, 50, 32],
    [2, 50, 24],
    [4, 25, 9],
    // 5
    [1, 134, 108],
    [2, 67, 43],
    [2, 33, 15, 2, 34, 16],
    [2, 33, 11, 2, 34, 12],
    // 6
    [2, 86, 68],
    [4, 43, 27],
    [4, 43, 19],
    [4, 43, 15],
    // 7
    [2, 98, 78],
    [4, 49, 31],
    [2, 32, 14, 4, 33, 15],
    [4, 39, 13, 1, 40, 14],
    // 8
    [2, 121, 97],
    [2, 60, 38, 2, 61, 39],
    [4, 40, 18, 2, 41, 19],
    [4, 40, 14, 2, 41, 15],
    // 9
    [2, 146, 116],
    [3, 58, 36, 2, 59, 37],
    [4, 36, 16, 4, 37, 17],
    [4, 36, 12, 4, 37, 13],
    // 10
    [2, 86, 68, 2, 87, 69],
    [4, 69, 43, 1, 70, 44],
    [6, 43, 19, 2, 44, 20],
    [6, 43, 15, 2, 44, 16],
    // 11
    [4, 101, 81],
    [1, 80, 50, 4, 81, 51],
    [4, 50, 22, 4, 51, 23],
    [3, 36, 12, 8, 37, 13],
    // 12
    [2, 116, 92, 2, 117, 93],
    [6, 58, 36, 2, 59, 37],
    [4, 46, 20, 6, 47, 21],
    [7, 42, 14, 4, 43, 15],
    // 13
    [4, 133, 107],
    [8, 59, 37, 1, 60, 38],
    [8, 44, 20, 4, 45, 21],
    [12, 33, 11, 4, 34, 12],
    // 14
    [3, 145, 115, 1, 146, 116],
    [4, 64, 40, 5, 65, 41],
    [11, 36, 16, 5, 37, 17],
    [11, 36, 12, 5, 37, 13],
    // 15
    [5, 109, 87, 1, 110, 88],
    [5, 65, 41, 5, 66, 42],
    [5, 54, 24, 7, 55, 25],
    [11, 36, 12, 7, 37, 13],
    // 16
    [5, 122, 98, 1, 123, 99],
    [7, 73, 45, 3, 74, 46],
    [15, 43, 19, 2, 44, 20],
    [3, 45, 15, 13, 46, 16],
    // 17
    [1, 135, 107, 5, 136, 108],
    [10, 74, 46, 1, 75, 47],
    [1, 50, 22, 15, 51, 23],
    [2, 42, 14, 17, 43, 15],
    // 18
    [5, 150, 120, 1, 151, 121],
    [9, 69, 43, 4, 70, 44],
    [17, 50, 22, 1, 51, 23],
    [2, 42, 14, 19, 43, 15],
    // 19
    [3, 141, 113, 4, 142, 114],
    [3, 70, 44, 11, 71, 45],
    [17, 47, 21, 4, 48, 22],
    [9, 39, 13, 16, 40, 14],
    // 20
    [3, 135, 107, 5, 136, 108],
    [3, 67, 41, 13, 68, 42],
    [15, 54, 24, 5, 55, 25],
    [15, 43, 15, 10, 44, 16],
    // 21
    [4, 144, 116, 4, 145, 117],
    [17, 68, 42],
    [17, 50, 22, 6, 51, 23],
    [19, 46, 16, 6, 47, 17],
    // 22
    [2, 139, 111, 7, 140, 112],
    [17, 74, 46],
    [7, 54, 24, 16, 55, 25],
    [34, 37, 13],
    // 23
    [4, 151, 121, 5, 152, 122],
    [4, 75, 47, 14, 76, 48],
    [11, 54, 24, 14, 55, 25],
    [16, 45, 15, 14, 46, 16],
    // 24
    [6, 147, 117, 4, 148, 118],
    [6, 73, 45, 14, 74, 46],
    [11, 54, 24, 16, 55, 25],
    [30, 46, 16, 2, 47, 17],
    // 25
    [8, 132, 106, 4, 133, 107],
    [8, 75, 47, 13, 76, 48],
    [7, 54, 24, 22, 55, 25],
    [22, 45, 15, 13, 46, 16],
    // 26
    [10, 142, 114, 2, 143, 115],
    [19, 74, 46, 4, 75, 47],
    [28, 50, 22, 6, 51, 23],
    [33, 46, 16, 4, 47, 17],
    // 27
    [8, 152, 122, 4, 153, 123],
    [22, 73, 45, 3, 74, 46],
    [8, 53, 23, 26, 54, 24],
    [12, 45, 15, 28, 46, 16],
    // 28
    [3, 147, 117, 10, 148, 118],
    [3, 73, 45, 23, 74, 46],
    [4, 54, 24, 31, 55, 25],
    [11, 45, 15, 31, 46, 16],
    // 29
    [7, 146, 116, 7, 147, 117],
    [21, 73, 45, 7, 74, 46],
    [1, 53, 23, 37, 54, 24],
    [19, 45, 15, 26, 46, 16],
    // 30
    [5, 145, 115, 10, 146, 116],
    [19, 75, 47, 10, 76, 48],
    [15, 54, 24, 25, 55, 25],
    [23, 45, 15, 25, 46, 16],
    // 31
    [13, 145, 115, 3, 146, 116],
    [2, 74, 46, 29, 75, 47],
    [42, 54, 24, 1, 55, 25],
    [23, 45, 15, 28, 46, 16],
    // 32
    [17, 145, 115],
    [10, 74, 46, 23, 75, 47],
    [10, 54, 24, 35, 55, 25],
    [19, 45, 15, 35, 46, 16],
    // 33
    [17, 145, 115, 1, 146, 116],
    [14, 74, 46, 21, 75, 47],
    [29, 54, 24, 19, 55, 25],
    [11, 45, 15, 46, 46, 16],
    // 34
    [13, 145, 115, 6, 146, 116],
    [14, 74, 46, 23, 75, 47],
    [44, 54, 24, 7, 55, 25],
    [59, 46, 16, 1, 47, 17],
    // 35
    [12, 151, 121, 7, 152, 122],
    [12, 75, 47, 26, 76, 48],
    [39, 54, 24, 14, 55, 25],
    [22, 45, 15, 41, 46, 16],
    // 36
    [6, 151, 121, 14, 152, 122],
    [6, 75, 47, 34, 76, 48],
    [46, 54, 24, 10, 55, 25],
    [2, 45, 15, 64, 46, 16],
    // 37
    [17, 152, 122, 4, 153, 123],
    [29, 74, 46, 14, 75, 47],
    [49, 54, 24, 10, 55, 25],
    [24, 45, 15, 46, 46, 16],
    // 38
    [4, 152, 122, 18, 153, 123],
    [13, 74, 46, 32, 75, 47],
    [48, 54, 24, 14, 55, 25],
    [42, 45, 15, 32, 46, 16],
    // 39
    [20, 147, 117, 4, 148, 118],
    [40, 75, 47, 7, 76, 48],
    [43, 54, 24, 22, 55, 25],
    [10, 45, 15, 67, 46, 16],
    // 40
    [19, 148, 118, 6, 149, 119],
    [18, 75, 47, 31, 76, 48],
    [34, 54, 24, 34, 55, 25],
    [20, 45, 15, 61, 46, 16]
  ];
  const qrRSBlock = function(totalCount, dataCount) {
    const _this2 = {};
    _this2.totalCount = totalCount;
    _this2.dataCount = dataCount;
    return _this2;
  };
  const _this = {};
  const getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
    switch (errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default:
        return void 0;
    }
  };
  _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
    const rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
    if (typeof rsBlock == "undefined") {
      throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
    }
    const length = rsBlock.length / 3;
    const list = [];
    for (let i = 0; i < length; i += 1) {
      const count = rsBlock[i * 3 + 0];
      const totalCount = rsBlock[i * 3 + 1];
      const dataCount = rsBlock[i * 3 + 2];
      for (let j = 0; j < count; j += 1) {
        list.push(qrRSBlock(totalCount, dataCount));
      }
    }
    return list;
  };
  return _this;
})();
var qrBitBuffer = function() {
  const _buffer = [];
  let _length = 0;
  const _this = {};
  _this.getBuffer = function() {
    return _buffer;
  };
  _this.getAt = function(index) {
    const bufIndex = Math.floor(index / 8);
    return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
  };
  _this.put = function(num, length) {
    for (let i = 0; i < length; i += 1) {
      _this.putBit((num >>> length - i - 1 & 1) == 1);
    }
  };
  _this.getLengthInBits = function() {
    return _length;
  };
  _this.putBit = function(bit) {
    const bufIndex = Math.floor(_length / 8);
    if (_buffer.length <= bufIndex) {
      _buffer.push(0);
    }
    if (bit) {
      _buffer[bufIndex] |= 128 >>> _length % 8;
    }
    _length += 1;
  };
  return _this;
};
var qrNumber = function(data) {
  const _mode = QRMode.MODE_NUMBER;
  const _data = data;
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _data.length;
  };
  _this.write = function(buffer) {
    const data2 = _data;
    let i = 0;
    while (i + 2 < data2.length) {
      buffer.put(strToNum(data2.substring(i, i + 3)), 10);
      i += 3;
    }
    if (i < data2.length) {
      if (data2.length - i == 1) {
        buffer.put(strToNum(data2.substring(i, i + 1)), 4);
      } else if (data2.length - i == 2) {
        buffer.put(strToNum(data2.substring(i, i + 2)), 7);
      }
    }
  };
  const strToNum = function(s) {
    let num = 0;
    for (let i = 0; i < s.length; i += 1) {
      num = num * 10 + chatToNum(s.charAt(i));
    }
    return num;
  };
  const chatToNum = function(c) {
    if ("0" <= c && c <= "9") {
      return c.charCodeAt(0) - "0".charCodeAt(0);
    }
    throw "illegal char :" + c;
  };
  return _this;
};
var qrAlphaNum = function(data) {
  const _mode = QRMode.MODE_ALPHA_NUM;
  const _data = data;
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _data.length;
  };
  _this.write = function(buffer) {
    const s = _data;
    let i = 0;
    while (i + 1 < s.length) {
      buffer.put(
        getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
        11
      );
      i += 2;
    }
    if (i < s.length) {
      buffer.put(getCode(s.charAt(i)), 6);
    }
  };
  const getCode = function(c) {
    if ("0" <= c && c <= "9") {
      return c.charCodeAt(0) - "0".charCodeAt(0);
    } else if ("A" <= c && c <= "Z") {
      return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
    } else {
      switch (c) {
        case " ":
          return 36;
        case "$":
          return 37;
        case "%":
          return 38;
        case "*":
          return 39;
        case "+":
          return 40;
        case "-":
          return 41;
        case ".":
          return 42;
        case "/":
          return 43;
        case ":":
          return 44;
        default:
          throw "illegal char :" + c;
      }
    }
  };
  return _this;
};
var qr8BitByte = function(data) {
  const _mode = QRMode.MODE_8BIT_BYTE;
  const _data = data;
  const _bytes = qrcode.stringToBytes(data);
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _bytes.length;
  };
  _this.write = function(buffer) {
    for (let i = 0; i < _bytes.length; i += 1) {
      buffer.put(_bytes[i], 8);
    }
  };
  return _this;
};
var qrKanji = function(data) {
  const _mode = QRMode.MODE_KANJI;
  const _data = data;
  const stringToBytes2 = qrcode.stringToBytes;
  !(function(c, code) {
    const test = stringToBytes2(c);
    if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
      throw "sjis not supported.";
    }
  })("\u53CB", 38726);
  const _bytes = stringToBytes2(data);
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return ~~(_bytes.length / 2);
  };
  _this.write = function(buffer) {
    const data2 = _bytes;
    let i = 0;
    while (i + 1 < data2.length) {
      let c = (255 & data2[i]) << 8 | 255 & data2[i + 1];
      if (33088 <= c && c <= 40956) {
        c -= 33088;
      } else if (57408 <= c && c <= 60351) {
        c -= 49472;
      } else {
        throw "illegal char at " + (i + 1) + "/" + c;
      }
      c = (c >>> 8 & 255) * 192 + (c & 255);
      buffer.put(c, 13);
      i += 2;
    }
    if (i < data2.length) {
      throw "illegal char at " + (i + 1);
    }
  };
  return _this;
};
var byteArrayOutputStream = function() {
  const _bytes = [];
  const _this = {};
  _this.writeByte = function(b) {
    _bytes.push(b & 255);
  };
  _this.writeShort = function(i) {
    _this.writeByte(i);
    _this.writeByte(i >>> 8);
  };
  _this.writeBytes = function(b, off, len) {
    off = off || 0;
    len = len || b.length;
    for (let i = 0; i < len; i += 1) {
      _this.writeByte(b[i + off]);
    }
  };
  _this.writeString = function(s) {
    for (let i = 0; i < s.length; i += 1) {
      _this.writeByte(s.charCodeAt(i));
    }
  };
  _this.toByteArray = function() {
    return _bytes;
  };
  _this.toString = function() {
    let s = "";
    s += "[";
    for (let i = 0; i < _bytes.length; i += 1) {
      if (i > 0) {
        s += ",";
      }
      s += _bytes[i];
    }
    s += "]";
    return s;
  };
  return _this;
};
var base64EncodeOutputStream = function() {
  let _buffer = 0;
  let _buflen = 0;
  let _length = 0;
  let _base64 = "";
  const _this = {};
  const writeEncoded = function(b) {
    _base64 += String.fromCharCode(encode(b & 63));
  };
  const encode = function(n) {
    if (n < 0) {
      throw "n:" + n;
    } else if (n < 26) {
      return 65 + n;
    } else if (n < 52) {
      return 97 + (n - 26);
    } else if (n < 62) {
      return 48 + (n - 52);
    } else if (n == 62) {
      return 43;
    } else if (n == 63) {
      return 47;
    } else {
      throw "n:" + n;
    }
  };
  _this.writeByte = function(n) {
    _buffer = _buffer << 8 | n & 255;
    _buflen += 8;
    _length += 1;
    while (_buflen >= 6) {
      writeEncoded(_buffer >>> _buflen - 6);
      _buflen -= 6;
    }
  };
  _this.flush = function() {
    if (_buflen > 0) {
      writeEncoded(_buffer << 6 - _buflen);
      _buffer = 0;
      _buflen = 0;
    }
    if (_length % 3 != 0) {
      const padlen = 3 - _length % 3;
      for (let i = 0; i < padlen; i += 1) {
        _base64 += "=";
      }
    }
  };
  _this.toString = function() {
    return _base64;
  };
  return _this;
};
var base64DecodeInputStream = function(str) {
  const _str = str;
  let _pos = 0;
  let _buffer = 0;
  let _buflen = 0;
  const _this = {};
  _this.read = function() {
    while (_buflen < 8) {
      if (_pos >= _str.length) {
        if (_buflen == 0) {
          return -1;
        }
        throw "unexpected end of file./" + _buflen;
      }
      const c = _str.charAt(_pos);
      _pos += 1;
      if (c == "=") {
        _buflen = 0;
        return -1;
      } else if (c.match(/^\s$/)) {
        continue;
      }
      _buffer = _buffer << 6 | decode(c.charCodeAt(0));
      _buflen += 6;
    }
    const n = _buffer >>> _buflen - 8 & 255;
    _buflen -= 8;
    return n;
  };
  const decode = function(c) {
    if (65 <= c && c <= 90) {
      return c - 65;
    } else if (97 <= c && c <= 122) {
      return c - 97 + 26;
    } else if (48 <= c && c <= 57) {
      return c - 48 + 52;
    } else if (c == 43) {
      return 62;
    } else if (c == 47) {
      return 63;
    } else {
      throw "c:" + c;
    }
  };
  return _this;
};
var gifImage = function(width, height) {
  const _width = width;
  const _height = height;
  const _data = new Array(width * height);
  const _this = {};
  _this.setPixel = function(x, y, pixel) {
    _data[y * _width + x] = pixel;
  };
  _this.write = function(out) {
    out.writeString("GIF87a");
    out.writeShort(_width);
    out.writeShort(_height);
    out.writeByte(128);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(255);
    out.writeByte(255);
    out.writeByte(255);
    out.writeString(",");
    out.writeShort(0);
    out.writeShort(0);
    out.writeShort(_width);
    out.writeShort(_height);
    out.writeByte(0);
    const lzwMinCodeSize = 2;
    const raster = getLZWRaster(lzwMinCodeSize);
    out.writeByte(lzwMinCodeSize);
    let offset = 0;
    while (raster.length - offset > 255) {
      out.writeByte(255);
      out.writeBytes(raster, offset, 255);
      offset += 255;
    }
    out.writeByte(raster.length - offset);
    out.writeBytes(raster, offset, raster.length - offset);
    out.writeByte(0);
    out.writeString(";");
  };
  const bitOutputStream = function(out) {
    const _out = out;
    let _bitLength = 0;
    let _bitBuffer = 0;
    const _this2 = {};
    _this2.write = function(data, length) {
      if (data >>> length != 0) {
        throw "length over";
      }
      while (_bitLength + length >= 8) {
        _out.writeByte(255 & (data << _bitLength | _bitBuffer));
        length -= 8 - _bitLength;
        data >>>= 8 - _bitLength;
        _bitBuffer = 0;
        _bitLength = 0;
      }
      _bitBuffer = data << _bitLength | _bitBuffer;
      _bitLength = _bitLength + length;
    };
    _this2.flush = function() {
      if (_bitLength > 0) {
        _out.writeByte(_bitBuffer);
      }
    };
    return _this2;
  };
  const getLZWRaster = function(lzwMinCodeSize) {
    const clearCode = 1 << lzwMinCodeSize;
    const endCode = (1 << lzwMinCodeSize) + 1;
    let bitLength = lzwMinCodeSize + 1;
    const table = lzwTable();
    for (let i = 0; i < clearCode; i += 1) {
      table.add(String.fromCharCode(i));
    }
    table.add(String.fromCharCode(clearCode));
    table.add(String.fromCharCode(endCode));
    const byteOut = byteArrayOutputStream();
    const bitOut = bitOutputStream(byteOut);
    bitOut.write(clearCode, bitLength);
    let dataIndex = 0;
    let s = String.fromCharCode(_data[dataIndex]);
    dataIndex += 1;
    while (dataIndex < _data.length) {
      const c = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;
      if (table.contains(s + c)) {
        s = s + c;
      } else {
        bitOut.write(table.indexOf(s), bitLength);
        if (table.size() < 4095) {
          if (table.size() == 1 << bitLength) {
            bitLength += 1;
          }
          table.add(s + c);
        }
        s = c;
      }
    }
    bitOut.write(table.indexOf(s), bitLength);
    bitOut.write(endCode, bitLength);
    bitOut.flush();
    return byteOut.toByteArray();
  };
  const lzwTable = function() {
    const _map = {};
    let _size = 0;
    const _this2 = {};
    _this2.add = function(key) {
      if (_this2.contains(key)) {
        throw "dup key:" + key;
      }
      _map[key] = _size;
      _size += 1;
    };
    _this2.size = function() {
      return _size;
    };
    _this2.indexOf = function(key) {
      return _map[key];
    };
    _this2.contains = function(key) {
      return typeof _map[key] != "undefined";
    };
    return _this2;
  };
  return _this;
};
var createDataURL = function(width, height, getPixel) {
  const gif = gifImage(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      gif.setPixel(x, y, getPixel(x, y));
    }
  }
  const b = byteArrayOutputStream();
  gif.write(b);
  const base64 = base64EncodeOutputStream();
  const bytes = b.toByteArray();
  for (let i = 0; i < bytes.length; i += 1) {
    base64.writeByte(bytes[i]);
  }
  base64.flush();
  return "data:image/gif;base64," + base64;
};
var qrcode_default = qrcode;
var stringToBytes = qrcode.stringToBytes;

// src/client-work.ts
var import_react = require("react");
function createWorkPanel(useText, lifetime, openMain) {
  return function WorkPanel() {
    const t = useText();
    const [tasks, setTasks] = (0, import_react.useState)([]);
    const [error, setError] = (0, import_react.useState)("");
    const [busy, setBusy] = (0, import_react.useState)(false);
    const [objective, setObjective] = (0, import_react.useState)("");
    const [url, setUrl] = (0, import_react.useState)("");
    const [interval, setIntervalValue] = (0, import_react.useState)(15);
    const [maxChecks, setMaxChecks] = (0, import_react.useState)(96);
    const [completion, setCompletion] = (0, import_react.useState)("closed");
    const [hours, setHours] = (0, import_react.useState)(24);
    const mounted = (0, import_react.useRef)(lifetime);
    const reload = (0, import_react.useRef)(async () => {
    });
    const requestId = (0, import_react.useRef)();
    const submitting = (0, import_react.useRef)(false);
    (0, import_react.useEffect)(() => {
      const local = new AbortController();
      const signal = AbortSignal.any([local.signal, lifetime]);
      mounted.current = signal;
      let loading;
      reload.current = () => loading ??= (async () => {
        try {
          const response = await fetch("/api/theone/tasks", { signal: AbortSignal.any([signal, AbortSignal.timeout(15e3)]), cache: "no-store" });
          if (!response.ok) throw new Error("unavailable");
          const value = await response.json();
          if (!signal.aborted) {
            setTasks(value);
            setError((current) => current === t("tasks.loadError") ? "" : current);
          }
        } catch {
          if (!signal.aborted) setError(t("tasks.loadError"));
        }
      })().finally(() => {
        loading = void 0;
      });
      void reload.current();
      const timer = setInterval(() => {
        void reload.current();
      }, 5e3);
      return () => {
        local.abort();
        clearInterval(timer);
      };
    }, [t]);
    async function act(body) {
      if (submitting.current || mounted.current.aborted) return;
      submitting.current = true;
      setBusy(true);
      setError("");
      try {
        const response = await fetch("/api/theone/tasks", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.any([mounted.current, AbortSignal.timeout(15e3)])
        });
        const value = await response.json();
        if (!response.ok) throw new Error(value.error === "OPEN_MAIN_CHAT_FIRST" ? t("tasks.openMain") : t("tasks.actionError"));
        if (mounted.current.aborted) return;
        if (body.action === "create") {
          requestId.current = void 0;
          setObjective("");
          setUrl("");
        }
        if (body.action === "review") openMain();
        await reload.current();
        await reload.current();
      } catch (cause) {
        if (!mounted.current.aborted) setError(cause instanceof Error ? cause.message : t("tasks.actionError"));
      } finally {
        submitting.current = false;
        if (!mounted.current.aborted) setBusy(false);
      }
    }
    const label = (key, control) => (0, import_react.createElement)("label", { className: "theone-task-field" }, t(key), control);
    const button = (title, action, id) => (0, import_react.createElement)("button", { type: "button", disabled: busy, onClick: () => void act({ action, id }) }, title);
    return (0, import_react.createElement)(
      "section",
      { className: "theone-tasks" },
      (0, import_react.createElement)("h2", null, t("tasks.title")),
      (0, import_react.createElement)("p", null, t("tasks.help")),
      error ? (0, import_react.createElement)("p", { role: "alert" }, error) : null,
      (0, import_react.createElement)(
        "form",
        { onSubmit: (event) => {
          event.preventDefault();
          requestId.current ??= crypto.randomUUID();
          void act({ action: "create", requestId: requestId.current, objective, url, intervalMinutes: interval, maxChecks, completion, deadline: Date.now() + hours * 36e5 });
        } },
        label("tasks.objective", (0, import_react.createElement)("input", { required: true, maxLength: 1e3, value: objective, disabled: busy, onChange: (e) => {
          setObjective(e.target.value);
          requestId.current = void 0;
        } })),
        label("tasks.url", (0, import_react.createElement)("input", {
          type: "url",
          required: true,
          maxLength: 1e3,
          placeholder: "https://github.com/owner/repo/pull/123",
          value: url,
          disabled: busy,
          onChange: (e) => {
            setUrl(e.target.value);
            requestId.current = void 0;
          }
        })),
        label("tasks.interval", (0, import_react.createElement)("input", { type: "number", required: true, min: 5, max: 1440, value: interval, disabled: busy, onChange: (e) => {
          setIntervalValue(Number(e.target.value));
          requestId.current = void 0;
        } })),
        label("tasks.budget", (0, import_react.createElement)("input", { type: "number", required: true, min: 1, max: 1e3, value: maxChecks, disabled: busy, onChange: (e) => {
          setMaxChecks(Number(e.target.value));
          requestId.current = void 0;
        } })),
        label("tasks.hours", (0, import_react.createElement)("input", { type: "number", required: true, min: 1, max: 720, value: hours, disabled: busy, onChange: (e) => {
          setHours(Number(e.target.value));
          requestId.current = void 0;
        } })),
        label("tasks.completion", (0, import_react.createElement)(
          "select",
          { value: completion, disabled: busy, onChange: (e) => {
            setCompletion(e.target.value);
            requestId.current = void 0;
          } },
          (0, import_react.createElement)("option", { value: "closed" }, t("tasks.closed")),
          (0, import_react.createElement)("option", { value: "checks-passed" }, t("tasks.passed"))
        )),
        (0, import_react.createElement)("button", { type: "submit", disabled: busy }, t("tasks.create"))
      ),
      !tasks.length ? (0, import_react.createElement)("p", null, t("tasks.empty")) : null,
      ...tasks.slice().reverse().map((job) => (0, import_react.createElement)(
        "article",
        { key: job.id, className: "theone-task" },
        (0, import_react.createElement)("h3", null, job.task.objective),
        (0, import_react.createElement)("p", null, t(`tasks.state.${job.state}`)),
        (0, import_react.createElement)("a", { href: job.task.url, target: "_blank", rel: "noopener noreferrer" }, job.task.url),
        (0, import_react.createElement)("p", null, `${t("tasks.used")}: ${Math.min(job.runs, job.task.maxChecks)} / ${job.task.maxChecks} \xB7 ${t("tasks.deadline")}: ${new Date(job.task.deadline).toLocaleString()}`),
        job.state === "queued" ? (0, import_react.createElement)("p", null, `${t("tasks.next")}: ${new Date(job.due).toLocaleString()}`) : null,
        job.result?.summary ? (0, import_react.createElement)("p", null, job.result.summary) : null,
        job.result?.nextStep ? (0, import_react.createElement)("p", null, job.result.nextStep) : null,
        job.result?.checkedAt ? (0, import_react.createElement)("small", null, `${t("tasks.checked")}: ${new Date(job.result.checkedAt).toLocaleString()} \xB7 ${job.result.snapshot?.sha?.slice(0, 8) ?? ""}`) : null,
        job.error ? (0, import_react.createElement)("p", { role: "status" }, job.error === "WORK_BUDGET_REACHED" ? t("tasks.exhausted") : t("tasks.failure")) : null,
        (0, import_react.createElement)(
          "div",
          { className: "theone-task-actions" },
          ["queued", "running"].includes(job.state) ? button(t("tasks.pause"), "pause", job.id) : null,
          ["paused", "failed"].includes(job.state) ? button(t("tasks.resume"), "resume", job.id) : null,
          job.state === "queued" ? button(t("tasks.check"), "wake", job.id) : null,
          !["completed", "cancelled"].includes(job.state) ? button(t("tasks.cancel"), "cancel", job.id) : null,
          job.result ? button(t("tasks.review"), "review", job.id) : null
        )
      ))
    );
  };
}
var workCss = `.theone-tasks{padding:24px;max-width:900px;margin:auto;overflow:auto;height:100%;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6}.theone-tasks form{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;padding:16px;border:1px solid var(--dsw-alias-border-l2,#8885);border-radius:12px}.theone-task-field{display:flex;flex-direction:column;gap:4px}.theone-tasks input,.theone-tasks select{color:inherit;background:transparent;padding:8px;border:1px solid #8887;border-radius:6px;min-width:0}.theone-tasks button{font:inherit;color:inherit;background:var(--dsw-specific-sidebar-fill,#8882);padding:6px 12px;border:1px solid #8886;border-radius:6px;cursor:pointer}.theone-tasks button:disabled{opacity:.5;cursor:default}.theone-task{padding:16px;margin-top:16px;border:1px solid #8885;border-radius:12px;overflow-wrap:anywhere}.theone-task h3{margin-top:0}.theone-task-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.theone-task p{white-space:pre-wrap}.theone-tasks a{color:var(--dsw-alias-label-link,#529bdb)}`;

// src/client.ts
var QQ_GROUP = "1080980184";
var SETTINGS_REVISION = "dsh-theone-settings-revision";
var FEEDBACK_EMAIL = "theone@yulid.org";
var PLACEHOLDERS = /* @__PURE__ */ new Set(["\u7B49\u5F85\u9996\u6B21\u6267\u884C", "\u65B0\u8BDD\u9898\uFF0C\u5C1A\u65E0\u5386\u53F2\u6458\u8981\u3002"]);
var GITHUB_URL = "https://github.com/YunongDai2005/dsh-theone";
var tip = (text) => ({ "data-tip": text, "aria-label": text });
var inject = ["slots", "locale", "sessions", "workspaces", "layout", "uiWorkspace", "modelDirectories", "remote.session"];
var panelId = "theone-gateway";
var catalogPanelId = "theone-catalog";
var tasksPanelId = "theone-tasks";
var SETTINGS_SECTION = "theone";
var SETTINGS_LABEL = "TheOne";
function apply(ctx) {
  const lifetime = new AbortController();
  ctx.effect(() => ctx.locale.register("theone", { zh, en }));
  const t = ctx.locale.bind("theone");
  const subscribeLocale = ctx.locale.subscribe.bind(ctx.locale);
  const localeSnapshot = ctx.locale.getSnapshot.bind(ctx.locale);
  function useText() {
    (0, import_react2.useSyncExternalStore)(subscribeLocale, localeSnapshot);
    return t;
  }
  async function createGateway(id) {
    const response = await fetch("/api/theone/gateway", { signal: lifetime.signal, cache: "no-store" });
    if (!response.ok) throw new Error("Global gateway directory unavailable");
    const { cwd } = await response.json();
    await ctx.sessions.create({ sessionId: id, cwd });
  }
  const navigation = new GatewayNavigation({
    async current() {
      const response = await fetch("/api/theone/gateway", { signal: lifetime.signal, cache: "no-store" });
      return response.ok ? (await response.json()).current ?? void 0 : void 0;
    },
    async exists(id) {
      await ctx.sessions.refresh();
      return ctx.sessions.list.getSnapshot().ids.includes(id);
    },
    create: createGateway,
    async prepare(id) {
      const target = id;
      if (!ctx.sessions.list.getSnapshot().byId[target]?.cwd) {
        await createGateway(id);
      }
      await ctx.sessions.using(target, { source: "controllerOperation", signal: lifetime.signal }, async (reference) => {
        await reference.ready;
        lifetime.signal.throwIfAborted();
        await fetch("/api/theone/gateway/hold", { method: "POST", signal: lifetime.signal }).catch(() => void 0);
        const selected = await ctx.modelDirectories.directoryFor(target).select({ provider: "theone", model: "gateway" });
        if (!selected.ok) throw selected.error;
        const renamed = await reference.binding.session.rename(t("gateway.title"));
        if (!renamed.ok) throw renamed.error;
      });
      const prepared = await fetch("/api/theone/gateway/prepare", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: id, locale: localeSnapshot().active }),
        signal: lifetime.signal
      });
      if (!prepared.ok) throw new Error("Global gateway preparation failed");
      await ctx.uiWorkspace.unarchiveSession(target);
    },
    // "Continue chatting" just changed the topic in use: main chat opens in that topic's folder.
    open(id) {
      if (!lifetime.signal.aborted) {
        readTopicFolder();
        ctx.uiWorkspace.openSession(id);
      }
    },
    beginNavigation() {
      return AbortSignal.any([ctx.layout.beginNavigation(), lifetime.signal]);
    }
  }, window.localStorage, `dsh-theone.gateway.v1:${location.pathname}`, () => crypto.randomUUID());
  let readTopicFolder = () => {
  };
  ctx.effect(() => {
    let active = localeSnapshot().active;
    let pending = Promise.resolve();
    return subscribeLocale(() => {
      if (active === localeSnapshot().active) return;
      active = localeSnapshot().active;
      pending = pending.catch(() => {
      }).then(async () => {
        const id = navigation.getSnapshot();
        if (!id || lifetime.signal.aborted || !ctx.sessions.list.getSnapshot().byId[id]) return;
        await ctx.sessions.using(id, { source: "controllerOperation", signal: lifetime.signal }, async (reference) => {
          await reference.ready;
          lifetime.signal.throwIfAborted();
          const result = await reference.binding.session.rename(t("gateway.title"));
          if (!result.ok) throw result.error;
        });
      });
      void pending.catch(() => {
      });
    });
  });
  let update;
  const updateListeners = /* @__PURE__ */ new Set();
  const setUpdate = (value) => {
    if (lifetime.signal.aborted) return;
    update = value;
    for (const listener of updateListeners) listener();
  };
  const subscribeUpdate = (listener) => {
    updateListeners.add(listener);
    return () => {
      updateListeners.delete(listener);
    };
  };
  const readUpdate = async (method = "GET", body, force = false) => {
    try {
      const response = await fetch(force ? "/api/theone/update?force" : "/api/theone/update", {
        method,
        signal: lifetime.signal,
        cache: "no-store",
        ...body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}
      });
      if (response.ok || response.status === 409 || response.status === 400) setUpdate(await response.json());
      if (update?.state === "reloading") void awaitReload(update.current);
      return response.ok;
    } catch {
      return false;
    }
  };
  function startUpdate(status) {
    if (status.state === "installing" || status.state === "reloading" || status.state === "restart") return;
    const waiting = !!status.waiting && !status.available && !status.state;
    if (!status.exempt && (waiting || status.state === "failed" && status.error === "MINIMUM_RELEASE_AGE")) {
      openReleaseAgeDialog(status);
      return;
    }
    if (!status.installable) {
      window.open("https://github.com/YunongDai2005/dsh-theone#readme", "_blank", "noopener");
      return;
    }
    setUpdate({ ...status, state: "installing" });
    void readUpdate("POST");
  }
  function updateHint(status) {
    const waiting = !!status.waiting && !status.available && !status.state;
    return waiting ? t("update.waitingHint", { latest: status.waiting.version }) : status.error === "GATEWAY_BUSY" ? t("update.busy") : status.state === "reloading" ? t("update.reloadingHint") : status.state === "restart" ? t("update.restartHint") : status.state === "failed" ? status.error === "OTHER_RELEASE_AGE" ? t("update.otherAge", { names: status.detail ?? "" }) : status.error === "MINIMUM_RELEASE_AGE" ? status.exempt ? t("update.ageStill", { detail: status.detail ?? "" }) : t("update.tooNew") : status.error === "NETWORK" ? t("update.network") : t("update.failedHint", { error: status.detail ?? status.error ?? "" }) : status.installable ? t("update.hint", { current: status.current, latest: status.latest ?? "" }) : t("update.manualHint", { current: status.current, latest: status.latest ?? "" });
  }
  let reloadPending = false;
  async function awaitReload(previous) {
    if (reloadPending || lifetime.signal.aborted) return;
    reloadPending = true;
    const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(12e4)]);
    try {
      while (!signal.aborted) {
        await new Promise((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
          };
          const timer = setTimeout(finish, 1500);
          signal.addEventListener("abort", finish, { once: true });
        });
        if (signal.aborted) break;
        try {
          const response = await fetch("/api/theone/update", { cache: "no-store", signal });
          if (response.ok) {
            const status = await response.json();
            if (signal.aborted) break;
            if (status.current !== previous) {
              setUpdate(status);
              return;
            }
          }
        } catch {
        }
      }
      if (update) setUpdate({ ...update, state: "restart" });
    } finally {
      reloadPending = false;
    }
  }
  ctx.effect(() => {
    void readUpdate();
    const timer = setInterval(() => {
      void readUpdate();
    }, 6 * 36e5);
    return () => clearInterval(timer);
  });
  function openReleaseAgeDialog(status) {
    const backdrop = document.createElement("div");
    backdrop.className = "theone-dialog-backdrop";
    backdrop.setAttribute("translate", "no");
    const card2 = document.createElement("div");
    card2.className = "theone-dialog";
    card2.setAttribute("role", "dialog");
    card2.setAttribute("aria-modal", "true");
    const title = document.createElement("h2");
    title.id = "theone-dialog-title";
    title.textContent = t("age.title");
    card2.setAttribute("aria-labelledby", title.id);
    const paragraph = (text, className) => {
      const p = document.createElement("p");
      p.textContent = text;
      if (className) p.className = className;
      return p;
    };
    const version = status.waiting?.version ?? status.latest ?? "";
    card2.append(title, paragraph(t("age.why", { version })), paragraph(t(status.canExempt ? "age.allowHow" : "age.cannot")));
    if (status.waiting) card2.append(paragraph(t("age.readyAt", { time: new Date(status.waiting.readyAt).toLocaleString(localeSnapshot().active, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) }), "theone-dialog-note"));
    const footer = document.createElement("div");
    footer.className = "theone-dialog-actions";
    const button = (text, primary, act) => {
      const element = document.createElement("button");
      element.type = "button";
      element.textContent = text;
      if (primary) element.className = "theone-dialog-primary";
      element.addEventListener("click", act);
      footer.append(element);
      return element;
    };
    const close = () => {
      backdrop.remove();
      document.removeEventListener("keydown", keydown, true);
    };
    const keydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    button(t(status.canExempt ? "age.wait" : "age.ok"), !status.canExempt, close);
    const allow = status.canExempt ? button(t("age.allow"), true, () => {
      close();
      setUpdate({ ...status, state: "installing", error: void 0 });
      void readUpdate("POST", { allowFresh: true });
    }) : void 0;
    card2.append(footer);
    backdrop.append(card2);
    backdrop.addEventListener("pointerdown", (event) => {
      if (event.target === backdrop) close();
    });
    document.addEventListener("keydown", keydown, true);
    document.body.append(backdrop);
    (allow ?? footer.querySelector("button"))?.focus();
  }
  function openFeedbackDialog(messageId) {
    if (document.querySelector(".theone-dialog-backdrop")) return;
    const backdrop = document.createElement("div");
    backdrop.className = "theone-dialog-backdrop";
    backdrop.setAttribute("translate", "no");
    const card2 = document.createElement("div");
    card2.className = "theone-dialog theone-feedback";
    card2.setAttribute("role", "dialog");
    card2.setAttribute("aria-modal", "true");
    const title = document.createElement("h2");
    title.id = "theone-feedback-title";
    title.textContent = t(messageId ? "feedback.titleMessage" : "feedback.title");
    card2.setAttribute("aria-labelledby", title.id);
    const intro = document.createElement("p");
    intro.textContent = t("feedback.intro");
    const description = document.createElement("textarea");
    description.maxLength = 4e3;
    description.rows = 4;
    description.placeholder = t("feedback.description");
    description.setAttribute("aria-label", t("feedback.description"));
    const contact = document.createElement("input");
    contact.maxLength = 200;
    contact.placeholder = t("feedback.contact");
    contact.setAttribute("aria-label", t("feedback.contact"));
    const include = document.createElement("input");
    include.type = "checkbox";
    const includeLabel = document.createElement("label");
    includeLabel.className = "theone-feedback-check";
    includeLabel.append(include, " ", t("feedback.includeReply"));
    const preview = document.createElement("details");
    preview.className = "theone-feedback-preview";
    const summary = document.createElement("summary");
    summary.textContent = t("feedback.preview");
    const pre = document.createElement("pre");
    preview.append(summary, pre);
    const privacy = document.createElement("p");
    privacy.className = "theone-dialog-note";
    privacy.textContent = t("feedback.privacy");
    const status = document.createElement("p");
    status.className = "theone-dialog-note";
    status.setAttribute("role", "status");
    status.textContent = t("feedback.loading");
    const footer = document.createElement("div");
    footer.className = "theone-dialog-actions";
    const button = (text2, primary, act) => {
      const element = document.createElement("button");
      element.type = "button";
      element.textContent = text2;
      if (primary) element.className = "theone-dialog-primary";
      element.addEventListener("click", act);
      footer.append(element);
      return element;
    };
    let draft;
    let email = FEEDBACK_EMAIL;
    let direct = false;
    let sentId;
    let sending = false;
    const language = () => localeSnapshot().active.startsWith("zh") ? "zh" : "en";
    const report = () => ({ description: description.value.trim(), ...contact.value.trim() ? { contact: contact.value.trim() } : {}, lang: language(), ...draft ?? {} });
    const render = () => {
      pre.textContent = JSON.stringify(report(), null, 2);
      send.disabled = sending || !!sentId || !direct || !draft || !description.value.trim();
      send.textContent = t(sending ? "feedback.sending" : "feedback.send");
    };
    const load = async () => {
      status.textContent = t("feedback.loading");
      draft = void 0;
      render();
      try {
        const response = await fetch("/api/theone/feedback", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: lifetime.signal,
          body: JSON.stringify({ action: "draft", ...messageId ? { messageId, includeReply: include.checked } : {} })
        });
        const body = await response.json();
        if (!response.ok || !body.draft) throw new Error("draft");
        draft = body.draft;
        email = body.email ?? email;
        direct = body.direct === true;
        status.textContent = direct ? "" : t("feedback.fallback", { email });
      } catch {
        status.textContent = t("feedback.loadError", { email });
      }
      render();
    };
    const close = () => {
      backdrop.remove();
      document.removeEventListener("keydown", keydown, true);
    };
    const keydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    const text = () => sentId ? sentId : JSON.stringify(report(), null, 2);
    button(t("feedback.cancel"), false, close);
    const copy = button(t("feedback.copy"), false, () => {
      void navigator.clipboard?.writeText(text()).then(() => {
        copy.textContent = t("feedback.copied");
        setTimeout(() => {
          copy.textContent = t("feedback.copy");
        }, 2e3);
      }, () => {
      });
    });
    button(t("feedback.email"), false, () => {
      const subject = `TheOne ${String(draft?.version ?? "")} ${description.value.trim().split("\n")[0].slice(0, 40)}`.trim();
      window.open(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text().slice(0, 1800))}`, "_self");
    });
    const send = button(t("feedback.send"), true, () => {
      if (send.disabled) return;
      sending = true;
      render();
      void (async () => {
        try {
          const response = await fetch("/api/theone/feedback", {
            method: "POST",
            headers: { "content-type": "application/json" },
            signal: lifetime.signal,
            body: JSON.stringify({ action: "send", draft, description: description.value, contact: contact.value, lang: language() })
          });
          const body = await response.json().catch(() => ({}));
          if (!response.ok || !body.id) throw new Error(body.error ?? "other");
          sentId = body.id;
          status.textContent = t("feedback.sent", { id: body.id });
          description.disabled = contact.disabled = include.disabled = true;
        } catch (error) {
          const code = error instanceof Error ? error.message : "";
          const known = ["UNREACHABLE", "RATE_LIMITED", "REJECTED", "SERVER_ERROR", "DESCRIPTION_REQUIRED", "TOO_LARGE", "DIRECT_OFF"].includes(code);
          status.textContent = `${t(known ? `feedback.error.${code}` : "feedback.error.other")} ${t("feedback.fallback", { email })}`;
        } finally {
          sending = false;
          render();
        }
      })();
    });
    description.addEventListener("input", render);
    contact.addEventListener("input", render);
    include.addEventListener("change", () => {
      void load();
    });
    card2.append(title, intro, description, contact, ...messageId ? [includeLabel] : [], preview, privacy, status, footer);
    backdrop.append(card2);
    backdrop.addEventListener("pointerdown", (event) => {
      if (event.target === backdrop && !description.value.trim()) close();
    });
    document.addEventListener("keydown", keydown, true);
    document.body.append(backdrop);
    description.focus();
    void load();
  }
  const ICONS = {
    download: ["M12 4v11", "M7 10l5 5 5-5", "M5 20h14"],
    check: ["M5 12.5l4.5 4.5L19 7.5"],
    more: ["M5.5 12h.01", "M12 12h.01", "M18.5 12h.01"],
    restart: ["M20 12a8 8 0 1 1-2.34-5.66L20 8.5", "M20 4v4.5h-4.5"],
    alert: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0", "M12 7.5v5.5", "M12 16.5h.01"],
    notice: ["M4 10v4h3l6 4V6L7 10H4z", "M16.5 9a4 4 0 0 1 0 6", "M19 6.5a7.5 7.5 0 0 1 0 11"],
    external: ["M14 4h6v6", "M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
    close: ["M6 6l12 12", "M18 6L6 18"],
    layers: ["M12 3.5l8.5 4.5-8.5 4.5L3.5 8z", "M3.5 12.5l8.5 4.5 8.5-4.5", "M3.5 16.5l8.5 4.5 8.5-4.5"],
    chevron: ["M6 15l6-6 6 6"],
    // Lucide "plus", "search", "messages-square" and "arrow-up-right" (ISC)
    plus: ["M5 12h14", "M12 5v14"],
    search: ["M11 19a8 8 0 1 0 0-16a8 8 0 0 0 0 16z", "M21 21l-4.3-4.3"],
    chats: ["M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z", "M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"],
    arrowUpRight: ["M7 7h10v10", "M7 17L17 7"],
    grid: ["M4 4h6.5v6.5H4z", "M13.5 4H20v6.5h-6.5z", "M4 13.5h6.5V20H4z", "M13.5 13.5H20V20h-6.5z"],
    // Lucide "mail", "users" and "github" (ISC)
    mail: ["M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z", "M22 7l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"],
    users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
    github: ["M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4", "M9 18c-4.51 2-5-2-7-2"]
  };
  const icon = (name, size = 16) => (0, import_react2.createElement)(
    "svg",
    {
      className: "theone-icon",
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      focusable: false
    },
    ...ICONS[name].map((d) => (0, import_react2.createElement)("path", { key: d, d }))
  );
  function EmailLink({ className, size }) {
    const t2 = useText();
    const [copied, setCopied] = (0, import_react2.useState)(false);
    const copy = () => {
      void navigator.clipboard?.writeText(FEEDBACK_EMAIL).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      }, () => {
      });
    };
    return (0, import_react2.createElement)("a", {
      className,
      href: `mailto:${FEEDBACK_EMAIL}`,
      "data-copied": copied,
      onClick: copy,
      ...tip(t2(copied ? "catalog.emailCopied" : "catalog.email", { email: FEEDBACK_EMAIL }))
    }, icon("mail", size));
  }
  function QQGroupButton() {
    const [copied, setCopied] = (0, import_react2.useState)(false);
    const copy = () => {
      void navigator.clipboard?.writeText(QQ_GROUP).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      }, () => {
      });
    };
    return (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet theone-icon-link", "data-copied": copied, onClick: copy, ...tip(t(copied ? "start.groupCopied" : "start.groupTip")) }, icon("users", 16));
  }
  function openSettings() {
    const shortcuts = ctx.get("shortcuts");
    const trigger = document.querySelector('[data-slot="sidebar.settings"] button[aria-haspopup="dialog"]');
    if (typeof shortcuts?.invoke === "function") shortcuts.invoke("settings.open", { modal: null, region: "page" });
    else if (trigger) trigger.click();
    else {
      const binding = shortcuts?.catalog?.getSnapshot().find((entry) => entry.id === "settings.open")?.binding;
      if (!binding) return;
      const held = (modifier) => binding.modifiers.includes(modifier);
      document.body.dispatchEvent(new KeyboardEvent("keydown", {
        code: binding.code,
        bubbles: true,
        cancelable: true,
        ctrlKey: held("control"),
        altKey: held("alt"),
        shiftKey: held("shift"),
        metaKey: held("meta")
      }));
    }
    let tries = 0;
    const choose = () => {
      const entry = [...document.querySelectorAll("[role=dialog] button")].find((button) => button.textContent?.trim() === SETTINGS_LABEL);
      if (entry) entry.click();
      else if (++tries < 20) setTimeout(choose, 50);
    };
    setTimeout(choose, 0);
  }
  function UpdateButton() {
    const t2 = useText();
    const status = (0, import_react2.useSyncExternalStore)(subscribeUpdate, () => update);
    const waiting = !!status?.waiting && !status.available && !status.state;
    if (!status || !status.available && !status.state && !waiting) return null;
    const label2 = waiting ? t2("update.waiting") : status.state === "installing" ? t2("update.installing") : status.state === "reloading" ? t2("update.reloading") : status.state === "restart" ? t2("update.restart") : status.state === "failed" ? t2("update.failed") : t2("update.available");
    const hint = updateHint(status);
    const title = `${label2} \xB7 ${hint}`;
    const act = (event) => {
      event.preventDefault();
      event.stopPropagation();
      startUpdate(status);
    };
    return (0, import_react2.createElement)(
      "span",
      {
        className: "theone-update",
        role: "button",
        tabIndex: 0,
        title,
        "aria-label": title,
        "data-state": waiting ? "waiting" : status.state ?? "available",
        onClick: act,
        onPointerDown: (event) => event.stopPropagation(),
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") act(event);
        }
      },
      status.state === "installing" || status.state === "reloading" ? (0, import_react2.createElement)("span", { className: "theone-update-spin", "aria-hidden": true }) : icon(status.state === "restart" ? "restart" : status.state === "failed" ? "alert" : "download", 15)
    );
  }
  const cellWaves = [0.4, 0.13, 0.31, 0.17, 0.29, 0.18, -0.11, 0.25];
  const fix = (value) => value.toFixed(3);
  const closedCurve = (points) => {
    const n = points.length;
    let path2 = `M${fix(points[0][0])} ${fix(points[0][1])}`;
    points.forEach((p1, i) => {
      const p0 = points[(i + n - 1) % n], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      path2 += `C${fix(p1[0] + (p2[0] - p0[0]) / 6)} ${fix(p1[1] + (p2[1] - p0[1]) / 6)} ${fix(p2[0] - (p3[0] - p1[0]) / 6)} ${fix(p2[1] - (p3[1] - p1[1]) / 6)} ${fix(p2[0])} ${fix(p2[1])}`;
    });
    return `${path2}Z`;
  };
  const cellFrame = (t2, pace = cellWaves) => {
    const { sin, cos, PI } = Math;
    const points = Array.from({ length: 44 }, (_, i) => {
      const a = i / 44 * 2 * PI, r = 7.4 + 0.12 * sin(pace[7] * t2) + 0.22 * sin(2 * a + pace[5] * t2) + 0.07 * sin(3 * a + pace[6] * t2);
      return [10 + r * cos(a), 10 + r * sin(a)];
    });
    return { membrane: closedCurve(points), x: 10 + 0.6 * sin(pace[1] * t2) + 0.25 * sin(pace[2] * t2), y: 10 + 0.55 * sin(pace[3] * t2) + 0.2 * sin(pace[4] * t2), r: 2.9 + 0.12 * sin(pace[0] * t2) };
  };
  const pumpkinY = 10.9;
  const pumpkinRibs = `M6.6 ${pumpkinY - 5.2}C5.2 ${pumpkinY - 2} 5.2 ${pumpkinY + 2} 6.6 ${pumpkinY + 5.2}M13.4 ${pumpkinY - 5.2}C14.8 ${pumpkinY - 2} 14.8 ${pumpkinY + 2} 13.4 ${pumpkinY + 5.2}`;
  const pumpkinFrame = (t2, pace = cellWaves) => {
    const { sin, cos, exp, abs, max, atan2, PI } = Math, swell = 0.1 * sin(pace[7] * t2);
    const points = Array.from({ length: 64 }, (_, i) => {
      const a = i / 64 * 2 * PI, fromTop = atan2(sin(a + PI / 2), cos(a + PI / 2)), shape = sin(2 * a + pace[5] * t2);
      const dent = 0.55 * abs(sin(a)) * max(0, -cos(4 * a)) + 0.45 * exp(-fromTop * fromTop / 0.06);
      return [10 + (7.9 + swell + 0.12 * shape - dent) * cos(a), pumpkinY + (6.8 + swell + 0.1 * shape - dent) * sin(a)];
    });
    const top = pumpkinY - 6.35 - swell, sway = 0.25 * sin(pace[2] * t2);
    return {
      membrane: closedCurve(points),
      stem: `M10 ${fix(top + 0.2)}C${fix(10 + sway * 0.3)} ${fix(top - 1)} ${fix(10.4 + sway)} ${fix(top - 1.9)} ${fix(11.5 + sway)} ${fix(top - 2.3)}`,
      x: 10 + 0.45 * sin(pace[1] * t2),
      y: pumpkinY + 0.4 * sin(pace[3] * t2),
      r: 2.6 + 0.1 * sin(pace[0] * t2)
    };
  };
  function CellSymbol({ state, spooky = false }) {
    const svg = (0, import_react2.useRef)(null), tempo = (0, import_react2.useRef)(0.7), pose = spooky ? pumpkinFrame : cellFrame, still = pose(0), live = !!state;
    tempo.current = state === "active" ? 1 : 0.7;
    (0, import_react2.useEffect)(() => {
      if (!live || !svg.current || typeof matchMedia !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const part = (name) => svg.current.querySelector(`[data-part="${name}"]`);
      const membrane = part("membrane"), nucleus = part("nucleus"), stem = spooky ? part("stem") : void 0;
      const paint = (frame2) => {
        membrane.setAttribute("d", frame2.membrane);
        if (stem && frame2.stem) stem.setAttribute("d", frame2.stem);
        nucleus.setAttribute("cx", fix(frame2.x));
        nucleus.setAttribute("cy", fix(frame2.y));
        nucleus.setAttribute("r", fix(frame2.r));
      };
      const pace = cellWaves.map((wave) => wave * (0.85 + Math.random() * 0.3));
      let t2 = 0, speed = tempo.current, last = performance.now(), frame = requestAnimationFrame(function step(now2) {
        const dt = Math.min(0.05, (now2 - last) / 1e3);
        last = now2;
        speed += (tempo.current - speed) * Math.min(1, dt * 2);
        t2 += dt * speed;
        paint(pose(t2, pace));
        frame = requestAnimationFrame(step);
      });
      return () => {
        cancelAnimationFrame(frame);
        paint(pose(0));
      };
    }, [live, spooky]);
    return (0, import_react2.createElement)(
      "svg",
      { ref: svg, className: "theone-symbol", "data-spooky": spooky, viewBox: "0 0 20 20", width: 20, height: 20, "aria-hidden": true, focusable: false },
      spooky && (0, import_react2.createElement)("path", { d: pumpkinRibs, fill: "none", stroke: "currentColor", strokeWidth: 0.9, strokeLinecap: "round", opacity: 0.38 }),
      (0, import_react2.createElement)("path", { "data-part": "membrane", d: still.membrane, fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinejoin: "round" }),
      spooky && (0, import_react2.createElement)("path", { "data-part": "stem", className: "theone-symbol-stem", d: still.stem, fill: "none", strokeWidth: 1.5, strokeLinecap: "round" }),
      (0, import_react2.createElement)("circle", { "data-part": "nucleus", cx: fix(still.x), cy: fix(still.y), r: fix(still.r), fill: "currentColor" })
    );
  }
  const symbol = (state, spooky = false) => (0, import_react2.createElement)(CellSymbol, { state, spooky });
  const tour = whatsNew(lifetime.signal, (button) => {
    void openSetup({
      t: (key) => t(key),
      cellFrame,
      signal: lifetime.signal,
      newsOnly: true,
      onClose: () => {
        if (button?.isConnected) button.focus();
      }
    });
  });
  function SidebarEntry({ size }) {
    const t2 = useText();
    const marker = (0, import_react2.useRef)(null);
    const [showTopics, setShowTopics] = (0, import_react2.useState)(() => {
      try {
        return localStorage.getItem("theone-show-topics") === "yes";
      } catch {
        return false;
      }
    });
    const pending = (0, import_react2.useSyncExternalStore)(subscribeUpdate, () => !!update?.available && !update.state);
    const id = (0, import_react2.useSyncExternalStore)(navigation.subscribe, navigation.getSnapshot);
    const sessions = (0, import_react2.useSyncExternalStore)(ctx.sessions.list.subscribe, ctx.sessions.list.getSnapshot);
    const panel = (0, import_react2.useSyncExternalStore)(ctx.layout.panelInfo.subscribe, ctx.layout.panelInfo.getSnapshot);
    const active = panel.activePanelId === panelId || panel.activePanelId === null && !!id && !!sessions.byId[id]?.retainedBy?.mainView;
    const spooky = halloween();
    (0, import_react2.useEffect)(() => {
      const button = marker.current?.closest("button");
      if (!button) return;
      let menu;
      const close = () => {
        menu?.remove();
        menu = void 0;
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", keydown, true);
        window.removeEventListener("resize", close);
        window.removeEventListener("scroll", close, true);
        window.removeEventListener("blur", close);
      };
      const outside = (event) => {
        if (!menu?.contains(event.target)) close();
      };
      const keydown = (event) => {
        if (event.key === "Escape" || event.key === "Tab") {
          event.preventDefault();
          close();
          button.focus();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
          event.preventDefault();
          const items = Array.from(menu?.querySelectorAll("button") ?? []);
          const at = items.findIndex((item) => item === document.activeElement);
          const index = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
          items[index]?.focus();
        }
      };
      const open = (x, y) => {
        close();
        menu = document.createElement("div");
        menu.className = "theone-context-menu";
        menu.setAttribute("role", "menu");
        menu.setAttribute("aria-label", t2("settings.title"));
        menu.setAttribute("translate", "no");
        const item = document.createElement("button");
        item.type = "button";
        item.setAttribute("role", "menuitem");
        item.textContent = t2("settings.menu");
        item.addEventListener("click", () => {
          close();
          openSettings();
        });
        const setup = document.createElement("button");
        setup.type = "button";
        setup.setAttribute("role", "menuitem");
        setup.textContent = t2("setup.label");
        setup.addEventListener("click", () => {
          close();
          void openSetup({
            t: (key) => t2(key),
            cellFrame,
            signal: lifetime.signal,
            onClose: () => {
              if (button.isConnected) button.focus();
            }
          });
        });
        const topics = document.createElement("button");
        topics.type = "button";
        topics.setAttribute("role", "menuitem");
        topics.textContent = t2("catalog.title");
        topics.addEventListener("click", () => {
          close();
          ctx.layout.selectPanel(catalogPanelId);
        });
        const news2 = document.createElement("button");
        news2.type = "button";
        news2.setAttribute("role", "menuitem");
        news2.textContent = t2("setup.newMenu");
        news2.addEventListener("click", () => {
          close();
          tour.replay(button);
        });
        const bubbles = document.createElement("button");
        bubbles.type = "button";
        bubbles.setAttribute("role", "menuitem");
        bubbles.textContent = t2(showTopics ? "gateway.hideTopics" : "gateway.showTopics");
        bubbles.addEventListener("click", () => {
          close();
          try {
            localStorage.setItem("theone-show-topics", showTopics ? "no" : "yes");
          } catch {
          }
          setShowTopics(!showTopics);
          button.focus();
        });
        menu.append(item, setup, topics, bubbles, news2);
        document.body.append(menu);
        const bounds = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - bounds.width - 8))}px`;
        menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - bounds.height - 8))}px`;
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("keydown", keydown, true);
        window.addEventListener("resize", close);
        window.addEventListener("scroll", close, true);
        window.addEventListener("blur", close);
        item.focus();
      };
      const contextmenu = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const bounds = button.getBoundingClientRect();
        open(event.clientX || bounds.left, event.clientY || bounds.bottom);
      };
      const keyboard = (event) => {
        if (event.key === "ContextMenu" || event.shiftKey && event.key === "F10") {
          event.preventDefault();
          const bounds = button.getBoundingClientRect();
          open(bounds.left, bounds.bottom);
        }
      };
      button.addEventListener("contextmenu", contextmenu);
      button.addEventListener("keydown", keyboard);
      return () => {
        close();
        button.removeEventListener("contextmenu", contextmenu);
        button.removeEventListener("keydown", keyboard);
      };
    }, [size, showTopics]);
    (0, import_react2.useEffect)(() => {
      const button = marker.current?.closest("button");
      if (!button || !active) return;
      const move = (event) => {
        if (event.pointerType === "touch") return;
        const bounds = button.getBoundingClientRect();
        button.style.setProperty("--one-pointer-x", `${event.clientX - bounds.left}px`);
        button.style.setProperty("--one-pointer-y", `${event.clientY - bounds.top}px`);
        button.dataset.oneTracking = "true";
      };
      const leave = () => {
        delete button.dataset.oneTracking;
      };
      button.addEventListener("pointermove", move, { passive: true });
      button.addEventListener("pointerleave", leave);
      button.addEventListener("pointercancel", leave);
      return () => {
        button.removeEventListener("pointermove", move);
        button.removeEventListener("pointerleave", leave);
        button.removeEventListener("pointercancel", leave);
        leave();
        button.style.removeProperty("--one-pointer-x");
        button.style.removeProperty("--one-pointer-y");
      };
    }, [active, size]);
    const foam = (0, import_react2.useRef)(void 0);
    (0, import_react2.useEffect)(() => {
      const button = marker.current?.closest("button");
      if (!button || !showTopics) return;
      const host = foam.current = mountFoamHost({
        button,
        signal: lifetime.signal,
        rail: size !== 16,
        text: (key, vars) => t2(`foam.${key}`, vars),
        async mount(contextId) {
          const response = await fetch("/api/theone/context/mount", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ contextId }),
            signal: lifetime.signal
          });
          if (response.ok) await navigation.open();
        },
        openSession: (id2) => ctx.uiWorkspace.openSession(id2),
        openWorkspace: () => ctx.layout.selectPanel(catalogPanelId),
        openMainChat: () => {
          void navigation.open();
        },
        onTopics: (count) => {
          document.documentElement.toggleAttribute("data-theone-foam", count > 0);
        }
      });
      return () => {
        host.destroy();
        foam.current = void 0;
        document.documentElement.removeAttribute("data-theone-foam");
      };
    }, [showTopics]);
    (0, import_react2.useEffect)(() => {
      foam.current?.setRail(size !== 16);
    }, [size]);
    return (0, import_react2.createElement)(
      "span",
      { ref: marker, className: "theone-nav", translate: "no", "data-wide": size === 16, "data-active": active },
      (0, import_react2.createElement)("span", { className: "theone-symbol-wrap" }, symbol(active ? "active" : "idle", spooky), size !== 16 && pending ? (0, import_react2.createElement)("span", { className: "theone-update-dot", "aria-hidden": true }) : null),
      size === 16 && (0, import_react2.createElement)(
        "span",
        { className: "theone-entry-copy" },
        (0, import_react2.createElement)(
          "span",
          { className: "theone-entry-title" },
          (0, import_react2.createElement)(
            "span",
            { className: "theone-wordmark", translate: "no" },
            (0, import_react2.createElement)("span", { className: "theone-word-the" }, "The"),
            (0, import_react2.createElement)("span", { className: "theone-word-one" }, "One", (0, import_react2.createElement)("span", { className: "theone-word-dot" }))
          ),
          (0, import_react2.createElement)("span", { className: "theone-entry-label" }, t2("gateway.label"))
        ),
        (0, import_react2.createElement)("span", { className: "theone-entry-sub" }, t2("gateway.subtitle"))
      ),
      size === 16 && (0, import_react2.createElement)(UpdateButton)
    );
  }
  const readSettings = async () => {
    const response = await fetch("/api/theone/settings", { signal: lifetime.signal, cache: "no-store" });
    if (!response.ok) throw new Error("Settings unavailable");
    return await response.json();
  };
  const saveBackgroundModel = async (choice) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = await readSettings();
      const response = await fetch("/api/theone/settings", {
        method: "PUT",
        signal: lifetime.signal,
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revision: current.revision, values: { ...current.savedValues, workerProvider: choice?.provider ?? null, workerModel: choice?.model ?? null } })
      });
      if (response.ok) return await response.json();
      if (response.status !== 409) break;
    }
    throw new Error("Background model not saved");
  };
  function BackgroundModel({ directory }) {
    const t2 = useText();
    const state = (0, import_react2.useSyncExternalStore)((listener) => directory.subscribe(listener), () => directory.getSnapshot());
    const selection = state.pending ?? state.current;
    const theone = selection?.provider === "theone";
    const [settings, setSettings] = (0, import_react2.useState)();
    const [failed, setFailed] = (0, import_react2.useState)(false);
    const [saving, setSaving] = (0, import_react2.useState)(false);
    const button = (0, import_react2.useRef)(null);
    const closeMenu = (0, import_react2.useRef)();
    (0, import_react2.useEffect)(() => {
      if (!theone) return;
      let alive = true;
      readSettings().then((value) => {
        if (alive) setSettings(value);
      }, () => {
      });
      return () => {
        alive = false;
        closeMenu.current?.();
      };
    }, [theone]);
    if (!theone) return null;
    const pinned = settings?.values.workerProvider && settings.values.workerModel ? { provider: settings.values.workerProvider, model: settings.values.workerModel } : null;
    const nameOf = (provider, model) => settings?.models.find((item) => item.provider === provider && item.id === model)?.name ?? model;
    const effective = settings?.model ? nameOf(settings.model.provider, settings.model.model) : void 0;
    const label2 = pinned ? nameOf(pinned.provider, pinned.model) : effective ?? t2("bg.follow");
    const choose = async (choice) => {
      closeMenu.current?.();
      setSaving(true);
      setFailed(false);
      try {
        setSettings(await saveBackgroundModel(choice));
      } catch {
        setFailed(true);
      } finally {
        setSaving(false);
      }
    };
    const open = () => {
      const anchor = button.current;
      if (!anchor || closeMenu.current) {
        closeMenu.current?.();
        return;
      }
      const menu = document.createElement("div");
      menu.className = "theone-bg-menu";
      menu.setAttribute("role", "menu");
      menu.setAttribute("translate", "no");
      menu.setAttribute("aria-label", t2("bg.title"));
      const heading = document.createElement("div");
      heading.className = "theone-bg-heading";
      heading.textContent = t2("bg.title");
      const list = document.createElement("div");
      list.className = "theone-bg-list";
      const models = (settings?.models ?? []).filter((item2) => item2.provider !== "theone");
      const item = (text, sub, checked, pick) => {
        const row = document.createElement("button");
        row.type = "button";
        row.setAttribute("role", "menuitemradio");
        row.setAttribute("aria-checked", String(checked));
        row.className = "theone-bg-item";
        const name = document.createElement("span");
        name.textContent = text;
        row.append(name);
        if (sub) {
          const small = document.createElement("small");
          small.textContent = sub;
          row.append(small);
        }
        const mark = document.createElement("span");
        mark.className = "theone-bg-check";
        mark.textContent = checked ? "\u2713" : "";
        row.append(mark);
        row.addEventListener("click", pick);
        return row;
      };
      const render = (query) => {
        list.replaceChildren(item(t2("bg.followItem"), !pinned && effective ? effective : void 0, !pinned, () => {
          void choose(null);
        }));
        const needle = query.trim().toLowerCase();
        const matched = models.filter((model) => !needle || `${model.name} ${model.id} ${model.provider}`.toLowerCase().includes(needle));
        for (const provider of [...new Set(matched.map((model) => model.provider))]) {
          const group = document.createElement("div");
          group.className = "theone-bg-group";
          group.textContent = provider;
          list.append(group);
          for (const model of matched.filter((entry) => entry.provider === provider))
            list.append(item(model.name, model.name !== model.id ? model.id : void 0, pinned?.provider === model.provider && pinned.model === model.id, () => {
              void choose({ provider: model.provider, model: model.id });
            }));
        }
        if (!matched.length && needle) {
          const empty = document.createElement("p");
          empty.className = "theone-bg-empty";
          empty.textContent = t2("bg.none");
          list.append(empty);
        }
      };
      menu.append(heading);
      let search;
      if (models.length > 8) {
        search = document.createElement("input");
        search.type = "search";
        search.className = "theone-bg-search";
        search.placeholder = t2("bg.search");
        search.addEventListener("input", () => render(search.value));
        menu.append(search);
      }
      menu.append(list);
      render("");
      document.body.append(menu);
      anchor.setAttribute("aria-expanded", "true");
      const place = () => {
        const bounds = anchor.getBoundingClientRect(), size = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(8, Math.min(bounds.right - size.width, window.innerWidth - size.width - 8))}px`;
        menu.style.top = `${Math.max(8, bounds.top - size.height - 8)}px`;
      };
      place();
      const rows = () => [...menu.querySelectorAll(".theone-bg-item")];
      const outside = (event) => {
        if (!menu.contains(event.target) && !anchor.contains(event.target)) close();
      };
      const keydown = (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
          anchor.focus();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const all = rows(), index = all.indexOf(document.activeElement);
          all[(index + (event.key === "ArrowDown" ? 1 : all.length - 1) + (index < 0 && event.key === "ArrowUp" ? 1 : 0)) % all.length]?.focus();
        }
      };
      const close = () => {
        menu.remove();
        closeMenu.current = void 0;
        anchor.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", keydown, true);
        window.removeEventListener("resize", close);
        window.removeEventListener("blur", close);
      };
      closeMenu.current = close;
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("keydown", keydown, true);
      window.addEventListener("resize", close);
      window.addEventListener("blur", close);
      (search ?? rows().find((row) => row.getAttribute("aria-checked") === "true") ?? rows()[0])?.focus();
    };
    const title = failed ? t2("bg.error") : t2(pinned ? "bg.hint" : "bg.hintFollow", { model: label2 });
    return (0, import_react2.createElement)(
      "button",
      {
        ref: button,
        type: "button",
        className: "theone-bg",
        title,
        "aria-label": title,
        "aria-haspopup": "menu",
        "data-failed": failed,
        disabled: saving,
        onClick: () => {
          if (settings) open();
          else readSettings().then((value) => {
            setSettings(value);
          }, () => setFailed(true));
        }
      },
      (0, import_react2.createElement)("span", { className: "theone-bg-caption", "aria-hidden": true }, icon("layers", 15)),
      (0, import_react2.createElement)("span", { className: "theone-bg-text" }, label2),
      (0, import_react2.createElement)("span", { className: "theone-bg-chevron", "aria-hidden": true }, saving ? "\u2026" : icon("chevron", 12))
    );
  }
  let notices2 = [];
  const noticeListeners = /* @__PURE__ */ new Set();
  const setNotices = (value) => {
    notices2 = value;
    for (const listener of noticeListeners) listener();
  };
  const subscribeNotices = (listener) => {
    noticeListeners.add(listener);
    return () => {
      noticeListeners.delete(listener);
    };
  };
  const localized = (value) => localeSnapshot().active.startsWith("zh") ? value.zh ?? value.en ?? "" : value.en ?? value.zh ?? "";
  const dismissNotice = (id) => {
    setNotices(notices2.filter((notice) => notice.id !== id));
    void fetch("/api/theone/notices", {
      method: "POST",
      signal: lifetime.signal,
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dismiss: id })
    }).catch(() => {
    });
  };
  const readNotices = async () => {
    try {
      const response = await fetch("/api/theone/notices", { signal: lifetime.signal, cache: "no-store" });
      if (!response.ok) return;
      const value = await response.json();
      setNotices(value.notices);
    } catch {
    }
  };
  function NoticeStrip() {
    const t2 = useText();
    (0, import_react2.useEffect)(() => {
      void readNotices();
    }, []);
    const list = (0, import_react2.useSyncExternalStore)(subscribeNotices, () => notices2);
    const notice = list.find((item) => item.level === "important") ?? list[0];
    if (!notice) return null;
    const title = localized(notice.title), body = localized(notice.body);
    return (0, import_react2.createElement)(
      "div",
      { className: "theone-notice", role: "status", translate: "no" },
      (0, import_react2.createElement)("span", { className: "theone-notice-tag", title: t2("notice.label"), "aria-label": t2("notice.label"), role: "img" }, icon("notice", 14)),
      (0, import_react2.createElement)("span", { className: "theone-notice-text", title: `${title}
${body}` }, (0, import_react2.createElement)("strong", null, title), " ", body),
      notice.link ? (0, import_react2.createElement)("button", {
        type: "button",
        className: "theone-notice-link",
        "aria-label": t2("notice.more"),
        title: t2("notice.more"),
        onClick: () => {
          window.open(notice.link, "_blank", "noopener");
        }
      }, icon("external", 14)) : null,
      (0, import_react2.createElement)("button", { type: "button", className: "theone-notice-close", "aria-label": t2("notice.close"), title: t2("notice.close"), onClick: () => dismissNotice(notice.id) }, icon("close", 14))
    );
  }
  function WelcomeMark({ directory }) {
    const state = (0, import_react2.useSyncExternalStore)((listener) => directory.subscribe(listener), () => directory.getSnapshot());
    return (state.pending ?? state.current)?.provider === "theone" ? (0, import_react2.createElement)("span", { className: "theone-welcome-mark", hidden: true }) : null;
  }
  ctx.inject(["slots", "modelDirectories"], (scope) => {
    const slots = scope.slots;
    slots.inject("conversation.input.right", () => slots.register({
      name: "conversation.input.right",
      id: "theone.background-model",
      order: 100,
      inject: (sessionId) => ({ directory: scope.modelDirectories.directoryFor(sessionId).store })
    }, BackgroundModel));
    slots.inject("conversation.chat.turnTail", () => slots.register(
      {
        name: "conversation.chat.turnTail",
        id: "theone.welcome",
        order: 10,
        inject: (sessionId) => ({ directory: scope.modelDirectories.directoryFor(sessionId).store })
      },
      ({ directory, turn }) => turn.turn === 1 ? (0, import_react2.createElement)(WelcomeMark, { directory }) : null
    ));
  });
  function GatewayPanel() {
    const t2 = useText();
    const [error, setError] = (0, import_react2.useState)();
    const [attempt, setAttempt] = (0, import_react2.useState)(0);
    (0, import_react2.useEffect)(() => {
      let mounted = true;
      setError(void 0);
      const still = () => mounted && ctx.layout.panelInfo.getSnapshot().activePanelId === panelId;
      const run = (left) => {
        void navigation.open().then((opened) => {
          if (!opened && left > 0 && still()) run(left - 1);
        }, (error2) => {
          console.warn("TheOne gateway navigation failed:", error2 instanceof Error ? error2.message : "Unknown navigation error");
          if (mounted) setError("gateway.error");
        });
      };
      run(5);
      return () => {
        mounted = false;
      };
    }, [attempt]);
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-opening", "aria-live": "polite" },
      (0, import_react2.createElement)("p", null, t2(error ?? "gateway.opening")),
      error && (0, import_react2.createElement)("button", { type: "button", onClick: () => setAttempt((value) => value + 1) }, t2("retry"))
    );
  }
  function UpdateSection() {
    const t2 = useText();
    const status = (0, import_react2.useSyncExternalStore)(subscribeUpdate, () => update);
    const [checking, setChecking] = (0, import_react2.useState)(false);
    const [failed, setFailed] = (0, import_react2.useState)(false);
    const check = async () => {
      setChecking(true);
      setFailed(false);
      setFailed(!await readUpdate("GET", void 0, true));
      setChecking(false);
    };
    const waiting = !!status?.waiting && !status.available && !status.state;
    const busy = status?.state === "installing" || status?.state === "reloading";
    const pending = !!status && (status.available || waiting || !!status.state);
    const line2 = checking ? t2("settings.updateChecking") : failed ? t2("settings.updateCheckFailed") : !status ? t2("settings.updateUnknown") : pending ? updateHint(status) : t2("settings.updateLatest");
    const settled = !!status && !pending;
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-settings-group theone-settings-update" },
      (0, import_react2.createElement)("h2", null, t2("settings.update")),
      (0, import_react2.createElement)(
        "div",
        { className: "theone-settings-row" },
        (0, import_react2.createElement)(
          "div",
          null,
          (0, import_react2.createElement)("strong", settled ? null : { role: "status" }, status && settled ? t2("settings.updateCurrent", { current: status.current }) : line2),
          settled ? (0, import_react2.createElement)("p", { role: "status" }, line2) : null
        ),
        (0, import_react2.createElement)(
          "div",
          { className: "theone-settings-update-actions" },
          (0, import_react2.createElement)("button", { type: "button", disabled: checking || busy, onClick: () => {
            void check();
          } }, t2("settings.updateCheck")),
          (0, import_react2.createElement)("button", {
            type: "button",
            className: "theone-settings-save",
            disabled: checking || busy || !status || !pending || status.state === "restart",
            onClick: () => {
              if (status) startUpdate(status);
            }
          }, t2(status?.state === "installing" ? "update.installing" : status?.state === "reloading" ? "update.reloading" : "settings.updateInstall"))
        )
      )
    );
  }
  function useRemote(name, fast) {
    const [status, setStatus] = (0, import_react2.useState)();
    const [failed, setFailed] = (0, import_react2.useState)(false);
    const [busy, setBusy] = (0, import_react2.useState)(false);
    const [error, setError] = (0, import_react2.useState)();
    const call = async (body) => {
      try {
        const response = await fetch(`/api/theone/${name}`, {
          signal: lifetime.signal,
          cache: "no-store",
          ...body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}
        });
        const value = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (body && value.error) {
            setError(value.error);
            return;
          }
          throw new Error("Status unavailable");
        }
        setStatus(value);
        setFailed(false);
        if (body) setError(void 0);
      } catch {
        if (!lifetime.signal.aborted) setFailed(true);
      }
    };
    const act = async (body) => {
      setBusy(true);
      try {
        await call(body);
      } finally {
        setBusy(false);
      }
    };
    const quick = fast(status);
    (0, import_react2.useEffect)(() => {
      void call();
      const timer = setInterval(() => {
        void call();
      }, quick ? 1500 : 15e3);
      return () => clearInterval(timer);
    }, [quick]);
    return { status, failed, busy, error, act };
  }
  function qrImage(url, alt) {
    const qr = qrcode_default(0, "M");
    qr.addData(url);
    qr.make();
    return (0, import_react2.createElement)("img", { className: "theone-weixin-qr", src: qr.createDataURL(6, 3), alt, width: 220, height: 220 });
  }
  function remoteState(t2, remote, expiredKey, explain = (code) => code) {
    const { status, failed } = remote;
    const account = status?.account ?? "";
    const line2 = !status ? failed ? t2("settings.remoteError") : t2("settings.loading") : status.state === "online" ? t2("settings.remoteOnline", { account }) : status.state === "connecting" ? t2("settings.remoteConnecting", { account }) : status.state === "paused" ? t2("settings.remotePaused", { account, minutes: Math.max(1, Math.ceil(((status.pausedUntil ?? Date.now()) - Date.now()) / 6e4)) }) : status.state === "expired" ? t2(expiredKey) : account ? t2("settings.remoteOff", { account }) : "";
    return [
      line2 ? (0, import_react2.createElement)("p", { role: "status", key: "line" }, line2) : null,
      status?.lastError && status.state !== "off" ? (0, import_react2.createElement)("p", { className: "theone-settings-update-version", key: "error" }, t2("settings.remoteLastError", { error: explain(status.lastError) })) : null
    ];
  }
  function remoteButton(t2, busy, act, label2, body, primary = false) {
    return (0, import_react2.createElement)("button", { type: "button", key: label2, disabled: busy, className: primary ? "theone-settings-save" : void 0, onClick: () => act(body) }, t2(label2));
  }
  function remoteControls(t2, remote) {
    const { status, busy, act } = remote;
    if (!status?.account || status.state === "expired") return [];
    return [
      status.state === "off" ? remoteButton(t2, busy, act, "settings.remoteResume", { action: "enable" }, true) : remoteButton(t2, busy, act, "settings.remotePause", { action: "disable" }),
      remoteButton(t2, busy, act, "settings.remoteLogout", { action: "logout" })
    ];
  }
  function WeixinSection() {
    const t2 = useText();
    const remote = useRemote("weixin", (status2) => !!status2?.login && status2.login.step !== "failed");
    const { status, busy } = remote;
    const act = (body) => {
      void remote.act(body);
    };
    const [code, setCode] = (0, import_react2.useState)("");
    const login = status?.login;
    const waiting = !!login && login.step !== "failed";
    const button = (label2, body, primary = false) => remoteButton(t2, busy, act, label2, body, primary);
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-settings-group theone-settings-update theone-weixin" },
      (0, import_react2.createElement)("h2", null, t2("settings.weixin")),
      (0, import_react2.createElement)("p", null, t2("settings.weixinIntro")),
      ...remoteState(t2, remote, "settings.weixinExpired"),
      login?.step === "qr" ? (0, import_react2.createElement)("div", { className: "theone-weixin-login" }, qrImage(login.url, t2("settings.weixinScan")), (0, import_react2.createElement)("p", null, t2("settings.weixinScan"))) : null,
      login?.step === "scanned" ? (0, import_react2.createElement)("p", { role: "status" }, t2("settings.weixinScanned")) : null,
      login?.step === "verify" ? (0, import_react2.createElement)(
        "form",
        { className: "theone-settings-update-actions", onSubmit: (event) => {
          event.preventDefault();
          if (code.trim()) {
            act({ action: "verify", code });
            setCode("");
          }
        } },
        (0, import_react2.createElement)("label", { htmlFor: "theone-weixin-code" }, t2("settings.weixinVerify")),
        (0, import_react2.createElement)("input", { id: "theone-weixin-code", value: code, maxLength: 16, autoComplete: "one-time-code", onChange: (event) => setCode(event.target.value) }),
        (0, import_react2.createElement)("button", { type: "submit", disabled: busy || !code.trim() }, t2("settings.weixinVerifySubmit"))
      ) : null,
      login?.step === "failed" ? (0, import_react2.createElement)("p", { role: "alert" }, t2("settings.weixinFailed", { reason: login.reason })) : null,
      (0, import_react2.createElement)(
        "div",
        { className: "theone-settings-update-actions" },
        waiting ? button("settings.weixinCancel", { action: "cancel" }) : !status?.account ? button("settings.weixinBind", { action: "login" }, true) : status.state === "expired" ? button("settings.weixinRescan", { action: "login" }, true) : null,
        ...waiting ? [] : remoteControls(t2, { ...remote, act })
      ),
      (0, import_react2.createElement)("p", { className: "theone-settings-update-version" }, t2("settings.weixinNote"))
    );
  }
  function TelegramSection() {
    const t2 = useText();
    const remote = useRemote("telegram", (status2) => !!status2?.pairing);
    const { status, busy, error } = remote;
    const act = (body) => {
      void remote.act(body);
    };
    const [token, setToken] = (0, import_react2.useState)("");
    const pairing = status?.pairing;
    const asking = !status?.account || status.state === "expired";
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-settings-group theone-settings-update theone-weixin" },
      (0, import_react2.createElement)("h2", null, t2("settings.telegram")),
      (0, import_react2.createElement)("p", null, t2("settings.telegramIntro")),
      ...pairing ? [(0, import_react2.createElement)("p", { role: "status", key: "line" }, t2("settings.telegramWaiting", { account: `@${pairing.bot}` }))] : remoteState(t2, remote, "settings.telegramExpired"),
      pairing ? (0, import_react2.createElement)(
        "div",
        { className: "theone-weixin-login" },
        qrImage(`https://t.me/${pairing.bot}?start=${pairing.code}`, t2("settings.telegramPairScan")),
        (0, import_react2.createElement)("p", null, t2("settings.telegramPair", { bot: `@${pairing.bot}`, code: pairing.code }))
      ) : null,
      asking ? (0, import_react2.createElement)(
        "form",
        { className: "theone-settings-update-actions", onSubmit: (event) => {
          event.preventDefault();
          if (token.trim()) {
            act({ action: "connect", token });
            setToken("");
          }
        } },
        (0, import_react2.createElement)("label", { htmlFor: "theone-telegram-token" }, t2("settings.telegramToken")),
        (0, import_react2.createElement)("input", {
          id: "theone-telegram-token",
          type: "password",
          value: token,
          maxLength: 200,
          autoComplete: "off",
          spellCheck: false,
          placeholder: "123456789:AA\u2026",
          onChange: (event) => setToken(event.target.value)
        }),
        (0, import_react2.createElement)("button", { type: "submit", className: "theone-settings-save", disabled: busy || !token.trim() }, t2("settings.remoteConnect"))
      ) : null,
      error ? (0, import_react2.createElement)("p", { role: "alert" }, t2(error === "TELEGRAM_TOKEN_INVALID" ? "settings.telegramTokenInvalid" : "settings.telegramUnreachable")) : null,
      (0, import_react2.createElement)("div", { className: "theone-settings-update-actions" }, ...remoteControls(t2, { ...remote, act })),
      (0, import_react2.createElement)("p", { className: "theone-settings-update-version" }, t2("settings.telegramNote"))
    );
  }
  function IMessageSection() {
    const t2 = useText();
    const remote = useRemote("imessage", () => false);
    const { status, busy, error } = remote;
    const act = (body) => {
      void remote.act(body);
    };
    const [handle, setHandle] = (0, import_react2.useState)("");
    const explain = (code) => code === "IMESSAGE_NO_ACCESS" ? t2("settings.imessageNoAccess") : code;
    const asking = status?.supported && !status.account;
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-settings-group theone-settings-update theone-weixin" },
      (0, import_react2.createElement)("h2", null, t2("settings.imessage")),
      (0, import_react2.createElement)("p", null, t2("settings.imessageIntro")),
      status && !status.supported && !status.account ? (0, import_react2.createElement)("p", { role: "status" }, t2("settings.imessageUnsupported")) : null,
      ...remoteState(t2, remote, "settings.imessageNoAccess", explain),
      asking ? (0, import_react2.createElement)(
        "form",
        { className: "theone-settings-update-actions", onSubmit: (event) => {
          event.preventDefault();
          if (handle.trim()) act({ action: "connect", handle });
        } },
        (0, import_react2.createElement)("label", { htmlFor: "theone-imessage-handle" }, t2("settings.imessageHandle")),
        (0, import_react2.createElement)("input", {
          id: "theone-imessage-handle",
          value: handle,
          maxLength: 200,
          autoComplete: "off",
          placeholder: "+86 138 0000 0000",
          onChange: (event) => setHandle(event.target.value)
        }),
        (0, import_react2.createElement)("button", { type: "submit", className: "theone-settings-save", disabled: busy || !handle.trim() }, t2("settings.remoteConnect"))
      ) : null,
      error ? (0, import_react2.createElement)("p", { role: "alert" }, error === "IMESSAGE_NO_ACCESS" ? t2("settings.imessageNoAccess") : t2(error === "IMESSAGE_HANDLE_INVALID" ? "settings.imessageHandleInvalid" : "settings.imessageUnsupported")) : null,
      (0, import_react2.createElement)("div", { className: "theone-settings-update-actions" }, ...remoteControls(t2, { ...remote, act })),
      status?.supported ? (0, import_react2.createElement)("p", { className: "theone-settings-update-version" }, t2("settings.imessageNote")) : null
    );
  }
  const REMOTE_APPS = [
    {
      id: "weixin",
      label: "settings.weixin",
      blurb: "settings.weixinBlurb",
      color: "#07c160",
      Section: WeixinSection,
      glyph: () => [
        (0, import_react2.createElement)("ellipse", { key: "a", cx: 9.2, cy: 9.3, rx: 7, ry: 5.9, fill: "currentColor" }),
        (0, import_react2.createElement)("path", { key: "b", d: "M4.6 13.4l-1.1 3.1 3.4-1.7z", fill: "currentColor" }),
        (0, import_react2.createElement)("ellipse", { key: "c", cx: 15.8, cy: 14.6, rx: 5.7, ry: 4.8, fill: "currentColor", stroke: "#fff", strokeOpacity: 0.85, strokeWidth: 1.3 }),
        (0, import_react2.createElement)("path", { key: "d", d: "M19.3 18.3l1.1 2.3-2.8-1.2z", fill: "currentColor" }),
        ...[[6.8, 8.3, 0.95], [11.5, 8.3, 0.95], [14, 13.9, 0.8], [17.6, 13.9, 0.8]].map(([cx, cy, r]) => (0, import_react2.createElement)("circle", { key: `${cx}`, cx, cy, r, fill: "#fff" }))
      ]
    },
    {
      id: "telegram",
      label: "settings.telegram",
      blurb: "settings.telegramBlurb",
      color: "#2aabee",
      Section: TelegramSection,
      glyph: () => [
        (0, import_react2.createElement)("path", { key: "a", d: "M20.6 4.2L3.4 10.9c-1.1.4-1.1 1.5-.2 1.8l4.4 1.4 1.7 5.2c.2.6.9.8 1.4.4l2.5-2.1 4.7 3.5c.7.5 1.6.1 1.8-.7l3-14.3c.2-1-.8-1.8-1.7-1.5z", fill: "currentColor" }),
        (0, import_react2.createElement)("path", { key: "b", d: "M8.1 14.1l9.5-6.5", stroke: "#fff", strokeOpacity: 0.9, strokeWidth: 1.3, strokeLinecap: "round", fill: "none" })
      ]
    },
    {
      id: "imessage",
      label: "settings.imessage",
      blurb: "settings.imessageBlurb",
      color: "#34c759",
      Section: IMessageSection,
      glyph: () => [(0, import_react2.createElement)("path", { key: "a", d: "M12 3.2c-5.4 0-9.8 3.6-9.8 8 0 2.4 1.3 4.6 3.4 6.1-.2 1.4-.9 2.7-2 3.6 2 0 3.8-.7 5.2-1.8 1 .3 2.1.4 3.2.4 5.4 0 9.8-3.6 9.8-8.3S17.4 3.2 12 3.2z", fill: "currentColor" })]
    }
  ];
  function RemoteCard({ app, open, onChoose }) {
    const t2 = useText();
    const { status } = useRemote(app.id, () => false);
    const online = status?.state === "online";
    return (0, import_react2.createElement)(
      "button",
      {
        type: "button",
        className: "theone-app-card",
        "data-open": open,
        "aria-expanded": open,
        "aria-controls": "theone-app-panel",
        style: { "--app": app.color },
        onClick: onChoose
      },
      (0, import_react2.createElement)("span", { className: "theone-app-logo" }, (0, import_react2.createElement)("svg", { viewBox: "0 0 24 24", width: 22, height: 22, "aria-hidden": true, focusable: false }, ...app.glyph())),
      (0, import_react2.createElement)("strong", null, t2(app.label)),
      (0, import_react2.createElement)("span", { className: "theone-app-blurb" }, t2(app.blurb)),
      online ? (0, import_react2.createElement)("span", { className: "theone-app-online" }, t2("settings.appOnline")) : null
    );
  }
  function RemoteApps() {
    const [open, setOpen] = (0, import_react2.useState)();
    const app = REMOTE_APPS.find((item) => item.id === open);
    (0, import_react2.useEffect)(() => {
      if (!open) return;
      const key = (event) => {
        if (event.key === "Escape") setOpen(void 0);
      };
      document.addEventListener("keydown", key);
      return () => document.removeEventListener("keydown", key);
    }, [open]);
    return (0, import_react2.createElement)(
      "div",
      { className: "theone-apps" },
      (0, import_react2.createElement)("div", { className: "theone-app-row" }, ...REMOTE_APPS.map((item) => (0, import_react2.createElement)(RemoteCard, {
        key: item.id,
        app: item,
        open: item.id === open,
        onChoose: () => setOpen((current) => current === item.id ? void 0 : item.id)
      }))),
      app ? (0, import_react2.createElement)("div", { id: "theone-app-panel", key: app.id, className: "theone-app-panel" }, (0, import_react2.createElement)(app.Section)) : null
    );
  }
  function SettingsPanel() {
    const t2 = useText();
    const [snapshot, setSnapshot] = (0, import_react2.useState)();
    const [draft, setDraft] = (0, import_react2.useState)();
    const [saving, setSaving] = (0, import_react2.useState)(false);
    const [message2, setMessage] = (0, import_react2.useState)();
    const saveRequest = (0, import_react2.useRef)();
    (0, import_react2.useEffect)(() => () => saveRequest.current?.abort(), []);
    const [error, setError] = (0, import_react2.useState)(false);
    const [attempt, setAttempt] = (0, import_react2.useState)(0);
    (0, import_react2.useEffect)(() => {
      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, lifetime.signal]);
      setError(false);
      void (async () => {
        try {
          const response = await fetch("/api/theone/settings", { signal, cache: "no-store" });
          if (!response.ok) throw new Error("Settings unavailable");
          const value = await response.json();
          if (!signal.aborted) {
            setSnapshot(value);
            setDraft(value.savedValues);
            setMessage(void 0);
          }
        } catch {
          if (!signal.aborted) setError(true);
        }
      })();
      return () => controller.abort();
    }, [attempt]);
    const groups = [
      ["sessions", ["hideTopicSessions"]],
      ["models", ["workerProvider", "workerModel", "routerMode"]],
      ["history", ["historyCatalog", "catalogIntervalMs"]],
      ["linkage", ["linkScope", "routeNotice"]],
      ["other", ["notices"]],
      ["advanced", ["maxDescriptorChars", "maxResponseChars", "contextsPath", "databasePath", "gatewayKey"]],
      ["experimental", ["factLinks", "factExtraction", "persistentWork"]]
    ];
    const display = (key) => {
      const value = snapshot.values[key];
      if (value === null) return t2(key === "workerProvider" || key === "workerModel" ? "settings.follow" : "settings.none");
      if (typeof value === "boolean") return t2(value ? "settings.on" : "settings.off");
      if (key === "linkScope") return t2(`settings.scope.${value}`);
      if (key === "routeNotice") return t2(`settings.notice.${value}`);
      if (key === "catalogIntervalMs") return t2("settings.seconds", { count: Number(value) / 1e3 });
      return typeof value === "number" ? value.toLocaleString(localeSnapshot().active) : value || t2("settings.none");
    };
    const dirty = !!snapshot && !!draft && EDITABLE_SETTINGS_KEYS.some((key) => draft[key] !== snapshot.savedValues[key]);
    const change = (key, value) => {
      setDraft((current) => current && { ...current, [key]: value });
      setMessage(void 0);
    };
    const save = async () => {
      if (!snapshot || !draft || saving) return;
      const controller = new AbortController();
      saveRequest.current = controller;
      const signal = AbortSignal.any([controller.signal, lifetime.signal]);
      setSaving(true);
      setMessage(void 0);
      try {
        const response = await fetch("/api/theone/settings", {
          method: "PUT",
          signal,
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ values: draft, revision: snapshot.revision })
        });
        if (!response.ok) {
          const failure = await response.json().catch(() => ({}));
          if (!signal.aborted) setMessage(response.status === 409 ? "settings.conflict" : failure.error === "CONTEXTS_UNREADABLE" ? "settings.contextsUnreadable" : "settings.saveError");
          return;
        }
        const value = await response.json();
        if (!signal.aborted) {
          setSnapshot(value);
          setDraft(value.savedValues);
          setMessage(value.restartRequired ? "settings.restart" : "settings.saved");
          window.dispatchEvent(new Event("theone-settings-changed"));
          try {
            localStorage.setItem(SETTINGS_REVISION, String(value.revision));
          } catch {
          }
        }
      } catch {
        if (!signal.aborted) setMessage("settings.saveError");
      } finally {
        if (!signal.aborted) setSaving(false);
      }
    };
    const control = (key) => {
      if (!draft || !snapshot || !EDITABLE_SETTINGS_KEYS.includes(key)) return display(key);
      const field = key;
      const props = { "aria-label": t2(`settings.${key}`), disabled: saving, id: `theone-setting-${key}` };
      const select = (value, choices, selectValue) => (0, import_react2.createElement)(Dropdown, { id: props.id, label: props["aria-label"], disabled: props.disabled, value, choices, onChange: selectValue });
      if (field === "hideTopicSessions" || field === "historyCatalog" || field === "notices" || field === "factLinks" || field === "factExtraction" || field === "persistentWork")
        return (0, import_react2.createElement)(
          "button",
          { ...props, type: "button", role: "switch", "aria-checked": draft[field], className: "theone-switch", onClick: () => change(field, !draft[field]) },
          (0, import_react2.createElement)("span", { className: "theone-switch-thumb" })
        );
      if (field === "linkScope" || field === "routeNotice") {
        const values = field === "linkScope" ? ["auto", "workspace", "off"] : ["switch", "hidden", "all"];
        return select(draft[field], values.map((value) => ({ value, label: t2(`settings.${field === "linkScope" ? "scope" : "notice"}.${value}`) })), (v) => change(field, v));
      }
      if (field === "routerMode")
        return select(draft.routerMode, ["llm", "rules"].map((value) => ({ value, label: t2(`settings.${value}`) })), (v) => change(field, v));
      const offered = (provider) => snapshot.models.filter((model) => model.provider === provider);
      if (field === "workerProvider") {
        const providers = [...new Set([...snapshot.models.map((model) => model.provider), snapshot.savedValues.workerProvider].filter((value) => !!value && value !== "theone"))];
        return select(draft.workerProvider ?? "", [{ value: "", label: t2("settings.follow") }, ...providers.map((value) => ({ value, label: value }))], (v) => {
          const model = v === snapshot.savedValues.workerProvider ? snapshot.savedValues.workerModel : v === snapshot.model?.provider ? snapshot.model.model : offered(v)[0]?.id;
          setDraft((current) => current && { ...current, workerProvider: v || null, workerModel: v ? model ?? null : null });
          setMessage(void 0);
        });
      }
      if (field === "workerModel") {
        const models = offered(draft.workerProvider).map((model) => ({ value: model.id, label: model.name && model.name !== model.id ? `${model.name} (${model.id})` : model.id }));
        if (draft.workerModel && !models.some((model) => model.value === draft.workerModel)) models.unshift({ value: draft.workerModel, label: draft.workerModel });
        return select(draft.workerModel ?? "", [{ value: "", label: t2(draft.workerProvider ? "settings.none" : "settings.follow") }, ...models], (v) => change(field, v || null));
      }
      if (field === "catalogIntervalMs" || field === "maxDescriptorChars" || field === "maxResponseChars") {
        const interval = field === "catalogIntervalMs";
        return (0, import_react2.createElement)("input", {
          ...props,
          type: "number",
          required: true,
          step: 1,
          min: interval ? 10 : 128,
          max: interval ? 86400 : field === "maxDescriptorChars" ? 1e6 : 1e7,
          value: Number.isFinite(draft[field]) ? draft[field] / (interval ? 1e3 : 1) : "",
          onChange: (event) => change(field, event.target.valueAsNumber * (interval ? 1e3 : 1))
        });
      }
      return (0, import_react2.createElement)("input", {
        ...props,
        type: "text",
        value: draft.contextsPath ?? "",
        maxLength: 4096,
        placeholder: t2("settings.none"),
        onChange: (event) => change("contextsPath", event.target.value.trim() ? event.target.value : null)
      });
    };
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-settings", translate: "no" },
      (0, import_react2.createElement)(UpdateSection),
      snapshot?.values.notices && (0, import_react2.createElement)(NoticeStrip),
      (0, import_react2.createElement)(RemoteApps),
      !snapshot && !error ? (0, import_react2.createElement)("p", { role: "status" }, t2("settings.loading")) : null,
      error ? (0, import_react2.createElement)("p", { role: "alert" }, t2("settings.error"), " ", (0, import_react2.createElement)("button", { type: "button", onClick: () => setAttempt((n) => n + 1) }, t2("retry"))) : null,
      snapshot && draft && (0, import_react2.createElement)(
        "form",
        { onSubmit: (event) => {
          event.preventDefault();
          void save();
        } },
        ...groups.map(([group, keys]) => {
          const rows = (0, import_react2.createElement)("dl", null, ...keys.map((key) => (0, import_react2.createElement)(
            "div",
            { className: "theone-settings-row", key },
            (0, import_react2.createElement)("dt", null, (0, import_react2.createElement)("strong", null, t2(`settings.${key}`)), (0, import_react2.createElement)("p", null, t2(`settings.help.${key}`))),
            // A number with its unit beside it, as DSH writes "14 px".
            (0, import_react2.createElement)("dd", null, key === "catalogIntervalMs" ? (0, import_react2.createElement)("span", { className: "theone-settings-unit" }, control(key), t2("settings.secondsUnit")) : control(key))
          )));
          if (group === "advanced") return (0, import_react2.createElement)(
            "details",
            { className: "theone-settings-group theone-settings-advanced", key: group },
            (0, import_react2.createElement)("summary", null, (0, import_react2.createElement)("h2", null, t2("settings.advanced"))),
            rows
          );
          return (0, import_react2.createElement)(
            "section",
            { className: "theone-settings-group", key: group },
            (0, import_react2.createElement)("h2", null, t2(`settings.${group}`)),
            group === "models" && snapshot.modelUnavailable ? (0, import_react2.createElement)("p", { className: "theone-settings-help", role: "status" }, t2("settings.modelUnavailable")) : null,
            group === "experimental" ? (0, import_react2.createElement)("p", { className: "theone-settings-help" }, t2("settings.experimentalIntro")) : null,
            rows
          );
        }),
        (0, import_react2.createElement)(
          "footer",
          { className: "theone-settings-footer" },
          (0, import_react2.createElement)(
            "p",
            { role: message2 === "settings.saveError" || message2 === "settings.conflict" || message2 === "settings.contextsUnreadable" ? "alert" : "status" },
            message2 ? t2(message2) : dirty ? t2("settings.unsaved") : snapshot.restartRequired ? t2("settings.restart") : ""
          ),
          message2 === "settings.conflict" ? (0, import_react2.createElement)("button", { type: "button", onClick: () => setAttempt((n) => n + 1) }, t2("settings.reload")) : null,
          (0, import_react2.createElement)("button", { type: "button", disabled: saving || !dirty, onClick: () => {
            setDraft(snapshot.savedValues);
            setMessage(void 0);
          } }, t2("settings.reset")),
          (0, import_react2.createElement)("button", { type: "submit", disabled: saving || !dirty, className: "theone-settings-save" }, t2(saving ? "settings.saving" : "settings.save"))
        )
      )
    );
  }
  const ROUTE_REASONS = /* @__PURE__ */ new Set([
    "steering",
    "short-continuation",
    "attachment-only",
    "correction",
    "correction-unclear",
    "explicit-new-topic",
    "no-history-evidence",
    "unclear-settled",
    "unclear-new",
    "entity-or-keyword",
    "keyword-only-switch",
    "current-reference",
    "combined-contexts",
    "insufficient-evidence",
    "multiple-contexts",
    "weak-keyword-match",
    "no-history-match",
    "CATALOG_NOT_READY",
    "CATALOG_REVIEW_LIMIT",
    "HISTORY_SEARCH_UNAVAILABLE"
  ]);
  const routeReason = (reason) => ROUTE_REASONS.has(reason) ? t(`route.reason.${reason}`) : reason.startsWith("router-fallback:") ? t("route.reason.router-fallback") : reason.startsWith("handback:") ? t("route.reason.handback") : reason;
  function TopicManager({ topic, constraints, groups, contexts, post: post2, busy }) {
    const t2 = useText();
    const [title, setTitle] = (0, import_react2.useState)(topic.title);
    const [summary, setSummary] = (0, import_react2.useState)(topic.summary);
    const [rules, setRules] = (0, import_react2.useState)(constraints);
    const groupOf = groups.find((group2) => group2.contextIds.includes(topic.id))?.id ?? "";
    const [group, setGroup] = (0, import_react2.useState)(groupOf);
    const [groupTitle, setGroupTitle] = (0, import_react2.useState)("");
    const [into, setInto] = (0, import_react2.useState)("");
    const [confirm, setConfirm] = (0, import_react2.useState)();
    const [sessions, setSessions] = (0, import_react2.useState)();
    const [session, setSession] = (0, import_react2.useState)("");
    (0, import_react2.useEffect)(() => {
      const controller = new AbortController();
      fetch("/api/theone/sessions", { signal: AbortSignal.any([controller.signal, lifetime.signal]), cache: "no-store" }).then((response) => response.ok ? response.json() : { sessions: [] }).then((value) => setSessions(value.sessions)).catch(() => {
        if (!controller.signal.aborted) setSessions([]);
      });
      return () => controller.abort();
    }, []);
    const own = new Set(topic.sourceSessionIds);
    const edited = title.trim() !== topic.title || summary.trim() !== topic.summary || rules.trim() !== constraints;
    const field = (label2, control) => (0, import_react2.createElement)("label", { className: "theone-manage-field" }, (0, import_react2.createElement)("span", null, t2(label2)), control);
    return (0, import_react2.createElement)(
      "div",
      { className: "theone-manage" },
      field("manage.title", (0, import_react2.createElement)("input", { value: title, maxLength: 80, disabled: busy, onChange: (event) => setTitle(event.target.value) })),
      field("manage.summary", (0, import_react2.createElement)("textarea", { value: summary, rows: 3, maxLength: 2e3, disabled: busy, onChange: (event) => setSummary(event.target.value) })),
      field("manage.constraintsLabel", (0, import_react2.createElement)("textarea", { value: rules, rows: 2, maxLength: 400, disabled: busy, placeholder: t2("manage.constraintsPlaceholder"), onChange: (event) => setRules(event.target.value) })),
      (0, import_react2.createElement)(
        "div",
        { className: "theone-manage-row" },
        (0, import_react2.createElement)("button", {
          type: "button",
          disabled: busy || !edited || !title.trim() || !summary.trim(),
          onClick: () => {
            void post2("/api/theone/topics", { action: "edit", id: topic.id, title, summary, constraints: rules });
          }
        }, t2("manage.save"))
      ),
      field("manage.workspace", (0, import_react2.createElement)(
        "div",
        { className: "theone-manage-row" },
        (0, import_react2.createElement)(Dropdown, {
          label: t2("manage.workspace"),
          value: group,
          disabled: busy,
          onChange: setGroup,
          choices: [{ value: "", label: t2("manage.unassigned") }, ...groups.map((item) => ({ value: item.id, label: item.title })), { value: "__new", label: t2("manage.newWorkspace") }]
        }),
        group === "__new" ? (0, import_react2.createElement)("input", { value: groupTitle, maxLength: 80, placeholder: t2("manage.newWorkspaceName"), disabled: busy, onChange: (event) => setGroupTitle(event.target.value) }) : null,
        (0, import_react2.createElement)("button", {
          type: "button",
          disabled: busy || group === groupOf || group === "__new" && !groupTitle.trim(),
          onClick: () => {
            void post2("/api/theone/topics", { action: "move", id: topic.id, ...group === "__new" ? { groupTitle } : group ? { groupId: group } : {} });
          }
        }, t2("manage.move"))
      )),
      field("manage.attach", (0, import_react2.createElement)(
        "div",
        { className: "theone-manage-row" },
        (0, import_react2.createElement)(Dropdown, {
          label: t2("manage.attach"),
          value: session,
          disabled: busy || !sessions,
          onChange: setSession,
          placeholder: sessions ? t2("manage.attachPick") : t2("manage.loadingSessions"),
          choices: (sessions ?? []).filter((item) => !own.has(item.id)).map((item) => ({ value: item.id, label: item.title }))
        }),
        (0, import_react2.createElement)("button", { type: "button", disabled: busy || !session, onClick: () => {
          void post2("/api/theone/topics", { action: "attach", id: topic.id, sessionId: session }).then((ok) => {
            if (ok) setSession("");
          });
        } }, t2("manage.attachButton"))
      )),
      (0, import_react2.createElement)("p", { className: "theone-manage-hint" }, t2("manage.attachHint")),
      field("manage.merge", (0, import_react2.createElement)(
        "div",
        { className: "theone-manage-row" },
        (0, import_react2.createElement)(Dropdown, {
          label: t2("manage.merge"),
          value: into,
          disabled: busy,
          onChange: (value) => {
            setInto(value);
            setConfirm(void 0);
          },
          placeholder: t2("manage.mergePick"),
          choices: contexts.filter((item) => item.id !== topic.id).map((item) => ({ value: item.id, label: item.title }))
        }),
        (0, import_react2.createElement)(
          "button",
          {
            type: "button",
            disabled: busy || !into,
            className: confirm === "merge" ? "theone-danger" : void 0,
            onClick: () => {
              if (confirm !== "merge") setConfirm("merge");
              else void post2("/api/theone/topics", { action: "merge", id: topic.id, into });
            }
          },
          t2(confirm === "merge" ? "manage.confirm" : "manage.mergeButton")
        )
      )),
      (0, import_react2.createElement)("p", { className: "theone-manage-hint" }, t2("manage.mergeHint")),
      (0, import_react2.createElement)(
        "div",
        { className: "theone-manage-row" },
        (0, import_react2.createElement)(
          "button",
          {
            type: "button",
            disabled: busy,
            className: "theone-danger",
            onClick: () => {
              if (confirm !== "delete") setConfirm("delete");
              else void post2("/api/theone/topics", { action: "delete", id: topic.id });
            }
          },
          t2(confirm === "delete" ? "manage.deleteConfirm" : "manage.delete")
        ),
        confirm === "delete" ? (0, import_react2.createElement)("span", { className: "theone-manage-hint" }, t2("manage.deleteHint")) : null
      )
    );
  }
  function Dropdown({ id, label: label2, disabled, value, choices, onChange, placeholder }) {
    const [open, setOpen] = (0, import_react2.useState)(false);
    const [active, setActive] = (0, import_react2.useState)(0);
    const [up, setUp] = (0, import_react2.useState)(false);
    const root = (0, import_react2.useRef)(null);
    const menu = (0, import_react2.useRef)(null);
    const selected = choices.findIndex((choice) => choice.value === value);
    (0, import_react2.useEffect)(() => {
      if (!open) return;
      menu.current?.querySelector("[data-active=true]")?.scrollIntoView({ block: "nearest" });
      const outside = (event) => {
        if (!root.current?.contains(event.target)) setOpen(false);
      };
      document.addEventListener("pointerdown", outside, true);
      return () => document.removeEventListener("pointerdown", outside, true);
    }, [open, active]);
    const show = () => {
      const bounds = root.current?.getBoundingClientRect();
      setUp(!!bounds && window.innerHeight - bounds.bottom < 300 && bounds.top > window.innerHeight - bounds.bottom);
      setActive(Math.max(0, selected));
      setOpen(true);
    };
    const pick = (index) => {
      setOpen(false);
      root.current?.querySelector("button")?.focus();
      if (choices[index] && choices[index].value !== value) onChange(choices[index].value);
    };
    const keydown = (event) => {
      if (!open) {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
          event.preventDefault();
          show();
        }
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setActive((index) => Math.min(choices.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1))));
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        setActive(event.key === "Home" ? 0 : choices.length - 1);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        pick(active);
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      } else if (event.key === "Tab") setOpen(false);
    };
    return (0, import_react2.createElement)(
      "div",
      { ref: root, className: "theone-dropdown", "data-up": up, onKeyDown: keydown },
      (0, import_react2.createElement)(
        "button",
        {
          type: "button",
          id,
          className: "theone-dropdown-button",
          disabled,
          "aria-haspopup": "listbox",
          "aria-expanded": open,
          "aria-label": label2,
          onClick: () => open ? setOpen(false) : show()
        },
        (0, import_react2.createElement)("span", { className: "theone-dropdown-value", "data-placeholder": selected < 0 }, choices[selected]?.label ?? placeholder ?? ""),
        icon("chevron", 12)
      ),
      open ? (0, import_react2.createElement)(
        "div",
        { ref: menu, className: "theone-dropdown-menu", role: "listbox", "aria-label": label2 },
        ...choices.map((choice, index) => (0, import_react2.createElement)("div", {
          key: choice.value,
          role: "option",
          className: "theone-dropdown-option",
          "aria-selected": index === selected,
          "data-active": index === active,
          onPointerEnter: () => setActive(index),
          onClick: () => pick(index)
        }, (0, import_react2.createElement)("span", null, choice.label), index === selected ? icon("check", 14) : null))
      ) : null
    );
  }
  function MoreMenu({ items, disabled }) {
    const t2 = useText();
    const [open, setOpen] = (0, import_react2.useState)(false);
    const root = (0, import_react2.useRef)(null);
    (0, import_react2.useEffect)(() => {
      if (!open) return;
      const outside = (event) => {
        if (!root.current?.contains(event.target)) setOpen(false);
      };
      const key = (event) => {
        if (event.key === "Escape") setOpen(false);
      };
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("keydown", key);
      return () => {
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", key);
      };
    }, [open]);
    return (0, import_react2.createElement)(
      "div",
      { ref: root, className: "theone-more" },
      (0, import_react2.createElement)("button", {
        type: "button",
        className: "theone-icon-button",
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-label": t2("catalog.more"),
        title: t2("catalog.more"),
        onClick: () => setOpen((value) => !value)
      }, icon("more", 16)),
      open ? (0, import_react2.createElement)("div", { className: "theone-menu", role: "menu" }, ...items.map((item) => (0, import_react2.createElement)("button", {
        key: item.label,
        type: "button",
        role: "menuitem",
        title: item.hint,
        disabled: disabled || item.disabled,
        onClick: () => {
          setOpen(false);
          item.run();
        }
      }, item.label))) : null
    );
  }
  const label = (text) => text.replace(/\s*[:：]\s*$/, "");
  function RouteList({ routes, stats, contexts, post: post2, busy }) {
    const t2 = useText();
    const titleOf = (id) => contexts.find((context) => context.id === id)?.title ?? t2("routes.removed");
    return (0, import_react2.createElement)(
      "details",
      { className: "theone-routes" },
      (0, import_react2.createElement)(
        "summary",
        null,
        t2("routes.title"),
        (0, import_react2.createElement)("span", null, ` ${routes.length}`),
        stats?.total ? (0, import_react2.createElement)("small", { className: "theone-route-stats" }, t2("routes.stats", {
          total: stats.total,
          corrected: stats.corrected,
          rate: Math.round(100 * (stats.total - stats.corrected) / stats.total),
          clarified: stats.clarified
        })) : null
      ),
      (0, import_react2.createElement)("p", { className: "theone-manage-hint" }, t2("routes.hint")),
      routes.length ? (0, import_react2.createElement)("ol", null, ...routes.map((route2) => {
        const target = route2.decision.contextId;
        const receipt = route2.receipt;
        const details = [
          routeReason(route2.decision.reason),
          receipt?.mode === "llm" ? receipt.model : receipt ? t2("routes.rules") : void 0,
          receipt?.elapsedMs !== void 0 ? `${(receipt.elapsedMs / 1e3).toFixed(1)} s` : void 0,
          receipt?.errorCode ? t2("routes.error", { code: receipt.errorCode }) : void 0
        ].filter(Boolean).join(" \xB7 ");
        return (0, import_react2.createElement)(
          "li",
          { key: route2.messageId },
          (0, import_react2.createElement)("time", null, new Date(route2.at).toLocaleTimeString(localeSnapshot().active, { hour: "2-digit", minute: "2-digit" })),
          (0, import_react2.createElement)("q", null, route2.excerpt || "\u2026"),
          (0, import_react2.createElement)(
            "div",
            { className: "theone-route-target" },
            (0, import_react2.createElement)("strong", null, route2.decision.action === "CLARIFY" ? t2("routes.clarify") : `\u2192 ${titleOf(target)}`),
            (0, import_react2.createElement)("small", null, details)
          ),
          (0, import_react2.createElement)(
            "div",
            { className: "theone-route-actions" },
            (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", onClick: () => openFeedbackDialog(route2.messageId) }, t2("routes.report")),
            route2.correctedTo ? (0, import_react2.createElement)(
              "span",
              { className: "theone-route-fixed" },
              t2("routes.corrected", { title: titleOf(route2.correctedTo) }),
              " ",
              (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", disabled: busy, onClick: () => void post2("/api/theone/routes", { messageId: route2.messageId, undo: true }) }, t2("routes.undo"))
            ) : (0, import_react2.createElement)(
              import_react2.Fragment,
              null,
              ...(route2.decision.alternateIds ?? []).filter((id) => id !== target && contexts.some((context) => context.id === id)).slice(0, 2).map((id) => (0, import_react2.createElement)("button", { key: id, type: "button", className: "theone-quiet", disabled: busy, onClick: () => void post2("/api/theone/routes", { messageId: route2.messageId, contextId: id }) }, t2("routes.moveTo", { title: titleOf(id) }))),
              (0, import_react2.createElement)(Dropdown, {
                label: t2("routes.move"),
                value: "",
                disabled: busy,
                onChange: (value) => {
                  if (value) void post2("/api/theone/routes", { messageId: route2.messageId, contextId: value });
                },
                placeholder: t2("routes.move"),
                choices: contexts.filter((context) => context.id !== target).map((context) => ({ value: context.id, label: context.title }))
              })
            )
          )
        );
      })) : (0, import_react2.createElement)("p", { className: "theone-links-empty" }, t2("routes.empty"))
    );
  }
  function CatalogPanel() {
    const t2 = useText();
    const [snapshot, setSnapshot] = (0, import_react2.useState)();
    const [error, setError] = (0, import_react2.useState)();
    const [busy, setBusy] = (0, import_react2.useState)();
    const [routes, setRoutes] = (0, import_react2.useState)([]);
    const [routeStats, setRouteStats] = (0, import_react2.useState)();
    const [managing, setManaging] = (0, import_react2.useState)();
    const [folded, setFolded] = (0, import_react2.useState)(/* @__PURE__ */ new Set());
    const [creating, setCreating] = (0, import_react2.useState)(false);
    const [newTitle, setNewTitle] = (0, import_react2.useState)("");
    const [choosing, setChoosing] = (0, import_react2.useState)(false);
    const [choices, setChoices] = (0, import_react2.useState)();
    const [reconsidering, setReconsidering] = (0, import_react2.useState)(false);
    const [query, setQuery] = (0, import_react2.useState)("");
    const [filter, setFilter] = (0, import_react2.useState)("all");
    const choosingRef = (0, import_react2.useRef)(false);
    const reload = (0, import_react2.useRef)(async () => {
    });
    (0, import_react2.useEffect)(() => {
      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, lifetime.signal]);
      let reading = false;
      async function load() {
        if (reading || signal.aborted) return;
        reading = true;
        try {
          const response = await fetch("/api/theone/catalog", { signal, cache: "no-store" });
          if (!response.ok) throw new Error("Catalog unavailable");
          const value = await response.json();
          if (!signal.aborted) {
            setSnapshot(value);
            setError((current) => current === "catalog.loadError" ? void 0 : current);
          }
          if (choosingRef.current) {
            const selected = await fetch("/api/theone/catalog/sessions", { signal, cache: "no-store" });
            if (!selected.ok) throw new Error("Chat choices unavailable");
            const chats = await selected.json();
            if (!signal.aborted) setChoices(chats);
          }
          const recent = await fetch("/api/theone/routes", { signal, cache: "no-store" }).then((r) => r.ok ? r.json() : void 0).catch(() => void 0);
          if (recent && !signal.aborted) {
            setRoutes(recent.routes);
            setRouteStats(recent.stats);
          }
        } catch {
          if (!signal.aborted) setError("catalog.loadError");
        } finally {
          reading = false;
        }
      }
      reload.current = async () => {
        while (reading) await new Promise((resolve) => setTimeout(resolve, 50));
        await load();
      };
      void load();
      const timer = setInterval(() => {
        void load();
      }, 5e3);
      return () => {
        controller.abort();
        clearInterval(timer);
      };
    }, []);
    async function continueTopic(contextId) {
      setBusy(contextId);
      setError(void 0);
      try {
        const response = await fetch("/api/theone/context/mount", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ contextId }),
          signal: lifetime.signal
        });
        if (!response.ok) throw new Error("Mount unavailable");
        await navigation.open();
      } catch {
        setError("catalog.continueError");
      } finally {
        setBusy(void 0);
      }
    }
    async function openSource(sessionId) {
      const navigating = ctx.layout.beginNavigation();
      setError(void 0);
      try {
        const workspaces = ctx.workspaces.list.getSnapshot();
        if (workspaces.phase === "ready" && workspaces.archivedSessionIds.includes(sessionId)) await ctx.uiWorkspace.unarchiveSession(sessionId);
        if (!navigating.aborted) ctx.uiWorkspace.openSession(sessionId);
      } catch {
        setError("catalog.sourceError");
      }
    }
    const post2 = async (path2, body) => {
      setBusy(path2);
      setError(void 0);
      try {
        const response = await fetch(path2, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: lifetime.signal,
          cache: "no-store"
        });
        if (!response.ok) {
          const failure = await response.json().catch(() => ({}));
          setError(failure.error === "GATEWAY_BUSY" ? "manage.busy" : "manage.error");
          return false;
        }
        const value = await response.json().catch(() => ({}));
        if (body.action === "merge" || body.action === "delete") setManaging(void 0);
        if (body.action === "create" && value.id) {
          setCreating(false);
          setNewTitle("");
          setManaging(value.id);
        }
        await reload.current();
        return true;
      } catch {
        setError("manage.error");
        return false;
      } finally {
        setBusy(void 0);
      }
    };
    async function chooseChats() {
      setBusy("choices");
      setError(void 0);
      try {
        const response = await fetch("/api/theone/catalog/sessions", { signal: lifetime.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Chat choices unavailable");
        setChoices(await response.json());
        choosingRef.current = true;
        setChoosing(true);
      } catch {
        setError("manage.error");
      } finally {
        setBusy(void 0);
      }
    }
    async function consent(value) {
      if (await post2("/api/theone/catalog/consent", { consent: value })) {
        setReconsidering(false);
        choosingRef.current = false;
        setChoosing(false);
      }
    }
    function closeChoices() {
      choosingRef.current = false;
      setChoosing(false);
    }
    async function toggleChoice(kind, value, excluded) {
      setError(void 0);
      setChoices((current) => current && {
        folders: current.folders.map((folder) => kind === "folder" && folder.path === value ? { ...folder, excluded } : folder),
        sessions: current.sessions.map((session) => (kind === "session" ? session.id === value : session.folder === value) ? { ...session, excluded } : session)
      });
      try {
        const response = await fetch("/api/theone/catalog/sessions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, value, excluded }),
          signal: lifetime.signal,
          cache: "no-store"
        });
        if (!response.ok) throw new Error("Choice not saved");
        setChoices(await response.json());
        void reload.current();
      } catch {
        setError("manage.error");
        void reload.current();
      }
    }
    function chatPicker() {
      if (!choices) return (0, import_react2.createElement)("p", { className: "theone-picker-hint" }, t2("catalog.pickerLoading"));
      const groups2 = [...choices.folders.map((folder) => ({ ...folder, key: folder.path })), { path: null, name: t2("catalog.otherChats"), excluded: false, key: null }].map((folder) => ({ folder, sessions: choices.sessions.filter((session) => session.folder === folder.key) })).filter((group) => group.sessions.length);
      return (0, import_react2.createElement)(
        "div",
        { className: "theone-picker" },
        (0, import_react2.createElement)("p", { className: "theone-picker-hint" }, t2("catalog.chooseHint")),
        (0, import_react2.createElement)("div", { className: "theone-picker-list" }, ...groups2.map(({ folder, sessions }) => (0, import_react2.createElement)(
          "section",
          { key: folder.path ?? "other", className: "theone-picker-group" },
          (0, import_react2.createElement)(
            "header",
            null,
            (0, import_react2.createElement)("span", { className: "theone-picker-folder", title: folder.path ?? void 0 }, folder.name),
            (0, import_react2.createElement)("span", { className: "theone-picker-count" }, `${sessions.filter((session) => !session.excluded).length}/${sessions.length}`),
            folder.path ? (0, import_react2.createElement)(
              "label",
              { className: "theone-picker-whole" },
              (0, import_react2.createElement)("input", {
                type: "checkbox",
                checked: !folder.excluded,
                onChange: (event) => void toggleChoice("folder", folder.path, !event.target.checked)
              }),
              t2("catalog.wholeFolder")
            ) : null
          ),
          (0, import_react2.createElement)("ul", null, ...sessions.map((session) => {
            const title = session.title || t2("catalog.untitledChat");
            return (0, import_react2.createElement)(
              "li",
              { key: session.id, className: session.excluded ? "theone-picker-off" : void 0 },
              (0, import_react2.createElement)(
                "label",
                null,
                (0, import_react2.createElement)("input", {
                  type: "checkbox",
                  checked: !session.excluded,
                  disabled: folder.excluded,
                  onChange: (event) => void toggleChoice("session", session.id, !event.target.checked)
                }),
                (0, import_react2.createElement)("span", { className: "theone-picker-title", title }, title),
                (0, import_react2.createElement)("time", { dateTime: new Date(session.createdAt).toISOString() }, new Date(session.createdAt).toLocaleDateString(localeSnapshot().active))
              )
            );
          }))
        )))
      );
    }
    async function editLinks(body) {
      setBusy("links");
      setError(void 0);
      try {
        const response = await fetch("/api/theone/links", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: lifetime.signal,
          cache: "no-store"
        });
        if (!response.ok) throw new Error("Links unavailable");
        const linkage = await response.json();
        setSnapshot((current) => current && { ...current, linkage });
      } catch {
        setError("link.error");
      } finally {
        setBusy(void 0);
      }
    }
    function linkRow(id) {
      const linkage = snapshot?.linkage;
      if (!linkage || linkage.scope === "off") return null;
      const own = linkage.topics[id];
      if (!own) return null;
      if (managing !== id) return own.related.length || own.private ? [
        (0, import_react2.createElement)("dt", { key: "dt" }, label(t2("link.label"))),
        (0, import_react2.createElement)("dd", { key: "dd" }, own.related.map((topic) => topic.title).join(" \xB7 "), own.private ? (0, import_react2.createElement)("span", { className: "theone-tag" }, t2("link.private")) : null)
      ] : null;
      const related = new Set(own.related.map((topic) => topic.id));
      const others = snapshot.contexts.filter((context) => context.id !== id && !related.has(context.id));
      return (0, import_react2.createElement)(
        "div",
        { className: "theone-topic-links" },
        (0, import_react2.createElement)("span", { className: "theone-links-label" }, t2("link.label")),
        own.related.length ? null : (0, import_react2.createElement)("span", { className: "theone-links-empty" }, t2("link.none")),
        ...own.related.map((topic) => (0, import_react2.createElement)(
          "span",
          { key: topic.id, className: "theone-link-chip", title: topic.reasons.map((reason) => t2(`link.reason.${reason}`)).join(" \xB7 ") },
          topic.title,
          (0, import_react2.createElement)("button", {
            type: "button",
            "aria-label": t2("link.remove"),
            title: t2("link.remove"),
            disabled: !!busy,
            onClick: () => {
              void editLinks({ action: "unlink", a: id, b: topic.id });
            }
          }, "\xD7")
        )),
        others.length ? (0, import_react2.createElement)(Dropdown, {
          label: t2("link.add"),
          value: "",
          disabled: !!busy,
          onChange: (value) => {
            if (value) void editLinks({ action: "link", a: id, b: value });
          },
          placeholder: t2("link.add"),
          choices: others.map((context) => ({ value: context.id, label: context.title }))
        }) : null,
        (0, import_react2.createElement)(
          "label",
          { className: "theone-link-private", title: t2("link.privateHint") },
          (0, import_react2.createElement)("input", {
            type: "checkbox",
            checked: own.private,
            disabled: !!busy,
            onChange: (event) => {
              void editLinks({ action: "private", id, value: event.target.checked });
            }
          }),
          t2("link.private")
        )
      );
    }
    async function refresh() {
      setBusy("refresh");
      setError(void 0);
      try {
        const response = await fetch("/api/theone/catalog/refresh", { method: "POST", signal: lifetime.signal });
        if (!response.ok) throw new Error("Refresh unavailable");
      } catch {
        setError("catalog.refreshError");
      } finally {
        setBusy(void 0);
      }
    }
    const assigned = new Set(snapshot?.groups.flatMap((group) => group.contextIds) ?? []);
    const groups = [...snapshot?.groups ?? [], ...snapshot?.contexts.some((c) => !assigned.has(c.id)) ? [{ id: "pending", title: t2("catalog.unassigned"), summary: t2("catalog.unassignedSummary"), contextIds: snapshot.contexts.filter((c) => !assigned.has(c.id)).map((c) => c.id) }] : []];
    const status = snapshot?.status;
    const asking = status?.consent === "ask" || status?.consent === "declined" && reconsidering;
    const unconsented = status?.consent === "ask" || status?.consent === "declined";
    const total = choices ? choices.sessions.length : (status?.waiting ?? 0) + (status?.excluded ?? 0);
    const included = choices ? choices.sessions.filter((session) => !session.excluded).length : status?.waiting ?? 0;
    const progress = !snapshot ? t2("catalog.reading") : unconsented ? "" : status?.running ? t2("catalog.indexing") : status?.pending ? t2("catalog.pending", { count: status.pending, sessionSuffix: status.pending === 1 ? "" : "s" }) : "";
    const occasional = [
      // Before consent there is no history to refresh, so the action would only confuse.
      unconsented ? null : { label: t2("catalog.refresh"), disabled: !!status?.running, run: () => void refresh() },
      status?.consent === "granted" ? { label: t2("catalog.chooseChatsShort"), run: () => choosing ? closeChoices() : void chooseChats() } : null,
      snapshot?.linkage && snapshot.linkage.scope !== "off" ? { label: t2("link.clearLearned"), hint: t2("link.clearLearnedHint"), run: () => void editLinks({ action: "clearLearned" }) } : null
    ].filter((item) => item !== null);
    const byId = new Map((snapshot?.contexts ?? []).map((context) => [context.id, context]));
    const needle = query.trim().toLowerCase();
    const narrowed = !!needle || filter !== "all";
    const counts = { waiting: snapshot?.contexts.filter((c) => c.topicStatus === "waiting").length ?? 0, done: snapshot?.contexts.filter((c) => c.topicStatus === "done").length ?? 0 };
    const rank = { waiting: 0, active: 1, dormant: 2, done: 3 };
    const shown = (ids) => ids.filter((id) => {
      const topic = byId.get(id);
      if (!topic || filter !== "all" && topic.topicStatus !== filter) return false;
      return !needle || [topic.title, topic.summary, topic.lastState, topic.projectInfo?.name].some((text) => text?.toLowerCase().includes(needle));
    }).sort((a, b) => rank[byId.get(a).topicStatus ?? "active"] - rank[byId.get(b).topicStatus ?? "active"]);
    const visible = groups.map((group) => ({ group, ids: shown(group.contextIds) })).filter((entry) => !narrowed || entry.ids.length);
    const filters = [
      { id: "all", label: t2("catalog.filterAll"), count: snapshot?.contexts.length ?? 0 },
      ...counts.waiting || filter === "waiting" ? [{ id: "waiting", label: t2("catalog.filterWaiting"), count: counts.waiting }] : [],
      ...counts.done || filter === "done" ? [{ id: "done", label: t2("catalog.filterDone"), count: counts.done }] : []
    ];
    return (0, import_react2.createElement)(
      "section",
      { className: "theone-catalog", translate: "no" },
      (0, import_react2.createElement)(
        "header",
        { className: "theone-catalog-header" },
        (0, import_react2.createElement)(
          "div",
          { className: "theone-catalog-heading" },
          (0, import_react2.createElement)("h1", null, t2("catalog.title")),
          (0, import_react2.createElement)("p", { className: "theone-catalog-lede" }, t2("catalog.subtitle")),
          (0, import_react2.createElement)("p", { className: "theone-catalog-status", role: "status" }, progress)
        ),
        (0, import_react2.createElement)(
          "div",
          { className: "theone-catalog-tools" },
          occasional.length ? (0, import_react2.createElement)(MoreMenu, { items: occasional, disabled: !!busy }) : null,
          (0, import_react2.createElement)("button", { type: "button", className: "theone-primary", disabled: !!busy, "aria-expanded": creating, onClick: () => setCreating((open) => !open) }, icon("plus", 14), t2("manage.create"))
        )
      ),
      snapshot?.contexts.length ? (0, import_react2.createElement)(
        "div",
        { className: "theone-toolbar" },
        filters.length > 1 ? (0, import_react2.createElement)("div", { className: "theone-filters", role: "group", "aria-label": t2("catalog.filterLabel") }, ...filters.map((item) => (0, import_react2.createElement)(
          "button",
          { key: item.id, type: "button", className: "theone-filter", "aria-pressed": filter === item.id, onClick: () => setFilter(item.id) },
          item.label,
          (0, import_react2.createElement)("span", { className: "theone-filter-count" }, item.count)
        ))) : null,
        (0, import_react2.createElement)(
          "label",
          { className: "theone-search" },
          icon("search", 14),
          (0, import_react2.createElement)("input", {
            type: "search",
            value: query,
            placeholder: t2("catalog.search"),
            "aria-label": t2("catalog.search"),
            onChange: (event) => setQuery(event.target.value),
            onKeyDown: (event) => {
              if (event.key === "Escape") setQuery("");
            }
          }),
          query ? (0, import_react2.createElement)("button", { type: "button", className: "theone-search-clear", "aria-label": t2("catalog.clearSearch"), title: t2("catalog.clearSearch"), onClick: () => setQuery("") }, icon("close", 12)) : null
        )
      ) : null,
      // One card from question to choice: the list opens inside it and the button counts what will be read.
      asking ? (0, import_react2.createElement)(
        "section",
        { className: "theone-consent", "aria-labelledby": "theone-consent-title" },
        (0, import_react2.createElement)("h2", { id: "theone-consent-title" }, t2("catalog.consentTitle")),
        (0, import_react2.createElement)("p", { className: "theone-consent-body" }, t2("catalog.consentBody", { count: total, sessionSuffix: total === 1 ? "" : "s" })),
        (0, import_react2.createElement)("ul", { className: "theone-consent-points" }, ...["catalog.consentKeep", "catalog.consentQuota"].map((key) => (0, import_react2.createElement)("li", { key }, icon("check", 14), (0, import_react2.createElement)("span", null, t2(key))))),
        choosing ? chatPicker() : null,
        (0, import_react2.createElement)(
          "div",
          { className: "theone-consent-actions" },
          (0, import_react2.createElement)(
            "button",
            { type: "button", className: "theone-primary", disabled: !!busy || !included, onClick: () => void consent(true) },
            t2("catalog.startCount", { count: included, sessionSuffix: included === 1 ? "" : "s" })
          ),
          (0, import_react2.createElement)(
            "button",
            { type: "button", disabled: !!busy, "aria-expanded": choosing, onClick: () => choosing ? closeChoices() : void chooseChats() },
            t2(choosing ? "catalog.doneChoosing" : "catalog.chooseFirst")
          ),
          (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", disabled: !!busy, onClick: () => void consent(false) }, t2("catalog.notNow"))
        )
      ) : null,
      status?.consent === "declined" && !reconsidering ? (0, import_react2.createElement)(
        "div",
        { className: "theone-consent-strip" },
        (0, import_react2.createElement)("span", null, t2("catalog.declined")),
        (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", disabled: !!busy, onClick: () => setReconsidering(true) }, t2("catalog.reconsider"))
      ) : null,
      status?.consent === "granted" && choosing ? (0, import_react2.createElement)(
        "section",
        { className: "theone-consent", "aria-labelledby": "theone-choose-title" },
        (0, import_react2.createElement)("h2", { id: "theone-choose-title" }, t2("catalog.chooseChats")),
        chatPicker(),
        (0, import_react2.createElement)(
          "div",
          { className: "theone-consent-actions" },
          (0, import_react2.createElement)("button", { type: "button", onClick: closeChoices }, t2("catalog.doneChoosing"))
        )
      ) : null,
      creating ? (0, import_react2.createElement)(
        "form",
        { className: "theone-manage theone-create", onSubmit: (event) => {
          event.preventDefault();
          void post2("/api/theone/topics", { action: "create", title: newTitle });
        } },
        (0, import_react2.createElement)("input", { value: newTitle, maxLength: 80, autoFocus: true, placeholder: t2("manage.title"), disabled: !!busy, onChange: (event) => setNewTitle(event.target.value) }),
        (0, import_react2.createElement)("button", { type: "submit", className: "theone-primary", disabled: !!busy || !newTitle.trim() }, t2("manage.createButton")),
        (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", onClick: () => {
          setCreating(false);
          setNewTitle("");
        } }, t2("manage.cancel"))
      ) : null,
      snapshot?.linkage?.scope === "off" ? (0, import_react2.createElement)("p", { className: "theone-catalog-note" }, t2("link.off")) : null,
      status?.failed ? (0, import_react2.createElement)("p", { className: "theone-catalog-warning" }, t2("catalog.failed", { count: status.failed, sessionSuffix: status.failed === 1 ? "" : "s" })) : null,
      status?.searchUnavailable ? (0, import_react2.createElement)("p", { className: "theone-catalog-warning" }, t2("catalog.searchUnavailable")) : null,
      error ? (0, import_react2.createElement)("p", { role: "alert", className: "theone-catalog-warning" }, t2(error)) : null,
      // Nothing yet: say what will be here and offer the way back, as an empty page should.
      snapshot && !snapshot.contexts.length ? (0, import_react2.createElement)(
        "div",
        { className: "theone-empty" },
        (0, import_react2.createElement)("span", { className: "theone-empty-icon" }, icon("chats", 20)),
        (0, import_react2.createElement)("h2", null, t2(status?.running ? "catalog.emptyIndexingTitle" : "catalog.emptyTitle")),
        (0, import_react2.createElement)("p", null, t2(status?.running ? "catalog.emptyIndexing" : "catalog.empty")),
        (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet theone-empty-back", onClick: () => {
          void navigation.open();
        } }, icon("arrowUpRight", 14), t2("catalog.backToMain"))
      ) : null,
      narrowed && !visible.length ? (0, import_react2.createElement)("p", { className: "theone-catalog-note theone-no-match" }, t2("catalog.noMatch")) : null,
      // Laid out like DSH's built-in plugins: foldable groups of two-column cards; a card opens to full width.
      (0, import_react2.createElement)("div", { className: "theone-catalog-groups" }, ...visible.map(({ group, ids }) => {
        const shut = folded.has(group.id) && !narrowed;
        return (0, import_react2.createElement)(
          "section",
          { key: group.id, className: "theone-topic-group" },
          (0, import_react2.createElement)(
            "div",
            { className: "theone-group-head" },
            (0, import_react2.createElement)(
              "button",
              {
                type: "button",
                className: "theone-group-toggle",
                "aria-expanded": !shut,
                onClick: () => setFolded((current) => {
                  const next = new Set(current);
                  if (!next.delete(group.id)) next.add(group.id);
                  return next;
                })
              },
              icon("chevron", 12),
              (0, import_react2.createElement)("h2", null, group.title),
              (0, import_react2.createElement)("span", { className: "theone-group-count" }, ids.length)
            )
          ),
          group.summary ? (0, import_react2.createElement)("p", { className: "theone-group-summary" }, group.summary) : null,
          shut ? null : (0, import_react2.createElement)("ol", { className: "theone-topic-list" }, ...ids.flatMap((id) => {
            const topic = byId.get(id);
            if (!topic) return [];
            const constraints = snapshot?.linkage?.topics[id]?.constraints ?? "";
            const open = managing === id;
            const summary = topic.summary && topic.summary.trim() !== topic.title.trim() && !PLACEHOLDERS.has(topic.summary) ? topic.summary : "";
            const lastState = PLACEHOLDERS.has(topic.lastState) ? "" : topic.lastState;
            const stuck = topic.hidden === "orphaned" || topic.hidden === "excluded";
            return [(0, import_react2.createElement)(
              "li",
              { key: id, "data-open": open, className: `theone-topic-card${open ? " theone-open" : ""}${stuck ? " theone-hidden" : ""}` },
              (0, import_react2.createElement)(
                "div",
                { className: "theone-topic-main" },
                (0, import_react2.createElement)(
                  "div",
                  { className: "theone-topic-row" },
                  (0, import_react2.createElement)("h3", { title: topic.title }, topic.title),
                  topic.topicStatus && topic.topicStatus !== "active" ? (0, import_react2.createElement)("span", { className: `theone-tag theone-status-${topic.topicStatus}` }, t2(`topic.status.${topic.topicStatus}`)) : null,
                  (0, import_react2.createElement)("button", {
                    type: "button",
                    className: "theone-topic-more",
                    "aria-expanded": open,
                    "aria-label": t2(open ? "manage.close" : "manage.open"),
                    title: t2(open ? "manage.close" : "manage.open"),
                    onClick: () => setManaging((current) => current === id ? void 0 : id)
                  }, icon("more", 16))
                ),
                // Closed, a card answers one question, where it left off; open, it shows everything.
                open ? [
                  summary ? (0, import_react2.createElement)("p", { key: "s", className: "theone-topic-summary" }, summary) : null,
                  lastState ? (0, import_react2.createElement)("p", { key: "l", className: "theone-topic-state" }, (0, import_react2.createElement)("span", null, label(t2("topic.state"))), lastState) : null
                ] : lastState || summary ? (0, import_react2.createElement)("p", { className: "theone-topic-summary" }, lastState || summary) : null,
                topic.hidden ? (0, import_react2.createElement)("p", { className: "theone-topic-warning" }, t2(topic.hidden === "excluded" ? "topic.hiddenExcluded" : topic.hidden === "archived" ? "topic.hiddenArchived" : "topic.hiddenOrphaned")) : null,
                ...(snapshot?.merges ?? []).filter((merge) => merge.targetId === id).map((merge) => (0, import_react2.createElement)(
                  "p",
                  { key: `merge:${merge.sourceId}`, className: "theone-topic-merged" },
                  t2("topic.mergedFrom", { title: merge.title }),
                  " ",
                  (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", disabled: !!busy, onClick: () => {
                    void post2("/api/theone/topics", { action: "unmerge", id: merge.sourceId });
                  } }, t2("topic.unmerge"))
                ))
              ),
              stuck && !topic.projectInfo ? null : (0, import_react2.createElement)(
                "div",
                { className: "theone-topic-foot" },
                topic.projectInfo ? (0, import_react2.createElement)("code", { className: "theone-topic-chip", title: topic.projectInfo.path }, topic.projectInfo.name) : null,
                // The whole closed card is this button's target: the most common click needs no aiming.
                stuck ? null : (0, import_react2.createElement)("button", {
                  type: "button",
                  className: `theone-continue${open ? "" : " theone-stretch"}`,
                  disabled: !!busy,
                  onClick: () => {
                    void continueTopic(id);
                  }
                }, t2(busy === id ? "topic.opening" : "topic.continue"), (0, import_react2.createElement)("span", { "aria-hidden": true }, "\u2192"))
              ),
              open ? (0, import_react2.createElement)(
                "div",
                { className: "theone-topic-edit" },
                (0, import_react2.createElement)(
                  "div",
                  { className: "theone-topic-quick" },
                  topic.hidden ? null : (0, import_react2.createElement)(
                    "button",
                    {
                      type: "button",
                      disabled: !!busy,
                      onClick: () => {
                        void post2("/api/theone/topics", { action: "status", id, done: topic.topicStatus !== "done" });
                      }
                    },
                    t2(topic.topicStatus === "done" ? "topic.reopen" : "topic.markDone")
                  ),
                  ...(topic.hidden === "orphaned" ? [] : topic.sourceSessionIds).slice(0, 3).map((sessionId, i) => (0, import_react2.createElement)("button", {
                    key: sessionId,
                    type: "button",
                    onClick: () => {
                      void openSource(sessionId);
                    }
                  }, t2("topic.source") + (topic.sourceSessionIds.length > 1 ? " " + (i + 1) : "")))
                ),
                linkRow(id),
                (0, import_react2.createElement)(TopicManager, { key: `${id}:${topic.title}:${topic.summary}:${constraints}`, topic, constraints, groups: snapshot.groups, contexts: snapshot.contexts, post: post2, busy: !!busy })
              ) : null
            )];
          }))
        );
      })),
      // How messages were sorted is for checking now and then, so it comes after the topics.
      snapshot && routes.length ? (0, import_react2.createElement)(RouteList, { routes, stats: routeStats, contexts: snapshot.contexts, post: post2, busy: !!busy }) : null,
      // Where to find people and the project, for whoever wants them: quiet links at the foot, no prompt.
      (0, import_react2.createElement)(
        "footer",
        { className: "theone-catalog-footer" },
        (0, import_react2.createElement)("button", { type: "button", className: "theone-quiet", onClick: () => openFeedbackDialog() }, t2("feedback.open")),
        (0, import_react2.createElement)(QQGroupButton),
        (0, import_react2.createElement)(EmailLink, { className: "theone-quiet theone-icon-link", size: 16 }),
        (0, import_react2.createElement)("a", { className: "theone-quiet theone-icon-link", href: GITHUB_URL, target: "_blank", rel: "noopener", ...tip(t2("catalog.github")) }, icon("github", 16))
      )
    );
  }
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "dsh-theone";
    style.textContent = sidebarCss + foamCss + catalogCss + settingsCss + composerCss + setupCss;
    document.head.append(style);
    const visit = () => {
      const id = navigation.getSnapshot();
      tour.visit(!!id && !!ctx.sessions.list.getSnapshot().byId[id]?.retainedBy?.mainView && ctx.layout?.panelInfo?.getSnapshot().activePanelId === null);
    };
    const unlisten = [navigation.subscribe(visit), ctx.sessions.list.subscribe(visit), ctx.layout?.panelInfo?.subscribe(visit)];
    visit();
    return () => {
      lifetime.abort();
      for (const off of unlisten) off?.();
      style.remove();
    };
  });
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "dsh-theone-gateway-row";
    const onlyOursUnassigned = (ids) => {
      const workspaces = ctx.workspaces.list.getSnapshot();
      const list = ctx.sessions.list.getSnapshot();
      if (workspaces.phase !== "ready") return false;
      const accounted = new Set(workspaces.items.flatMap((workspace) => workspace.sessionIds));
      const archived = new Set(workspaces.archivedSessionIds);
      const stray = list.ids.filter((id) => {
        const row = list.byId[id];
        return row && !accounted.has(id) && !archived.has(id) && row.origin !== "subagent" && !row.blank;
      });
      return stray.length > 0 && stray.every((id) => ids.has(id));
    };
    const update2 = () => {
      const ids = new Set(visibility.hiddenIds(navigation.getSnapshot()));
      const rules = [...ids].map((sessionId) => `[role="treeitem"][data-row-key="${CSS.escape(`session:${sessionId}`)}"]{display:none!important}`);
      if (onlyOursUnassigned(ids)) rules.push('[data-row-key="workspace:"],[data-row-key="overflow:"]{display:none!important}');
      style.textContent = rules.join("\n");
    };
    let timer;
    const visibility = new SessionVisibility(async () => {
      const response = await fetch("/api/theone/owned", { signal: lifetime.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Session visibility unavailable");
      return await response.json();
    }, update2);
    const readOwned = () => {
      visibility.invalidate();
      clearTimeout(timer);
      timer = setTimeout(() => {
        void visibility.refresh();
      }, 300);
    };
    update2();
    readOwned();
    const unsubscribe = navigation.subscribe(update2);
    let identity = ctx.sessions.list.getSnapshot().ids.join("\0");
    const unsubscribeList = ctx.sessions.list.subscribe(() => {
      const next = ctx.sessions.list.getSnapshot().ids.join("\0");
      if (next !== identity) {
        identity = next;
        readOwned();
      }
      update2();
    });
    const unsubscribeWorkspaces = ctx.workspaces.list.subscribe(update2);
    const storageChanged = (event) => {
      update2();
      if (event.key === SETTINGS_REVISION || event.key === null) readOwned();
    };
    window.addEventListener("storage", storageChanged);
    window.addEventListener("theone-settings-changed", readOwned);
    window.addEventListener("focus", readOwned);
    document.head.append(style);
    return () => {
      visibility.dispose();
      unsubscribe();
      unsubscribeList();
      unsubscribeWorkspaces();
      clearTimeout(timer);
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("theone-settings-changed", readOwned);
      window.removeEventListener("focus", readOwned);
      style.remove();
    };
  });
  ctx.effect(() => {
    const list = ctx.sessions.list;
    const original = list.getSnapshot, originalSubscribe = list.subscribe;
    const listeners = /* @__PURE__ */ new Set();
    list.subscribe = (listener) => {
      listeners.add(listener);
      const unsubscribe2 = originalSubscribe.call(list, listener);
      return () => {
        listeners.delete(listener);
        unsubscribe2();
      };
    };
    let folder;
    let base, view, viewFolder, viewId;
    list.getSnapshot = function() {
      const snapshot = original.call(this);
      const id = navigation.getSnapshot();
      const row = id ? snapshot.byId[id] : void 0;
      if (!folder || !id || !row || row.cwd === folder) return snapshot;
      if (snapshot !== base || viewFolder !== folder || viewId !== id) {
        base = snapshot;
        viewFolder = folder;
        viewId = id;
        view = { ...snapshot, byId: { ...snapshot.byId, [id]: { ...row, cwd: folder } } };
      }
      return view;
    };
    let timer;
    const read = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void fetch("/api/theone/gateway", { signal: lifetime.signal, cache: "no-store" }).then((response) => response.ok ? response.json() : void 0).then((value) => {
          if (!value || lifetime.signal.aborted || folder === (value.topicFolder ?? void 0)) return;
          folder = value.topicFolder ?? void 0;
          for (const listener of [...listeners]) listener();
        }).catch(() => {
        });
      }, 400);
    };
    read();
    readTopicFolder = read;
    const unsubscribe = originalSubscribe.call(list, read);
    return () => {
      unsubscribe();
      clearTimeout(timer);
      list.getSnapshot = original;
      list.subscribe = originalSubscribe;
      readTopicFolder = () => {
      };
    };
  });
  const WorkPanel = createWorkPanel(useText, lifetime.signal, () => ctx.layout.selectPanel(panelId));
  ctx.slots.inject("main", () => [
    ctx.slots.register({ name: "main", key: panelId }, GatewayPanel),
    ctx.slots.register({ name: "main", key: catalogPanelId }, CatalogPanel)
  ]);
  const settingsLabel = (() => (0, import_react2.createElement)("span", { className: "theone-settings-nav" }, symbol(), SETTINGS_LABEL));
  ctx.slots.inject("settings.section", () => ctx.slots.register({ name: "settings.section", id: SETTINGS_SECTION, order: 1e3, label: settingsLabel }, SettingsPanel));
  void fetch("/api/theone/settings", { signal: lifetime.signal, cache: "no-store" }).then((response) => response.ok ? response.json() : void 0).then((value) => {
    if (!value?.values.persistentWork || lifetime.signal.aborted) return;
    ctx.slots.inject("main", () => [ctx.slots.register({ name: "main", key: tasksPanelId }, WorkPanel)]);
    ctx.slots.inject("sidebar.panellist", () => [
      ctx.slots.register({ name: "sidebar.panellist", id: tasksPanelId, order: -998, label: () => t("tasks.title") }, ({ size }) => {
        const t2 = useText();
        return (0, import_react2.createElement)("span", { className: "theone-catalog-entry", translate: "no" }, icon("grid", 16), size === 16 ? (0, import_react2.createElement)("span", null, t2("tasks.title")) : null);
      })
    ]);
  }).catch(() => {
  });
  ctx.slots.inject("sidebar.panellist", () => [
    ctx.slots.register({ name: "sidebar.panellist", id: panelId, order: -1e3, label: () => t("gateway.title") }, SidebarEntry)
  ]);
}
var sidebarCss = workCss + `
button:has(.theone-nav){--one-accent:#a75b1e;--one-tint:#fff5ec;--one-line:#eed3bb;--one-heat:#ff78002b;--one-glow:0 0 22px 4px #ff6b0024,0 4px 32px 6px #ff76000d;border:1px solid var(--one-line);background:var(--one-tint);box-shadow:var(--one-glow);overflow:visible;border-radius:12px;color:var(--dsw-alias-label-primary);flex:none;position:relative;isolation:isolate}
[data-ds-dark-theme] button:has(.theone-nav){--one-accent:#93c8f3;--one-tint:#1d2a37;--one-line:#344d64;--one-heat:#80caff30;--one-glow:0 0 22px 4px #80bae924}
button:has(.theone-nav)::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(85px circle at var(--one-pointer-x,50%) var(--one-pointer-y,50%),var(--one-heat),transparent 100%);opacity:0;transition:opacity 180ms ease;z-index:0}
button[data-one-tracking=true]:has(.theone-nav[data-active=true])::after{opacity:1}
@media(prefers-reduced-motion:reduce){button:has(.theone-nav)::after{transition:none}}
button:has(.theone-nav[data-wide=true]){padding:12px 10px;min-height:64px;margin-top:4px;margin-bottom:18px}
button:has(.theone-nav[data-wide=true])>span:not(:has(.theone-nav)){display:none}
button:has(.theone-nav):hover{background:var(--one-tint);border-color:color-mix(in srgb,var(--one-accent) 40%,var(--one-line))}
button:has(.theone-nav[data-active=true]){border-color:color-mix(in srgb,var(--one-accent) 40%,var(--one-line))}
.theone-nav{display:flex;align-items:center;gap:10px;color:var(--one-accent);font-family:inherit;position:relative;z-index:1}
.theone-symbol-wrap{position:relative;display:inline-flex;flex:none;width:20px;height:20px}
.theone-nav .theone-symbol{display:block;width:20px;height:20px;flex:none;overflow:visible;border:0;border-radius:0;background:none;position:relative}
.theone-symbol[data-spooky=true]{color:#d9600c}.theone-symbol-stem{stroke:#5f7a2e}
[data-ds-dark-theme] .theone-symbol[data-spooky=true]{color:#f39a4a}[data-ds-dark-theme] .theone-symbol-stem{stroke:#8fae55}
.theone-nav[data-wide=true] .theone-symbol-wrap{margin:0 2px}
.theone-update-dot{position:absolute;top:-2px;right:-2px;width:7px;height:7px;border-radius:50%;corner-shape:round;background:#e8590c;box-shadow:0 0 0 2px var(--one-tint)}
button:has(.theone-nav[data-wide=true])>span:has(.theone-nav){flex:1;min-width:0}
.theone-nav[data-wide=true]{width:100%}
.theone-icon{display:block;flex:none;overflow:visible}
.theone-update{margin-left:auto;align-self:center;flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;box-sizing:border-box;padding:0;border-radius:50%;corner-shape:round;border:1px solid color-mix(in srgb,var(--one-accent) 45%,transparent);background:color-mix(in srgb,var(--one-accent) 12%,transparent);color:var(--one-accent);font-size:12px;line-height:16px;white-space:nowrap;cursor:pointer;transition:background 150ms ease}
.theone-update:hover{background:color-mix(in srgb,var(--one-accent) 22%,transparent)}
.theone-update:focus-visible{outline:2px solid var(--one-accent);outline-offset:2px}
.theone-update[data-state=installing],.theone-update[data-state=reloading],.theone-update[data-state=restart]{cursor:default}
.theone-update[data-state=failed]{color:#d9480f;border-color:#d9480f66;background:#d9480f14}
.theone-update[data-state=waiting]{opacity:.8;border-style:dashed}
.theone-dialog-backdrop{position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;padding:16px;background:#0008}
.theone-dialog{width:min(440px,100%);box-sizing:border-box;padding:22px 22px 18px;border:1px solid var(--dsw-alias-border-l2,#ffffff1f);border-radius:16px;background:var(--dsw-specific-sidebar-fill,#232326);color:var(--dsw-alias-label-primary,#e8e8ea);box-shadow:0 16px 48px #0005;font:inherit;font-size:14px;line-height:1.65}
.theone-dialog h2{margin:0 0 10px;font-size:17px}
.theone-dialog p{margin:0 0 10px;color:var(--dsw-alias-label-secondary,#a0a0a6)}
.theone-dialog .theone-dialog-note{font-size:13px}
.theone-dialog-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}
.theone-dialog-actions button{padding:8px 14px;border:1px solid var(--dsw-alias-border-l2,#ffffff1f);border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.theone-dialog-actions button:hover{background:var(--dsw-alias-interactive-bg-hover,#ffffff12)}
.theone-dialog-actions .theone-dialog-primary{border-color:var(--one-line);background:var(--one-tint);color:var(--one-accent);font-weight:500}
.theone-dialog-actions .theone-dialog-primary:hover{border-color:color-mix(in srgb,var(--one-accent) 40%,var(--one-line));background:var(--one-tint)}
.theone-dialog-actions button:focus-visible{outline:2px solid var(--one-accent);outline-offset:2px}
.theone-dialog .theone-dialog-body{white-space:pre-wrap;color:var(--dsw-alias-label-primary,#e8e8ea)}
.theone-feedback{width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto}
.theone-feedback textarea,.theone-feedback input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;margin:0 0 10px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2,#ffffff1f);border-radius:9px;background:transparent;color:inherit;font:inherit;resize:vertical}
.theone-feedback .theone-feedback-check{display:block;margin:0 0 10px;font-size:13px;color:var(--dsw-alias-label-secondary,#a0a0a6)}
.theone-feedback-preview{margin:0 0 10px;font-size:13px}
.theone-feedback-preview summary{cursor:pointer;color:var(--dsw-alias-label-secondary,#a0a0a6)}
.theone-feedback-preview pre{max-height:220px;overflow:auto;margin:6px 0 0;padding:8px 10px;border-radius:9px;background:#0000001f;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word}
.theone-catalog [data-tip]::after{content:attr(data-tip);position:absolute;left:50%;bottom:calc(100% + 6px);z-index:5;padding:4px 8px;border:.5px solid var(--dsw-alias-border-l2,#ffffff24);border-radius:6px;background:var(--dsw-specific-sidebar-fill,#232326);box-shadow:0 4px 14px #0003;color:var(--dsw-alias-label-primary,#e8e8ea);font-size:12px;line-height:18px;font-weight:400;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,2px);transition:opacity 120ms ease,transform 120ms ease}
.theone-catalog :is([data-tip]:hover,[data-tip]:focus-visible,[data-copied=true])::after{opacity:1;transform:translate(-50%,0)}
@media(prefers-reduced-motion:reduce){[data-tip]::after{transition:none}}
.theone-notice{display:flex;align-items:center;gap:8px;margin:6px 4px 0;padding:6px 8px 6px 10px;border:1px solid var(--dsw-alias-border-l2,#ffffff1f);border-radius:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#a0a0a6);min-width:0}
.theone-notice-tag{flex:none;display:inline-flex;padding:3px;border-radius:6px;background:var(--one-tint);box-shadow:inset 0 0 0 .5px var(--one-line);color:var(--one-accent)}
.theone-notice-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.theone-notice-text strong{color:var(--dsw-alias-label-primary,#e8e8ea);font-weight:500}
.theone-notice button{flex:none;display:inline-flex;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;padding:4px;border-radius:6px}
.theone-notice button:hover{background:var(--dsw-alias-interactive-bg-hover,#ffffff12)}
.theone-notice-link{color:var(--one-accent)!important}
.theone-update-spin{width:12px;height:12px;border-radius:50%;corner-shape:round;border:1.5px solid currentColor;border-right-color:transparent;animation:theone-spin 800ms linear infinite}
@keyframes theone-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.theone-update-spin{animation:none}}
.theone-entry-copy{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0}
.theone-entry-title{display:flex;align-items:center;gap:9px;line-height:22px}
.theone-wordmark{display:inline-flex;align-items:baseline;gap:1px;white-space:nowrap}
.theone-word-the{font-size:12px;font-weight:400;letter-spacing:-.25px;color:var(--dsw-alias-label-secondary)}
.theone-word-one{position:relative;font-family:ui-rounded,'SF Pro Rounded','Avenir Next',sans-serif;font-size:19px;line-height:1.15;font-weight:500;letter-spacing:-1px;transform:rotate(-4deg);padding-right:7px}
.theone-word-dot{position:absolute;right:0;top:2px;width:4px;height:4px;border-radius:50%;corner-shape:round;background:currentColor}
.theone-entry-label{font-size:12px;font-weight:400;white-space:nowrap}
.theone-entry-sub{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.theone-opening{padding:32px;color:var(--dsw-alias-label-primary);font:inherit}
.theone-opening button{padding:8px 16px;font:inherit;color:inherit;background:var(--dsw-alias-interactive-bg-hover);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;cursor:pointer}
`;
var catalogCss = `
button:has(.theone-catalog-entry)>span:not(:has(.theone-catalog-entry)){display:none}
body{--one-accent:#a75b1e;--one-tint:#fff5ec;--one-line:#eed3bb;--one-soft:#a75b1e14;--one-halo:#ff780066}
body[data-ds-dark-theme]{--one-accent:#93c8f3;--one-tint:#1d2a37;--one-line:#344d64;--one-soft:#93c8f31a;--one-halo:#80caff80}
[data-slot="conversation.chat.flow"]:has(.theone-welcome-mark)>[data-chat-turn="1"][data-chat-flow-kind="assistant-step"] strong:first-of-type{color:var(--one-accent);font-weight:600;text-shadow:0 0 10px var(--one-halo),0 0 22px var(--one-halo)}

.theone-catalog{--t-fg:var(--dsw-alias-label-primary,#18181b);--t-muted:var(--dsw-alias-label-secondary,#5c6370);--t-subtle:var(--dsw-alias-label-tertiary,var(--t-muted));--t-caption:var(--dsw-alias-label-caption,#9aa0aa);--t-rule:var(--dsw-alias-border-l2,#0000001a);--t-line:var(--dsw-alias-border-l3,#0000001f);--t-hover:var(--dsw-alias-interactive-bg-hover,#26314810);--t-base:var(--dsw-alias-bg-base,#fff);--t-fill:var(--dsw-alias-bg-module-platform,#f2f3f5);--t-card:var(--dsw-alias-settings-card-fill,var(--t-base));--t-accent:var(--one-accent);--t-warn:var(--dsw-alias-state-error-primary,#d9480f);
  container-type:inline-size;box-sizing:border-box;display:flex;flex-direction:column;height:100%;overflow:auto;padding:0 clamp(24px,4vw,48px) 24px;color:var(--t-fg);font-family:var(--dsw-font-family,inherit);font-size:14px;line-height:22px}
.theone-catalog>*{flex:none;box-sizing:border-box;width:100%;max-width:960px;margin-left:auto;margin-right:auto}
.theone-catalog button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border:.5px solid var(--t-line);border-radius:var(--dsw-radius-md,10px);background:transparent;color:inherit;font:inherit;font-size:13px;line-height:20px;font-weight:400;cursor:pointer;white-space:nowrap;transition:background 120ms ease,color 120ms ease,border-color 120ms ease}
.theone-catalog button:hover:not(:disabled){background:var(--t-hover)}
.theone-catalog button:disabled{opacity:.4;cursor:not-allowed}
.theone-catalog :is(button,a,input,summary):focus-visible{outline:2px solid var(--t-accent);outline-offset:2px}
.theone-catalog .theone-primary{border-color:var(--one-line);background:var(--one-tint);color:var(--one-accent);font-weight:500}
.theone-catalog .theone-primary:hover:not(:disabled){border-color:color-mix(in srgb,var(--one-accent) 40%,var(--one-line));background:var(--one-tint)}
.theone-catalog .theone-quiet{border-color:transparent;color:var(--t-muted)}
.theone-catalog .theone-quiet:hover:not(:disabled){color:var(--t-fg)}
.theone-catalog .theone-icon-button{width:32px;padding:0;border-color:transparent;color:var(--t-caption)}
.theone-catalog .theone-icon-button:hover:not(:disabled),.theone-catalog .theone-icon-button[aria-expanded=true]{color:var(--t-muted);background:var(--t-hover)}
.theone-catalog .theone-icon-link{position:relative;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border-radius:var(--dsw-radius-md,10px);color:var(--t-caption);text-decoration:none}
.theone-catalog .theone-icon-link:hover{background:var(--t-hover);color:var(--t-muted)}
.theone-catalog .theone-icon-link[data-copied=true]{color:var(--t-accent)}
.theone-catalog-header{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px 24px;padding:28px 0 24px}
.theone-catalog h1{margin:0;font-size:20px;line-height:28px;font-weight:500}
.theone-catalog-lede{margin:4px 0 0;font-size:13px;line-height:20px;color:var(--t-muted)}
.theone-catalog-status{display:flex;align-items:center;gap:6px;margin:8px 0 0;font-size:12px;line-height:18px;color:var(--t-subtle)}
.theone-catalog-status:empty{display:none}
.theone-catalog-status::before{content:'';flex:none;width:6px;height:6px;border-radius:50%;corner-shape:round;background:var(--t-accent);animation:theone-pulse 1.6s ease-in-out infinite}
@keyframes theone-pulse{50%{opacity:.3}}
.theone-catalog-tools{display:flex;align-items:center;gap:8px;margin-left:auto}
.theone-more{position:relative}
.theone-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:20;box-sizing:border-box;min-width:184px;padding:4px;border:.5px solid var(--t-line);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2,#232326));backdrop-filter:blur(24px) saturate(1.4);box-shadow:var(--dsw-elevation-prominent,0 8px 30px #0003)}
.theone-catalog .theone-menu button{display:flex;justify-content:flex-start;width:100%;height:36px;padding:0 12px;border:0;border-radius:var(--dsw-radius-md,8px);font-size:14px;line-height:22px}
.theone-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:28px}
.theone-filters{display:inline-flex;gap:2px;padding:2px;border-radius:var(--dsw-radius-md,10px);background:var(--t-fill)}
.theone-catalog .theone-filter{height:28px;padding:0 10px;gap:6px;border:0;border-radius:var(--dsw-radius-sm,8px);color:var(--t-muted)}
.theone-catalog .theone-filter:hover:not(:disabled){background:transparent;color:var(--t-fg)}
.theone-catalog .theone-filter[aria-pressed=true],.theone-catalog .theone-filter[aria-pressed=true]:hover:not(:disabled){background:var(--t-card);color:var(--t-fg);box-shadow:0 1px 2px #0000001a,inset 0 0 0 .5px var(--t-rule)}
.theone-filter-count{color:var(--t-caption);font-variant-numeric:tabular-nums}
.theone-search{display:flex;align-items:center;gap:8px;box-sizing:border-box;width:240px;height:32px;margin-left:auto;padding:0 12px;border-radius:var(--dsw-radius-md,10px);background:var(--t-fill);color:var(--t-caption);cursor:text}
.theone-search:focus-within{box-shadow:inset 0 0 0 1px var(--t-line)}
.theone-catalog .theone-search input:not([type=checkbox]){flex:1;min-width:0;height:100%;min-height:0;padding:0;border:0;background:none;box-shadow:none;outline:none;color:var(--t-fg);font-size:13px}
.theone-catalog .theone-search input::placeholder{color:var(--t-caption)}
.theone-catalog .theone-search input:not([type=checkbox]):is(:focus,:focus-visible){border-color:transparent;box-shadow:none;outline:none}
.theone-catalog .theone-search input::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}
.theone-catalog .theone-search-clear{flex:none;width:20px;height:20px;margin-right:-6px;padding:0;border:0;border-radius:50%;corner-shape:round;color:var(--t-caption)}
.theone-catalog .theone-search-clear:hover:not(:disabled){color:var(--t-fg);background:var(--t-hover)}
[data-ds-dark-theme] .theone-catalog .theone-filter[aria-pressed=true],[data-ds-dark-theme] .theone-catalog .theone-filter[aria-pressed=true]:hover:not(:disabled){background:color-mix(in srgb,var(--t-fg) 14%,transparent);box-shadow:none}
.theone-consent{box-sizing:border-box;margin:0 auto 40px;padding:24px 28px;border:.5px solid var(--one-line);border-radius:var(--dsw-radius-xl,20px);background:linear-gradient(135deg,var(--one-tint),transparent 80%)}
.theone-consent h2{margin:0;font-size:16px;line-height:24px;font-weight:600}
.theone-consent-body{margin:6px 0 0;max-width:640px;font-size:14px;line-height:22px;color:var(--t-muted)}
.theone-consent-points{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px 20px;font-size:13px;line-height:20px;color:var(--t-subtle)}
.theone-consent-points li{display:flex;gap:6px;align-items:center}
.theone-consent-points .theone-icon{flex:none}
.theone-consent-actions{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:24px}
.theone-catalog .theone-consent-actions button{height:36px;padding:0 16px;font-size:14px}
.theone-catalog .theone-consent-actions .theone-primary{margin-right:8px}
.theone-catalog .theone-consent-actions button:not(.theone-primary){border-color:transparent;color:var(--t-muted)}
.theone-catalog .theone-consent-actions button:not(.theone-primary):hover:not(:disabled){color:var(--t-fg)}
.theone-consent-strip{box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:0 auto 28px;padding:6px 6px 6px 16px;border:.5px solid var(--t-rule);border-radius:var(--dsw-radius-lg,12px);font-size:13px;line-height:20px;color:var(--t-muted)}
.theone-consent-strip>span{display:flex;align-items:center;gap:8px}
.theone-consent-strip>span::before{content:'';width:6px;height:6px;border-radius:50%;corner-shape:round;background:var(--t-accent)}
.theone-catalog .theone-consent-strip button{margin-left:auto;color:var(--t-accent)}
.theone-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:56px 16px 64px;text-align:center}
.theone-empty-icon{display:grid;place-items:center;width:44px;height:44px;margin-bottom:8px;border-radius:14px;color:var(--t-accent);background:var(--one-soft)}
.theone-empty h2{margin:0;font-size:15px;line-height:22px;font-weight:500}
.theone-empty p{margin:0;max-width:420px;font-size:13px;line-height:20px;color:var(--t-subtle)}
.theone-catalog .theone-empty-back{margin-top:14px}
.theone-catalog-note{margin:0 0 24px;color:var(--t-subtle);font-size:13px;line-height:20px}
.theone-no-match{padding:40px 0;text-align:center}
.theone-catalog-warning{box-sizing:border-box;margin:0 auto 24px;padding:10px 16px;border:.5px solid color-mix(in srgb,var(--t-warn) 35%,transparent);border-radius:var(--dsw-radius-lg,12px);background:color-mix(in srgb,var(--t-warn) 6%,transparent);font-size:13px;line-height:20px}
.theone-catalog-entry{display:flex;align-items:center;gap:10px;font-size:14px}
.theone-catalog-groups{display:flex;flex-direction:column;gap:32px}
.theone-topic-group{display:flex;flex-direction:column;gap:12px}
.theone-group-head{display:flex;align-items:center;min-height:28px}
.theone-catalog .theone-group-toggle{height:28px;gap:8px;margin-left:-8px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm,8px);background:none;font-size:14px;line-height:22px}
.theone-catalog .theone-group-toggle:hover:not(:disabled){background:var(--t-hover)}
.theone-group-toggle .theone-icon{color:var(--t-caption);transform:rotate(90deg);transition:transform 150ms ease}
.theone-group-toggle[aria-expanded=true] .theone-icon{transform:rotate(180deg)}
.theone-topic-group h2{margin:0;font-size:14px;line-height:22px;font-weight:500}
.theone-group-count{color:var(--t-caption);font-variant-numeric:tabular-nums}
.theone-group-summary{margin:-8px 0 0 20px;font-size:12px;line-height:18px;color:var(--t-subtle)}
.theone-topic-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.theone-topic-card{position:relative;display:flex;flex-direction:column;min-width:0;overflow:hidden;border:.5px solid var(--t-rule);border-radius:var(--dsw-radius-xl,20px);background:var(--t-card);transition:border-color 120ms ease,background 120ms ease}
.theone-topic-card[data-open=true]{grid-column:1/-1;border-color:var(--t-line)}
.theone-topic-card:not(.theone-hidden):hover{border-color:var(--t-line);background-image:linear-gradient(var(--t-hover),var(--t-hover))}
.theone-topic-card:not(.theone-hidden):hover .theone-continue{background:var(--one-soft)}
.theone-catalog .theone-stretch::after{content:'';position:absolute;inset:0;border-radius:inherit}
.theone-catalog .theone-stretch:focus-visible{outline:none}
.theone-catalog .theone-stretch:focus-visible::after{outline:2px solid var(--t-accent);outline-offset:-2px}
.theone-topic-main{display:flex;flex-direction:column;gap:4px;padding:16px 16px 0}
.theone-topic-main:last-child{padding-bottom:16px}
.theone-topic-card.theone-hidden .theone-topic-main{opacity:.55}
.theone-topic-row{display:flex;align-items:center;gap:8px;min-width:0}
.theone-topic-card h3{flex:1;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:22px;font-weight:500}
.theone-topic-summary{margin:0;font-size:13px;line-height:20px;color:var(--t-subtle);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-wrap:pretty}
.theone-topic-card[data-open=true] .theone-topic-summary{display:block}
.theone-topic-state{margin:4px 0 0;font-size:13px;line-height:20px;color:var(--t-subtle)}
.theone-topic-state>span{margin-right:6px;color:var(--t-caption)}
.theone-topic-foot{display:flex;align-items:center;gap:8px;min-height:32px;margin-top:auto;padding:10px 10px 12px 16px}
.theone-topic-chip{min-width:0;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 8px;border-radius:var(--dsw-radius-xs,6px);background:var(--t-fill);color:var(--t-subtle);font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:12px;line-height:20px}
.theone-tag{flex:none;display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;corner-shape:round;background:var(--t-fill);font-size:11px;line-height:1;font-weight:500;color:var(--t-subtle)}
.theone-status-waiting{color:var(--one-accent);background:var(--one-tint);box-shadow:inset 0 0 0 .5px var(--one-line)}
.theone-topic-warning{margin:6px 0 0;font-size:12px;line-height:18px;color:var(--t-subtle)}
.theone-topic-merged{margin:4px 0 0;font-size:12px;line-height:18px;color:var(--t-subtle)}
.theone-catalog .theone-topic-merged .theone-quiet{height:22px;padding:0 6px;color:var(--t-accent)}
.theone-catalog .theone-continue{margin-left:auto;height:28px;padding:0 10px;gap:6px;border-color:transparent;color:var(--t-accent);font-weight:500}
.theone-catalog .theone-topic-more{position:relative;z-index:1;flex:none;width:28px;height:28px;margin:-3px -6px -3px 0;padding:0;border-color:transparent;color:var(--t-caption)}
.theone-catalog .theone-topic-more:hover:not(:disabled),.theone-catalog .theone-topic-more[aria-expanded=true]{color:var(--t-fg);background:var(--t-hover)}
.theone-topic-merged button{position:relative;z-index:1}
.theone-topic-edit{display:flex;flex-direction:column;gap:16px;margin:4px 16px 16px;padding-top:16px;border-top:.5px solid var(--t-rule)}
.theone-topic-quick{display:flex;flex-wrap:wrap;gap:8px}
.theone-topic-links{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:0;font-size:13px}
.theone-links-label,.theone-links-empty{color:var(--t-subtle)}
.theone-link-chip{display:inline-flex;align-items:center;gap:2px;height:24px;padding:0 2px 0 10px;border-radius:999px;corner-shape:round;background:var(--t-fill);font-size:12px}
.theone-catalog .theone-link-chip button{height:20px;border:0;padding:0 6px;font-size:14px;line-height:1;color:var(--t-muted);border-radius:999px;corner-shape:round}
.theone-link-private{display:inline-flex;align-items:center;gap:6px;color:var(--t-muted);cursor:pointer}
.theone-catalog input:not([type=checkbox]),.theone-catalog textarea,.theone-catalog select{box-sizing:border-box;min-width:0;min-height:32px;padding:5px 10px;border:.5px solid transparent;border-radius:var(--dsw-radius-md,10px);background:var(--t-fill);color:inherit;font:inherit;font-size:13px;line-height:20px}
.theone-catalog input:not([type=checkbox]):focus,.theone-catalog textarea:focus,.theone-catalog select:focus{outline:none;border-color:var(--one-line);box-shadow:0 0 0 3px var(--one-soft)}
.theone-manage{display:flex;flex-direction:column;gap:14px;font-size:13px}
.theone-create{box-sizing:border-box;flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px;margin:0 auto 28px;padding:12px;border:.5px solid var(--t-rule);border-radius:var(--dsw-radius-xl,20px);background:var(--t-card)}
.theone-create input{flex:1;min-width:200px}
.theone-manage-field{display:flex;flex-direction:column;gap:6px}
.theone-manage-field>span{font-size:12px;line-height:18px;color:var(--t-subtle)}
.theone-manage textarea{resize:vertical;width:100%}
.theone-manage-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.theone-manage-row input,.theone-manage-row .theone-dropdown{flex:1;min-width:160px}
.theone-catalog .theone-dropdown-button{justify-content:space-between;gap:10px;min-width:132px;max-width:280px;border-color:transparent;background:var(--t-fill)}
.theone-catalog .theone-dropdown-button:hover:not(:disabled){background:var(--t-hover)}
.theone-manage-row .theone-dropdown-button{width:100%;max-width:none}
.theone-manage-row .theone-dropdown-menu{left:0;right:auto}
.theone-catalog :is(.theone-routes,.theone-topic-links) .theone-dropdown-button{height:28px;padding:0 10px;font-size:12px}
.theone-catalog .theone-dropdown-option{font-size:13px;min-height:32px}
.theone-manage-hint{margin:0;font-size:12px;line-height:18px;color:var(--t-subtle)}
.theone-catalog .theone-danger{color:var(--t-warn);border-color:color-mix(in srgb,var(--t-warn) 35%,transparent)}
.theone-routes{box-sizing:border-box;margin:48px auto 0;padding-top:16px;border-top:.5px solid var(--t-rule)}
.theone-routes summary{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;width:fit-content;min-height:32px;margin-left:-8px;padding:0 8px;border-radius:var(--dsw-radius-sm,8px);cursor:pointer;font-size:14px;line-height:22px;font-weight:500;list-style:none}
.theone-routes summary:hover{background:var(--t-hover)}
.theone-routes summary::-webkit-details-marker{display:none}
.theone-routes summary::before{content:'';width:5px;height:5px;margin:0 3px 0 1px;border-right:1.5px solid var(--t-caption);border-bottom:1.5px solid var(--t-caption);transform:rotate(-45deg);transition:transform 150ms ease}
.theone-routes[open] summary::before{transform:rotate(45deg) translate(-2px,-1px)}
.theone-routes summary>span{color:var(--t-caption);font-weight:400}
.theone-route-stats{font-weight:400;color:var(--t-subtle);font-size:12px}
.theone-routes .theone-manage-hint{margin:4px 0 8px 12px;max-width:46em}
.theone-routes ol{list-style:none;margin:0 0 0 12px;padding:0}
.theone-routes li{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(0,1fr) auto;gap:4px 16px;align-items:center;min-height:48px;padding:8px 0;border-top:.5px solid var(--t-rule);font-size:13px;line-height:20px}
.theone-routes time{min-width:40px;color:var(--t-caption);font-variant-numeric:tabular-nums;white-space:nowrap}
.theone-routes q{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;quotes:none}
.theone-route-target{display:flex;flex-direction:column;min-width:0}
.theone-route-target strong{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.theone-route-target small{color:var(--t-subtle);font-size:12px;line-height:18px}
.theone-route-actions{display:flex;gap:8px;align-items:center;justify-content:flex-end}
.theone-route-fixed{color:var(--t-subtle);font-size:12px}
.theone-catalog .theone-routes button{height:28px;padding:0 8px;font-size:12px}
.theone-catalog-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px;margin-top:auto;padding-top:40px}
.theone-catalog [data-tip]::after{top:auto;bottom:calc(100% + 6px);left:50%;right:auto;transform:translate(-50%,2px)}
.theone-catalog :is([data-tip]:hover,[data-tip]:focus-visible,[data-copied=true])::after{transform:translate(-50%,0)}
@container (max-width:640px){.theone-catalog-tools{margin-left:0}.theone-search{width:100%;margin-left:0}.theone-topic-list{grid-template-columns:1fr}.theone-consent{padding:20px}.theone-routes li{grid-template-columns:auto minmax(0,1fr)}.theone-route-target,.theone-route-actions{grid-column:2}.theone-route-actions{justify-content:flex-start}}
@media(max-width:640px){.theone-catalog{padding:0 16px 40px}}
@media(prefers-reduced-motion:reduce){.theone-catalog-status::before{animation:none}.theone-catalog button,.theone-topic-card{transition:none}}
.theone-apps{margin:0 0 20px}
.theone-app-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
@container theone-settings (max-width:460px){.theone-app-row{grid-template-columns:1fr}}
.theone-settings .theone-app-card{height:auto;position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:16px;text-align:left;white-space:normal;cursor:pointer;color:inherit;font:inherit;border-radius:16px;border:1px solid var(--dsw-alias-border-l2);background:transparent;transition:background 140ms ease,border-color 140ms ease}
.theone-settings .theone-app-card:hover{background:var(--dsw-alias-interactive-bg-hover)}
.theone-settings .theone-app-card[data-open=true],.theone-settings .theone-app-card[data-open=true]:hover:not(:disabled){border-color:var(--one-line);background:var(--one-tint)}
.theone-settings .theone-app-card:focus-visible{outline:2px solid var(--one-accent);outline-offset:2px}
.theone-app-logo{display:grid;place-items:center;width:36px;height:36px;margin-bottom:10px;border-radius:10px;color:var(--app);background:color-mix(in srgb,var(--app) 12%,transparent)}
.theone-app-card strong{font-size:14px;line-height:20px;font-weight:500}
.theone-app-blurb{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.theone-app-online{position:absolute;top:16px;right:16px;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.theone-app-online::before{content:'';width:6px;height:6px;border-radius:50%;corner-shape:round;background:var(--app)}
.theone-app-panel{margin-top:12px;padding:22px;border-radius:16px;border:1px solid var(--dsw-alias-border-l2)}
.theone-app-panel>section{margin:0;padding:0;border:0;background:none;box-shadow:none}
.theone-app-panel h2{margin-top:0}
@media(prefers-reduced-motion:reduce){.theone-settings .theone-app-card{transition:none}}
.theone-picker{margin-top:16px}
.theone-picker-hint{margin:0 0 8px;font-size:13px;line-height:20px;color:var(--t-muted)}
.theone-picker-list{max-height:min(400px,55vh);overflow:auto;border:.5px solid var(--t-line);border-radius:var(--dsw-radius-lg,12px);background:var(--t-base)}
.theone-picker-group+.theone-picker-group{border-top:.5px solid var(--t-line)}
.theone-picker-group>header{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:8px;height:36px;padding:0 12px 0 16px;border-bottom:.5px solid var(--t-rule);background:var(--t-base);font-size:12px;line-height:18px}
.theone-picker-folder{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.theone-picker-count{color:var(--t-caption);font-variant-numeric:tabular-nums}
.theone-picker-whole{margin-left:auto;display:flex;align-items:center;gap:6px;color:var(--t-muted);white-space:nowrap;cursor:pointer}
.theone-picker-group ul{list-style:none;margin:0;padding:4px}
.theone-picker-group li label{display:flex;align-items:center;gap:10px;height:36px;padding:0 12px;border-radius:var(--dsw-radius-sm,8px);font-size:13px;cursor:pointer}
.theone-picker-group li label:hover{background:var(--t-hover)}
.theone-picker input,.theone-catalog input[type=checkbox]{flex:none;width:14px;height:14px;margin:0;accent-color:var(--one-accent);cursor:pointer}
.theone-picker input:disabled{cursor:not-allowed}
.theone-picker-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.theone-picker-off .theone-picker-title{color:var(--t-caption)}
.theone-picker time{color:var(--t-caption);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
@container (max-width:560px){.theone-picker time{display:none}}
`;
var composerCss = `
.theone-bg{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 10px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;white-space:nowrap;cursor:pointer;max-width:220px}
.theone-bg:hover,.theone-bg[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover)}
.theone-bg:focus-visible{outline:2px solid var(--dsw-focus-ring-color,#4a7fb5);outline-offset:1px}
.theone-bg:disabled{opacity:.6;cursor:default}
.theone-bg-caption,.theone-bg-chevron{color:var(--dsw-alias-label-secondary)}
.theone-bg-text{overflow:hidden;text-overflow:ellipsis;display:var(--dsh-composer-model-text-display,inline)}
.theone-bg-caption,.theone-bg-chevron{display:inline-flex}
.theone-bg[data-failed=true] .theone-bg-caption{color:#d9480f}
.theone-bg-menu{position:fixed;z-index:10000;width:280px;max-height:min(420px,70vh);display:flex;flex-direction:column;padding:6px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-specific-sidebar-fill);color:var(--dsw-alias-label-primary);box-shadow:0 10px 32px #0003;font:inherit;font-size:14px;box-sizing:border-box}
.theone-bg-heading{padding:8px 10px 6px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.theone-bg-search{margin:0 4px 6px;padding:7px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:13px;outline:none}
.theone-bg-search:focus{border-color:var(--dsw-focus-ring-color,#4a7fb5)}
.theone-bg-list{overflow:auto;min-height:0}
.theone-bg-group{padding:8px 10px 4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.theone-bg-item{display:flex;align-items:center;gap:8px;width:100%;padding:9px 10px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.theone-bg-item:hover,.theone-bg-item:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover)}
.theone-bg-item span:first-child{flex:0 1 auto;min-width:40px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.theone-bg-item small{flex:0 100 auto;color:var(--dsw-alias-label-secondary);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.theone-bg-check{margin-left:auto;flex:none;width:14px;text-align:center;color:var(--dsw-alias-label-primary)}
.theone-bg-empty{margin:8px 10px;font-size:13px;color:var(--dsw-alias-label-secondary)}
`;
var settingsCss = `
button:has(.theone-settings-nav)>svg:first-child{display:none}
.theone-settings-nav{display:inline-flex;align-items:center;gap:8px;vertical-align:top}
.theone-settings-nav .theone-symbol{display:block;flex:none;width:16px;height:16px}
.theone-dropdown{position:relative;display:inline-block;max-width:100%}
.theone-settings .theone-dropdown-button{display:inline-flex;align-items:center;justify-content:space-between;gap:12px;min-width:140px;max-width:260px}
.theone-dropdown-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.theone-dropdown-value[data-placeholder=true]{color:var(--dsw-alias-label-secondary)}
.theone-dropdown-button .theone-icon{flex:none;transform:rotate(180deg);color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));transition:transform 150ms ease}
.theone-dropdown-button[aria-expanded=true] .theone-icon{transform:none}
.theone-dropdown-menu{position:absolute;top:calc(100% + 4px);right:0;z-index:30;box-sizing:border-box;min-width:100%;max-width:min(360px,80vw);max-height:280px;overflow:auto;padding:4px;border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));backdrop-filter:blur(24px) saturate(1.4);box-shadow:var(--dsw-elevation-prominent,0 8px 30px #0003)}
.theone-dropdown[data-up=true] .theone-dropdown-menu{top:auto;bottom:calc(100% + 4px)}
.theone-dropdown-option{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:0 10px 0 12px;border-radius:var(--dsw-radius-md,8px);font-size:14px;line-height:22px;white-space:nowrap;cursor:pointer;color:var(--dsw-alias-label-primary)}
.theone-dropdown-option>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.theone-dropdown-option[data-active=true]{background:var(--dsw-alias-interactive-bg-hover)}
.theone-dropdown-option .theone-icon{flex:none;color:var(--dsw-alias-label-secondary)}
@media(prefers-reduced-motion:reduce){.theone-dropdown-button .theone-icon{transition:none}}
.theone-context-menu{position:fixed;z-index:10000;min-width:160px;padding:5px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-specific-sidebar-fill);color:var(--dsw-alias-label-primary);box-shadow:0 8px 30px #0002;font:inherit}
.theone-context-menu button{display:block;width:100%;padding:9px 14px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.theone-context-menu button:hover,.theone-context-menu button:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover)}
.theone-settings{container:theone-settings/inline-size;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px}
.theone-settings h2{margin:0;font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.theone-settings-help{margin:4px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.theone-settings-group{display:block;margin:0 0 24px}.theone-settings dl{margin:0}.theone-settings dt,.theone-settings dd{margin:0}
.theone-settings-row{display:flex;align-items:center;gap:8px;padding:16px 0;border-bottom:.5px solid var(--dsw-alias-border-l2)}.theone-settings-row:last-child{border-bottom:0}
.theone-settings-row>:first-child{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:48px}.theone-settings-row>:last-child{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:4px;overflow-wrap:anywhere;max-width:50%}
.theone-settings-row strong{font-size:14px;line-height:22px;font-weight:400}.theone-settings-row p{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}.theone-settings-row[data-inactive=true]{opacity:.6}
.theone-settings-unit{display:inline-flex;align-items:center;gap:10px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}.theone-settings input[type=number]{width:112px;text-align:center}
.theone-settings small{display:block;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:12px;line-height:18px}
.theone-settings button,.theone-settings select,.theone-settings input{box-sizing:border-box;height:36px;padding:0 14px;border:0;border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;white-space:nowrap}
.theone-settings button{cursor:pointer}.theone-settings button:hover:not(:disabled),.theone-settings select:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.theone-settings select{min-width:140px;max-width:260px;padding-right:10px;cursor:pointer}.theone-settings input{width:180px}.theone-settings input:focus{outline:none;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l3)}
.theone-settings :is(button,select,input):focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--one-accent));outline-offset:2px}
.theone-settings :is(button,select,input):disabled{opacity:.4;cursor:default}
.theone-settings .theone-switch{position:relative;flex:none;width:36px;height:20px;padding:2px;border-radius:999px;corner-shape:round;background:var(--dsw-alias-border-l3)}
.theone-settings .theone-switch:hover:not(:disabled){background:var(--dsw-alias-border-l3)}.theone-settings .theone-switch[aria-checked=true],.theone-settings .theone-switch[aria-checked=true]:hover:not(:disabled){background:var(--dsw-alias-brand-primary)}
.theone-switch-thumb{display:block;width:16px;height:16px;border-radius:50%;corner-shape:round;background:var(--dsw-alias-switch-thumb,#fff);transition:transform 120ms}.theone-switch[aria-checked=true] .theone-switch-thumb{background:var(--dsw-alias-label-primary-foreground,#fff);transform:translateX(16px)}
.theone-settings-footer{position:sticky;bottom:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 0 0;border-top:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2,var(--dsw-specific-sidebar-fill));box-shadow:0 24px 0 var(--dsw-alias-bg-layer-2,var(--dsw-specific-sidebar-fill));z-index:2}.theone-settings-footer p{flex:1;min-width:180px;margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.theone-settings .theone-settings-save:not(:disabled){color:var(--one-accent);background:var(--one-tint);box-shadow:inset 0 0 0 .5px var(--one-line)}
.theone-settings-update-actions{display:flex;gap:8px;flex-wrap:wrap;flex-direction:row!important}
.theone-weixin-login{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:6px 0 12px}.theone-weixin-qr{background:#fff;border-radius:12px;padding:6px;image-rendering:pixelated}.theone-weixin input{min-width:8em}.theone-weixin .theone-settings-update-actions+p{margin-top:12px}
.theone-app-panel p{margin:8px 0;font-size:13px;line-height:20px}.theone-app-panel h2{margin:0 0 4px}
.theone-settings-advanced>summary{display:flex;align-items:center;gap:8px;list-style:none;cursor:pointer}.theone-settings-advanced>summary::-webkit-details-marker{display:none}.theone-settings-advanced>summary::before{content:'';width:5px;height:5px;margin:0 2px;border-right:1.5px solid var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));border-bottom:1.5px solid var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));transform:rotate(-45deg);transition:transform 150ms ease}.theone-settings-advanced[open]>summary::before{transform:rotate(45deg) translate(-2px,-1px)}.theone-settings-advanced>summary:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:4px;border-radius:4px}
@container theone-settings (max-width:520px){.theone-settings-row{flex-wrap:wrap}.theone-settings-row>:first-child{flex-basis:100%;padding-right:0}.theone-settings-row>:last-child{align-items:flex-start;max-width:100%}}
@media(prefers-reduced-motion:reduce){.theone-switch-thumb{transition:none}}
`;
return module.exports;}});
