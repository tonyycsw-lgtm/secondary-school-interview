#!/usr/bin/env python3
"""把 data/*.json 轉成可直接用 <script> 載入的 JS 檔（給雙擊 index.html 的情況用）。

用法：python scripts/build_data_js.py
每次改完 questions.json 或 demos.json 都要重跑一次；check_data.py 會提示是否過期。
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAIRS = [("questions.json", "questions.js", "__QUESTION_DATA"),
         ("demos.json", "demos.js", "__DEMO_DATA")]

for src, dst, var in PAIRS:
    with open(os.path.join(ROOT, "data", src), encoding="utf-8") as f:
        data = json.load(f)
    body = "window.%s = %s;\n" % (var, json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    with open(os.path.join(ROOT, "data", dst), "w", encoding="utf-8") as f:
        f.write(body)
    print("寫出 data/%s（%d KB）" % (dst, len(body.encode("utf-8")) // 1024))
