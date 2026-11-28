/* 台股溫度計 core: data, router, sidebar, shared helpers.
   Tabs are declared in js/tabs.js; each tab lives in js/tabs/<id>.js and
   registers itself with Thermo.tab(id, {render(el, data)}). */
window.Thermo = (() => {
  const T = { mods: {}, groups: [], items: {}, data: null };
  const $ = (s, el = document) => el.querySelector(s);
  T.$ = $;
  T.v = u => u + (u.includes("?") ? "&" : "?") + "v=" + (window.__V || "");
  T.css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  // ---------- number formatting
  T.f0 = v => v == null ? "—" : Math.round(v).toLocaleString();
  T.f1 = v => v == null ? "—" : (+v).toFixed(1);
  T.f2 = v => v == null ? "—" : (+v).toFixed(2);
  T.pct = v => v == null ? "—" : (v > 0 ? "+" : "") + (+v).toFixed(1) + "%";
  T.cls = v => v == null ? "" : v > 0 ? "pos" : v < 0 ? "neg" : "";
  T.esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- temperature scale: 0 冰點 … 100 過熱
  T.zone = t => t == null ? "—" : t < 10 ? "冰點" : t < 30 ? "偏冷" : t < 70 ? "中性" : t < 90 ? "偏熱" : "過熱";
  const hex = h => { h = h.replace("#", ""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  T.tempColor = t => {
    if (t == null) return T.css("--mid");
    const c = hex(T.css("--cold")), m = hex(T.css("--mid")), h = hex(T.css("--hot"));
    const x = Math.max(0, Math.min(100, t));
    // flat ends so 0-8 reads fully cold and 92-100 fully hot, like the scale bar
    const u = x <= 8 ? 0 : x >= 92 ? 1 : (x - 8) / 84;
    const [a, b, k] = u < 0.5 ? [c, m, u * 2] : [m, h, (u - 0.5) * 2];
    return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",") + ")";
  };
  T.deg = t => t == null ? "—" : Math.round(t) + "°";

  // ---------- data
  async function load() {
    if (window.__DATA__) return window.__DATA__;
    const g = u => fetch(u + "?v=" + new Date().toISOString().slice(0, 13)).then(r => r.ok ? r.json() : null).catch(() => null);
    const [panic, cb, today, temp] = await Promise.all(
      ["panic", "cb", "cb_today", "temp"].map(n => g("data/" + n + ".json")));
    return { panic, cb, today, temp };
  }

  // ---------- charts (Plotly), themed from tokens
  T.cfg = { displayModeBar: false, responsive: true };
  T.layout = (title, yTitle, extra = {}) => {
    const axis = { gridcolor: T.css("--line"), linecolor: T.css("--axis"), zeroline: false, tickfont: { family: "Space Grotesk, sans-serif" } };
    const base = {
      title: { text: title, font: { size: 14, color: T.css("--ink"), family: "Noto Sans TC, sans-serif" }, x: 0, xanchor: "left" },
      paper_bgcolor: T.css("--surface"), plot_bgcolor: T.css("--surface"),
      font: { family: "Noto Sans TC, system-ui, sans-serif", color: T.css("--ink2"), size: 12 },
      margin: { l: 52, r: 14, t: 36, b: 34 }, hovermode: "x unified",
      hoverlabel: { bgcolor: T.css("--surface"), bordercolor: T.css("--axis"), font: { color: T.css("--ink") } },
      xaxis: { ...axis }, yaxis: { ...axis, title: { text: yTitle, font: { size: 12 } } }, showlegend: false,
    };
    for (const k of ["xaxis", "yaxis"]) if (extra[k]) { extra[k] = { ...base[k], ...extra[k] }; }
    return Object.assign(base, extra);
  };
  T.line = (x, y, name, color, extra = {}) => Object.assign(
    { x, y, name, type: "scatter", mode: "lines", line: { color, width: 2 }, hovertemplate: "%{y:.2f}<extra>" + name + "</extra>" }, extra);
  T.plot = (id, traces, layout) => Plotly.react(id, traces, layout, T.cfg);
  T.bands = () => [
    { type: "rect", xref: "paper", x0: 0, x1: 1, y0: 0, y1: 10, fillcolor: T.css("--cold-wash"), line: { width: 0 }, layer: "below" },
    { type: "rect", xref: "paper", x0: 0, x1: 1, y0: 90, y1: 100, fillcolor: T.css("--hot-wash"), line: { width: 0 }, layer: "below" },
  ];
  // tiny inline SVG sparkline
  T.spark = (vals, color, lo = 0, hi = 100) => {
    const v = vals.filter(x => x != null); if (v.length < 2) return "";
    const w = 200, h = 46, n = v.length;
    const p = v.map((y, i) => `${(i / (n - 1) * w).toFixed(1)},${(h - 3 - (y - lo) / (hi - lo) * (h - 6)).toFixed(1)}`).join(" ");
    const [lx, ly] = p.split(" ").pop().split(",");
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" x2="${w}" y1="${h - 3 - 0.1 * (h - 6)}" y2="${h - 3 - 0.1 * (h - 6)}" stroke="${T.css("--line")}" stroke-dasharray="3 3"/>
      <polyline points="${p}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/>
      <circle cx="${lx}" cy="${ly}" r="3.5" fill="${color}"/></svg>`;
  };
  T.tile = (k, v, d = "") => `<div class="card tile"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;

  // ---------- tabs & router
  T.registerTabs = groups => { T.groups = groups; groups.forEach(g => g.items.forEach(it => T.items[it.id] = it)); };
  T.tab = (id, mod) => { T.mods[id] = mod; };
  const loaded = {};
  const loadScript = src => loaded[src] || (loaded[src] = new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = T.v(src); s.onload = ok; s.onerror = bad; document.head.appendChild(s);
  }));

  function renderNav() {
    const L = T.data.temp ? T.data.temp.latest : {};
    $("#nav").innerHTML = T.groups.map(g => `<div class="group">${g.group ? `<h4>${g.group}</h4>` : ""}${g.items.map(it => {
      const t = it.temp ? L[it.temp] : null;
      const chip = it.soon ? `<span class="chip">規劃</span>`
        : it.temp ? `<span class="chip" style="background:${T.tempColor(t)}" title="${T.zone(t)}">${T.deg(t)}</span>` : "";
      return it.soon
        ? `<span class="tab soon" title="規劃中，尚未上線"><span class="lbl">${it.label}</span>${chip}</span>`
        : `<a class="tab" href="#${it.id}" data-id="${it.id}"><span class="lbl">${it.label}</span>${chip}</a>`;
    }).join("")}</div>`).join("");
    const t = L.all;
    if (t != null) {
      const top = 4 + 24 * (1 - t / 100);
      const m = $("#brandMercury"); m.setAttribute("y", top); m.setAttribute("height", 30 - top);
      m.setAttribute("fill", T.tempColor(t)); $("#brandBulb").setAttribute("fill", T.tempColor(t));
    }
    $("#updated").textContent = T.data.temp ? `資料至 ${T.data.temp.date_latest}` : "";
  }

  async function route() {
    let id = location.hash.slice(1);
    if (!T.items[id] || T.items[id].soon) id = "overview";
    const it = T.items[id];
    document.querySelectorAll(".tab[data-id]").forEach(a => { if (a.dataset.id === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    document.title = (id === "overview" ? "" : it.label + "｜") + "台股溫度計";
    const view = $("#view");
    try { await loadScript(it.src); } catch (e) { view.innerHTML = `<div class="view-inner"><p>頁籤載入失敗：${T.esc(it.src)}</p></div>`; return; }
    view.innerHTML = `<div class="view-inner"></div>`;
    try { T.mods[id].render(view.firstChild, T.data); }
    catch (e) { console.error(e); view.firstChild.innerHTML = `<p>這個頁籤的資料暫時無法顯示。</p>`; }
    if (T._lastId !== id) { window.scrollTo(0, 0); T._lastId = id; }
  }
  T.rerender = route;

  load().then(D => {
    T.data = D;
    if (!D.panic) { $("#view").innerHTML = `<div class="view-inner"><p>資料載入失敗，請稍後重新整理。</p></div>`; return; }
    renderNav(); route();
    addEventListener("hashchange", route);
  });
  const onReady = f => document.readyState === "loading" ? addEventListener("DOMContentLoaded", f) : f();
  onReady(() => {
    $("#themeBtn").onclick = () => {
      const dark = matchMedia("(prefers-color-scheme: dark)").matches;
      const cur = document.documentElement.dataset.theme || (dark ? "dark" : "light");
      document.documentElement.dataset.theme = cur === "dark" ? "light" : "dark";
      if (T.data) { renderNav(); route(); }
    };
  });
  return T;
})();
