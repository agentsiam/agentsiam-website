#!/usr/bin/env python3
"""PreToolUse hook for Bash. Enforces core rule C51: a session never creates, links or deploys a
Vercel project. Canonical copy: /Users/paulb/Documents/LTD OS/_standards/hooks/block-vercel.py.
Each repo carries an identical copy at .claude/hooks/block-vercel.py; edit the canonical one.

Allowed: vercel env, whoami, help, ls/list, inspect, logs, storage status/ls, and version/help flags.
Everything else that runs the Vercel CLI is blocked, including a bare `vercel`, which deploys.
A deploy script a repo names in its own R rule is not seen here: it calls Vercel itself.
"""
import json, re, shlex, sys

ALLOWED = {"env", "whoami", "help", "ls", "list", "inspect", "logs"}
ALLOWED_STORAGE = {"status", "ls", "list"}
RUNNERS = {"npx", "bunx", "pnpx"}
DLX = {"pnpm", "yarn", "bun"}
FLAGS_WITH_VALUE = {"--scope", "-S", "--token", "-t", "--cwd", "-A", "--local-config",
                    "-Q", "--global-config", "--team", "-T", "--project"}

def segments(cmd):
    return [s for s in re.split(r"\|\||&&|[;|\n]|\$\(|`|\(|\)", cmd) if s.strip()]

def tokens(seg):
    try:
        return shlex.split(seg, comments=True)
    except ValueError:
        return seg.split()

def vercel_args(tok):
    for i, t in enumerate(tok):
        base = t.rsplit("/", 1)[-1]
        if base in ("vercel", "vercel.js") or re.fullmatch(r"vercel@[\w.\-]+", base):
            lead = [x.rsplit("/", 1)[-1] for x in tok[:i]]
            lead = [x for x in lead if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*=.*", x)]
            if not lead or lead in (["env"], ["exec"], ["command"], ["sudo"], ["time"]) \
                    or (len(lead) == 1 and lead[0] in RUNNERS) \
                    or (len(lead) == 2 and lead[0] in DLX and lead[1] == "dlx") \
                    or (lead and lead[0] in RUNNERS and all(x.startswith("-") for x in lead[1:])):
                return tok[i + 1:]
    return None

def verdict(args):
    if any(a == "--prod" or a.startswith("--prod=") or a == "--production" for a in args):
        return "a production deploy flag"
    rest, skip = [], False
    for a in args:
        if skip:
            skip = False; continue
        if a in FLAGS_WITH_VALUE:
            skip = True; continue
        if a.startswith("-"):
            continue
        rest.append(a)
    if not rest:
        if any(a in ("--version", "-v", "--help", "-h") for a in args):
            return None
        return "a bare `vercel`, which deploys the current folder and creates a project if none is linked"
    sub = rest[0]
    if sub in ALLOWED:
        return None
    if sub == "storage" and len(rest) > 1 and rest[1] in ALLOWED_STORAGE:
        return None
    return f"`vercel {sub}`"

def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    cmd = (data.get("tool_input") or {}).get("command") or ""
    if "vercel" not in cmd:
        return 0
    for seg in segments(cmd):
        args = vercel_args(tokens(seg))
        if args is None:
            continue
        why = verdict(args)
        if why:
            sys.stderr.write(
                f"Blocked by core rule C51: {why}. Sessions never create, link or deploy a Vercel "
                "project. Push to git so the existing project builds it, or test on a branch preview. "
                "Allowed: vercel env, whoami, ls, inspect, logs, storage status. A new project or a "
                "production deploy is Paul's to do.\n")
            return 2
    return 0

if __name__ == "__main__":
    sys.exit(main())
