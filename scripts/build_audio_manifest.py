#!/usr/bin/env python3
"""掃描 audio/ 資料夾，生成 data/audio.json 與 data/audio.js。

命名規則（見 audio/README.md）：
  audio/<voice>/<ID>_ask.mp3
  audio/<voice>/<ID>_demo_std.mp3
  audio/<voice>/<ID>_demo_adv.mp3
  audio/<voice>/<ID>_demo_probe.mp3
voice = yue / cmn / en

用法：python scripts/build_audio_manifest.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES = ("yue", "cmn", "en")
SUFFIX = {
    "ask": "_ask.mp3",
    "standard": "_demo_std.mp3",
    "advance": "_demo_adv.mp3",
    "probe": "_demo_probe.mp3",
}

with open(os.path.join(ROOT, "data", "questions.json"), encoding="utf-8") as f:
    ids = [it["id"] for g in json.load(f)["groups"] for it in g["items"]]

manifest = {}
missing_dirs = []
for voice in VOICES:
    d = os.path.join(ROOT, "audio", voice)
    if not os.path.isdir(d):
        missing_dirs.append(voice)
        continue
    for qid in ids:
        for key, suf in SUFFIX.items():
            p = os.path.join(d, qid + suf)
            if os.path.isfile(p):
                manifest.setdefault(qid, {}).setdefault(voice, {})[key] = "audio/%s/%s%s" % (voice, qid, suf)

with open(os.path.join(ROOT, "data", "audio.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)
with open(os.path.join(ROOT, "data", "audio.js"), "w", encoding="utf-8") as f:
    f.write("window.__AUDIO_DATA = %s;\n" % json.dumps(manifest, ensure_ascii=False, separators=(",", ":")))

files = sum(len(v) for q in manifest.values() for v in q.values())
print("音檔清單：%d 題有音檔，共 %d 個檔" % (len(manifest), files))
for v in missing_dirs:
    print("提示：audio/%s/ 不存在（先建立資料夾）" % v)
