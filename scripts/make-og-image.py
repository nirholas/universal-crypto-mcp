"""Render docs/content/assets/og-image.png, the 1200x630 social card used by mcp.giving.

Usage: python3 scripts/make-og-image.py
Needs Pillow and the DejaVu fonts (fonts-dejavu-core).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
OUT = Path(__file__).resolve().parent.parent / "docs" / "content" / "assets" / "og-image.png"

W, H = 1200, 630
BG = (15, 17, 26)
PANEL = (27, 31, 46)
ACCENT = (124, 140, 255)
TEXT = (240, 242, 250)
MUTED = (160, 168, 190)


def font(name, size):
    return ImageFont.truetype(str(FONT_DIR / name), size)


def main():
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 14, H], fill=ACCENT)

    d.text((80, 90), "Universal Crypto MCP", font=font("DejaVuSans-Bold.ttf", 76), fill=TEXT)
    d.text((80, 200), "720 tools for EVM blockchains", font=font("DejaVuSans-Bold.ttf", 44), fill=ACCENT)

    lines = [
        "A Model Context Protocol server for Claude, ChatGPT and Cursor.",
        "Swaps, bridges, lending, staking, security checks,",
        "market data and x402 payments.",
    ]
    f = font("DejaVuSans.ttf", 32)
    for i, line in enumerate(lines):
        d.text((80, 285 + i * 48), line, font=f, fill=MUTED)

    d.rounded_rectangle([80, 470, 1120, 540], radius=12, fill=PANEL)
    d.text((110, 488), "$ npx -y @nirholas/universal-crypto-mcp", font=font("DejaVuSansMono-Bold.ttf", 34), fill=TEXT)
    d.text((80, 568), "mcp.giving", font=font("DejaVuSans-Bold.ttf", 30), fill=ACCENT)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, optimize=True)
    print(OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
