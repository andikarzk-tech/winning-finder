"""
Winning Content Finder
Cari Shorts YouTube yang performanya jauh di atas ukuran channel-nya,
lalu ubah jadi ide video karikatur lewat Gemini dan kirim ke Telegram.
Jalan otomatis tiap hari lewat GitHub Actions.
"""
import datetime as dt
import json
import os
import re

import requests

ROOT = os.path.dirname(os.path.abspath(__file__))
YT = "https://www.googleapis.com/youtube/v3"
NOW = dt.datetime.now(dt.timezone.utc)

with open(os.path.join(ROOT, "config.json"), encoding="utf-8") as f:
    CFG = json.load(f)

YT_KEY = os.environ["YT_API_KEY"]
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]
SEEN_PATH = os.path.join(ROOT, "seen.json")


# ---------- Keamanan: key tidak pernah masuk URL, error, atau laporan ----------
def scrub(text):
    for k in (YT_KEY, GEMINI_KEY, TG_TOKEN):
        if k:
            text = text.replace(k, "***")
    return text


def err(e):
    if isinstance(e, requests.HTTPError) and e.response is not None:
        try:
            msg = e.response.json().get("error", {}).get("message", "")
        except ValueError:
            msg = e.response.text[:200]
        return scrub(f"HTTP {e.response.status_code}: {msg}")
    return scrub(type(e).__name__)


# ---------- YouTube ----------
def yt(endpoint, **params):
    r = requests.get(f"{YT}/{endpoint}", params=params,
                     headers={"X-Goog-Api-Key": YT_KEY}, timeout=30)
    r.raise_for_status()
    return r.json()


def duration_sec(iso):
    m = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    if not m:
        return 0
    h, mi, s = (int(x) if x else 0 for x in m.groups())
    return h * 3600 + mi * 60 + s


def chunks(lst, n=50):
    for i in range(0, len(lst), n):
        yield lst[i:i + n]


def search_ids(keyword):
    after = (NOW - dt.timedelta(days=CFG["published_within_days"])).strftime("%Y-%m-%dT%H:%M:%SZ")
    params = dict(part="id", q=keyword, type="video", videoDuration="short",
                  order="viewCount", publishedAfter=after, maxResults=50)
    if CFG.get("region"):
        params["regionCode"] = CFG["region"]
    if CFG.get("language"):
        params["relevanceLanguage"] = CFG["language"]
    data = yt("search", **params)  # 100 unit kuota per keyword
    return [it["id"]["videoId"] for it in data.get("items", [])]


def collect():
    found = {}
    for kw in CFG["keywords"]:
        try:
            for vid in search_ids(kw):
                found.setdefault(vid, kw)
        except Exception as e:
            print(f"[search gagal] {kw}: {err(e)}")
    if not found:
        return []

    videos = []
    for batch in chunks(list(found)):
        data = yt("videos", part="snippet,statistics,contentDetails", id=",".join(batch))
        videos.extend(data.get("items", []))

    ch_ids = list({v["snippet"]["channelId"] for v in videos})
    subs = {}
    for batch in chunks(ch_ids):
        data = yt("channels", part="statistics", id=",".join(batch))
        for c in data.get("items", []):
            st = c.get("statistics", {})
            subs[c["id"]] = 0 if st.get("hiddenSubscriberCount") else int(st.get("subscriberCount", 0))

    rows = []
    for v in videos:
        sec = duration_sec(v["contentDetails"].get("duration"))
        if sec == 0 or sec > CFG["max_duration_sec"]:
            continue
        views = int(v["statistics"].get("viewCount", 0))
        if views < CFG["min_views"]:
            continue
        pub = dt.datetime.fromisoformat(v["snippet"]["publishedAt"].replace("Z", "+00:00"))
        hours = max((NOW - pub).total_seconds() / 3600, 1)
        s = subs.get(v["snippet"]["channelId"], 0)
        rows.append(dict(
            id=v["id"],
            title=v["snippet"]["title"],
            channel=v["snippet"]["channelTitle"],
            keyword=found[v["id"]],
            views=views,
            subs=s,
            ratio=views / max(s, CFG["min_subs_floor"]),  # skor outlier
            vph=views / hours,
            likes=int(v["statistics"].get("likeCount", 0)),
            sec=sec,
        ))
    rows.sort(key=lambda r: r["ratio"], reverse=True)
    return rows


# ---------- Riwayat (supaya tidak berulang) ----------
def load_seen():
    if not os.path.exists(SEEN_PATH):
        return {}
    with open(SEEN_PATH, encoding="utf-8") as f:
        seen = json.load(f)
    limit = (NOW - dt.timedelta(days=CFG["repeat_after_days"])).date().isoformat()
    return {k: d for k, d in seen.items() if d >= limit}


def save_seen(seen):
    with open(SEEN_PATH, "w", encoding="utf-8") as f:
        json.dump(seen, f, indent=1)


# ---------- Gemini ----------
def ideas(winners):
    if not GEMINI_KEY:
        return "(GEMINI_API_KEY belum diisi, ide tidak dibuat)"
    lines = "\n".join(
        f"- \"{w['title']}\" | {w['views']:,} views | channel {w['subs']:,} subs | {w['ratio']:.0f}x"
        for w in winners
    )
    prompt = CFG["idea_prompt"].format(n=CFG["ideas_per_day"], winners=lines)
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    r = requests.post(url, headers={"x-goog-api-key": GEMINI_KEY},
                      json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=120)
    r.raise_for_status()
    return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()


# ---------- Telegram ----------
def telegram(text):
    text = scrub(text)
    for i in range(0, len(text), 3900):
        requests.post(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage",
                      data={"chat_id": TG_CHAT, "text": text[i:i + 3900],
                            "disable_web_page_preview": "true"}, timeout=30).raise_for_status()


def fmt(n):
    return f"{n/1e6:.1f}M" if n >= 1e6 else f"{n/1e3:.0f}K" if n >= 1e3 else str(int(n))


def main():
    seen = load_seen()
    rows = [r for r in collect() if r["id"] not in seen]
    winners = rows[:CFG["top_n"]]
    today = NOW.astimezone(dt.timezone(dt.timedelta(hours=7))).date().isoformat()

    if not winners:
        telegram(f"WINNING CONTENT {today}\nTidak ada video baru yang lolos filter hari ini.")
        return

    report = [f"WINNING CONTENT {today}", f"{len(winners)} Shorts teratas (skor = views / subscriber)", ""]
    for i, w in enumerate(winners, 1):
        report.append(
            f"{i}. {w['title']}\n"
            f"   {fmt(w['views'])} views | {fmt(w['subs'])} subs | {w['ratio']:.0f}x | "
            f"{fmt(w['vph'])}/jam | {w['sec']}s\n"
            f"   [{w['keyword']}] https://youtube.com/shorts/{w['id']}"
        )
    report_text = "\n".join(report)

    try:
        idea_text = ideas(winners)
    except Exception as e:
        idea_text = f"(Gemini gagal: {err(e)})"

    telegram(report_text)
    telegram(f"IDE VIDEO HARI INI\n\n{idea_text}")

    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    with open(os.path.join(ROOT, "reports", f"{today}.md"), "w", encoding="utf-8") as f:
        f.write(scrub(report_text + "\n\n---\n\n" + idea_text + "\n"))

    for w in winners:
        seen[w["id"]] = NOW.date().isoformat()
    save_seen(seen)


if __name__ == "__main__":
    main()
