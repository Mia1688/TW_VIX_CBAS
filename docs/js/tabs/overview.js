Thermo.tab("overview", {
  render(el, D) {
    const T = Thermo, t = D.temp, L = t.latest, s = D.panic.status;
    const gauges = [
      { id: "taiex", key: "index", name: "加權指數", line: `距一年高點 ${T.pct(s.dd252)}｜20 日波動 ${T.f1(s.vol20)}%`, how: "100 − 綜合恐慌分數" },
      { id: "cb", key: "cb", name: "可轉債", line: `跌破面額 ${T.f1(s.cb_below100)}%｜中位價 ${T.f2(s.cb_median)}`, how: "跌破面額比例的歷史百分位（反向）" },
      { id: "cbas", key: "cbas", name: "CBAS", line: `權利金中位數 ${T.f2(s.cbas_med)} 元｜溢價率 ${T.f1(s.conv_prem_med)}%`, how: "權利金中位數的歷史百分位" },
    ];
    const n = t.date.length, last250 = k => t[k].slice(Math.max(0, n - 250));
    const on = Object.entries(D.panic.defs).filter(([k]) => s.signals[k]);

    el.innerHTML = `
      <header>
        <div class="eyebrow">總覽 · ${t.date_latest}</div>
        <h1>台股現在幾度？</h1>
      </header>
      <section class="card hero" aria-label="綜合溫度">
        <div>
          <div class="deg" style="color:${T.tempColor(L.all)}">${Math.round(L.all)}<sup>°</sup></div>
          <div class="zone">${T.zone(L.all)}</div>
        </div>
        <div>
          <div class="scale">
            <div class="mark" style="left:${L.all}%"><span>${T.f1(L.all)}°</span><i></i></div>
            <div class="bar"></div>
            <div class="ticks"><div>冰點</div><div>偏冷</div><div>中性</div><div>偏熱</div><div>過熱</div></div>
          </div>
          <p class="sub" style="margin-top:10px">0° 代表比歷史上任何一天都冷（恐慌），100° 代表比任何一天都熱（過熱）。綜合溫度是下面三個分項的平均；2007 年以前只有加權指數一項。</p>
        </div>
      </section>

      <section class="grid g3">
        ${gauges.map(g => `<a class="card gauge-card" href="#${g.id}">
          <div class="row" style="justify-content:space-between"><b>${g.name}</b><span class="go">查看 →</span></div>
          <div class="row" style="gap:10px;align-items:baseline"><span class="t" style="color:${T.tempColor(L[g.key])}">${T.deg(L[g.key])}</span><span class="sub">${T.zone(L[g.key])}</span></div>
          <div class="minibar"><b style="left:${L[g.key] ?? 0}%;background:${T.tempColor(L[g.key])}"></b></div>
          <div class="sub">${g.line}</div>
          ${T.spark(last250(g.key), T.tempColor(L[g.key]))}
          <div class="sub">近一年走勢（虛線為 10° 冰點線）。溫度 = ${g.how}</div>
        </a>`).join("")}
      </section>

      <section class="card">
        <div class="row" style="justify-content:space-between">
          <h2>溫度走勢</h2>
          <div class="seg" role="group" aria-label="期間">${["1Y", "3Y", "10Y", "全部"].map((r, i) => `<button type="button" data-r="${r}" aria-pressed="${i === 1}">${r === "全部" ? "全部" : r.replace("Y", " 年")}</button>`).join("")}</div>
        </div>
        <div id="tChart" class="chart"></div>
        <p class="sub">藍色區＝冰點（&lt;10°），紅色區＝過熱（&gt;90°）。</p>
      </section>

      <section class="grid g2">
        <div class="card">
          <h2>觸發中的恐慌訊號</h2>
          <div class="row" style="margin-top:10px">${on.length ? on.map(([k, l]) => `<span class="badge on">${l}</span>`).join("") : `<span class="sub">目前沒有恐慌訊號</span>`}</div>
          <p class="sub" style="margin-top:12px">每個訊號在歷史上的勝率與超額報酬，見 <a href="#backtest">恐慌進場回測</a>。</p>
        </div>
        <div class="card">
          <h2>過去跌到冰點之後</h2>
          <p class="sub">綜合溫度首次跌破 10°（同一波只算第一天），隔日收盤買進加權指數。</p>
          <div class="tablewrap" id="iceTbl" style="margin-top:8px"></div>
        </div>
      </section>`;

    // temperature history
    const draw = r => {
      const years = { "1Y": 1, "3Y": 3, "10Y": 10 }[r];
      const end = t.date[n - 1];
      const start = years ? (+end.slice(0, 4) - years) + end.slice(4) : t.date[0];
      T.plot("tChart", [
        T.line(t.date, t.index, "加權指數", T.css("--muted"), { line: { color: T.css("--muted"), width: 1.2 }, hovertemplate: "%{y:.0f}°<extra>加權指數</extra>" }),
        T.line(t.date, t.all, "綜合溫度", T.css("--ink"), { hovertemplate: "%{y:.0f}°<extra>綜合溫度</extra>" }),
      ], T.layout("", "溫度 °", {
        shapes: T.bands(), showlegend: true, legend: { orientation: "h", x: 1, xanchor: "right", y: 1.1 },
        margin: { l: 44, r: 10, t: 24, b: 30 },
        xaxis: { range: [start, end] }, yaxis: { range: [0, 100], dtick: 10, title: { text: "" } },
      }));
    };
    el.querySelectorAll(".seg button").forEach(b => b.onclick = () => {
      el.querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-pressed", x === b)); draw(b.dataset.r);
    });
    draw("3Y");

    // what happened after past 冰點 readings
    const px = D.panic.taiex, at = Object.fromEntries(px.date.map((d, i) => [d, i]));
    const ev = []; let lastHit = -1e9;
    t.date.forEach((d, i) => {
      if (t.all[i] != null && t.all[i] < 10) { if (i - lastHit > 60) ev.push(i); lastHit = i; }
    });
    const fwd = (j, h) => j + 1 + h < px.close.length ? (px.close[j + 1 + h] / px.close[j + 1] - 1) * 100 : null;
    const worst = j => { if (j + 121 >= px.close.length) return null; let m = Infinity; for (let k = j + 1; k <= j + 121; k++) m = Math.min(m, px.close[k]); return (m / px.close[j + 1] - 1) * 100; };
    const rows = ev.map(i => { const j = at[t.date[i]]; return { d: t.date[i], t: t.all[i], r6: fwd(j, 120), r12: fwd(j, 250), w: worst(j) }; });
    const avg = k => { const v = rows.map(r => r[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const base = h => { let s = 0, c = 0; for (let j = at[t.date[0]]; j + 1 + h < px.close.length; j++) { s += px.close[j + 1 + h] / px.close[j + 1] - 1; c++; } return s / c * 100; };
    el.querySelector("#iceTbl").innerHTML = `<table>
      <tr><th class="l">日期</th><th>溫度</th><th>6 個月</th><th>1 年</th><th>6 個月內最深</th></tr>
      ${rows.slice().reverse().map(r => `<tr><td class="l">${r.d}</td><td class="num">${T.f1(r.t)}°</td><td class="${T.cls(r.r6)}">${T.pct(r.r6)}</td><td class="${T.cls(r.r12)}">${T.pct(r.r12)}</td><td class="neg">${T.pct(r.w)}</td></tr>`).join("")}
      <tr><td class="l"><b>平均</b></td><td></td><td class="${T.cls(avg("r6"))}"><b>${T.pct(avg("r6"))}</b></td><td class="${T.cls(avg("r12"))}"><b>${T.pct(avg("r12"))}</b></td><td class="neg">${T.pct(avg("w"))}</td></tr>
      <tr><td class="l sub">任意一天進場</td><td></td><td class="sub">${T.pct(base(120))}</td><td class="sub">${T.pct(base(250))}</td><td></td></tr>
    </table>`;
  },
});
