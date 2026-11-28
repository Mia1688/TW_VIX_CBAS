Thermo.tab("taiex", {
  render(el, D) {
    const T = Thermo, P = D.panic, s = P.status, tx = P.taiex, L = D.temp.latest;
    const defs = Object.entries(P.defs).filter(([k]) => !k.startsWith("CB_"));
    el.innerHTML = `
      <header>
        <div class="eyebrow">市場指標 · 加權指數 · ${s.date}</div>
        <h1>加權指數 <span class="num" style="color:${T.tempColor(L.index)}">${T.deg(L.index)}</span> <span class="sub" style="font-size:16px">${T.zone(L.index)}</span></h1>
        <p style="margin-top:6px">溫度 = 100 − 綜合恐慌分數。恐慌分數把距一年高點跌幅、20 日波動率、年線乖離、20 日報酬四個指標，換成在過去所有交易日中的百分位後取平均。</p>
      </header>
      <section class="grid g4">
        ${T.tile("收盤", T.f0(s.close), `5 日 <span class="${T.cls(s.ret5)}">${T.pct(s.ret5)}</span>`)}
        ${T.tile("距一年高點", T.pct(s.dd252), "≤ −20% 為技術性熊市")}
        ${T.tile("年線乖離", T.pct(s.bias200), "≤ −15% 觸發訊號")}
        ${T.tile("20 日年化波動率", T.f1(s.vol20) + "%", `歷史 95 百分位 ${T.f1(s.vol95)}%`)}
      </section>
      <section class="card">
        <div class="row" style="justify-content:space-between">
          <h2>指數與恐慌事件</h2>
          <label class="row" style="gap:6px"><span class="sub">標記</span><select id="sig">${defs.map(([k, l]) => `<option value="${k}" ${k === "SCORE90" ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        </div>
        <div id="cPx" class="chart"></div>
      </section>
      <section class="card"><div id="cScore" class="chart sm"></div></section>
      <section class="card">
        <h2 id="evTitle"></h2>
        <p class="sub">訊號日收盤確認，隔日收盤進場；同一波恐慌只算第一天。</p>
        <div class="tablewrap scroll" style="margin-top:8px"><table id="evTbl"></table></div>
      </section>`;

    const draw = () => {
      const k = el.querySelector("#sig").value;
      const ev = (P.studies.find(x => x.name === k && x.asset === "TAIEX") || { events: [] }).events;
      T.plot("cPx", [
        T.line(tx.date, tx.close, "加權指數", T.css("--cold"), { hovertemplate: "%{x}<br>%{y:,.0f}<extra></extra>" }),
        { x: ev.map(e => e.date), y: ev.map(e => e.px), type: "scatter", mode: "markers", name: "訊號",
          marker: { size: 10, color: T.css("--hot"), line: { color: T.css("--surface"), width: 2 } },
          customdata: ev.map(e => [e.r120 ?? "—", e.r250 ?? "—"]),
          hovertemplate: "訊號 %{x}<br>%{y:,.0f}<br>6 個月後 %{customdata[0]}%<br>1 年後 %{customdata[1]}%<extra></extra>" },
      ], T.layout("對數座標，紅點＝訊號首日", "", { hovermode: "closest",
        yaxis: { type: "log", tickvals: [2000, 3000, 5000, 7000, 10000, 15000, 20000, 30000, 50000], tickformat: ",d" } }));
      el.querySelector("#evTitle").textContent = `事件明細：${P.defs[k]}（${ev.length} 次）`;
      el.querySelector("#evTbl").innerHTML = `<tr><th class="l">訊號日</th><th>指數</th><th>1 個月</th><th>3 個月</th><th>6 個月</th><th>1 年</th><th>6 個月內最深</th></tr>` +
        ev.slice().reverse().map(e => `<tr><td class="l">${e.date}</td><td>${T.f0(e.px)}</td>${[e.r20, e.r60, e.r120, e.r250].map(v => `<td class="${T.cls(v)}">${T.pct(v)}</td>`).join("")}<td class="neg">${T.pct(e.mae120)}</td></tr>`).join("");
    };
    el.querySelector("#sig").onchange = draw;
    draw();
    T.plot("cScore", [T.line(tx.date, tx.score, "恐慌分數", T.css("--hot"))],
      T.layout("綜合恐慌分數（≥90 恐慌，≥97 極度恐慌）", "", {
        shapes: [90, 97].map(y => ({ type: "line", xref: "paper", x0: 0, x1: 1, y0: y, y1: y, line: { color: T.css("--muted"), width: 1, dash: "dot" } })),
        yaxis: { range: [0, 100] } }));
  },
});
