"""Builds the blog from the text files in posts/.

To add a post: copy posts/_template.txt, rename it (e.g. 04-my-post.txt),
write your text, then run:  python3 build.py

Creates blog/index.html (the list) and blog/<slug>/index.html for every post,
so a post lives at biancacardona.com/blog/<slug>.
"""
import html
from datetime import date
import re
from pathlib import Path

ROOT = Path(__file__).parent
POSTS = ROOT / "posts"
BLOG = ROOT / "blog"

FONTS = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '  <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:ital,wght@0,300;0,400;0,500;1,300&display=swap" rel="stylesheet">'
)


def inline(text):
    """Escape HTML, turn *words* into italics, and keep a word glued to its em dash."""
    text = re.sub(r"\*(.+?)\*", r"<em>\1</em>", html.escape(text, quote=False))
    # "road—" can otherwise wrap with the dash alone on the next line
    return re.sub(r"(\S+—)", r'<span class="nowrap">\1</span>', text)


def plain(text):
    return text.replace("*", "")


def body_to_html(body):
    blocks = [b for b in re.split(r"\n\s*\n", body.strip()) if b.strip()]
    out = []
    for block in blocks:
        lines = [l.rstrip() for l in block.strip("\n").split("\n")]
        if all(l.lstrip().startswith(">") for l in lines):
            parts = []
            for l in lines:
                l = l.lstrip()[1:].strip()
                if l.startswith("~"):
                    parts.append(f"<cite>{inline(l[1:].strip())}</cite>")
                else:
                    parts.append(f"<p>{inline(l)}</p>")
            out.append("<blockquote>" + "".join(parts) + "</blockquote>")
        else:
            out.append("<p>" + "<br>\n".join(inline(l.strip()) for l in lines) + "</p>")
    return "\n      ".join(out)


def page(title, prefix, main):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  {FONTS}
  <link rel="stylesheet" href="{prefix}styles.css">
</head>
<body>
  <header class="nav">
    <span class="logo">B.C.</span>
    <nav class="nav-links">
      <a href="{prefix}index.html">about</a>
      <a href="{prefix}projects.html">projects</a>
      <a href="{prefix}blog/" aria-current="page">blog</a>
      <a href="{prefix}hobbies.html">hobbies</a>
      <a href="{prefix}graphics.html">graphics</a>
    </nav>
  </header>
{main}
  <script src="{prefix}cursor-trail.js"></script>
</body>
</html>
"""


def load_posts():
    posts = []
    for f in sorted(POSTS.glob("*.txt")):
        if f.name.startswith("_"):
            continue
        text = f.read_text(encoding="utf-8").replace("\r\n", "\n")
        header, _, body = text.partition("\n\n")
        meta = {}
        for line in header.split("\n"):
            key, sep, value = line.partition(":")
            if sep and key.strip().lower() in ("title", "blurb", "date"):
                meta[key.strip().lower()] = value.strip()
        if "title" not in meta:
            raise SystemExit(f"{f.name}: needs a 'title:' line at the top")
        slug = re.sub(r"^\d+[-_ ]*", "", f.stem).strip().lower().replace(" ", "-")
        pretty = ""
        if meta.get("date"):
            try:
                d = date.fromisoformat(meta["date"])
            except ValueError:
                raise SystemExit(f"{f.name}: date should look like 2026-11-15")
            pretty = f"{d:%m.%d.%y}"   # like 11.15.26
        posts.append({"title": meta["title"], "blurb": meta.get("blurb", ""), "date": pretty, "slug": slug, "body": body})
    return posts


def main():
    posts = load_posts()
    BLOG.mkdir(exist_ok=True)

    items = "\n".join(
        "      <li>"
        + (f'<span class="post-date">{p["date"]}</span>' if p["date"] else "")
        + f'<a href="{p["slug"]}/">{inline(p["title"])}</a></li>'
        for p in posts
    )
    index_main = f"""  <main class="blog">
    <h1>blog</h1>
    <ul class="post-list">
{items}
    </ul>
  </main>"""
    (BLOG / "index.html").write_text(page("blog | bianca cardona", "../", index_main), encoding="utf-8")

    for p in posts:
        d = BLOG / p["slug"]
        d.mkdir(exist_ok=True)
        date_html = f'<span class="post-date">{p["date"]}</span>' if p["date"] else ""
        if p["blurb"]:
            sep = ' <span class="dot">·</span> ' if date_html else ""
            blurb = f'\n      <p class="blurb">{inline(p["blurb"])}{sep}{date_html}</p>'
        elif date_html:
            blurb = f'\n      <p class="blurb">{date_html}</p>'
        else:
            blurb = ""
        post_main = f"""  <main class="post">
    <article>
      <h1>{inline(p["title"])}</h1>{blurb}
      <div class="post-body">
      {body_to_html(p["body"])}
      </div>
    </article>
    <a class="back" href="../">&larr; all posts</a>
  </main>"""
        title = f'{html.escape(plain(p["title"]), quote=False)} | bianca cardona'
        (d / "index.html").write_text(page(title, "../../", post_main), encoding="utf-8")

    print(f"built {len(posts)} posts:")
    for p in posts:
        print(f"  /blog/{p['slug']}")


if __name__ == "__main__":
    main()
