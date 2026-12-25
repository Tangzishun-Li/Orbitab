"""Chrome/Edge native messaging host. Only filenames and ciphertext cross SSH."""
import json
import os
from pathlib import Path
import re
import shlex
import struct
import subprocess
import sys

from remote_store import FILE, LIMIT, checked_body

ROOT = Path(__file__).resolve().parent
ORIGIN = "chrome-extension://mkobbloddplbbdaploekchkimnbipjib/"
NAME = "app.moan.bookmarks"


def checked_request(message, directory):
    op = message["op"]
    if op not in ("push", "get", "list"):
        raise ValueError("Unknown operation")
    clean = {"op": op, "directory": directory}
    if op != "list":
        if not FILE.fullmatch(message["name"]):
            raise ValueError("Unexpected filename")
        clean["name"] = message["name"]
    if op == "push":
        clean["body"] = checked_body(message["body"])
    return clean


def ssh(message, config_file=None):
    config = json.loads((config_file or ROOT / "ssh.json").read_text(encoding="utf-8-sig"))
    host, user = config["host"], config["user"]
    port = int(config.get("port", 22))
    if (not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}", host)
            or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_-]{0,62}", user)
            or not 1 <= port <= 65535):
        raise ValueError("Invalid SSH settings")
    identity = Path(config["identity"]).expanduser().resolve(strict=True)
    known = Path(config["known_hosts"]).expanduser().resolve(strict=True)
    if not identity.is_file() or not known.is_file():
        raise ValueError("Missing SSH key or pinned known_hosts")
    payload = checked_request(message, config.get("directory", "我的书签保存"))
    # The command is fixed locally. Never insert an extension field into a shell command.
    program = (ROOT / "remote_store.py").read_text(encoding="utf-8")
    target = "python3 -I -c " + shlex.quote(program)
    executable = str(Path(os.environ["SystemRoot"]) / "System32/OpenSSH/ssh.exe") if os.name == "nt" else "/usr/bin/ssh"
    args = [executable, "-T", "-F", "none", "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes",
            "-o", "ForwardAgent=no", "-o", "ClearAllForwardings=yes", "-o", "ConnectTimeout=10",
            "-o", "StrictHostKeyChecking=yes", "-o", 'UserKnownHostsFile="' + known.as_posix() + '"',
            "-p", str(port), "-i", str(identity), user + "@" + host, target]
    res = subprocess.run(args, input=json.dumps(payload).encode("ascii"), capture_output=True,
                         timeout=60, check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if len(res.stdout) > LIMIT + 1024:
        raise ValueError("Oversized response")
    return json.loads(res.stdout)


def send(message):
    body = json.dumps(message, separators=(",", ":")).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(body)) + body)
    sys.stdout.buffer.flush()


def main():
    try:
        if len(sys.argv) < 2 or sys.argv[1] != ORIGIN:
            raise PermissionError()
        size, = struct.unpack("<I", sys.stdin.buffer.read(4))
        if size > LIMIT + 4096:
            raise ValueError("Oversized request")
        request = json.loads(sys.stdin.buffer.read(size))
        response = ssh(request)
        if request["op"] == "get":
            data = checked_body(response["body"])
            # Browser native messaging has a 1 MiB limit per host response.
            for offset in range(0, len(data), 512 * 1024):
                send({"chunk": data[offset:offset + 512 * 1024]})
            send({"done": True})
        elif request["op"] == "list":
            send({"done": True, "files": [f for f in response["files"] if FILE.fullmatch(f)][:1000]})
        else:
            if response["name"] != request["name"]:
                raise ValueError("Mismatched receipt")
            send({"done": True, "name": request["name"]})
    except Exception:
        # Do not send local paths, process arguments, hosts or credentials to the extension.
        send({"error": True})


if __name__ == "__main__":
    if os.name == "nt":
        import msvcrt
        for stream in (sys.stdin, sys.stdout):
            msvcrt.setmode(stream.fileno(), os.O_BINARY)
    main()
