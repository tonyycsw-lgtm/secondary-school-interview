#!/usr/bin/env python3
"""檢查 data/questions.json 與 data/demos.json 是否可用。
用法：python scripts/check_data.py
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEVELS = ("brief", "standard", "advance")
LANGS = ("zh", "en", "yue")
# 畫面中文必須是書面語；粵語口語只出現在 yue（錄音用）
SPOKEN_ZH = ("唔", "咩", "嘅", "嗰", "嚟", "睇", "啲", "冇")
errors, warns = [], []


def load(name):
    p = os.path.join(ROOT, "data", name)
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except json.JSONDecodeError as e:
        errors.append("%s：JSON 語法錯誤（第 %d 行第 %d 字）— %s" % (name, e.lineno, e.colno, e.msg))
    except FileNotFoundError:
        errors.append("%s 不存在" % name)
    return None


q = load("questions.json")
d = load("demos.json")

ids = []
if q:
    if not q.get("groups"):
        errors.append("questions.json 缺少 groups")
    else:
        for g in q["groups"]:
            if not re.fullmatch(r"[A-Z]", g.get("id", "")):
                errors.append("題組 id 應為單一大寫字母：%r" % g.get("id"))
            for k in ("zh", "en"):
                if not g.get(k):
                    errors.append("題組 %s 缺少 %s 名稱" % (g.get("id"), k))
            for it in g.get("items", []):
                ids.append(it.get("id"))
                if not it.get("zh") or not it.get("en"):
                    errors.append("%s 缺少中文或英文題目" % it.get("id"))
                if not it.get("probeZh") or not it.get("probeEn"):
                    warns.append("%s 缺少追問句（可接受，但會少一句）" % it.get("id"))
        if len(ids) != len(set(ids)):
            dup = [x for x in ids if ids.count(x) > 1]
            errors.append("題目 id 重複：%s" % ", ".join(sorted(set(dup))))
        if q.get("meta", {}).get("count") not in (None, len(ids)):
            warns.append("meta.count=%s，實際 %d 題" % (q["meta"].get("count"), len(ids)))

if d:
    demos = d.get("demos", {})
    for qid in demos:
        if ids and qid not in ids:
            errors.append("demos.json 出現未知題號：%s" % qid)
    for qid, pack in demos.items():
        for lang, body in pack.items():
            if lang not in LANGS:
                errors.append("%s 語言鍵錯誤：%s" % (qid, lang))
                continue
            # yue 是錄音稿，只有 ask/standard/advance/probe，沒有 brief
            for lv in (("standard", "advance") if lang == "yue" else LEVELS):
                if not str(body.get(lv, "")).strip():
                    errors.append("%s.%s 缺少 %s 版本" % (qid, lang, lv))
            if not str(body.get("probe", "")).strip():
                errors.append("%s.%s 缺少追問示範（probe）" % (qid, lang))
            if lang == "yue" and not str(body.get("ask", "")).strip():
                errors.append("%s.yue 缺少 ask（粵語提問錄音稿）" % qid)
            if lang == "yue" and not str(body.get("probeQ", "")).strip():
                warns.append("%s.yue 缺少 probeQ（粵語追問句，ask 音檔會少一句）" % qid)
            if lang == "zh":
                hits = [w for w in SPOKEN_ZH if w in "".join(str(body.get(k, "")) for k in LEVELS + ("probe",))]
                if hits:
                    warns.append("%s.zh 出現粵語口語字（%s）；畫面中文應為書面語" % (qid, "、".join(hits)))
            audio = body.get("audio")
            if audio:
                ap = os.path.join(ROOT, audio)
                if not os.path.isfile(ap):
                    errors.append("%s.%s 指向的音檔不存在：%s" % (qid, lang, audio))

missing = []
if q and ids:
    demos = (d or {}).get("demos", {})
    for qid in ids:
        for lang in LANGS:
            if not (demos.get(qid) or {}).get(lang):
                missing.append("%s.%s" % (qid, lang))

# 雙擊 index.html 時用的是 data/*.js 打包檔，若與 JSON 不同步就提示重跑 build_data_js.py
for src, dst in (("questions.json", "questions.js"), ("demos.json", "demos.js")):
    sp = os.path.join(ROOT, "data", src)
    dp = os.path.join(ROOT, "data", dst)
    if not os.path.isfile(dp):
        warns.append("data/%s 不存在，雙擊 index.html 會載入失敗；請執行 python scripts/build_data_js.py" % dst)
        continue
    try:
        with open(sp, encoding="utf-8") as f:
            raw = json.load(f)
        if os.path.getmtime(dp) < os.path.getmtime(sp):
            warns.append("data/%s 比 %s 舊；請執行 python scripts/build_data_js.py 同步" % (dst, src))
        else:
            txt = open(dp, encoding="utf-8").read()
            need = json.dumps(raw, ensure_ascii=False, separators=(",", ":"))
            if need not in txt:
                warns.append("data/%s 內容與 %s 不一致；請執行 python scripts/build_data_js.py" % (dst, src))
    except Exception as e:
        warns.append("檢查 data/%s 時出錯：%s" % (dst, e))

print("題目 %d 題，%d 個題組" % (len(ids), len(q["groups"]) if q else 0))
print("示範已有 %d 題 / 缺少 %d 份（中英各算一份）" % (len((d or {}).get("demos", {})), len(missing)))
for w in warns:
    print("提示：" + w)
for e in errors:
    print("錯誤：" + e)
if errors:
    sys.exit(1)
print("檢查完成：沒有錯誤")
