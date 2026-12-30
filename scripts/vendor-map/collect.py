"""Build site/assets/vendors.json from each vendor's OWN website.

Run from the repo root: python3 scripts/vendor-map/collect.py
Every process, certificate or MOQ entry carries the page it was found on. A keyword match
means the page mentions it, not that it is true. Sites that do not load are left out.
City positions are approximate (city level).
"""
import csv, datetime, gzip, html, json, pathlib, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[2]
TITLES = {}
UA = "Mozilla/5.0 (compatible; vendor-directory-check/1.0)"
PROCESSES = {
    "CNC machining": r"\bcnc\b",
    "Sheet metal": r"sheet[ -]?metal|laser cutting|blechbearbeitung|laserschneiden",
    "Welding": r"\bwelding\b|schwei(ß|ss)en",
    "Wire harness": r"wir(e|ing)[ -]harness|cable assembl|kabelkonfektion",
    "PCB fabrication": r"\bpcbs?\b(?![ -]assembly)|leiterplatten",
    "PCB assembly": r"\bpcba\b|pcb assembly|smt assembly|bestückung",
    "Injection moulding": r"injection mou?ld|spritzguss",
    "3D printing": r"3d[ -]print|additive manufactur|3d-druck",
    "Box build": r"box[ -]build|system integration",
}
CERTS = {
    "ISO 9001": r"iso[ -]?9001", "ISO 13485": r"iso[ -]?13485", "ISO 14001": r"iso[ -]?14001",
    "AS9100": r"\bas[ -]?9100|\ben[ -]?9100", "IATF 16949": r"iatf[ -]?16949",
    "IPC/WHMA-A-620": r"whma[- /]*a?[- ]?620|ipc[- ]a[- ]620", "IPC-A-610": r"ipc[- ]a[- ]610",
}
MATERIALS = {
    "Aluminium": r"alumin(i)?um", "Stainless steel": r"stainless", "Steel": r"\b(mild|carbon) steel",
    "Titanium": r"titanium", "Plastics": r"\bplastics?\b|\bnylon\b|\babs\b|\bdelrin\b|\bpom\b",
    "Carbon fibre": r"carbon[ -]fib",
}
MOQ = re.compile(r"(no moq|no minimum order(?: quantit\w+| value)?|moq(?: of|:| is| from| as low as)? ?\d+(?: ?(?:pcs|pieces|units|sets|piece))?|"
                 r"minimum order quantity(?: of| is|:)? ?\d+(?: ?(?:pcs|pieces|units|sets|piece))?|no minimums?\b|keine mindestbestellmenge)", re.I)
# Links only. No review text is copied.
REVIEWS = {
    "Xometry": "https://www.trustpilot.com/review/xometry.com",
    "Protolabs Network (Hubs)": "https://www.trustpilot.com/review/hubs.com",
}


def fetch(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en", "Accept-Encoding": "gzip"})
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read(2_000_000)
            if r.headers.get("Content-Encoding") == "gzip":
                raw = gzip.decompress(raw)
            return r.geturl(), raw.decode("utf-8", "replace")
    except Exception:
        return None, ""


def text_of(page):
    page = re.sub(r"(?is)<(script|style|svg)\b.*?</\1>", " ", page)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", page)))


def inner_links(base, page):
    host = urllib.parse.urlparse(base).netloc
    out = []
    for href in re.findall(r'href=["\']([^"\'#]+)', page):
        u = urllib.parse.urljoin(base, href)
        p = urllib.parse.urlparse(u)
        if p.netloc == host and not re.search(r"blog|news|article|guide|knowledge|resource", p.path, re.I) and re.search(r"about|contact|impress|quality|certif|capabilit|service", p.path, re.I) and u not in out:
            out.append(u)
    return out[:5]


def collect(row):
    final, page = fetch(row["url"])
    if not final or len(text_of(page)) < 300:
        return row["name"], None
    title = re.search(r"(?is)<title[^>]*>(.*?)</title>", page)
    TITLES[row["name"]] = html.unescape(title.group(1).strip())[:80] if title else ""
    pages = [(final, text_of(page))]
    for link in inner_links(final, page):
        u, p = fetch(link)
        if u:
            pages.append((u, text_of(p)))

    def found(patterns):
        hits = []
        for label, rx in patterns.items():
            for url, text in pages:
                if re.search(rx, text, re.I):
                    hits.append({"name": label, "source": url})
                    break
        return hits

    host = urllib.parse.urlparse(final).netloc
    gallery = None
    for href in re.findall(r'href=["\']([^"\'#]+)', page):
        u = urllib.parse.urljoin(final, href)
        p = urllib.parse.urlparse(u)
        if p.netloc == host and re.search(r"/(gallery|portfolio|our-work|showcase|case-stud|products?|projects)", p.path, re.I) and not re.search(r"\.(css|js|png|jpe?g|webp|svg|ico|pdf)$", p.path, re.I):
            gallery = u
            break
    moq = next(({"text": m.group(1), "source": u} for u, t in pages if (m := MOQ.search(t))), None)
    city_page = next((u for u, t in pages if row["city"].lower() in t.lower()), None)
    processes = found(PROCESSES)
    if not processes:
        return row["name"], None
    return row["name"], {
        "name": row["name"], "website": final, "city": row["city"], "country": row["country"],
        "lat": float(row["lat"]), "lng": float(row["lng"]),
        "citySource": city_page,
        "processes": processes, "certificates": found(CERTS), "materials": found(MATERIALS), "moq": moq,
        "reviews": REVIEWS.get(row["name"]), "gallery": gallery,
        "checked": datetime.date.today().isoformat(),
    }


def main():
    rows = list(csv.DictReader(open(pathlib.Path(__file__).with_name("seeds.tsv"), encoding="utf-8"), delimiter="\t"))
    with ThreadPoolExecutor(10) as pool:
        results = list(pool.map(collect, rows))
    vendors = [v for _, v in results if v]
    out = ROOT / "site/assets/vendors.json"
    out.write_text(json.dumps(vendors, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(vendors)} of {len(rows)} kept; countries: {len({v['country'] for v in vendors})}")
    (pathlib.Path(sys.argv[1]).write_text("\n".join(f"{n} | {t}" for n, t in TITLES.items())) if len(sys.argv) > 1 else None)
    print("left out:", ", ".join(n for n, v in results if not v))
    print("city not on their pages:", sum(1 for v in vendors if not v["citySource"]))
    print("with MOQ:", [(v["name"], v["moq"]["text"]) for v in vendors if v["moq"]])


if __name__ == "__main__":
    main()
