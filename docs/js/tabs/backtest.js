Thermo.tab("backtest", {
  render(el, D) {
    const T = Thermo, P = D.panic, s = P.status;
    const HZ = { 20: "1 個月", 60: "3 個月", 120: "6 個月", 250: "1 年" };
    const ASSETS = [["TAIEX", "加權指數（1990 起）"], ["TAIEX_2007", "加權指數（2007 起，與 CB 同期）"], ["CB_EW", "全體 CB 等權指數"], ["CB_LOW", "低價 CB（≤105）等權指數"]];
    const nEv = k => (P.studies.find(x => x.name === k && x.asset === (k.startsWith("CB_") ? "TAIEX_2007" : "TAIEX")) || { events: [] }).events.length;
    el.innerHTML = `
      <header>
        <div class="eyebrow">研究 · 恐慌進場回測</div>
        <h1>恐慌時進場，有沒有超額報酬？</h1>
        <p style="margin-top:6px">每條規則只用當天收盤以前的資料（百分位門檻用擴張視窗），訊號出現後隔天收盤進場。同一波恐慌只算第一天，至少 ${P.cooldown} 個交易日沒有訊號才算新的一次。加權指數為價格指數，不含股息。</p>
      </header>
      <section class="card">
        <h2>恐慌的定義</h2>
        <div class="tablewrap" style="margin-top:8px"><table>
          <tr><th class="l">代號</th><th class="l">規則</th><th>歷史事件數</th><th class="l">現在</th></tr>
          ${Object.entries(P.defs).map(([k, l]) => `<tr><td class="l num">${k}</td><td class="l wrap">${l}</td><td>${nEv(k)}</td><td class="l">${s.signals[k] ? '<span class="badge on">觸發中</span>' : ""}</td></tr>`).join("")}
        </table></div>
      </section>
      <section class="card">
        <div class="row" style="justify-content:space-between">
          <h2>回測結果</h2>
          <div class="row">
            <select id="asset" aria-label="標的">${ASSETS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
            <div class="seg" role="group" aria-label="持有期">${P.horizons.map(h => `<button type="button" data-h="${h}" aria-pressed="${h === 120}">${HZ[h]}</button>`).join("")}</div>
          </div>
        </div>
        <p class="sub">超額＝訊號後平均報酬 − 同期間任意一天進場的平均報酬。p 值＝隨機抽同樣多天、平均至少一樣好的機率（自助抽樣 4,000 次），&lt; 0.05 以粗體標示。</p>
        <div class="tablewrap" style="margin-top:8px"><table id="st"></table></div>
      </section>
      <p class="note" id="take"></p>`;
    let h = 120;
    const draw = () => {
      const a = el.querySelector("#asset").value;
      const rows = P.studies.filter(x => x.asset === a && x.horizons[h]).sort((x, y) => y.horizons[h].excess - x.horizons[h].excess);
      el.querySelector("#st").innerHTML = `<tr><th class="l">訊號</th><th>事件數</th><th>訊號後平均</th><th>中位數</th><th>任意日平均</th><th>超額報酬</th><th>勝率</th><th>任意日勝率</th><th>p 值</th></tr>` +
        rows.map(x => { const r = x.horizons[h];
          return `<tr><td class="l wrap">${x.label}</td><td>${r.n}</td><td class="${T.cls(r.mean)}">${T.pct(r.mean)}</td><td class="${T.cls(r.median)}">${T.pct(r.median)}</td><td>${T.pct(r.base)}</td><td class="${T.cls(r.excess)}"><b>${T.pct(r.excess)}</b></td><td>${T.f1(r.win)}%</td><td>${T.f1(r.base_win)}%</td><td>${r.p < 0.05 ? "<b>" + T.f2(r.p) + "</b>" : T.f2(r.p)}</td></tr>`; }).join("");
      const b = rows[0], r = b && b.horizons[h];
      el.querySelector("#take").innerHTML = b ? `<b>這個條件下最好的訊號</b>：${b.label}。${r.n} 次事件平均 ${T.pct(r.mean)}，比任意一天進場多 ${T.pct(r.excess)}，勝率 ${T.f1(r.win)}%（p=${T.f2(r.p)}）。事件數少時，請搭配中位數、勝率與 <a href="#taiex">事件明細</a> 一起看。` : "";
    };
    el.querySelector("#asset").onchange = draw;
    el.querySelectorAll(".seg button").forEach(btn => btn.onclick = () => {
      h = +btn.dataset.h; el.querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-pressed", x === btn)); draw();
    });
    draw();
  },
});
