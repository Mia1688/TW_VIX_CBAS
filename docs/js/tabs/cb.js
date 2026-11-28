Thermo.tab("cb", {
  render(el, D) {
    const T = Thermo, C = D.cb, s = D.panic.status, L = D.temp.latest;
    const n = C.date.length, amt = C.amount[n - 1];
    el.innerHTML = `
      <header>
        <div class="eyebrow">市場指標 · 可轉債 · ${s.cb_date}</div>
        <h1>可轉債 <span class="num" style="color:${T.tempColor(L.cb)}">${T.deg(L.cb)}</span> <span class="sub" style="font-size:16px">${T.zone(L.cb)}</span></h1>
        <p style="margin-top:6px">可轉債多在 100 元附近發行，有賣回權或到期面額保護。全市場跌破面額的比例急升，代表連有保護的債券都被賣，是信用面的恐慌。溫度 = 100 − 該比例在歷史上的百分位。</p>
      </header>
      <section class="grid g4">
        ${T.tile("跌破面額比例", T.f1(s.cb_below100) + "%", `歷史 90 百分位 ${T.f1(s.cb_below100_p90)}%`)}
        ${T.tile("CB 中位價", T.f2(s.cb_median), "全體掛牌 CB")}
        ${T.tile("掛牌檔數", T.f0(s.cb_n), "目前掛牌中")}
        ${T.tile("當日成交金額", amt == null ? "—" : T.f1(amt) + " 億", "等價交易")}
      </section>
      <section class="grid g2">
        <div class="card"><div id="cBelow" class="chart sm"></div></div>
        <div class="card"><div id="cMed" class="chart sm"></div></div>
      </section>
      <section class="card">
        <div id="cIdx" class="chart"></div>
        <p class="sub">等權指數以每日參考價變動串接。低價 CB＝前一日價格 ≤ 105、接近債券底價的部位，是恐慌時下檔較有保護的買法。</p>
      </section>`;
    const p90 = s.cb_below100_p90;
    T.plot("cBelow", [T.line(C.date, C.pct_below100, "跌破面額比例", T.css("--cold"), { hovertemplate: "%{y:.1f}%<extra></extra>" })],
      T.layout("跌破面額（<100）比例", "%", { shapes: p90 == null ? [] : [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: p90, y1: p90, line: { color: T.css("--muted"), width: 1, dash: "dot" } }] }));
    T.plot("cMed", [T.line(C.date, C.median_px, "中位價", T.css("--ink2"))],
      T.layout("全體 CB 中位價格", "元", { shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 100, y1: 100, line: { color: T.css("--muted"), width: 1, dash: "dot" } }] }));
    T.plot("cIdx", [T.line(C.date, C.ew_idx, "全體 CB", T.css("--cold")), T.line(C.date, C.low_idx, "低價 CB ≤105", T.css("--hot"))],
      T.layout("CB 等權指數（2007 = 100，對數座標）", "", { showlegend: true, legend: { orientation: "h", x: 1, xanchor: "right", y: 1.12 }, yaxis: { type: "log" } }));
  },
});
