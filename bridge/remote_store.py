"""One request per SSH session. No service, listening ports, or persistent remote code."""
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile

FILE = re.compile(r"moan-\d{13}-[0-9a-f]{16}\.moan", re.ASCII)
SEALED = re.compile(r"MOAN1\.[A-Za-z0-9+/]{22}==\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+={0,2}", re.ASCII)
LIMIT = 16 * 1024 * 1024


def checked_body(value):
    if not isinstance(value, str) or len(value) > LIMIT or not SEALED.fullmatch(value):
        raise ValueError("Sealed file required")
    return value


def handle(home, request):
    op = request.get("op")
    folder = request["directory"]
    if (not isinstance(folder, str) or not 1 <= len(folder) <= 120
            or any(c in folder for c in "/\\\x00\r\n") or folder in {".", ".."}):
        raise ValueError("Invalid directory")
    directory = home / folder
    if op not in ("get", "list", "push"):
        raise ValueError("Invalid operation")
    name = request.get("name", "")
    if op != "list" and not FILE.fullmatch(name):
        raise ValueError("Invalid file")
    if op == "push":
        body = checked_body(request["body"])
        directory.mkdir(mode=0o700, exist_ok=True)
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError("Missing or unsafe directory")
    if os.name == "posix":
        info = directory.stat()
        if info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) & 0o077:
            raise PermissionError("Private directory required")
    if op == "list":
        names = [p.name for p in directory.iterdir()
                 if FILE.fullmatch(p.name) and not p.is_symlink() and p.is_file()]
        return {"files": sorted(names, reverse=True)[:1000]}
    target = directory / name
    if op == "get":
        if target.is_symlink() or not target.is_file() or target.stat().st_size > LIMIT:
            raise ValueError("Invalid file")
        with target.open("r", encoding="ascii") as stream:
            return {"body": checked_body(stream.read(LIMIT + 1))}
    # A hard link publishes only a complete new file. It cannot replace a
    # previously published name. Always unlink just our own temporary file.
    temp = tempfile.NamedTemporaryFile(dir=directory, prefix=".incoming-", delete=False)
    try:
        with temp:
            temp.write(body.encode("ascii"))
            temp.flush()
            os.fsync(temp.fileno())
        os.link(temp.name, target)
    finally:
        os.unlink(temp.name)
    return {"name": name}


if __name__ == "__main__":
    packet = json.loads(sys.stdin.buffer.read(LIMIT + 4096))
    sys.stdout.buffer.write(json.dumps(handle(Path.home(), packet)).encode("ascii"))
