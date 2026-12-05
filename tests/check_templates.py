from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGES = [ROOT / "website/cleaning/index.html", ROOT / "website/hvac/index.html"]

class TemplateCheck(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.has_form = False
        self.has_viewport = False
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            if attrs["id"] in self.ids:
                raise AssertionError(f"Duplicate id: {attrs['id']}")
            self.ids.add(attrs["id"])
        if tag == "form" and attrs.get("id") == "lead-form":
            self.has_form = True
        if tag == "meta" and attrs.get("name") == "viewport":
            self.has_viewport = True

for page in PAGES:
    parser = TemplateCheck()
    parser.feed(page.read_text(encoding="utf-8"))
    assert parser.has_form, f"Missing lead form: {page}"
    assert parser.has_viewport, f"Missing responsive viewport: {page}"
    assert "../shared/styles.css" in page.read_text(encoding="utf-8")
    assert "../shared/main.js" in page.read_text(encoding="utf-8")
    print(f"OK: {page.relative_to(ROOT)}")
