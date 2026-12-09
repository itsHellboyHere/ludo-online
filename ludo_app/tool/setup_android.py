#!/usr/bin/env python3
"""Patch the Android files that `flutter create` generates:
mic + network permissions, app name, dark splash, external-link queries.
Run from the ludo_app folder AFTER:
  flutter create --platforms=android --org in.creatormonk --project-name ludo_online .
Safe to run more than once.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAIN = ROOT / "android" / "app" / "src" / "main"
MANIFEST = MAIN / "AndroidManifest.xml"
APP_NAME = "Ludo Friends"
BG = "#0B0E1A"

PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.RECORD_AUDIO",
    "android.permission.MODIFY_AUDIO_SETTINGS",
    "android.permission.VIBRATE",
]

QUERIES = """    <queries>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="whatsapp" />
        </intent>
    </queries>
"""

SPLASH = f"""<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item><color android:color="{BG}" /></item>
</layer-list>
"""


def patch_manifest():
    if not MANIFEST.exists():
        sys.exit(f"Missing {MANIFEST} - run `flutter create` first")
    xml = MANIFEST.read_text()

    # 1) permissions right after the <manifest ...> tag
    missing = [p for p in PERMISSIONS if p not in xml]
    if missing:
        lines = "".join(f'    <uses-permission android:name="{p}" />\n' for p in missing)
        xml = re.sub(r"(<manifest[^>]*>\s*\n)", lambda m: m.group(1) + lines, xml, count=1)

    # 2) app name on the launcher
    xml = re.sub(r'android:label="[^"]*"', f'android:label="{APP_NAME}"', xml, count=1)

    # 3) let url_launcher see browsers / WhatsApp (Android 11+ package visibility)
    if 'android:scheme="whatsapp"' not in xml:
        xml = xml.replace("</manifest>", QUERIES + "</manifest>")

    MANIFEST.write_text(xml)
    print("AndroidManifest.xml patched")


def patch_splash():
    for folder in ("drawable", "drawable-v21"):
        f = MAIN / "res" / folder / "launch_background.xml"
        if f.parent.exists():
            f.write_text(SPLASH)
    print("Splash background set to", BG)


if __name__ == "__main__":
    patch_manifest()
    patch_splash()
