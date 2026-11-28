Thermo.tab("cbas", {
  render(el, D) {
    const T = Thermo, C = D.cb, R = D.today, s = D.panic.status, L = D.temp.latest;
    const i0 = C.cbas_med.findIndex(v => v != null), n = C.date.length;
    const lt5 = C.pct_cbas_lt5[n - 1];
    el.innerHTML = `
      <header>
        <div class="eyebrow">市場指標 · CBAS · ${R ? R.date : ""}</div>
        <h1>CBAS <span class="num" style="color:${T.tempColor(L.cbas)}">${T.deg(L.cbas)}</span> <span class="sub" style="font-size:16px">${T.zone(L.cbas)}</span></h1>
        <p style="margin-top:6px">CBAS 把可轉債拆成「債券」與「選擇權」兩部分。選擇權部分的價值＝CB 價格 − 債券價值，就是市場願意為股價上漲空間付的錢。權利金被壓到接近 0，代表市場不願意為上漲付錢。溫度 = 權利金中位數在 2017 年以來的百分位。</p>
      </header>
      <section class="grid g4">
        ${T.tile("權利金中位數", T.f2(s.cbas_med) + " 元", "每 100 元面額（估計）")}
        ${T.tile("轉換溢價率中位數", T.f1(s.conv_prem_med) + "%", "CB 價 ÷ 轉換價值 − 1")}
        ${T.tile("權利金 < 5 元的比例", T.f1(lt5) + "%", "選擇權幾乎不值錢的 CB")}
        ${T.tile("可估算檔數", R ? R.rows.length : "—", "有轉換價與標的股價")}
      </section>
      <section class="grid g2">
        <div class="card"><div id="cPrem" class="chart sm"></div></div>
        <div class="card"><div id="cConv" class="chart sm"></div></div>
      </section>
      <section class="card">
        <div class="row" style="justify-content:space-between">
          <h2>今日 CB / CBAS 一覽</h2>
          <div class="row">
            <input type="search" id="q" placeholder="代號或名稱" aria-label="搜尋代號或名稱">
            <label class="row sub" style="gap:6px"><input type="checkbox" id="low"> 只看 CB 價 ≤ 105</label>
          </div>
        </div>
        <p class="sub">債券價值＝賣回價（無賣回權則 100）以年利率 2% 折現到賣回日或到期日。槓桿＝轉換價值 ÷ 權利金。點欄位標題排序。</p>
        <div class="tablewrap scroll" style="margin-top:8px"><table id="tbl"></table></div>
      </section>
      <p class="note"><b>注意</b>：CBAS 實際成交不公開，這裡是依櫃買中心公開的 CB 價格、轉換價與標的股價估算的理論值，與券商報價會有差異。</p>`;

    T.plot("cPrem", [T.line(C.date.slice(i0), C.cbas_med.slice(i0), "權利金中位數", T.css("--cold"), { hovertemplate: "%{y:.2f} 元<extra></extra>" })],
      T.layout("CBAS 權利金中位數（元 / 每 100 元）", ""));
    T.plot("cConv", [T.line(C.date.slice(i0), C.conv_prem_med.slice(i0), "轉換溢價率中位數", T.css("--ink2"), { hovertemplate: "%{y:.1f}%<extra></extra>" })],
      T.layout("轉換溢價率中位數", "%"));

    if (!R) { el.querySelector("#tbl").innerHTML = "<tr><td>尚無資料</td></tr>"; return; }
    const ci = Object.fromEntries(R.cols.map((c, i) => [c, i]));
    const H = [["code", "代號", "l"], ["name", "名稱", "l"], ["cb_ref", "CB 價"], ["stock_px", "股價"], ["conv_price", "轉換價"],
      ["parity", "轉換價值"], ["conv_prem", "溢價率%"], ["bond_floor", "債券價值"], ["cbas_prem", "權利金"], ["cbas_lev", "槓桿"],
      ["years", "剩餘年"], ["put_date", "賣回日", "l"]];
    let key = "cbas_prem", dir = 1;
    const draw = () => {
      const q = el.querySelector("#q").value.trim(), low = el.querySelector("#low").checked;
      const rows = R.rows.filter(r => (!q || (r[ci.code] + (r[ci.name] || "")).includes(q)) && (!low || r[ci.cb_ref] <= 105))
        .sort((a, b) => { const x = a[ci[key]], y = b[ci[key]]; return (x == null) - (y == null) || (x > y ? 1 : x < y ? -1 : 0) * dir; });
      el.querySelector("#tbl").innerHTML = "<tr>" + H.map(([k, l, c]) => `<th class="sort ${c || ""}" data-k="${k}" aria-sort="${key === k ? (dir > 0 ? "ascending" : "descending") : "none"}">${l}${key === k ? (dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("") + "</tr>" +
        rows.map(r => "<tr>" + H.map(([k, , c]) => {
          const v = r[ci[k]];
          if (c) return `<td class="l">${T.esc(v ?? "")}</td>`;
          if (k === "cbas_prem") return `<td style="color:${v != null && v < 5 ? T.css("--cold-ink") : "inherit"};font-weight:600">${T.f2(v)}</td>`;
          return `<td>${k === "conv_prem" ? T.f1(v) : T.f2(v)}</td>`;
        }).join("") + "</tr>").join("");
      el.querySelectorAll("#tbl th").forEach(th => th.onclick = () => { const k = th.dataset.k; dir = key === k ? -dir : 1; key = k; draw(); });
    };
    el.querySelector("#q").oninput = draw; el.querySelector("#low").onchange = draw;
    draw();
  },
});
