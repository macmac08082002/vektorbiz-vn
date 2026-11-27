#!/usr/bin/env python3
"""
VektorBiz VN v2.0 — Official Pro License Key Issuer CLI
Matches computeProKeyChecksum() & verifyProKey() in app.js bit-for-bit.

Usage:
  python scripts/issue_pro_key.py                     # Generate 1 random Pro Key
  python scripts/issue_pro_key.py --code 2026         # Deterministic key for 4-char body
  python scripts/issue_pro_key.py --order VBZ4821     # Derive 4-char body from customer order code
  python scripts/issue_pro_key.py --count 5 --json    # Generate 5 keys in JSON
  python scripts/issue_pro_key.py --verify VBZ-PRO-2026-XXXX
"""

from __future__ import annotations

import argparse
import json
import re
import secrets
import sys

SALT = "VBZ-2026-PRO-MB0363936912-S9"
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
KEY_RE = re.compile(r"^VBZ-PRO-([A-Z0-9]{4})-([0-9A-F]{4})$")


def _imul32(a: int, b: int) -> int:
    """Exact 32-bit unsigned equivalent of JS Math.imul(a, b) >>> 0."""
    return ((a & 0xFFFFFFFF) * (b & 0xFFFFFFFF)) & 0xFFFFFFFF


def compute_pro_key_checksum(body: str) -> str:
    clean_body = str(body or "").strip().upper()
    if not re.fullmatch(r"[A-Z0-9]{4}", clean_body):
        raise ValueError(f"Key body must be exactly 4 uppercase alphanumeric chars, got: {body!r}")

    payload = f"{SALT}:{clean_body}"
    h1 = 0x811C9DC5
    h2 = 0x9E3779B9
    for idx, ch in enumerate(payload):
        c = ord(ch)
        h1 ^= c
        h1 = _imul32(h1, 0x01000193)
        h2 = _imul32(h2 ^ ((c + idx * 31) & 0xFF), 0x85EBCA6B)

    mixed = ((h1 ^ (h2 >> 13)) ^ (h1 >> 16)) & 0xFFFFFFFF
    return f"{mixed & 0xFFFF:04X}"


def issue_pro_key(body: str | None = None) -> str:
    if body is None:
        clean_body = "".join(secrets.choice(ALPHABET) for _ in range(4))
    else:
        clean_body = re.sub(r"[^A-Z0-9]", "", body.strip().upper())
        if len(clean_body) > 4:
            clean_body = clean_body[-4:]
        elif len(clean_body) < 4:
            clean_body = clean_body.ljust(4, "X")
    checksum = compute_pro_key_checksum(clean_body)
    return f"VBZ-PRO-{clean_body}-{checksum}"


def verify_pro_key(raw_key: str) -> bool:
    if not isinstance(raw_key, str):
        return False
    m = KEY_RE.match(raw_key.strip().upper())
    if not m:
        return False
    return m.group(2) == compute_pro_key_checksum(m.group(1))


def main() -> int:
    parser = argparse.ArgumentParser(description="Issue or verify VektorBiz VN v2.0 Pro License Keys.")
    parser.add_argument("--code", help="Explicit 4-char alphanumeric body (e.g. 2026).")
    parser.add_argument("--order", help="Customer order code (e.g. VBZ4821) to derive a 4-char body.")
    parser.add_argument("--count", type=int, default=1, help="Number of keys to generate (default: 1).")
    parser.add_argument("--verify", dest="verify_key", help="Verify an existing VBZ-PRO-XXXX-CCCC key.")
    parser.add_argument("--json", dest="as_json", action="store_true", help="Output structured JSON.")
    args = parser.parse_args()

    if args.verify_key:
        valid = verify_pro_key(args.verify_key)
        result = {"ok": valid, "key": args.verify_key.strip().upper(), "valid": valid}
        if args.as_json:
            print(json.dumps(result, ensure_ascii=False, indent=2))
        else:
            print(f"{result['key']} -> {'VALID' if valid else 'INVALID'}")
        return 0 if valid else 1

    seed_body = args.code or args.order
    count = max(1, min(100, args.count))
    keys = [issue_pro_key(seed_body if i == 0 and seed_body else None) for i in range(count)]

    if args.as_json:
        print(json.dumps({"ok": True, "count": len(keys), "keys": keys}, ensure_ascii=False, indent=2))
    else:
        for k in keys:
            print(k)
    return 0


if __name__ == "__main__":
    sys.exit(main())
