"""Build a portable offline page, a minimal Pages zip, an album and the full project."""

import argparse
import base64
from hashlib import sha256
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
import struct
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "dist/index.html"
COVER = PAGE.with_name("yuchu-social-preview.jpg")
SITE = "https://nu0txer.github.io/yuchu/"
RELEASE = ROOT.parent / "交付" / "自由步行版"
NOTICES = ("LICENSE", "LICENSES/CC-BY-NC-SA-4.0.txt", "LICENSING.md")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def record(name):
    return json.loads((ROOT / name).read_text(encoding="utf8"))


class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.canonical = []

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "meta":
            name = fields.get("property") or fields.get("name")
            if name:
                check(name not in self.meta, "Duplicate metadata: " + name)
                self.meta[name] = fields.get("content")
        for key, value in attrs:
            if key == "href" and tag == "link" and fields.get("rel") == "canonical":
                self.canonical.append(value)
            elif key == "href" and tag == "a":
                check(value.startswith("https://"), value)
            elif tag == "use" and key == "href":
                # SVG fragment references stay inside the offline document.
                check(value == "#routeGlyph", value)
            elif key in {"src", "href", "srcset", "poster", "data-src"}:
                check(not value or value.startswith("data:"), value)


def check_site():
    check(set(PAGE.parent.iterdir()) == {PAGE, COVER}, "Expected only index.html and the social preview")
    check(all(p.is_file() and p.resolve() == p for p in (PAGE, COVER)), "Unexpected link")
    check(COVER.read_bytes().startswith(b"\xff\xd8\xff") and COVER.stat().st_size < 1_000_000, "Invalid JPEG")
    text = PAGE.read_bytes().decode("utf8")
    parser = SiteParser()
    parser.feed(text)
    parser.close()
    meta = parser.meta
    check(parser.canonical == [SITE] and meta["og:url"] == SITE, "Wrong public URL")
    check(meta["og:title"] == meta["twitter:title"] and f'<title>{meta["og:title"]}</title>' in text,
          "Share title differs from page title")
    check(meta["description"] and meta["description"] == meta["og:description"] == meta["twitter:description"],
          "Inconsistent descriptions")
    check(meta["og:image"] == meta["twitter:image"] == SITE + COVER.name, "Wrong cover URL")
    check(meta["og:image:alt"] and meta["og:image:alt"] == meta["twitter:image:alt"], "Missing cover caption")
    check((meta["og:image:type"], meta["og:image:width"], meta["og:image:height"]) == ("image/jpeg", "1280", "640")
          and meta["twitter:card"] == "summary_large_image", "Wrong preview format")
    check(text.count('id="routeGlyph"') == 1, "Missing or duplicate route icon")
    payload = re.findall(r'<script id="data" type="text/plain">([A-Za-z0-9+/=]+)</script>', text)
    check(len(payload) == 1, "Missing or duplicated model")
    source = re.findall(r'<script id="webSource" type="text/plain">([A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+)</script>', text)
    check(len(source) == 1, "Missing or duplicated source bundle")
    page_code = text.replace(payload[0], "", 1).replace(source[0], "", 1).lower()
    check(all(k not in page_code for k in ("file://", ":\\", "stjz", "<iframe", "@import")),
          "Unexpected local path or external dependency")
    # Match the browser function but allow GLSL texelFetch in the shadow shader.
    check(not re.search(r"\b(fetch|xmlhttprequest|websocket|eventsource)\s*\(", page_code),
          "Unexpected network call")
    model = base64.b64decode(payload[0], validate=True)
    check(struct.unpack("<4sII", model[:12]) == (b"glTF", 2, len(model)), "Invalid model")
    meta = json.loads(model[20:20 + struct.unpack_from("<I", model, 12)[0]])
    check(not meta.get("images") and all("uri" not in item for item in meta["buffers"]),
          "External model data")
    check(model == (ROOT / "yuhuai.glb").read_bytes(), "The site embeds a different model")
    before, after = (base64.b64decode(part, validate=True) for part in source[0].split("."))
    expected = (*NOTICES, "SOURCE.md", "views.json", "src/build.py", "src/template.html",
                "src/outskirts.js", "src/renderer.js", "src/webgl.js", "src/footing.js",
                "src/foot.js", "src/control.js", "yuhuai.glb")
    with ZipFile(BytesIO(before + model + after)) as web:
        check(sorted(web.namelist()) == sorted(expected), "Unexpected web source files")
        for name in expected:
            data = model if name == "yuhuai.glb" else (ROOT/name).read_text(encoding="utf8").encode("utf8")
            check(web.read(name) == data, "Stale web source: " + name)
    check('id="sourceZip"' in text and 'id="stamp"' in text, "Missing source download")
    check("<title>聿初｜汕头市聿怀初级中学三维校园漫游</title>" in text, "Wrong title")
    check(digest(PAGE) == record("inspection/browser/report.json")["htmlSha256"], "Retest the site")
    print("Verified dist/index.html", PAGE.stat().st_size, digest(PAGE))


def project_files():
    top = (".gitignore .gitattributes deploy/pages.yml.example README.md BUILD.md SOURCE.md 取景依据.md "
           "街坊实景复核.md 街区与楼位复核.md 校园实拍复核2025-2026.md 街景与航拍复核2025-2026.md "
           "建筑照片索引.md 航拍复查2023-2024.md 道路与地面复核.md 场地校核.md 航拍视频候选.md 验收记录.md requirements.txt package.json "
           "步行远景复核.md inspection/outskirts/walk.blend "
           "pnpm-lock.yaml views.json yuhuai.glb yuhuai.blend dist/index.html")
    files = {name: ROOT / name for name in (*top.split(), *NOTICES)}
    files[COVER.relative_to(ROOT).as_posix()] = COVER
    # Explicit directories, with local QA images and code kept out of dist.
    rules = {
        "src": {".html", ".py", ".js"},
        "tests": {".cjs", ".py", ".json"},
        "renders": {".png", ".jpg", ".json", ".html"},
        "previews": {".png"},
        "comparisons": {".json", ".png", ".jpg", ".html"},
        "inspection": {".json", ".html", ".jpg", ".png", ".glb"},
    }
    for folder, allowed in rules.items():
        for file in (ROOT / folder).rglob("*"):
            if file.is_file() and file.suffix in allowed and "__pycache__" not in file.parts:
                files[file.relative_to(ROOT).as_posix()] = file
    for key, file in files.items():
        check(file.is_file() and file.resolve() == file and file.stat().st_size > 0, key)
        if file.suffix == ".md":
            for name in re.findall(r"\]\(([^)\n]+)\)", file.read_text(encoding="utf8")):
                if not name.startswith(("http://", "https://", "#")):
                    check(name.split("#")[0] in files, f"Missing link {key} -> {name}")
    return dict(sorted(files.items()))


def check_artifacts(files):
    blender = record("inspection/blender.json")
    gallery = record("renders/cycles.json")
    studies = record("renders/studies.json")
    geometry = record("inspection/geometry.json")
    browser = record("inspection/browser/report.json")
    clearance = record("inspection/clearance.json")
    check(browser["passed"] and not browser["quick"] and not browser["errors"], "Browser test failed")
    check(clearance["html"] == geometry["htmlSha256"] == digest(PAGE), "Site mismatch")
    check(blender["blend"] == gallery["blend"] == digest(files["yuhuai.blend"]), "Blender mismatch")
    check(len({digest(files["yuhuai.glb"]), geometry["sha256"], blender["glb"], gallery["glb"],
               studies["glb"], browser["modelSha256"], clearance["glb"],
               record("inspection/three/report.json")["fileSha256"]}) == 1, "Model mismatch")
    site = record("comparisons/site/cameras.json")
    grade = record("inspection/site_grade.json")
    check(grade["glb"] == geometry["sha256"] == site["right"]["sha256"], "Stale survey")
    check(grade["lines"] >= 106 and not grade["failures"], "Unexpected site grade")
    check(site["left"]["sha256"] == digest(files["inspection/before-site/yuhuai.glb"]), "Previous model")
    check(len(site["shots"]) == 13 and "comparisons/site/index.html" in files, "Missing site views")
    check("inspection/profiles.html" in files, "Missing profiles")
    for frame in site["shots"]:
        check(digest(files["comparisons/site/" + frame["filename"]]) == frame["sha256"], frame["filename"])
    traces = record("inspection/profiles-browser/report.json")
    check(traces["glb"] == geometry["sha256"] and traces["passed"], "Retest profiles")
    check(traces["htmlSha256"] == digest(files["inspection/profiles.html"]), "Stale profiles page")
    check(all(c["lines"] == grade["lines"] and not c["errors"] for c in traces["checks"]), "Profile coverage")
    district = record("inspection/neighborhood/cameras.json")
    check(district["left"]["sha256"] == digest(files["inspection/before-streets/yuhuai.glb"]), "Street baseline")
    check(district["right"]["sha256"] == geometry["sha256"] and len(district["shots"]) == 6, "Stale comparison")
    check(district["overviewSha256"] == digest(files["inspection/neighborhood/overview.jpg"]), "Wrong preview")
    for frame in district["shots"]:
        check(digest(files["inspection/neighborhood/" + frame["filename"]]) == frame["sha256"], frame["filename"])
    boundaries = record("inspection/district-geometry.json")
    check(boundaries["passed"] and boundaries["glb"] == geometry["sha256"]
          and boundaries["baseline"] == district["left"]["sha256"], "Retest district geometry")
    street = record("inspection/street/report.json")
    check(len(street["profiles"]) == 4 and street["clearance"]["ticks"] == 1001, "Street coverage")
    for profile in street["profiles"]:
        check(len(profile["stations"]) == 6, "Street stops")
        for shot in profile["stations"]:
            check(shot["sha256"] == digest(files["inspection/street/" + shot["file"]]), shot["file"])
    check(street["passed"] and not street["errors"] and street["htmlSha256"] == digest(PAGE), "Retest street")
    terrain = record("inspection/foot/terrain.json")
    source = files["src/footing.js"].read_text(encoding="utf8")
    check(terrain["passed"] and terrain["glb"] == geometry["sha256"] and
          terrain["solver"] == sha256(source.encode()).hexdigest(), "Retest terrain")
    check(len(terrain["routes"]) >= 5 and len(terrain["stops"]) >= 11 and
          terrain["clearance"]["min"] >= terrain["radius"], "Walking clearance")
    walk = record("inspection/foot/report.json")
    fixes = "inspection/walkfix/"
    replay, grade_walk, contact, grid, touch = [
        record(fixes + name + ".json") for name in ("report", "grade", "edge", "grid", "touch")
    ]
    check(all(r["passed"] for r in (replay, grade_walk, contact, grid, touch)), "Retest walk repairs")
    check(grid["glb"] == grade_walk["glb"] == contact["glb"] == geometry["sha256"]
          and grid["solver"] == grade_walk["solver"] == terrain["solver"]
          and grid["source"] == contact["source"] == digest(files["src/outskirts.js"]), "Walk source mismatch")
    check(grid["near"] >= terrain["radius"] and grid["restored"] > 850000
          and len(grade_walk["ramp"]) == 8 and len(grade_walk["replay"]) == 7, "Walking coverage")
    check(touch["htmlSha256"] == replay["htmlSha256"] == geometry["htmlSha256"]
          and not touch["errors"] and not replay["errors"], "Stale walk replay")
    check(len(touch["buttons"]) == 6 and len(touch["arrows"]) >= 16 and len(touch["layout"]) >= 3,
          "Retest touch interaction")
    check(len(replay["shots"]) == 11 and fixes + "index.html" in files, "Missing walk comparisons")
    for shot in replay["shots"]:
        for variant in ("old", "now"):
            key = fixes + f"{shot['id']}-{variant}.jpg"
            check(shot[variant] == digest(files[key]), key)
    for shot in touch["shots"]:
        check(shot["sha256"] == digest(files[fixes + shot["file"]]), shot["file"])
    trail = record("inspection/foot/path.json")
    edge = record("inspection/outskirts/blender.json")
    background = record("inspection/outskirts/report.json")
    check(edge["passed"] and background["passed"] and not background["errors"], "Retest distant scenery")
    check(background["source"] == edge["source"] == digest(files["src/outskirts.js"])
          and background["glb"] == edge["glb"] == geometry["sha256"]
          and background["htmlSha256"] == geometry["htmlSha256"], "Stale street views")
    check(edge["blend"] == digest(files["inspection/outskirts/walk.blend"])
          and edge["original"] == blender["blend"]
          and edge["groups"] == background["geometry"]["groups"]
          and edge["triangles"] == background["geometry"]["triangles"], "Walking scene mismatch")
    check(len(background["shots"]) == 8 and "inspection/outskirts/index.html" in files
          and background["overview"] == digest(files["inspection/outskirts/overview.jpg"]), "Street comparison")
    for frame in background["shots"]:
        for variant in ("old", "now"):
            key = f"inspection/outskirts/{frame['id']}-{variant}.jpg"
            check(frame[variant] == digest(files[key]), key)
    for suite in ("mobilefix", "repairs"):
        result = record(f"inspection/{suite}/report.json")
        check(result["passed"] and not result["errors"] and result["htmlSha256"] == digest(PAGE),
              f"Retest {suite}")
        for shot in result["shots"]:
            check(shot["sha256"] == digest(files[f"inspection/{suite}/" + shot["file"]]), shot["file"])
        if suite == "mobilefix":
            check(len(result["layout"]) >= 10 and len(result["photos"]) == 3
                  and result["quickTaps"] == 8, "Mobile coverage")
        else:
            check(result["glb"] == geometry["sha256"], "Retest ground views")
    for result in (walk, trail):
        check(result["passed"] and not result["errors"] and result["htmlSha256"] == digest(PAGE),
              "Retest first-person controls and the field route")
    check({p["id"] for p in walk["profiles"]} == {"desktop", "portrait", "landscape", "software"},
          "Missing walking profiles")
    check(len(trail["waypoints"]) == len(terrain["routes"][0]["path"]), "Incomplete route")
    for node, (x, z) in zip(trail["waypoints"], terrain["routes"][0]["path"]):
        check(abs(node["x"] - x) < .065 and abs(node["z"] - z) < .065, "Incorrect field route")
    for shot in trail["shots"] + [s for p in walk["profiles"] for s in p["images"]]:
        check(shot["sha256"] == digest(files["inspection/foot/" + shot["file"]]), shot["file"])
    nav = record("inspection/navigation/report.json")
    check(nav["htmlSha256"] == digest(PAGE) and nav["passed"] and not nav["errors"], "Retest navigation")
    check(len(nav["profiles"]) >= 3, "Missing navigation profiles")
    for rnd, target in [(1, "inspection/mass.glb"), (2, "yuhuai.glb")]:
        comp = record(f"comparisons/round{rnd}/cameras.json")
        check(comp["left"]["sha256"] == digest(files["inspection/baseline/initial.glb"]), "Original model")
        check(comp["right"]["sha256"] == digest(files[target]), target)
        check(len(comp["shots"]) == (2 if rnd == 1 else 10), "Missing comparisons")
        for frame in comp["shots"]:
            check(f"comparisons/round{rnd}/" + frame["filename"] in files, frame["filename"])
    for folder, data, n in [("renders", gallery, 10), ("renders", studies, 5), ("previews", geometry, 15)]:
        check(len(data["frames"]) == n, "Expected more renders")
        for frame in data["frames"]:
            key = folder + "/" + frame["file"]
            check(digest(files[key]) == frame["sha256"], key)
    check("renders/index.html" in files and "inspection/index.html" in files, "Missing local gallery")


def archive(name, files):
    output = RELEASE / name
    with ZipFile(output, "w") as z:
        for key, file in files.items():
            compression = ZIP_STORED if file.suffix in (".png", ".jpg", ".blend") else ZIP_DEFLATED
            z.write(file, key, compress_type=compression)
    with ZipFile(output) as z:
        check(z.namelist() == list(files), "Archive paths differ")
        check(z.testzip() is None, "Archive CRC error")
        for key, file in files.items():
            check(z.read(key) == file.read_bytes(), key)
    print(output.name, len(files), "files", output.stat().st_size, "bytes")
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-site", action="store_true")
    args = parser.parse_args()
    check_site()
    if args.check_site:
        return
    files = project_files()
    check_artifacts(files)
    RELEASE.mkdir(exist_ok=True, parents=True)
    stand = RELEASE / "聿初_2019校园_离线版.html"
    stand.write_bytes(PAGE.read_bytes())
    check(digest(stand) == digest(PAGE), "Offline file mismatch")
    outputs = [
        stand,
        archive("yuhuai-pages.zip", {PAGE.name: PAGE, COVER.name: COVER}),
        archive("聿初_高清图集.zip", {k: f for k, f in files.items()
                                   if k in NOTICES or k.startswith(("previews/", "renders/"))}),
        archive("聿初_完整工程.zip", {"Yuhuai/" + k: f for k, f in files.items()}),
    ]
    (RELEASE / "SHA256SUMS.txt").write_text(
        "".join(digest(f) + "  " + f.name + "\n" for f in outputs), encoding="utf8"
    )
    print("All verified.", len(files), "project files")


if __name__ == "__main__":
    main()
