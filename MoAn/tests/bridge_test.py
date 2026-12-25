"""Local-only roundtrip. Does not connect to any real SSH account."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bridge"))
from host import checked_request
from remote_store import handle


def expect_failure(fn):
    try:
        fn()
    except (ValueError, PermissionError, FileExistsError):
        return
    raise AssertionError("unsafe request was accepted")


data = sys.stdin.read()
name = 'moan-1900000000000-abcdef0123456789.moan'
with TemporaryDirectory(prefix="moan-local-test-") as temp:
    home = Path(temp)
    folder = "我的书签保存"
    def ask(**packet):
        return handle(home, checked_request(packet, folder))
    expect_failure(lambda: ask(op="delete", name=name))
    expect_failure(lambda: ask(op="push", name="../other", body=data))
    expect_failure(lambda: ask(op="push", name=name, body="unsealed"))
    expect_failure(lambda: handle(home, {"directory":"..","op":"list"}))
    assert ask(op="push", name=name, body=data, directory="override") == {"name":name}
    assert (home / folder / name).is_file()
    assert not (home / "override").exists()
    assert ask(op="list") == {"files":[name]}
    expect_failure(lambda: ask(op="push", name=name, body=data))
    assert ask(op="get", name=name) == {"body":data}
    assert [f.name for f in (home / folder).iterdir()] == [name]
    sys.stdout.write(ask(op="get", name=name)["body"])
