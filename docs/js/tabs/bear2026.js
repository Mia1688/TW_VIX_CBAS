/* 研究：2026 台股與科技泡沫、金融海嘯走勢對照（2026-11-20 的研究快照）。
   內文在 research/bear2026.html，資料在 research/bear2026-data.js；
   這裡負責載入、套用站內配色，並畫出原研究的 SVG 圖。 */
(() => {
  const CSS = `
.rpt{--card:var(--surface);--sub:var(--ink2);--up:var(--pos);--down:var(--neg);--itm:var(--cold);--otm:var(--amber);
  --band1:var(--cold-wash);--band2:var(--amber-wash);--band3:var(--hot-wash);display:flex;flex-direction:column;gap:16px}
.rpt section{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:18px 20px;min-width:0}
.rpt h2{font-size:18px;margin:0 0 8px}
.rpt p{margin:6px 0;max-width:72ch}
.rpt .lead{font-size:16.5px;font-weight:500;color:var(--ink)}
.rpt .meta{color:var(--muted);font-size:13px}
.rpt ul.pts{margin:8px 0 0;padding-left:20px}.rpt ul.pts li{margin:4px 0;max-width:72ch;color:var(--ink2)}
.rpt .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px}
.rpt .tile{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg)}
.rpt .tile .k{font-size:12.5px;color:var(--muted)}
.rpt .tile .v{font:700 24px/1.3 var(--f-display);font-variant-numeric:tabular-nums;margin:0}
.rpt .tile .s{font-size:12.5px;color:var(--ink2)}
.rpt .v.dn{color:var(--down)}
.rpt .chart{width:100%;height:auto;overflow-x:auto}
.rpt .chart svg{display:block;width:100%;min-width:620px;height:auto;font-family:var(--f-body)}
.rpt .legend{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:var(--ink2);margin:4px 0 2px}
.rpt .legend i{display:inline-block;width:18px;height:3px;vertical-align:middle;margin-right:5px;border-radius:2px}
.rpt .tbl{overflow-x:auto}
.rpt table{font-size:14px}
.rpt th,.rpt td{text-align:left;vertical-align:top;white-space:normal}
.rpt thead th{background:var(--bg);color:var(--ink);font-weight:700;white-space:nowrap;position:static}
.rpt td.num,.rpt th.num{text-align:right;white-space:nowrap}
.rpt tr.now td{background:var(--amber-wash)}
.rpt .chip{display:inline-block;font:12px/1.6 var(--f-body);border-radius:999px;padding:1px 9px;border:1px solid var(--line);
  white-space:nowrap;color:var(--ink);min-width:0;background:var(--bg)}
.rpt .chip.same{background:var(--cold-wash);border-color:var(--cold)}
.rpt .chip.notyet{background:var(--amber-wash);border-color:var(--amber)}
.rpt .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.rpt .two.three{grid-template-columns:repeat(3,minmax(0,1fr))}
@media (max-width:760px){.rpt .two,.rpt .two.three{grid-template-columns:1fr}}
.rpt .ev{list-style:none;margin:6px 0 0;padding:0}
.rpt .ev li{display:grid;grid-template-columns:92px 1fr;gap:8px;padding:6px 0;border-bottom:1px dashed var(--line);font-size:14px}
.rpt .ev .d{color:var(--muted);font-variant-numeric:tabular-nums}
.rpt .ev .ph,.rpt .ev .src{font-size:12px;color:var(--muted)}
.rpt details.exp{margin-top:10px;font-size:14px;color:var(--ink2)}
.rpt details.exp summary{cursor:pointer;color:var(--cold-ink)}
.rpt .check{display:grid;gap:10px;margin-top:8px}
.rpt .check .row{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:start;border:1px solid var(--line);
  border-radius:10px;padding:10px 12px;background:var(--bg)}
@media (max-width:560px){.rpt .check .row{grid-template-columns:1fr}}
.rpt .check .t{font-weight:700}
.rpt .src a{color:var(--cold-ink)}`;

  // ---- original drawing code (unchanged logic, scoped to this tab)
  const NS = "http://www.w3.org/2000/svg";
  function el(t, a, p) { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function txt(p, x, y, s, a) { const t = el("text", Object.assign({ x, y, "font-size": 12, fill: "var(--sub)" }, a || {}), p); t.textContent = s; return t; }
  const fmt = v => Math.round(v).toLocaleString("en-US");
  function lineChart(root, id, opt) {
    const W = opt.W || 900, H = opt.H || 380, m = { l: 58, r: 16, t: 16, b: 30 };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opt.label });
    const X = v => m.l + (v - opt.x0) / (opt.x1 - opt.x0) * (W - m.l - m.r);
    const Y = v => m.t + (opt.y1 - v) / (opt.y1 - opt.y0) * (H - m.t - m.b);
    (opt.bands || []).forEach(b => {
      el("rect", { x: X(b[0]), y: m.t, width: X(b[1]) - X(b[0]), height: H - m.t - m.b, fill: b[2] }, svg);
      txt(svg, (X(b[0]) + X(b[1])) / 2, H - m.b - 8, b[3], { "text-anchor": "middle", "font-weight": 700, fill: "var(--sub)" });
    });
    opt.yt.forEach(v => { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "var(--line)" }, svg); txt(svg, m.l - 6, Y(v) + 4, opt.yf(v), { "text-anchor": "end" }); });
    opt.xt.forEach(t => { txt(svg, X(t[0]), H - 10, t[1], { "text-anchor": "middle" }); });
    opt.series.forEach(s => {
      let d = "", pen = false;
      s.pts.forEach(p => { if (p[1] == null) { pen = false; return; } d += (pen ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); pen = true; });
      el("path", { d, fill: "none", stroke: s.c, "stroke-width": s.w || 1.6, "stroke-linejoin": "round" }, svg);
    });
    (opt.marks || []).forEach(mk => {
      el("circle", { cx: X(mk.x), cy: Y(mk.y), r: 3.5, fill: mk.c || "var(--ink)" }, svg);
      if (mk.t) txt(svg, X(mk.x) + (mk.dx || 0), Y(mk.y) + (mk.dy || -8), mk.t, { "text-anchor": mk.a || "middle", fill: "var(--ink)", "font-size": 12 });
    });
    (opt.dots || []).forEach(dt => {
      const c = el("circle", { cx: X(dt.x), cy: Y(dt.y), r: 5, fill: "var(--otm)", stroke: "var(--card)", "stroke-width": 1.5 }, svg);
      el("title", {}, c).textContent = dt.t;
    });
    root.querySelector("#" + id).appendChild(svg);
  }
  function pathChart(root, id, rows, bands, marks, dots, ymin, ymax, yt, xt) {
    const idx = {}; rows.forEach((r, i) => idx[r[0]] = i);
    const s = k => rows.map((r, i) => [i, r[k]]), xi = d => idx[d];
    lineChart(root, id, { label: "指數歷程", W: 900, H: 340, x0: 0, x1: rows.length - 1, y0: ymin, y1: ymax, yt, yf: v => fmt(v),
      xt: xt.map(d => [xi(d[0]), d[1]]),
      bands: bands.map(b => [xi(b[0]), xi(b[1]), b[2], b[3]]),
      series: [{ pts: s(3), c: "var(--itm)", w: 1.3 }, { pts: s(2), c: "var(--otm)", w: 1.3 }, { pts: s(1), c: "var(--ink)", w: 1.6 }],
      marks: marks.map(m => ({ x: xi(m[0]), y: rows[xi(m[0])][1], t: m[1], dy: m[2], a: m[3] || "middle", dx: m[4] || 0 })),
      dots: dots.filter(d => idx[d.dd || d.d] !== undefined).map(d => ({ x: xi(d.dd || d.d), y: rows[xi(d.dd || d.d)][1], t: d.d + " " + d.t.replace(/<[^>]+>/g, "") })) });
  }

  function draw(root) {
    const { D, EV00, EV08, EV26, BASE, SRC } = window.BEAR2026;
    const now = D.o26[D.o26.length - 1];
    lineChart(root, "ovChart", { label: "三段走勢對齊", x0: 0, x1: 410, y0: 30, y1: 110,
      yt: [30, 40, 50, 60, 70, 80, 90, 100, 110], yf: v => v,
      xt: [0, 50, 100, 150, 200, 250, 300, 350, 400].map(v => [v, String(v)]),
      bands: [[0, 66, "var(--band1)", "承"], [66, 201, "var(--band2)", "轉"], [201, 337, "var(--band3)", "合"]],
      series: [{ pts: D.o00, c: "var(--otm)", w: 1.8 }, { pts: D.o08, c: "var(--sub)", w: 1.8 }, { pts: D.o26, c: "var(--itm)", w: 2.4 }],
      marks: [
        { x: 31, y: 99.84, t: "2000-04-05 反彈 10,186", dy: -24, a: "middle", c: "var(--otm)" },
        { x: 400, y: 33.78, t: "2001-10-03 低 3,446", dy: -10, a: "end", dx: -4, c: "var(--otm)" },
        { x: 66, y: 100.7, t: "2007-10-29 新高 9,810", dy: -10, a: "end", dx: -4, c: "var(--sub)" },
        { x: 73, y: 104.36, t: "2026-10-06 新高 49,823", dy: -10, a: "start", dx: 4, c: "var(--itm)" },
        { x: 127, y: 76.03, t: "2008-01-23 低 7,408", dy: 20, a: "start", dx: -10, c: "var(--sub)" },
        { x: 201, y: 95.39, t: "2008-05-19 反彈高 9,295", dy: -10, c: "var(--sub)" },
        { x: 331, y: 41.97, t: "2008-11-20 低 4,090", dy: 4, dx: -10, a: "end", c: "var(--sub)" },
        { x: 233, y: 75.47, t: "2008-07-02 同樣深度 7,354", dy: -10, a: "start", dx: 6, c: "var(--sub)" },
        { x: now[0], y: now[1], t: "2026-11-20 現在 36,033", dy: 26, a: "end", dx: -8, c: "var(--itm)" },
      ] });
    pathChart(root, "p00Chart", D.p00,
      [["1999-02-05", "2000-02-17", "var(--bg)", "起"], ["2000-02-17", "2000-04-05", "var(--band1)", "承"], ["2000-04-05", "2000-06-07", "var(--band2)", "轉"], ["2000-06-07", "2001-10-03", "var(--band3)", "合"]],
      [["2000-02-17", "高 10,202", -8, "end"], ["2000-04-05", "高 10,186", -8, "start"], ["1999-02-05", "低 5,475", 16], ["2001-10-03", "低 3,446", 16]],
      EV00, 2500, 11500, [4000, 6000, 8000, 10000], [["1999-01-05", "1999-01"], ["1999-07-02", "1999-07"], ["2000-01-04", "2000-01"], ["2000-07-03", "2000-07"], ["2001-01-02", "2001-01"], ["2001-07-02", "2001-07"]]);
    pathChart(root, "p08Chart", D.p08,
      [["2006-07-17", "2007-07-24", "var(--bg)", "起"], ["2007-07-24", "2007-10-29", "var(--band1)", "承"], ["2007-10-29", "2008-05-19", "var(--band2)", "轉"], ["2008-05-19", "2008-11-20", "var(--band3)", "合"]],
      [["2007-07-24", "高 9,744", -8, "end"], ["2007-10-29", "高 9,810", -8, "start"], ["2008-05-19", "高 9,295", -8], ["2008-11-20", "低 4,090", 16], ["2008-01-23", "低 7,408", 16]],
      EV08, 3500, 10500, [4000, 6000, 8000, 10000], [["2006-07-03", "2006-07"], ["2007-01-02", "2007-01"], ["2007-07-02", "2007-07"], ["2008-01-02", "2008-01"], ["2008-07-01", "2008-07"]]);
    pathChart(root, "p26Chart", D.p26,
      [["2025-04-09", "2026-06-22", "var(--bg)", "起"], ["2026-06-22", "2026-10-06", "var(--band1)", "承"], ["2026-10-06", "2026-11-20", "var(--band2)", "轉"]],
      [["2026-06-22", "高 47,742", -8, "end"], ["2026-10-06", "高 49,823", -8, "end"], ["2025-04-09", "低 17,392", 16], ["2026-11-20", "低 36,033", 16, "end", -4]],
      EV26, 15000, 52000, [20000, 30000, 40000, 50000], [["2025-01-02", "2025-01"], ["2025-07-01", "2025-07"], ["2026-01-02", "2026-01"], ["2026-07-01", "2026-07"]]);
    const evList = (id, arr) => { root.querySelector("#" + id).innerHTML = arr.map(e =>
      `<li><div class="d">${e.d}<div class="ph">${e.p}</div></div><div>${e.t}<div class="src">${e.s}</div></div></li>`).join(""); };
    evList("ev00", EV00); evList("ev08", EV08); evList("ev26", EV26);
    root.querySelector("#baseBody").innerHTML = BASE.map(r => `<tr${r.now ? ' class="now"' : ""}><td>${r.h}</td><td class="num">${r.low}</td><td>${r.more}</td><td>${r.back}</td><td class="num">${r.d250}</td><td>${r.after}</td></tr>`).join("");
    root.querySelector("#srcList").innerHTML = SRC.map(s => `<li><a href="${s.u}" target="_blank" rel="noopener">${s.t}</a>，${s.d}</li>`).join("");
  }

  let body = null;
  const loadData = () => window.BEAR2026 ? Promise.resolve() : new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = Thermo.v("research/bear2026-data.js"); s.onload = ok; s.onerror = bad; document.head.appendChild(s);
  });

  Thermo.tab("bear2026", {
    render(el) {
      if (!document.getElementById("rpt-css")) {
        const st = document.createElement("style"); st.id = "rpt-css"; st.textContent = CSS; document.head.appendChild(st);
      }
      el.innerHTML = `
        <header>
          <div class="eyebrow">研究 · 2026 空頭對照 · 資料到 2026-11-20</div>
          <h1>2026 台股與科技泡沫、金融海嘯走勢對照</h1>
          <p class="sub" style="margin-top:6px">加權指數 2003 年起用官方日線逐日自算，2000 年科技泡沫用 Yahoo Finance 加權日線（^TWII）自算。這是一份研究快照，不會每日更新；每日數字看 <a href="#overview">總覽</a>。</p>
        </header>
        <div class="rpt"><p class="sub">載入研究內容…</p></div>`;
      const root = el.querySelector(".rpt");
      Promise.all([body || fetch(Thermo.v("research/bear2026.html")).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }), loadData()])
        .then(([html]) => { body = html; root.innerHTML = html; draw(root); })
        .catch(() => { root.innerHTML = `<p>研究內容載入失敗，請重新整理。</p>`; });
    },
  });
})();
