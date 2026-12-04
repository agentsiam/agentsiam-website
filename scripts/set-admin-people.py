#!/usr/bin/env python3
"""Write ADMIN_PEOPLE, everyone who can sign in to the admin as AS Admin, to Vercel production.

Asks for each colleague's name, then their passphrase at a hidden prompt, and builds the JSON
itself, so nobody types quotes or braces. Checks the names and that no two colleagues share a
passphrase, then replaces the stored value and confirms Vercel's timestamp changed. It never
prints a passphrase.

The whole list is written every time, because a sensitive value cannot be read back: to add or
remove one colleague, enter everyone who should remain. Redeploy production afterwards.

    python3 scripts/set-admin-people.py            run from the repository root
    python3 scripts/set-admin-people.py --check-only   read lines from stdin, save nothing
"""
import getpass
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRY = "--check-only" in sys.argv


def ask(prompt: str, hidden: bool) -> str:
    if DRY:
        return sys.stdin.readline().rstrip("\n")
    return getpass.getpass(prompt) if hidden else input(prompt)


def good_name(name: str) -> bool:
    """The same rule as NAME_PATTERN in src/lib/admin/session.ts."""
    return 1 <= len(name) <= 40 and name[0].isalpha() and all(c.isalpha() or c in " .'-" for c in name)


def stamp():
    out = subprocess.run(["vercel", "env", "ls", "production", "--format", "json"],
                         capture_output=True, text=True, cwd=ROOT).stdout
    for env in json.loads(out[out.index("{"):]).get("envs", []):
        if env.get("key") == "ADMIN_PEOPLE":
            return env.get("updatedAt") or env.get("createdAt")
    return None


print("One colleague at a time. Press Return on an empty name when everyone is in.")
people: dict[str, str] = {}
while True:
    name = ask("Name (Return when done): ", False).strip()
    if not name:
        break
    if not good_name(name):
        print("A name is letters, spaces, apostrophes, dots and hyphens, at most 40. Try again.")
        continue
    if name in people:
        print(f"{name} is already in.")
        continue
    passphrase = ask(f"Passphrase for {name} (hidden): ", True).strip()
    if not passphrase:
        print(f"No passphrase typed, so {name} was left out.")
        continue
    people[name] = passphrase

if not people:
    sys.exit("Nobody was entered. Nothing saved.")
if len(set(people.values())) != len(people):
    sys.exit("Two colleagues share a passphrase, which signs in neither. Nothing saved.")
print("Valid. Names: " + ", ".join(people) + ".")
if DRY:
    sys.exit(0)

# `vercel env add --force` once reported success and left a sensitive value unchanged, so the
# old value is removed first and the timestamp is read back before anything says saved.
before = stamp()
if before is not None:
    removed = subprocess.run(["vercel", "env", "rm", "ADMIN_PEOPLE", "production", "--yes"],
                             capture_output=True, text=True, cwd=ROOT)
    if removed.returncode != 0:
        sys.exit("Vercel would not remove the old value:\n" + removed.stderr[-500:])
added = subprocess.run(["vercel", "env", "add", "ADMIN_PEOPLE", "production", "--sensitive"],
                       input=json.dumps(people, ensure_ascii=False), capture_output=True, text=True, cwd=ROOT)
after = stamp()
if added.returncode != 0 or after is None or after == before:
    sys.exit("Not saved. Vercel said:\n" + (added.stdout + added.stderr)[-800:])
print("Saved, and Vercel shows the new value. Redeploy production for it to take effect.")
