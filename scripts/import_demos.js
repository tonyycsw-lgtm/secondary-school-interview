/* 一次性遷移：把課件 _build/d13–d15 的示範答案，轉成新應用的 data/demos.json
   用法：node scripts/import_demos.js "<課件>/_build"
   可重跑；輸出以 A1…K4 為鍵，每題每語言三個版本。 */

const fs = require('fs');
const path = require('path');

const buildDir = process.argv[2];
if (!buildDir) { console.error('需要 _build 目錄路徑'); process.exit(1); }

const W = global;
W.DEMO_BANK = {}; W.Q_DEMO = {};
for (const f of ['d13.js', 'd14.js', 'd15.js']) {
  const src = fs.readFileSync(path.join(buildDir, f), 'utf8');
  new Function('W', 'window', src + ';')(W, W);
}

const MAP = {
  // ---- 英文示範（P.24 / P.25）
  'q24:01': ['E2', 'en'], 'q24:02': ['A6', 'en'], 'q24:04': ['D5', 'en'],
  'q24:05': ['D4', 'en'], 'q24:06': ['F1', 'en'], 'q24:07': ['F2', 'en'],
  'q24:08': ['F3', 'en'], 'q24:09': ['F4', 'en'], 'q24:10': ['F6', 'en'],
  'q24:11': ['B1', 'en'], 'q24:12': ['B3', 'en'], 'q24:13': ['C1', 'en'],
  'q24:14': ['C2', 'en'], 'q24:15': ['C4', 'en'], 'q24:16': ['E6', 'en'],
  'q24:17': ['E7', 'en'],
  'q25:18': ['C5', 'en'], 'q25:19': ['C6', 'en'], 'q25:20': ['H1', 'en'],
  'q25:21': ['H2', 'en'], 'q25:22': ['H3', 'en'], 'q25:23': ['H4', 'en'],
  'q25:24': ['H5', 'en'],
  // ---- 中文示範（P.26 / P.27）
  'q26:01': ['A1', 'zh'], 'q26:02': ['G1', 'zh'], 'q26:03': ['G4', 'zh'],
  'q26:04': ['A2', 'zh'], 'q26:05': ['G6', 'zh'], 'q26:06': ['G2', 'zh'],
  'q26:07': ['B2', 'zh'], 'q26:08': ['G5', 'zh'], 'q26:09': ['D4', 'zh'],
  'q26:10': ['G3', 'zh'], 'q26:11': ['A3', 'zh'], 'q26:12': ['A4', 'zh'],
  'q26:13': ['E1', 'zh'], 'q26:14': ['E5', 'zh'], 'q26:15': ['A5', 'zh'],
  'q26:16': ['C2', 'zh'], 'q26:17': ['C3', 'zh'], 'q26:18': ['G6', 'zh'],
  'q27:20': ['E3', 'zh'], 'q27:21': ['E4', 'zh'], 'q27:22': ['F5', 'zh'],
  'q27:23': ['F3', 'zh'], 'q27:24': ['F2', 'zh'], 'q27:25': ['D1', 'zh'],
  'q27:26': ['D2', 'zh'], 'q27:27': ['D3', 'zh'], 'q27:28': ['B1', 'zh'],
  'q27:29': ['B3', 'zh'], 'q27:31': ['B4', 'zh'], 'q27:32': ['B5', 'zh'],
  'q27:33': ['B6', 'zh'], 'q27:34': ['I1', 'zh'],
};

const KEYS = ['brief', 'standard', 'advance'];
const clean = s => String(s)
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();

const demos = {};
const used = new Set();
for (const [oldKey, [id, lang]] of Object.entries(MAP)) {
  const entry = W.DEMO_BANK[oldKey];
  if (!entry || !entry.demos || entry.demos.length !== 3) {
    console.warn('略過（資料不足）：' + oldKey); continue;
  }
  demos[id] = demos[id] || {};
  const pack = {};
  entry.demos.forEach((d, i) => { pack[KEYS[i]] = clean(d.html || d.text || ''); });
  demos[id][lang] = pack;
  used.add(oldKey);
}
const unused = Object.keys(W.DEMO_BANK).filter(k => !used.has(k));

// 依題號排序輸出
const order = id => id.charCodeAt(0) * 1000 + parseInt(id.slice(1), 10);
const sorted = {};
Object.keys(demos).sort((a, b) => order(a) - order(b)).forEach(id => {
  sorted[id] = {};
  ['zh', 'en'].forEach(l => { if (demos[id][l]) sorted[id][l] = demos[id][l]; });
});

const out = {
  meta: {
    version: '0.1.0',
    updated: '2026-12-02',
    note: '示範答案庫。每題每語言三個版本（brief 精簡 / standard 標準 / advance 進階）；audio 欄留空表示尚未錄音。',
    source: '由課件 P.24–P.27 示範答案遷移，原書題號已移除。',
  },
  demos: sorted,
};

const target = path.resolve(__dirname, '..', 'data', 'demos.json');
fs.writeFileSync(target, JSON.stringify(out, null, 2), 'utf8');

const q = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'data', 'questions.json'), 'utf8'));
const ids = q.groups.flatMap(g => g.items.map(i => i.id));
const missing = [];
ids.forEach(id => ['zh', 'en'].forEach(l => { if (!sorted[id] || !sorted[id][l]) missing.push(id + '.' + l); }));
console.log('寫入 ' + target);
console.log('已有示範：' + Object.keys(sorted).length + ' 題 / 共 ' + ids.length + ' 題');
console.log('缺少：' + missing.length + ' 份');
console.log(missing.join(', '));
if (unused.length) console.log('原資料未使用：' + unused.join(', '));
