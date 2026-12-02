#!/usr/bin/env python3
"""
snap_backup.py — download all your Snapchat Memories and the snaps
saved in your chats to this device, then
upload them to Google Drive.

Snapchat has no public API for Memories, so this works from your official
data export ("My Data"):

  1. Snapchat app → Settings → My Data → tick "Export your Memories"
     and "Export Chat Media" (plus "Include your Memories" if offered)
     → Submit. Snapchat emails a ZIP (it can take hours to a day or two).
  2. Download that ZIP (links in it expire after ~7 days, so run soon).
  3. python3 snap_backup.py --export ~/Downloads/mydata~123.zip
                            ~/Downloads/mydata~123-2.zip   (all parts)

Re-running is safe: finished items are remembered and skipped.
"""

import argparse
import csv
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
from urllib.parse import parse_qs, urlparse

try:
    import requests
except ImportError:
    sys.exit("This script needs 'requests':  pip install requests")

MEDIA_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".mp4", ".mov"}
STATE_FILE = ".snap_backup_state.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) snap-backup/1.0"


# ---------------------------------------------------------------- parsing ---

def parse_date(s):
    s = (s or "").strip().replace(" UTC", "")
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            pass
    return None


def item_id(link):
    q = parse_qs(urlparse(link).query)
    for key in ("mid", "sid", "uid"):
        if q.get(key):
            return re.sub(r"[^A-Za-z0-9-]", "", q[key][0])[:12] or None
    return hashlib.sha1(link.encode()).hexdigest()[:12]


def entries_from_json(text):
    data = json.loads(text)
    rows = data.get("Saved Media") or data.get("saved_media") or []
    out = []
    for r in rows:
        link = r.get("Download Link") or ""
        direct = r.get("Media Download Url") or ""
        if not (link or direct):
            continue
        out.append({
            "date": parse_date(r.get("Date")),
            "type": r.get("Media Type", ""),
            "location": r.get("Location", ""),
            "link": link,
            "direct": direct,
            "get_mode": False,
            "id": item_id(link or direct),
        })
    return out


def entries_from_html(text):
    out = []
    for row in re.findall(r"<tr>(.*?)</tr>", text, re.S | re.I):
        m = re.search(r"downloadMemories\('([^']+)'\s*,\s*this\s*(?:,\s*(true|false))?",
                      row)
        if not m:
            continue
        cells = [re.sub(r"<[^>]+>", "", c).strip()
                 for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S | re.I)]
        link = unescape(m.group(1))
        out.append({
            "date": parse_date(cells[0] if cells else ""),
            "type": cells[1] if len(cells) > 1 else "",
            "location": cells[2] if len(cells) > 2 else "",
            "link": link,
            "direct": "",
            "get_mode": m.group(2) == "true",
            "id": item_id(link),
        })
    return out


class Export:
    """Reads a Snapchat export from either a .zip or an extracted folder."""

    def __init__(self, path):
        self.path = Path(path).expanduser()
        if not self.path.exists():
            sys.exit(f"Export not found: {self.path}")
        self.zip = zipfile.ZipFile(self.path) if self.path.is_file() else None

    def names(self):
        if self.zip:
            return [n for n in self.zip.namelist() if not n.endswith("/")]
        return [str(p.relative_to(self.path)) for p in self.path.rglob("*") if p.is_file()]

    def read(self, name):
        if self.zip:
            return self.zip.read(name)
        return (self.path / name).read_bytes()

    def find(self, filename):
        return [n for n in self.names() if Path(n).name.lower() == filename]

    def entries(self):
        for name in self.find("memories_history.json"):
            return entries_from_json(self.read(name).decode("utf-8"))
        for name in self.find("memories_history.html"):
            return entries_from_html(self.read(name).decode("utf-8"))
        return []

    def bundled_media(self, folder_word):
        """Media files Snapchat put directly in the export, in a folder whose
        name contains folder_word ("memories" or "chat_media"). Chat media
        files sometimes have no extension, so those are included too."""
        return [n for n in self.names()
                if Path(n).suffix.lower() in MEDIA_EXTS | {""}
                and any(folder_word in d.lower() for d in Path(n).parts[:-1])]


# ------------------------------------------------------------- download ---

def sniff_ext(data):
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if data[:4] == b"PK\x03\x04":
        return ".zip"
    if data[4:8] == b"ftyp":
        return ".mov" if data[8:10] == b"qt" else ".mp4"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return ".bin"


def fetch(session, entry):
    """Return the raw bytes of one memory, trying every link style Snapchat uses."""
    errors = []

    def get(url, **kw):
        r = session.get(url, timeout=120, **kw)
        r.raise_for_status()
        return r.content

    if entry["direct"]:
        try:
            return get(entry["direct"])
        except Exception as e:
            errors.append(f"direct: {e}")

    link = entry["link"]
    if link:
        attempts = ["get", "post"] if entry["get_mode"] else ["post", "get"]
        for how in attempts:
            try:
                if how == "get":
                    return get(link, headers={"X-Snap-Route-Tag": "mem-dmd"})
                base, _, query = link.partition("?")
                r = session.post(base, data=query, timeout=60, headers={
                    "Content-Type": "application/x-www-form-urlencoded"})
                r.raise_for_status()
                cdn = r.text.strip()
                if not cdn.startswith("http"):
                    raise ValueError("unexpected response from Snapchat")
                return get(cdn)
            except Exception as e:
                errors.append(f"{how}: {e}")

    raise RuntimeError("; ".join(errors) or "no download link")


def stamp(path, dt):
    if dt:
        ts = dt.timestamp()
        os.utime(path, (ts, ts))


def save(data, out_dir, entry):
    dt = entry["date"]
    folder = out_dir / (dt.strftime("%Y") if dt else "undated")
    folder.mkdir(parents=True, exist_ok=True)
    base = (dt.strftime("%Y-%m-%d_%H-%M-%S") if dt else "unknown") + "_" + entry["id"]
    saved = []

    ext = sniff_ext(data)
    if ext == ".zip":
        # Snaps with stickers/text come as a zip: the photo/video + an overlay PNG.
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for n in z.namelist():
                if n.endswith("/"):
                    continue
                part = z.read(n)
                tag = "overlay" if "overlay" in n.lower() else "main"
                pext = sniff_ext(part)
                if pext == ".bin":
                    pext = Path(n).suffix or ".bin"
                p = folder / f"{base}_{tag}{pext}"
                p.write_bytes(part)
                saved.append(p)
    else:
        p = folder / f"{base}{ext}"
        p.write_bytes(data)
        saved.append(p)

    for p in saved:
        stamp(p, dt)
    return saved


# ----------------------------------------------------------------- state ---

class State:
    def __init__(self, out_dir):
        self.file = out_dir / STATE_FILE
        self.lock = threading.Lock()
        self.done = set(json.loads(self.file.read_text())) if self.file.exists() else set()

    def mark(self, key):
        with self.lock:
            self.done.add(key)
            tmp = self.file.with_suffix(".tmp")
            tmp.write_text(json.dumps(sorted(self.done)))
            tmp.replace(self.file)


# ------------------------------------------------------------------ main ---

def download_all(export, out_dir, workers):
    out_dir.mkdir(parents=True, exist_ok=True)
    state = State(out_dir)

    # 1) Media already bundled inside the export: copy it out.
    #    - memories/   : Memories (newer exports can include the files)
    #    - chat_media/ : snaps/photos/videos saved in chats
    bundled = 0
    for word, label in (("memories", "Memories"), ("chat_media", "Chats")):
        names = export.bundled_media(word)
        bundled += len(names)
        copied = 0
        for name in names:
            key = "file:" + name
            if key in state.done:
                continue
            data = export.read(name)
            fname = Path(name).name
            if not Path(fname).suffix:
                fname += sniff_ext(data)
            m = re.match(r"(\d{4})-(\d{2})-(\d{2})", fname)
            dest = out_dir / label / (m.group(1) if m else "undated") / fname
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
            if m:
                stamp(dest, datetime(*map(int, m.groups()), tzinfo=timezone.utc))
            state.mark(key)
            copied += 1
        if names:
            print(f"{label}: copied {copied} file(s) from the export "
                  f"({len(names) - copied} already done).")

    # 2) Memories listed with download links.
    entries = export.entries()
    if not entries and not bundled:
        print(f"{export.path.name}: no memories or chat media in this part.")
        return 0

    # Index of everything (date, type, location) for your records.
    if entries:
        with open(out_dir / "memories_index.csv", "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["date_utc", "type", "location", "id"])
            for e in entries:
                w.writerow([e["date"].isoformat() if e["date"] else "", e["type"],
                            e["location"], e["id"]])

    todo = [e for e in entries if "link:" + e["id"] not in state.done]
    print(f"{len(entries)} memories listed, {len(entries) - len(todo)} already "
          f"downloaded, {len(todo)} to go.")
    if not todo:
        return 0

    session = requests.Session()
    session.headers["User-Agent"] = UA
    failed = []
    count = 0

    def work(e):
        last = None
        for attempt in range(4):
            try:
                save(fetch(session, e), out_dir / "Memories", e)
                state.mark("link:" + e["id"])
                return None
            except Exception as ex:
                last = ex
                time.sleep(2 ** attempt)
        return (e, last)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for fut in as_completed([pool.submit(work, e) for e in todo]):
            count += 1
            res = fut.result()
            if res:
                failed.append(res)
            print(f"\r  downloaded {count - len(failed)}/{len(todo)}"
                  f"  failed {len(failed)}", end="", flush=True)
    print()

    if failed:
        log = out_dir / "failed.txt"
        with open(log, "w") as f:
            for e, err in failed:
                f.write(f"{e['date']}\t{e['id']}\t{err}\n")
        print(f"{len(failed)} failed — details in {log}.")
        if any("403" in str(err) or "410" in str(err) for _, err in failed):
            print("  Links look expired (they last ~7 days). Request a fresh "
                  "export from Snapchat and run again; done items are skipped.")
    else:
        (out_dir / "failed.txt").unlink(missing_ok=True)
    return len(failed)


def upload(out_dir, remote):
    if not shutil.which("rclone"):
        sys.exit("rclone is not installed. Install it with:\n"
                 "  sudo -v && curl https://rclone.org/install.sh | sudo bash\n"
                 "then run 'rclone config' to add a Google Drive remote "
                 "(e.g. named 'gdrive').")
    name = remote.split(":", 1)[0] + ":"
    remotes = subprocess.run(["rclone", "listremotes"], capture_output=True,
                             text=True).stdout.split()
    if name not in remotes:
        sys.exit(f"rclone has no remote called '{name}'. Run 'rclone config', "
                 "choose 'n' (new remote), name it, and pick 'drive'.")
    print(f"Uploading {out_dir} → {remote} …")
    cmd = ["rclone", "copy", str(out_dir), remote, "--progress",
           "--transfers", "4", "--exclude", STATE_FILE, "--exclude", "*.tmp"]
    return subprocess.run(cmd).returncode


def main():
    ap = argparse.ArgumentParser(
        description="Back up Snapchat Memories and chat snaps to this device "
                    "and Google Drive.")
    ap.add_argument("--export", required=True, nargs="+",
                    help="Snapchat 'My Data' ZIP(s) or extracted folder(s); "
                         "pass every part if Snapchat split it")
    ap.add_argument("--out", default="~/SnapBackup",
                    help="local folder to save into (default ~/SnapBackup)")
    ap.add_argument("--remote", default="gdrive:Snapchat Backup",
                    help="rclone destination (default 'gdrive:Snapchat Backup')")
    ap.add_argument("--no-upload", action="store_true",
                    help="only download to this device")
    ap.add_argument("--workers", type=int, default=4,
                    help="parallel downloads (default 4)")
    a = ap.parse_args()

    out_dir = Path(a.out).expanduser()
    failed = sum(download_all(Export(p), out_dir, a.workers) for p in a.export)
    print(f"Saved to {out_dir}")

    if not a.no_upload:
        rc = upload(out_dir, a.remote)
        if rc:
            sys.exit(f"rclone exited with code {rc}; rerun to resume.")
        print("Upload complete.")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
