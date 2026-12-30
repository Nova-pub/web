#!/usr/bin/env python3
"""gsc_submit.py — resubmit sitemap.xml through the Google Search Console API.

Google does not support IndexNow and retired the sitemap ping endpoint;
the Search Console API is the only programmatic way to submit/resubmit
a sitemap. It still only *asks* Google to process the sitemap — Google
decides when to crawl.

Setup (one-time):
  1. Google Cloud Console → enable "Google Search Console API" and
     "Site Verification API".
  2. Create a service account → add a JSON key.
  3. Grant it ownership of the property with tools/gsc_verify.py (the
     GSC "Add user" dialog rejects service accounts with "email not
     found" — a known Google bug since 2026-04-23).
  4. GitHub repo → Settings → Secrets and variables → Actions →
     new secret GSC_SERVICE_ACCOUNT_JSON = the JSON key contents.

Requires: pip install pyjwt cryptography requests
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def site_url() -> str:
    cfg = ROOT / "assets" / "js" / "config.js"
    m = re.search(r'SITE_URL:\s*"([^"]+)"', cfg.read_text(encoding="utf-8"))
    if not m:
        raise SystemExit("config.js: SITE_URL missing")
    return m.group(1).rstrip("/") + "/"


def main() -> int:
    raw = os.environ.get("GSC_SERVICE_ACCOUNT_JSON", "").strip()
    if not raw:
        print("GSC_SERVICE_ACCOUNT_JSON is not set — skipping Google sitemap resubmit.")
        return 0
    try:
        info = json.loads(raw)
    except Exception as exc:  # noqa: BLE001
        print(f"GSC_SERVICE_ACCOUNT_JSON is not valid JSON: {exc}", file=sys.stderr)
        return 1
    try:
        import jwt
        import requests
    except Exception:  # noqa: BLE001
        print(
            "missing dependencies — run: python -m pip install pyjwt cryptography requests",
            file=sys.stderr,
        )
        return 1

    site = site_url()
    sitemap = f"{site}sitemap.xml"
    now = int(time.time())
    assertion = jwt.encode(
        {
            "iss": info["client_email"],
            "scope": "https://www.googleapis.com/auth/webmasters",
            "aud": info.get("token_uri", "https://oauth2.googleapis.com/token"),
            "iat": now,
            "exp": now + 3600,
        },
        info["private_key"],
        algorithm="RS256",
        headers={"kid": info.get("private_key_id")},
    )
    tok = requests.post(
        info.get("token_uri", "https://oauth2.googleapis.com/token"),
        data={
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        },
        timeout=30,
    )
    if tok.status_code != 200:
        print(
            f"service-account token request failed: HTTP {tok.status_code} {tok.text[:400]}",
            file=sys.stderr,
        )
        return 1
    url = (
        "https://www.googleapis.com/webmasters/v3/sites/"
        f"{urllib.parse.quote(site, safe='')}/sitemaps/"
        f"{urllib.parse.quote(sitemap, safe='')}"
    )
    resp = requests.put(
        url,
        headers={
            "Authorization": f"Bearer {tok.json()['access_token']}",
            "Accept": "application/json",
        },
        timeout=30,
    )
    if resp.status_code in (200, 204):
        print(f"Google Search Console sitemap submitted: {sitemap} (HTTP {resp.status_code})")
        return 0
    print(
        f"Google Search Console sitemap submit failed: HTTP {resp.status_code} "
        f"{resp.text[:400]}",
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
