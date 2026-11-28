/* 頁籤清單：左側欄依這裡的順序顯示。
   新增頁籤：
   1. 在下面加一筆 { id, label, src, temp? }
      - id   ：網址 #id，只用英文、數字、連字號
      - temp ：要在頁籤上顯示的溫度欄位（temp.json 的 index / cb / cbas / all），可省略
      - soon ：true 表示規劃中，只顯示不能點
   2. 建立 js/tabs/<id>.js，裡面呼叫
        Thermo.tab("<id>", { render(el, data) { el.innerHTML = "..."; } });
      data 內有 panic、cb、today、temp 四份資料（docs/data/*.json）。 */
Thermo.registerTabs([
  { group: "", items: [
    { id: "overview", label: "總覽", src: "js/tabs/overview.js", temp: "all" },
  ]},
  { group: "市場指標", items: [
    { id: "taiex", label: "加權指數", src: "js/tabs/taiex.js", temp: "index" },
    { id: "cb", label: "可轉債", src: "js/tabs/cb.js", temp: "cb" },
    { id: "cbas", label: "CBAS", src: "js/tabs/cbas.js", temp: "cbas" },
  ]},
  { group: "研究", items: [
    { id: "backtest", label: "恐慌進場回測", src: "js/tabs/backtest.js" },
    { id: "bear2026", label: "2026 空頭對照", src: "js/tabs/bear2026.js" },
  ]},
  { group: "規劃中", items: [
    { id: "vix", label: "台指 VIX", soon: true },
    { id: "margin", label: "融資維持率", soon: true },
    { id: "futures", label: "外資期貨部位", soon: true },
  ]},
]);
