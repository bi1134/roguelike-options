"""Build board.html from a round folder. Format: ../references/board.md

--show            open the board in a small window, wait for the pick, print it
--sheet 0,0.2,1   write sheet.png: every drawn option at those times
"""
import argparse
import base64
import json
import mimetypes
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote

CARD_TEXT = ("name", "idea", "changes", "gain", "lose")
TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "board.html"


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        sys.exit(f"Missing file: {path}")
    except json.JSONDecodeError as e:
        sys.exit(f"{path} is not valid JSON: {e}")


def positive(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value > 0


def load_option(folder, key):
    card = read_json(folder / f"{key}.json")
    if key == "now":
        card = {"name": "Now", **card}
    missing = [f for f in (CARD_TEXT if key != "now" else ()) if not str(card.get(f, "")).strip()]
    if missing:
        sys.exit(f"{key}.json needs: {', '.join(missing)}")

    if card.get("url"):
        if not card["url"].startswith(("http://", "https://")):
            card["page"] = str((folder / card["url"].partition("?")[0]).resolve())
            if not Path(card["page"]).is_file():
                sys.exit(f"{key}.json names a missing page: {card['page']}")
        size = card.get("size")
        if size is not None and not (isinstance(size, list) and len(size) == 2 and all(map(positive, size))):
            sys.exit(f"{key}.json: size must be [width, height] in pixels")
        card["kind"] = "url"
        return card, ""

    if card.get("media"):
        media = folder / card["media"]
        mime = mimetypes.guess_type(media.name)[0] or ""
        if not media.is_file():
            sys.exit(f"{key}.json names a missing file: {media}")
        if mime.split("/")[0] not in ("video", "image", "audio"):
            sys.exit(f"{media.name} is not a video, image or audio file")
        card["kind"] = mime.split("/")[0]
        card["media"] = f"data:{mime};base64," + base64.b64encode(media.read_bytes()).decode()
        return card, ""

    if not positive(card.get("duration")):
        sys.exit(f"{key}.json needs a duration in seconds, above 0")
    source = folder / f"{key}.js"
    if not source.is_file():
        sys.exit(f"{key} needs {source.name}, or \"media\" or \"url\" in {key}.json")
    shared = folder / "shared.js"
    code = shared.read_text(encoding="utf-8-sig") + "\n" if shared.is_file() else ""
    code = (code + source.read_text(encoding="utf-8-sig")).replace("</script", "<\\/script")
    # One script tag per option, so a syntax error in one leaves the others running.
    return card, f"<script>(function(){{\n{code}\nDRAW.{key} = draw;\n}})();</script>"


def find_browser():
    """A Chromium-based browser can show a page in a bare window and take screenshots."""
    for name in ("chrome", "google-chrome", "chromium", "msedge", "brave"):
        if shutil.which(name):
            return shutil.which(name)
    roots = [Path(os.environ[v]) for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA") if v in os.environ]
    apps = ("Google/Chrome", "Microsoft/Edge", "BraveSoftware/Brave-Browser")
    exes = [r / app / "Application" / exe for r in roots for app in apps for exe in ("chrome.exe", "msedge.exe", "brave.exe")]
    exes.append(Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    if "LOCALAPPDATA" in os.environ:
        exes += sorted(Path(os.environ["LOCALAPPDATA"], "ms-playwright").glob("chromium-*/*/chrome.exe"), reverse=True)
    return next((str(e) for e in exes if e.is_file()), None)


def browser_args(browser, profile):
    args = [browser, f"--user-data-dir={profile}", "--no-first-run", "--no-default-browser-check", "--disable-extensions"]
    if "ms-playwright" in browser:
        # This build is unpacked without the folder rights its network sandbox needs, so pages stay blank.
        args += ["--disable-features=NetworkServiceSandbox", "--disable-infobars"]
    return args


def keep_on_top(pid):
    """Windows opens windows of background programs behind the others."""
    import ctypes
    from ctypes import wintypes
    user32, found = ctypes.WinDLL("user32"), []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def check(hwnd, _):
        owner = wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid and user32.IsWindowVisible(hwnd):
            found.append(hwnd)
        return True

    user32.EnumWindows(check, 0)
    for hwnd in found:
        # -1 = topmost; 0x13 = keep size and position, do not take the keyboard from the user
        user32.SetWindowPos(wintypes.HWND(hwnd), wintypes.HWND(-1), 0, 0, 0, 0, 0x13)


def wait_turn():
    """Boards from several chats would fight for the front, so one window is open at a time."""
    # The system drops this lock when the process ends, even if it is killed.
    lock = open(Path(tempfile.gettempdir(), "roguelike-options.lock"), "a")
    waiting = False
    while True:
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return lock
        except OSError:
            if not waiting:
                print("WAITING: another chat's board is open, this one opens after it", flush=True)
            waiting = True
            time.sleep(0.5)


def show(page_for, panels, root):
    """Serve the board on this machine only, open it, and return the pick or None."""
    path, picked, done = "/" + secrets.token_urlsafe(16), {}, threading.Event()

    class Handler(BaseHTTPRequestHandler):
        def reply(self, code, body=b"", kind="text/html; charset=utf-8"):
            self.send_response(code)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.path == path:
                return self.reply(200, page)
            # Local pages and the files they load. Nothing outside the project folder.
            name = unquote(self.path.partition("?")[0])
            file = (root / name[len(path) + 1:]).resolve() if name.startswith(path + "/") else None
            if not file or not file.is_relative_to(root) or not file.is_file():
                return self.reply(404)
            self.reply(200, file.read_bytes(), mimetypes.guess_type(file.name)[0] or "application/octet-stream")

        def do_POST(self):
            size = int(self.headers.get("Content-Length") or 0)
            if self.path != path or size > 10_000:
                return self.reply(404)
            try:
                data = json.loads(self.rfile.read(size))
                choice, note = str(data["choice"]), str(data.get("note", ""))
            except (ValueError, KeyError, TypeError):
                return self.reply(400)
            if choice not in ("A", "B", "C", "MIX", "REROLL"):
                return self.reply(400)
            picked.update(choice=choice, note="\n".join(" ".join(line.split()) for line in note.splitlines() if line.strip()))
            self.reply(200)
            done.set()

        def log_message(self, *args):
            pass

    page = page_for(path).encode("utf-8")
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}{path}"
    browser = find_browser()
    if not browser:
        webbrowser.open(url)
        done.wait()
    else:
        turn = wait_turn()
        for old in Path(tempfile.gettempdir()).glob("board-window-*"):  # left by a stopped command
            shutil.rmtree(old, ignore_errors=True)
        profile = tempfile.mkdtemp(prefix="board-window-")
        startup = None
        if os.name == "nt":
            # Without this, a window started from a background shell opens minimized.
            startup = subprocess.STARTUPINFO(dwFlags=subprocess.STARTF_USESHOWWINDOW, wShowWindow=1)
        window = subprocess.Popen(
            browser_args(browser, profile) + [f"--app={url}", f"--window-size={max(700, 290 * panels)},560"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, startupinfo=startup)
        # Closing the window also ends the wait.
        while not done.wait(0.3) and window.poll() is None:
            if os.name == "nt":
                keep_on_top(window.pid)  # repeated, because the browser resets it while starting
        try:
            window.wait(3)  # the page closes itself after a pick
        except subprocess.TimeoutExpired:
            window.terminate()
            window.wait()
        turn.close()
        for _ in range(10):  # the browser's helpers hold files for a moment after it exits
            shutil.rmtree(profile, ignore_errors=True)
            if not os.path.exists(profile):
                break
            time.sleep(0.3)
    server.shutdown()
    return picked or None


def write_sheet(board, times, panels):
    browser = find_browser()
    if not browser:
        sys.exit("--sheet needs Chrome, Edge, Brave or Chromium. Open board.html#sheet=" + times + " yourself.")
    out = board.with_name("sheet.png")
    out.unlink(missing_ok=True)
    profile = tempfile.mkdtemp(prefix="board-")
    subprocess.run(browser_args(browser, profile) + [
        "--headless", "--disable-gpu", "--hide-scrollbars", f"--window-size={300 * panels},{225 * len(times.split(','))}",
        f"--screenshot={out}", f"{board.as_uri()}#sheet={times}"], capture_output=True, timeout=60)
    shutil.rmtree(profile, ignore_errors=True)
    if not out.is_file():
        sys.exit("The browser wrote no screenshot.")
    print(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--show", action="store_true")
    parser.add_argument("--sheet", metavar="TIMES")
    args = parser.parse_args()
    folder = args.folder.resolve()
    stage = read_json(folder / "stage.json")

    keys = [k for k in ("now", "a", "b", "c") if (folder / f"{k}.json").is_file()]
    if not keys:
        sys.exit(f"No a.json, b.json or c.json in {folder}")
    cards, scripts = {}, []
    for key in keys:
        cards[key], script = load_option(folder, key)
        scripts.append(script)
    drawn = [k for k in keys if "kind" not in cards[k]]
    for field in ("width", "ground"):
        if drawn and not positive(stage.get(field)):
            sys.exit(f"stage.json needs {field}, above 0")

    template = TEMPLATE.read_text(encoding="utf-8")

    pages = [Path(c["page"]) for c in cards.values() if "page" in c]
    here = Path.cwd()
    root = here if all(p.is_relative_to(here) for p in pages) else Path(os.path.commonpath([p.parent for p in pages]))

    def page_for(pick):
        shown = {k: {f: v for f, v in c.items() if f != "page"} for k, c in cards.items()}
        for k, c in cards.items():
            if pick and "page" in c:  # the pop-up is served, so its pages are too
                shown[k]["url"] = f"{pick}/{quote(Path(c['page']).relative_to(root).as_posix())}" + "".join(c["url"].partition("?")[1:])
        data = json.dumps({"stage": stage, "cards": shown, "pick": pick}).replace("<", "\\u003c")
        return template.replace("/*DATA*/null", data, 1).replace("<!--OPTIONS-->", "\n".join(scripts), 1)

    board = folder / "board.html"
    board.write_text(page_for(None), encoding="utf-8", newline="\n")
    print(f"{board} ({len([k for k in keys if k != 'now'])} of 3 options)", flush=True)
    if args.sheet:
        if not drawn:
            sys.exit("--sheet works on drawn options only")
        write_sheet(board, args.sheet, len(drawn))
    if args.show:
        pick = show(page_for, len(keys), root)
        if not pick:
            print("CLOSED: the window was closed without a pick")
        else:
            print(f"PICK: {pick['choice']}" + (f"\nNOTE: {pick['note']}" if pick["note"] else ""))


if __name__ == "__main__":
    main()
