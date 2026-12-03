# 升中面試 · 練習

把手機變成「面試練習機」：AI 老師提問 → 學生錄音作答 → 對照示範答案。
獨立使用，不配任何課本，題號自編（A1–K4）。

## 線上版

<https://tonyycsw-lgtm.github.io/secondary-school-interview/>

手機直接開這個連結即可練習（https 才給麥克風權限），可直接分享給學生／家長。原始碼：<https://github.com/tonyycsw-lgtm/secondary-school-interview>。

## 開啟

```powershell
python scripts/serve.py
```
然後開 <http://127.0.0.1:8770>。

也可以直接雙擊 `index.html`。`data/questions.js`、`data/demos.js`、`data/audio.js` 是同一份資料的打包檔：用 `file://` 開啟時瀏覽器會擋掉讀 JSON，程式會自動改用這三個檔（不會再發出註定失敗的 fetch，console 不會有 CORS 紅字）。所以改完 JSON 記得跑一次 `python scripts/build_data_js.py`（`check_data.py` 會提示是否過期），否則雙擊開啟會看到舊內容。
錄音需要麥克風權限；`127.0.0.1` 與 GitHub Pages（https）都符合瀏覽器要求。

## 同 Wi-Fi 用手機測

```powershell
python scripts/serve.py
```

啟動時會印出電腦與手機各自的網址（例如 `http://192.168.50.55:8770`），手機連同一個 Wi-Fi 直接開「手機」那行。

- 手機與電腦必須在同一個網段（訪客 Wi-Fi、AP 隔離通常連不到）。
- 第一次連不上，多半是 Windows 防火牆：允許 `python.exe`（私人網路）或按彈出的「允許存取」。
- 這個 http 網址可測版面、手勢、TTS 與音檔，但**麥克風會被瀏覽器封鎖**（非 https 不算安全來源）。要在手機測錄音，用 GitHub Pages（https）或 tunnel，或改用有自簽憑證的 `python scripts/serve.py 8770 --https`（需先放 `cert.pem`、`key.pem`）。

## 資料（要改內容，只改這兩個檔案）

- `data/questions.json`：題組與題目。每題有中文（粵語）與英文題目、一句追問。
- `data/demos.json`：示範答案，三語各一份，60 題齊全。`zh` 是畫面用的自然書面中文，`en` 是自然英語，兩者都有 brief／standard／advance／probe；`yue` 是錄音用的地道粵語口語，只有 `ask`（提問句）、`standard`、`advance`、`probe`、`probeQ`（粵語追問句），介面不顯示。
- `data/audio.json`：音檔清單，由 `scripts/build_audio_manifest.py` 掃描 `audio/` 產生，不手寫。

改完跑一次檢查：

```powershell
python scripts/check_data.py
```

它會抓 JSON 語法錯、重複題號、缺版本、缺 `yue.ask`／`probeQ`、音檔路徑不存在，並提示畫面中文是否混入了粵語口語字，以及 data/*.js 是否已同步。

## 音檔

三語分資料夾，命名 `<題號>_ask / _demo_std / _demo_adv / _demo_probe`：

```
audio/yue/  audio/cmn/  audio/en/
```

粵語是口語稿（與畫面書面文字不同），普通話與英文照畫面文字唸。普通話只在「設定 → 朗讀語言」當備用。完整規則見 `audio/README.md`。

放好檔案後：

```powershell
python scripts/build_audio_manifest.py
```

## 介面

兩屏，左右滑動：

| 屏 | 內容 |
|---|---|
| 左 · 練習 | AI 老師提問＋追問、錄音作答（錄完只留一顆「▶ 播放」在麥克風下方，再點麥克風即重錄） |
| 右 · 示範 | 標準、進階兩檔示範，各段可單獨播放；追問另有一段 |

原本的「AI 交流區／組織答案」已整屏移除，滑動與箭頭都到不了。

手勢：左右滑切換兩屏；在題目頁向上滑＝下一題、向下滑＝上一題（與底部兩顆按鈕等效）。示範頁的上下滑只滾動閱讀，不會跳題或切屏。

翻題時卡框不動、題目內文依方向滑入（向上滑由下進、向下滑由上進），帶 3px 微過衝的「磁吸」收尾；動畫 340ms，系統關閉動態效果時自動略過。題目卡高度統一：開機時量出當前寬度下最高的卡、取九成作為 `min-height`（中英各自量），短題同高、極長題才自然撐高；轉向或改視窗大小會重新量。


底部五顆：**語言**（粵語／English，切換時題目、示範、列表同步）、**收藏**（★ 重點題，長期保存）、**聲音**（按鈕文字固定「聲音／Audio」，只切換喇叭／靜音圖示；開著時按「下一題」自動播提問音檔）、**設定**、**播放列表**。示範屏用滑動或左右箭頭進入。

播放鈕全部「▶ 播放」小鈕，放在所屬文字容器右下角；示範的標準、進階、追問各自一個容器、一顆鈕，可以只重播某一段。

設定只有兩項：**作答時限**、**英文朗讀**（英式／美式二段切換）。「完成後自動跳題」已移除，因為完成入口改由「下一題」兼任，不再有獨立的「完成」事件。音軌跟介面語言走，不再有「朗讀語言」；示範每段播一次，沒有播放次數選項。

計時器跟「作答時限」綁定：設 30／45／60 秒就倒數（靜止時顯示 1:00、錄音時由 0:59 往下數，剩 10 秒轉紅，數到 0 自動停錄）；選「不限」才由 0:00 正數。錄完後停在剩餘秒數，換題才重置。

中文版現時沒有任何 mp3，所以題目與示範的播放鈕一律收起、底部喇叭圖示固定靜音；粵語錄音放進 `audio/yue/` 並重跑 manifest 後，按鈕與自動播放會自動出現。

播放列表：題組與題目全部展開；頂部顯示「已選 x 題」（en: x selected），在「顯示收藏」視野補「· 顯示 n 題」；另有「顯示收藏／顯示全部」與一顆「全部勾選／清除勾選」鈕（狀態看當前可見範圍是否全部已勾）。**勾選＝本輪練習範圍**，預設 60 題全勾；清空就是 0 題，不是「全部」。點題目即由該題開始，沒有額外開始鈕。

## 狀態

- 語言、星標、勾選：存在瀏覽器 localStorage；自評資料（si.self）仍保留但介面已隱藏。
- 錄音：只存在記憶體，重新載入頁面即消失（刻意如此，不上傳、不落盤）。
- 星標、勾選都只留在本機；沒有「清除所有紀錄」入口，要重來就在播放列表清空勾選、逐題取消星標。

## 現況（v0.1）

- 60 題、11 個題組（A–I 基礎、J 自我反思、K 時事價值）。
- 60 題 × 中英 2 語言＝ **120 份示範全部完成**；介面只提供「標準／進階」兩檔（brief 舊資料仍保留在 JSON，不顯示）。英文缺錄音時用瀏覽器內建朗讀（英式女聲、0.8 倍速）補上，畫面上不再顯示「Audio pending」。
- 音檔模型已改為三語三軌（yue／cmn／en），示範拆成標準／進階／追問三段；目前 audio/ 仍是空的。英文缺檔用瀏覽器朗讀（英式 Sonia／美式 Aria，0.8 倍速），沒有對應口音時該選項在設定中灰掉不可選。
- 載入畫面：米色底、中央小字「升中面試練習」＋2px 細進度線（題目／示範／介面三段）；載入少於 250ms 時完全不顯示，避免閃屏。
- 錄音功能已實測（MediaRecorder，本機不落盤）；「下一題」即標記本題完成，最後一題的按鈕變「完成本輪」並開結算；手機／平板可向下滑跳下一題、向上滑回上一題（與兩顆按鈕等效，內容可滾動時優先讓內容滾）。自評三格暫時隱藏，待日後接 AI 自動測評再換內容。

## 檔案

```
index.html          介面骨架
css/style.css       版面（米色底、深色字、無淺灰小字）
js/app.js           邏輯（兩屏、錄音、勾選、星標、語言）
data/questions.json 題目
data/demos.json     示範
audio/yue|cmn|en/  三語 mp3（規則見 audio/README.md）
scripts/serve.py    本機伺服器（支援 Range）
scripts/check_data.py 資料檢查
scripts/build_data_js.py 把 JSON 打包成 data/*.js（雙擊開啟用；改完 JSON 要重跑）
scripts/build_audio_manifest.py 掃描 audio/ 產生 data/audio.json 與 audio.js
scripts/make_recording_script.py 由示範文字產出粵語口語錄音稿
scripts/import_demos.js 由舊課件遷移示範（一次性工具，可重跑）
```






