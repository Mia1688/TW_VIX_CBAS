# 台股溫度計（TAIEX × CB × CBAS）

研究問題：**市場極度恐慌時進場，是否有超額報酬？** 同時觀察可轉債（CB）與 CBAS 的市場溫度。

## 資料

| 資料 | 來源 | 起始 |
|---|---|---|
| 加權指數收盤、成交量值 | TWSE `FMTQIK` | 1990-01-04（TWSE 線上最早） |
| 全部 CB 每日行情（含已下櫃） | TPEx 轉(交)換債日統計 `rsta0113` | 2007-01 |
| CB 資訊看板（轉換價、賣回、標的股價） | TPEx `cbdrs001` | 2017 |

1986–1989 的每日指數 TWSE 線上沒有，取得後（例如 TEJ）放成
`data/manual/taiex_pre1990.csv`（欄位 `date,close`），就會自動合併。

## 恐慌的定義（全部無前視偏誤）

- `DD20` / `DD30`：距一年高點跌幅 ≥ 20% / 30%
- `BIAS200`：年線乖離 ≤ −15%
- `CRASH5`：5 日跌幅 ≥ 10%
- `VOL95`：20 日波動率 ≥ 歷史（擴張視窗）95 百分位
- `SCORE90` / `SCORE97`：綜合恐慌分數 = 跌幅、波動、乖離、20 日動能四者歷史百分位的平均
- `CB_BREADTH`：CB 跌破面額比例 ≥ 歷史 90 百分位
- `CB_MED98`：全體 CB 中位價 < 98

訊號日收盤確認 → **隔日收盤進場**；同一波恐慌只算第一天（需 60 個交易日無訊號才算新事件）。
超額報酬 = 事件後平均報酬 − 同期任意日進場平均報酬；p 值用自助抽樣。

CBAS 權利金（估計）= CB 價 − 債券價值，債券價值 = 賣回價（無則 100）以 2% 折現至賣回日／到期。

## 執行

```bash
pip install pandas numpy requests
cd scripts && python update.py      # 第一次會下載完整歷史（約 1–2 小時，有節流）
cd ../docs && python -m http.server # 開 http://localhost:8000
```

## 每日自動更新

`.github/workflows/daily.yml` 每個交易日台北時間 18:17 執行 `update.py` 並把資料 commit 回 repo。
在 GitHub repo 設定 **Pages → Deploy from branch → `/docs`** 即可成為每天更新的網頁。

## 網站結構與新增頁籤

`docs/` 是網站本體（GitHub Pages 直接發佈這個資料夾）：

```
docs/index.html        外框：左側頁籤欄 + 內容區、配色與版面
docs/js/core.js        資料載入、網址路由（#overview 等）、圖表與溫度色階工具
docs/js/tabs.js        頁籤清單（左側欄的順序、分組、溫度標籤）
docs/js/tabs/<id>.js   每個頁籤一個檔案
docs/data/*.json       每天由 scripts/analyze.py 產生
```

**溫度**：0° 冰點（比歷史上任何一天都恐慌）～ 100° 過熱。每個分項溫度都是「目前讀數在過去所有交易日中的百分位」，
綜合溫度是分項平均。計算在 `scripts/analyze.py` 的 `temp.json` 段落。

**新增一個頁籤**：

1. 在 `docs/js/tabs.js` 加一筆 `{ id: "vix", label: "台指 VIX", src: "js/tabs/vix.js", temp: "vix" }`（`temp` 可省略）。
2. 新增 `docs/js/tabs/vix.js`：
   ```js
   Thermo.tab("vix", { render(el, data) { el.innerHTML = "<h1>台指 VIX</h1>"; } });
   ```
3. 若需要新資料：在 `scripts/` 加抓取程式，並在 `analyze.py` 輸出新的 `docs/data/*.json`、加進 `core.js` 的載入清單。
