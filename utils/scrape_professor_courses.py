"""Scrape SJSU professor courses from the class schedule and upsert Supabase.

It reads the public schedule page, whose table already lists each section's
course and instructor. Several sections of the same course collapse into one
professor-and-course pair. Staff and blank instructors are left out. The JSON
file is a snapshot of that pass. The same rows are then upserted into
public.professors and public.professor_courses.

The service-role key bypasses row-level security. Keep it in .env.local.
Do not prefix it with NEXT_PUBLIC_.

The schedule is a single HTML page, so this script makes one request and
does not use Playwright. Pass --url for an archived term. A full run replaces
that term's course rows. --prefix limits the replacement to those subjects.
--limit only upserts a sample and does not delete other rows.

Setup:
  python -m pip install -r utils/requirements.txt
  Copy the project URL and service-role key into .env.local.

Examples:
  python utils/scrape_professor_courses.py
  python utils/scrape_professor_courses.py --prefix CS
  python utils/scrape_professor_courses.py --prefix CS --limit 5 --output utils/data/professor-course-sample.json
  python utils/scrape_professor_courses.py --url https://www.sjsu.edu/classes/schedules/archive/summer-2025.php
  python utils/scrape_professor_courses.py --skip-supabase
  python utils/scrape_professor_courses.py --self-test
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

from bs4 import BeautifulSoup

SCHEDULE_URL = "https://www.sjsu.edu/classes/schedules/fall-2026.php"
ROOT = Path(__file__).resolve().parents[1]
OUTPUT_PATH = Path(__file__).resolve().parent / "data" / "professor-courses.json"
SCHOOL = "San José State University"
BATCH_SIZE = 200
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
TERM_RE = re.compile(r"\b(Fall|Spring|Summer|Winter)\s+(\d{4})\b", re.I)
SECTION_RE = re.compile(r"^(.+?)\s*\(Section\s+[^)]+\)$", re.I)
SKIP_NAMES = {"staff", "tba", "to be announced"}


def clean(value: str | None) -> str | None:
    if value is None:
        return None
    text = re.sub(r"\s+", " ", value.replace("\xa0", " ")).strip()
    return text or None


def course_code(cell) -> str | None:
    link = cell.find("a", href=True)
    if link is not None:
        query = parse_qs(urlparse(link["href"]).query)
        subject = clean((query.get("filter[27]") or [None])[0])
        number = clean((query.get("filter[29]") or [None])[0])
        if subject and number:
            return f"{subject.upper()} {number.upper()}"
    text = clean(cell.get_text(" ", strip=True))
    if text is None:
        return None
    match = SECTION_RE.match(text)
    if match is None:
        return None
    return clean(match.group(1).upper())


def instructors(cell) -> list[dict]:
    found: list[dict] = []
    seen: set[str] = set()
    links = cell.find_all("a", href=True)
    if links:
        for link in links:
            email = None
            href = link["href"]
            if href.lower().startswith("mailto:"):
                email = clean(href.split(":", 1)[1].split("?", 1)[0].lower())
            name = clean(link.get_text(" ", strip=True))
            if name is None or name.lower() in SKIP_NAMES:
                continue
            key = email or name.lower()
            if key in seen:
                continue
            seen.add(key)
            found.append({"name": name, "email": email})
        return found

    name = clean(cell.get_text(" ", strip=True))
    if name is None or name.lower() in SKIP_NAMES:
        return []
    return [{"name": name, "email": None}]


def parse_term(soup: BeautifulSoup, page_url: str) -> str | None:
    title = soup.title.get_text(" ", strip=True) if soup.title else ""
    match = TERM_RE.search(title)
    if match:
        return f"{match.group(1).title()} {match.group(2)}"
    slug = Path(urlparse(page_url).path).stem.replace("-", " ")
    match = TERM_RE.search(slug)
    if match:
        return f"{match.group(1).title()} {match.group(2)}"
    return None


def parse_sections(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    table = soup.select_one("table#classSchedule")
    if table is None:
        raise SystemExit("Schedule page has no classSchedule table.")
    sections: list[dict] = []
    for row in table.select("tbody tr"):
        cells = row.find_all("td")
        if len(cells) < 10:
            continue
        code = course_code(cells[0])
        title = clean(cells[3].get_text(" ", strip=True))
        if code is None or title is None:
            continue
        for instructor in instructors(cells[9]):
            sections.append(
                {
                    "code": code,
                    "title": title,
                    "name": instructor["name"],
                    "email": instructor["email"],
                }
            )
    return sections


def teaching_rows(sections: list[dict], prefixes: list[str] | None, limit: int | None) -> list[dict]:
    wanted = {prefix.upper() for prefix in prefixes} if prefixes else None
    professors: dict[str, dict] = {}
    for section in sections:
        subject = section["code"].split(" ", 1)[0]
        if wanted is not None and subject not in wanted:
            continue
        key = section["email"] or section["name"].lower()
        professor = professors.get(key)
        if professor is None:
            professor = {
                "name": section["name"],
                "email": section["email"],
                "courses": {},
            }
            professors[key] = professor
        course = professor["courses"].get(section["code"])
        if course is None:
            professor["courses"][section["code"]] = {
                "code": section["code"],
                "title": section["title"],
                "sections": 1,
            }
        else:
            course["sections"] += 1

    rows = []
    for professor in professors.values():
        courses = sorted(professor["courses"].values(), key=lambda course: course["code"])
        rows.append(
            {
                "name": professor["name"],
                "email": professor["email"],
                "courses": courses,
            }
        )
    rows.sort(key=lambda professor: (professor["name"].lower(), professor["email"] or ""))
    if limit is not None:
        return rows[:limit]
    return rows


def write_snapshot(path: Path, page_url: str, term: str | None, professors: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    snapshot = {
        "source": page_url,
        "term": term,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "professor_count": len(professors),
        "professors": professors,
    }
    path.write_text(json.dumps(snapshot, indent=2) + "\n", encoding="utf-8")


def load_env_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        if stripped.startswith("export "):
            stripped = stripped[len("export ") :]
        key, value = stripped.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def supabase_env() -> tuple[str, str]:
    load_env_file(ROOT / ".env.local")
    load_env_file(ROOT / ".env")
    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").strip()
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not service_key:
        raise SystemExit(
            "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local."
        )
    return url, service_key


def match_key(professor: dict) -> str:
    email = (professor.get("email") or "").strip().lower()
    if email:
        return email
    return "name:" + professor["name"].strip().lower()


def professor_rows(professors: list[dict], updated_at: str) -> list[dict]:
    rows = []
    for professor in professors:
        name = professor["name"].strip()
        if not name or len(name) > 120:
            continue
        email = (professor.get("email") or "").strip().lower() or None
        rows.append(
            {
                "match_key": match_key(professor),
                "name": name,
                "email": email,
                "school": SCHOOL,
                "updated_at": updated_at,
            }
        )
    return rows


def course_rows(
    professors: list[dict],
    ids_by_key: dict[str, str],
    term: str,
    source_url: str,
    updated_at: str,
) -> list[dict]:
    rows = []
    for professor in professors:
        professor_id = ids_by_key.get(match_key(professor))
        if professor_id is None:
            continue
        for course in professor["courses"]:
            code = course["code"].strip()
            title = course["title"].strip()
            if not code or not title or len(code) > 40 or len(title) > 200:
                continue
            rows.append(
                {
                    "professor_id": professor_id,
                    "term": term,
                    "code": code,
                    "title": title,
                    "sections": course["sections"],
                    "source_url": source_url,
                    "updated_at": updated_at,
                }
            )
    return rows


def supabase_request(url: str, service_key: str, path: str, method: str, payload=None, prefer: str | None = None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    request = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/{path}",
        data=data,
        method=method,
        headers=headers,
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            body = response.read()
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise SystemExit(f"Supabase returned {error.code}: {detail}") from error
    if not body:
        return None
    return json.loads(body.decode("utf-8"))


def upsert_batches(url: str, service_key: str, table: str, conflict: str, rows: list[dict]) -> list[dict]:
    saved: list[dict] = []
    for start in range(0, len(rows), BATCH_SIZE):
        batch = rows[start : start + BATCH_SIZE]
        result = supabase_request(
            url,
            service_key,
            f"{table}?on_conflict={quote(conflict, safe=',')}",
            "POST",
            batch,
            "resolution=merge-duplicates,return=representation",
        )
        if isinstance(result, list):
            saved.extend(result)
    return saved


def delete_term_courses(url: str, service_key: str, term: str, prefixes: list[str] | None) -> None:
    filters = [f"term=eq.{quote(term)}"]
    if prefixes:
        likes = ",".join(f"code.like.{quote(prefix + ' ')}*" for prefix in prefixes)
        filters.append(f"or=({likes})")
    supabase_request(url, service_key, "professor_courses?" + "&".join(filters), "DELETE")


def load_supabase(
    professors: list[dict],
    term: str,
    source_url: str,
    prefixes: list[str] | None,
    replace_term: bool,
) -> None:
    url, service_key = supabase_env()
    updated_at = datetime.now(timezone.utc).isoformat()
    people = professor_rows(professors, updated_at)
    if not people:
        raise SystemExit("No professors to load.")
    saved = upsert_batches(url, service_key, "professors", "match_key", people)
    ids_by_key = {row["match_key"]: row["id"] for row in saved}
    if replace_term:
        delete_term_courses(url, service_key, term, prefixes)
    courses = course_rows(professors, ids_by_key, term, source_url, updated_at)
    if courses:
        upsert_batches(url, service_key, "professor_courses", "professor_id,term,code", courses)
    print(
        f"Upserted {len(saved)} professors and {len(courses)} courses into Supabase.",
        file=sys.stderr,
        flush=True,
    )


def fetch_html(page_url: str) -> str:
    request = urllib.request.Request(page_url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        charset = response.headers.get_content_charset() or "utf-8"
        return response.read().decode(charset, errors="replace")


def parse_prefix_arg(value: str | None) -> list[str] | None:
    if not value:
        return None
    prefixes = [part.strip().upper() for part in value.split(",") if part.strip()]
    if not prefixes:
        raise SystemExit("--prefix needs at least one subject, such as CS.")
    return prefixes


SAMPLE_HTML = """
<html>
  <head><title>Fall 2026 | Class Schedules</title></head>
  <body>
    <table id="classSchedule">
      <tbody>
        <tr>
          <td><a href="https://catalog.sjsu.edu/content.php?filter%5B27%5D=CS&filter%5B29%5D=146">CS 146 (Section 01)</a></td>
          <td>1</td><td>In Person</td><td>Data Structures</td><td></td><td>3.0</td><td>LEC</td><td>MW</td><td>09:00AM-10:15AM</td>
          <td><a href="mailto:ada.lovelace@sjsu.edu">Ada Lovelace</a></td>
        </tr>
        <tr>
          <td><a href="https://catalog.sjsu.edu/content.php?filter%5B27%5D=CS&filter%5B29%5D=146">CS 146 (Section 02)</a></td>
          <td>2</td><td>In Person</td><td>Data Structures</td><td></td><td>3.0</td><td>LEC</td><td>TR</td><td>09:00AM-10:15AM</td>
          <td><a href="mailto:ada.lovelace@sjsu.edu">Ada Lovelace</a></td>
        </tr>
        <tr>
          <td><a href="https://catalog.sjsu.edu/content.php?filter%5B27%5D=CS&filter%5B29%5D=151">CS 151 (Section 01)</a></td>
          <td>3</td><td>In Person</td><td>Object-Oriented Design</td><td></td><td>3.0</td><td>LEC</td><td>MW</td><td>12:00PM-01:15PM</td>
          <td>
            <a href="mailto:ada.lovelace@sjsu.edu">Ada Lovelace</a>
            <a href="mailto:grace.hopper@sjsu.edu">Grace Hopper</a>
          </td>
        </tr>
        <tr>
          <td><a href="https://catalog.sjsu.edu/content.php?filter%5B27%5D=MATH&filter%5B29%5D=19">MATH 19 (Section 01)</a></td>
          <td>4</td><td>In Person</td><td>Precalculus</td><td></td><td>5.0</td><td>LEC</td><td>MW</td><td>08:00AM-09:15AM</td>
          <td><a href="mailto:grace.hopper@sjsu.edu">Grace Hopper</a></td>
        </tr>
        <tr>
          <td><a href="https://catalog.sjsu.edu/content.php?filter%5B27%5D=CS&filter%5B29%5D=49J">CS 49J (Section 01)</a></td>
          <td>5</td><td>In Person</td><td>Programming in Java</td><td></td><td>2.0</td><td>LEC</td><td>F</td><td>10:00AM-11:50AM</td>
          <td>Staff</td>
        </tr>
        <tr>
          <td><a href="https://catalog.sjsu.edu/content.php?filter%5B27%5D=CS&filter%5B29%5D=160">CS 160 (Section 01)</a></td>
          <td>6</td><td>In Person</td><td>Software Engineering</td><td></td><td>3.0</td><td>LEC</td><td>MW</td><td>01:30PM-02:45PM</td>
          <td>
            <a href="mailto:grace.hopper@sjsu.edu">Grace Hopper</a>
            <a href="mailto:grace.hopper@sjsu.edu">Grace Hopper</a>
          </td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
"""


def self_test() -> None:
    soup = BeautifulSoup(SAMPLE_HTML, "html.parser")
    assert parse_term(soup, SCHEDULE_URL) == "Fall 2026"
    sections = parse_sections(SAMPLE_HTML)
    assert len(sections) == 6
    professors = teaching_rows(sections, None, None)
    by_email = {professor["email"]: professor for professor in professors}
    ada = by_email["ada.lovelace@sjsu.edu"]
    assert [course["code"] for course in ada["courses"]] == ["CS 146", "CS 151"]
    assert ada["courses"][0]["sections"] == 2
    grace = by_email["grace.hopper@sjsu.edu"]
    assert [course["code"] for course in grace["courses"]] == ["CS 151", "CS 160", "MATH 19"]
    assert grace["courses"][2]["sections"] == 1
    assert all(professor["name"] != "Staff" for professor in professors)
    cs_only = teaching_rows(sections, ["CS"], None)
    assert all(
        course["code"].startswith("CS ")
        for professor in cs_only
        for course in professor["courses"]
    )
    assert "grace.hopper@sjsu.edu" in {professor["email"] for professor in cs_only}
    rows = professor_rows(professors, "2026-12-01T00:00:00+00:00")
    assert {row["match_key"] for row in rows} == {
        "ada.lovelace@sjsu.edu",
        "grace.hopper@sjsu.edu",
    }
    ids = {row["match_key"]: "professor-" + row["match_key"] for row in rows}
    courses = course_rows(professors, ids, "Fall 2026", SCHEDULE_URL, "2026-12-01T00:00:00+00:00")
    assert len(courses) == 5
    print("self-test ok", file=sys.stderr)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=SCHEDULE_URL, help="Class schedule page. Default: Fall 2026.")
    parser.add_argument(
        "--prefix",
        default=None,
        help="Subject to keep, such as CS. Comma-separated for more than one. Default: every subject.",
    )
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH, help="JSON file to write.")
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Stop after this many professors. Useful for a sample of the JSON shape.",
    )
    parser.add_argument("--self-test", action="store_true", help="Check the parser against sample HTML and exit.")
    parser.add_argument(
        "--skip-supabase",
        action="store_true",
        help="Write the JSON snapshot only.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if args.self_test:
        self_test()
        return
    if args.limit is not None and args.limit < 1:
        raise SystemExit("--limit must be at least 1")
    if not args.skip_supabase:
        supabase_env()
    prefixes = parse_prefix_arg(args.prefix)
    html = fetch_html(args.url)
    term = parse_term(BeautifulSoup(html, "html.parser"), args.url)
    professors = teaching_rows(parse_sections(html), prefixes, args.limit)
    write_snapshot(args.output, args.url, term, professors)
    course_count = sum(len(professor["courses"]) for professor in professors)
    print(
        f"Wrote {len(professors)} professors and {course_count} courses to {args.output}",
        file=sys.stderr,
        flush=True,
    )
    if args.skip_supabase:
        return
    if not term:
        raise SystemExit("Schedule page has no term, so Supabase was not updated.")
    load_supabase(professors, term, args.url, prefixes, replace_term=args.limit is None)


if __name__ == "__main__":
    main()
