#!/usr/bin/env python3
"""Generate razor-sharp vector SVG QR codes for NOVAPUB print deliverables.
High-contrast ink (#12141a) on pure white (#ffffff), Error Correction H,
4-module quiet zone for instant camera scanning on matte or glossy stock.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import qrcode

ROOT = Path(__file__).resolve().parent.parent
BUILD = Path(__file__).resolve().parent / ".build"
BUILD.mkdir(parents=True, exist_ok=True)


def read_config() -> tuple[str, str]:
    txt = (ROOT / "assets/js/config.js").read_text(encoding="utf-8")
    wa = re.search(r'WHATSAPP:\s*"(\d+)"', txt)
    site = re.search(r'SITE_URL:\s*"([^"]+)"', txt)
    if not wa or not site:
        raise RuntimeError("Could not read WHATSAPP / SITE_URL from assets/js/config.js")
    return wa.group(1), site.group(1).rstrip("/")


def make_pro_qr_svg(data: str, out_path: Path, fg: str = "#12141a", bg: str = "#ffffff") -> None:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=2,  # extra margin added cleanly in HTML card frame
    )
    qr.add_data(data)
    qr.make(fit=True)
    matrix = qr.get_matrix()
    n = len(matrix)
    pad = 0

    def is_finder(r: int, c: int) -> bool:
        b = 2
        if r < b or c < b or r >= n - b or c >= n - b:
            return False
        lr, lc = r - b, c - b
        s = n - 2 * b
        return (lr < 7 and lc < 7) or (lr < 7 and lc >= s - 7) or (lr >= s - 7 and lc < 7)

    rects: list[str] = []
    for r in range(n):
        for c in range(n):
            if not matrix[r][c]:
                continue
            if is_finder(r, c):
                # Crisp square finder patterns for universal scanner compatibility
                rects.append(f'<rect x="{c + pad}" y="{r + pad}" width="1.02" height="1.02" fill="{fg}"/>')
            else:
                # Subtle rounded data modules for refined editorial aesthetics
                rects.append(
                    f'<rect x="{c + pad + 0.08:.2f}" y="{r + pad + 0.08:.2f}" '
                    f'width="0.84" height="0.84" rx="0.28" fill="{fg}"/>'
                )

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="geometricPrecision">'
        f'<rect width="{n}" height="{n}" fill="{bg}"/>'
        + "".join(rects)
        + "</svg>\n"
    )
    out_path.write_text(svg, encoding="utf-8")


def main() -> int:
    wa_digits, site_url = read_config()
    wa_msg = f"https://wa.me/{wa_digits}?text=Bonjour%20NOVAPUB%2C%20je%20souhaite%20un%20devis."
    make_pro_qr_svg(wa_msg, BUILD / "qr_whatsapp.svg")
    make_pro_qr_svg(site_url + "/", BUILD / "qr_site.svg")
    print(f"Generated vector QR SVGs -> {BUILD}")
    print(f"  WA   : {wa_msg}")
    print(f"  SITE : {site_url}/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
