#!/usr/bin/env python3
"""gsc_verify.py — give the Google service account ownership of the Search
Console property without the GSC "Add user" dialog.

Google has a known bug (since 2026-04-23) where Search Console rejects new
service-account emails with "Failed to add user: email not found". The
documented workaround is Google's own Site Verification API:

  1. the service account asks for a FILE verification token;
  2. we publish that token file at the site root (google<token>.html);
  3. the service account verifies ownership of the exact property URL;
  4. sites.add registers the property in its Search Console profile.

Commands
  python tools/gsc_verify.py prepare --key key.json
      Calls siteVerification.webResource.getToken and writes the
      verification file to the repo root. Commit + push, wait for the
      file to be live, then run `finish`.

  python tools/gsc_verify.py finish --key key.json
      Calls webResource.insert, sites.add and sitemaps.submit, then
      lists the account's sites and sitemaps to confirm.

Prerequisites: Site Verification API + Google Search Console API enabled
in the service account's Google Cloud project; pip install pyjwt
cryptography requests.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.parse
from pathlib import Path

import jwt
import requests

ROOT = Path(__file__).resolve().parent.parent
SCOPES = (
    "https://www.googleapis.com/auth/webmasters "
    "https://www.googleapis.com/auth/siteverification"
)
TOKEN_URI = "https://oauth2.googleapis.com/token"


def log(msg: str) -> None:
    print(f"[gsc] {msg}", flush=True)


def site_url() -> str:
    cfg = ROOT / "assets" / "js" / "config.js"
    m = re.search(r'SITE_URL:\s*"([^"]+)"', cfg.read_text(encoding="utf-8"))
    if not m:
        raise SystemExit("config.js: SITE_URL missing")
    site = m.group(1).rstrip("/") + "/"
    if not site.startswith("https://") or re.search(
        r"YOUR-USERNAME|YOUR-REPO|example\.com|localhost", site
    ):
        raise SystemExit(f"config.js: SITE_URL is not a live https URL ({site!r})")
    return site


def access_token(key_path: Path) -> tuple[str, dict]:
    info = json.loads(key_path.read_text(encoding="utf-8"))
    if info.get("type") != "service_account":
        raise SystemExit(f"{key_path}: not a service-account JSON key")
    now = int(time.time())
    assertion = jwt.encode(
        {
            "iss": info["client_email"],
            "scope": SCOPES,
            "aud": info.get("token_uri", TOKEN_URI),
            "iat": now,
            "exp": now + 3600,
        },
        info["private_key"],
        algorithm="RS256",
        headers={"kid": info.get("private_key_id")},
    )
    r = requests.post(
        info.get("token_uri", TOKEN_URI),
        data={
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        },
        timeout=30,
    )
    if r.status_code != 200:
        raise SystemExit(
            f"service-account token request failed: HTTP {r.status_code} {r.text[:400]}"
        )
    return r.json()["access_token"], info


def api(method: str, url: str, token: str, **kw) -> requests.Response:
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    return requests.request(method, url, headers=headers, timeout=60, **kw)


def explain_failure(r: requests.Response, api_name: str) -> None:
    log(f"{api_name} failed: HTTP {r.status_code} {r.text[:500]}")
    if "has not been used in project" in r.text or "it is disabled" in r.text:
        log("→ enable the API in Google Cloud Console and retry (see link in the message above).")


def cmd_prepare(args: argparse.Namespace) -> int:
    site = site_url()
    token, info = access_token(Path(args.key))
    log(f"service account: {info['client_email']}")
    r = api(
        "POST",
        "https://www.googleapis.com/siteVerification/v1/token",
        token,
        json={
            "site": {"type": "SITE", "identifier": site},
            "verificationMethod": "FILE",
        },
    )
    if r.status_code != 200:
        explain_failure(r, "siteVerification.token")
        return 1
    vtoken = r.json().get("token", "").strip()
    if not re.fullmatch(r"[A-Za-z0-9_.-]+", vtoken):
        log(f"unexpected verification token: {vtoken!r}")
        return 1
    out = ROOT / vtoken
    out.write_text(f"google-site-verification: {vtoken}", encoding="utf-8")
    log(f"wrote {out.name} (property {site})")
    log("next: commit + push, wait until the file is live, then run `finish`")
    return 0


def cmd_finish(args: argparse.Namespace) -> int:
    site = site_url()
    sitemap = f"{site}sitemap.xml"
    token, info = access_token(Path(args.key))
    log(f"service account: {info['client_email']}")

    r = api(
        "POST",
        "https://www.googleapis.com/siteVerification/v1/webResource"
        "?verificationMethod=FILE",
        token,
        json={"site": {"type": "SITE", "identifier": site}},
    )
    if r.status_code not in (200, 201):
        explain_failure(r, "siteVerification.insert")
        if r.status_code == 400:
            log("→ is the google<token>.html file live at the site root yet?")
        return 1
    owners = r.json().get("owners", [])
    log(f"site verified — owners: {', '.join(owners) or '(none)'}")

    site_q = urllib.parse.quote(site, safe="")
    r = api("PUT", f"https://www.googleapis.com/webmasters/v3/sites/{site_q}", token)
    if r.status_code not in (200, 204):
        explain_failure(r, "webmasters.sites.add")
        return 1
    log(f"sites.add OK ({site})")

    sm_q = urllib.parse.quote(sitemap, safe="")
    r = api(
        "PUT",
        f"https://www.googleapis.com/webmasters/v3/sites/{site_q}/sitemaps/{sm_q}",
        token,
    )
    if r.status_code not in (200, 204):
        explain_failure(r, "webmasters.sitemaps.submit")
        return 1
    log(f"sitemap submitted: {sitemap}")

    r = api("GET", "https://www.googleapis.com/webmasters/v3/sites", token)
    log(f"sites.list HTTP {r.status_code}: {r.text[:400]}")
    r = api(
        "GET",
        f"https://www.googleapis.com/webmasters/v3/sites/{site_q}/sitemaps",
        token,
    )
    log(f"sitemaps.list HTTP {r.status_code}: {r.text[:400]}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Search Console service-account verification")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name, fn in (("prepare", cmd_prepare), ("finish", cmd_finish)):
        p = sub.add_parser(name)
        p.add_argument("--key", required=True, help="path to the service-account JSON key")
        p.set_defaults(func=fn)
    args = ap.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
