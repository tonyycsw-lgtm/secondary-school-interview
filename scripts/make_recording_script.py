# -*- coding: utf-8 -*-
"""由 questions.json / demos.json 生成粵語錄音稿（Markdown + 可列印 HTML）。

每題四段、四個檔：
    audio/yue/<ID>_ask.mp3        提問（原句 + 追問，中間停 1 秒）
    audio/yue/<ID>_demo_std.mp3   示範・標準
    audio/yue/<ID>_demo_adv.mp3   示範・進階
    audio/yue/<ID>_demo_probe.mp3 追問可以怎樣接

注意：文字直接取 demos.json 的 `yue`（地道口語，已含 ask 提問句），
標準／進階／追問三段亦為口語稿；畫面中文（zh）是書面語，不用來錄音。

輸出：錄音稿_粵語.md、錄音稿_粵語.html
"""

import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VDIR = "audio/yue"


def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return json.load(f)


def main():
    q = load("questions.json")
    with open(os.path.join(ROOT, "參考", "粵語稿備份.json"), encoding="utf-8") as f:
        demos = json.load(f).get("demos", {})

    md = []
    md.append("# 粵語錄音稿 · 升中面試練習")
    md.append("")
    md.append("每題四段，一段一檔，放 `audio/yue/`：")
    md.append("")
    md.append("- 提問 `<ID>_ask.mp3`（原句，停 1 秒，再追問）")
    md.append("- 示範 `<ID>_demo_std.mp3`／`<ID>_demo_adv.mp3`")
    md.append("- 追問 `<ID>_demo_probe.mp3`")
    md.append("")
    md.append("> 稿面為地道粵語口語，可直接照讀；畫面中文另為書面語，兩者不共用。")
    md.append("")
    md.append("---")
    md.append("")

    cards = []

    for g in q["groups"]:
        md.append("## %s · %s" % (g["id"], g["zh"]))
        md.append("")
        for it in g["items"]:
            pak = demos.get(it["id"], {}).get("yue", {})
            ask = str(pak.get("ask", "")).strip() or it["zh"]
            md.append("### %s　%s" % (it["id"], ask))
            md.append("")

            md.append("**① `%s_ask.mp3`**" % it["id"])
            md.append("")
            md.append("> %s" % ask)
            pr = str(pak.get("probeQ", "")).strip()
            if pr:
                md.append(">")
                md.append("> （停 1 秒）")
                md.append(">")
                md.append("> %s" % pr)
            md.append("")

            segs = []
            for lv, label in (("standard", "標準"), ("advance", "進階")):
                txt = str(pak.get(lv, "")).strip()
                if not txt:
                    continue
                md.append("**%s `%s_demo_%s.mp3`**" % (
                    "②" if lv == "standard" else "③",
                    it["id"], "std" if lv == "standard" else "adv"))
                md.append("")
                md.append(txt)
                md.append("")
                segs.append((label, txt))

            pdt = str(pak.get("probe", "")).strip()
            if pdt:
                md.append("**④ `%s_demo_probe.mp3`**" % it["id"])
                md.append("")
                md.append(pdt)
                md.append("")

            cards.append({
                "id": it["id"],
                "q": ask,
                "probe": pr,
                "segs": segs,
                "pd": pdt,
            })

    with open(os.path.join(ROOT, "錄音稿_粵語.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(md) + "\n")

    html = []
    html.append("<!doctype html><html lang=\"zh-HK\"><head><meta charset=\"utf-8\">")
    html.append("<title>粵語錄音稿 · 升中面試</title>")
    html.append("""<style>
body{font:17px/1.7 -apple-system,"PingFang HK","Microsoft JhengHei",sans-serif;
background:#faf6ec;color:#1f2733;max-width:760px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:24px;margin:0 0 6px}
.note{color:#4b5563;font-size:15px;margin-bottom:24px}
h2{font-size:19px;margin:34px 0 6px;padding-bottom:6px;border-bottom:1px solid #e7e0cf}
.card{background:#fff;border:1px solid #e7e0cf;border-radius:12px;padding:16px 18px;margin:14px 0}
.id{font-weight:800;color:#2f63d0}
.q{font-size:19px;font-weight:700;margin:6px 0 10px}
.file{display:inline-block;font:13px/1.4 ui-monospace,monospace;color:#b6791e;
background:#fdfbf3;border:1px dashed #e0d4b8;border-radius:6px;padding:2px 8px;margin:8px 0 4px}
.seg{margin:10px 0}
.seg b{color:#b6791e;font-size:15px}
@media print{.card{break-inside:avoid}body{background:#fff}}
</style></head><body>""")
    html.append("<h1>粵語錄音稿 · 升中面試練習</h1>")
    html.append("<p class=\"note\">每題四段、四個檔，放 <code>audio/yue/</code>；"
                "稿面為地道粵語口語，可直接照讀。</p>")
    for c in cards:
        html.append("<div class=\"card\">")
        html.append("<div><span class=\"id\">%s</span></div>" % c["id"])
        html.append("<div class=\"q\">%s</div>" % c["q"])
        html.append("<span class=\"file\">%s_ask.mp3</span>" % c["id"])
        if c["probe"]:
            html.append("<div class=\"seg\">（停 1 秒）%s</div>" % c["probe"])
        for label, txt in c["segs"]:
            html.append("<span class=\"file\">%s_demo_%s.mp3</span>" % (
                c["id"], "std" if label == "標準" else "adv"))
            html.append("<div class=\"seg\"><b>%s</b><br>%s</div>" % (label, txt))
        if c["pd"]:
            html.append("<span class=\"file\">%s_demo_probe.mp3</span>" % c["id"])
            html.append("<div class=\"seg\"><b>追問</b><br>%s</div>" % c["pd"])
        html.append("</div>")
    html.append("</body></html>")

    with open(os.path.join(ROOT, "錄音稿_粵語.html"), "w", encoding="utf-8") as f:
        f.write("\n".join(html))

    print("寫出 錄音稿_粵語.md 與 錄音稿_粵語.html（%d 題，%d 段）" % (
        len(cards), len(cards) * 4))


if __name__ == "__main__":
    main()
