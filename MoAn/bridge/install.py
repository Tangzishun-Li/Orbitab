"""Opt-in per-user Windows native messaging registration. Never modifies profiles."""
import argparse
import json
import os
from pathlib import Path
import shutil
import sys

from host import NAME, ORIGIN, ROOT, ssh


def prepare(target, browser, action):
    import winreg
    parent = {"edge": r"Software\Microsoft\Edge", "chrome": r"Software\Google\Chrome"}[browser]
    key = parent + "\\NativeMessagingHosts\\" + NAME
    manifest = target / "native-host.json"
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, key) as k:
            existing = winreg.QueryValue(k, None)
        if os.path.normcase(existing) != os.path.normcase(str(manifest)):
            raise ValueError("已有其他程序使用此名称。未更改注册表。")
    except FileNotFoundError:
        existing = None
    if action == "unregister":
        if existing:
            winreg.DeleteKey(winreg.HKEY_CURRENT_USER, key)
        print("已解除本机助手注册。配置和备份均保留。")
        return
    config = target / "ssh.json"
    if not config.is_file():
        raise ValueError("请先在本机填写 SSH 配置，参见 bridge/README.md。")
    if action == "check":
        result = ssh({"op":"list"}, config)
        print("本机 SSH 助手可读取目录，备份文件数", len(result["files"]))
        return
    for name in ("host.py", "remote_store.py"):
        dest = target / name
        if (ROOT / name).resolve() != dest.resolve():
            shutil.copyfile(ROOT / name, dest)
    launcher = target / "moan-host.cmd"
    command = '@echo off\r\n"' + sys.executable + '" -B -E -s "%~dp0host.py" "%~1"\r\n'
    launcher.write_bytes(command.encode("mbcs"))
    manifest.write_text(json.dumps({
        "name":NAME, "description":"MoAn encrypted bookmark storage",
        "path":str(launcher), "type":"stdio", "allowed_origins":[ORIGIN]
    }, indent=2), encoding="utf-8")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, key) as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, str(manifest))
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, key) as k:
        if winreg.QueryValue(k, None) != str(manifest):
            raise ValueError("注册未生效，请核对本机权限。")
    print("已为当前 Windows 用户注册墨案助手", browser)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["install","unregister","check"])
    parser.add_argument("--browser", choices=["edge","chrome"],default="edge")
    args = parser.parse_args()
    if os.name != "nt":
        parser.error("此注册脚本仅适用于 Windows。")
    try:
        prepare(Path(os.environ["LOCALAPPDATA"]) / "MoAn", args.browser, args.action)
    except ValueError as err:
        print(str(err))
        sys.exit(1)
    except Exception as err:
        print("操作未完成，请核对配置、目录和 SSH 连接。", type(err).__name__)
        sys.exit(1)
