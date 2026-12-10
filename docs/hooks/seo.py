"""MkDocs hooks that give every page a unique title and meta description.

Material renders page.meta.description and page.meta.title when present, and
falls back to the site-wide description and the navigation title otherwise.
Most pages here have neither, so 89 of 124 pages shared one description and
six pages were all titled "Overview". These hooks fill the gaps from each
page's own content so crawlers and AI answer engines see distinct documents.
"""

import re
from collections import Counter

MAX_DESCRIPTION = 158

_LINK = re.compile(r"!?\[([^\]]*)\]\([^)]*\)")
_CODE = re.compile(r"`([^`]*)`")
_EMPHASIS = re.compile(r"(\*\*|__|\*|_)(.+?)\1")
_TAG = re.compile(r"<[^>]+>")
_SHORTCODE = re.compile(r":[a-z0-9_+-]+:")
_BLOCK_SKIP = ("#", "<", "|", "```", "~~~", "!", "-", "*", "+", ">", "---", "===", ":::", "{", "[!", "1.")


def _clean(text):
    text = _LINK.sub(r"\1", text)
    text = _CODE.sub(r"\1", text)
    text = _EMPHASIS.sub(r"\2", text)
    text = _TAG.sub("", text)
    text = _SHORTCODE.sub("", text)
    return re.sub(r"\s+", " ", text).strip()


def _first_paragraph(markdown):
    in_fence = False
    block = []
    blocks = []
    for line in markdown.splitlines():
        if line.lstrip().startswith(("```", "~~~")):
            in_fence = not in_fence
            block = []
            continue
        if in_fence:
            continue
        if line.strip():
            block.append(line.strip())
        elif block:
            blocks.append(block)
            block = []
    if block:
        blocks.append(block)
    for lines in blocks:
        if lines[0].startswith(_BLOCK_SKIP) or re.match(r"^\d+\.\s", lines[0]):
            continue
        text = _clean(" ".join(lines))
        if len(text) >= 40:
            return text
    return ""


def _truncate(text):
    if len(text) <= MAX_DESCRIPTION:
        return text
    cut = text[: MAX_DESCRIPTION - 1].rsplit(" ", 1)[0].rstrip(",;:-")
    return cut + "."


_unique_titles = {}


def on_nav(nav, config, files):
    """Work out which navigation titles repeat and prefix them with their section."""
    pages = nav.pages
    for page in pages:
        page.read_source(config)
    counts = Counter(p.title for p in pages if not p.meta.get("title"))
    for page in pages:
        if page.meta.get("title"):
            continue
        if counts[page.title] > 1 and page.parent is not None:
            _unique_titles[page.file.src_uri] = f"{page.parent.title} {page.title}"
    return nav


def on_page_markdown(markdown, page, config, files):
    unique_title = _unique_titles.get(page.file.src_uri)
    if unique_title:
        page.meta["title"] = unique_title
    if page.meta.get("description"):
        return markdown
    paragraph = _truncate(_first_paragraph(markdown))
    if paragraph:
        page.meta["description"] = paragraph
    else:
        page.meta["description"] = (
            f"{page.title}: Universal Crypto MCP documentation. "
            "A Model Context Protocol server with 720 tools for EVM blockchains."
        )
    return markdown
