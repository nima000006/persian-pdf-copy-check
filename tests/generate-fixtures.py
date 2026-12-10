"""Regenerate the synthetic fixtures with PyMuPDF and Noto Naskh Arabic installed."""
from pathlib import Path
import io
import re
import unicodedata
import pymupdf as pdf
from PIL import Image, ImageDraw

out = Path(__file__).parent / "fixtures"
out.mkdir(exist_ok=True)
font = Path("/usr/share/fonts/truetype/noto")
css = """@font-face { font-family: Noto; src: url(NotoNaskhArabic-Regular.ttf) }
body { font-family: Noto; font-size: 24px; }"""
d = pdf.open()
p = d.new_page()
p.insert_htmlbox(pdf.Rect(48, 48, 510, 160), '<p dir="rtl" lang="fa">پیگیری درخواست</p>',
                 css=css, archive=pdf.Archive(str(font)))
p.insert_text((48, 200), "REF-00218", fontsize=18)
# Use logical Unicode for the first fixture's shaped glyphs, while leaving its rendering unchanged.
for xref in range(1, d.xref_length()):
    cmap = d.xref_stream(xref)
    if not cmap or b"begincmap" not in cmap:
        continue
    replacements = []
    mode = ""
    for row in cmap.decode("ascii").splitlines():
        if row.endswith(("beginbfrange", "beginbfchar")):
            mode = row.split()[-1]
        elif row.startswith("end"):
            mode = ""
        elif mode:
            fields = re.fullmatch(r"<([0-9a-f]{4})> <([0-9a-f]+)>(?: <([0-9a-f]+)>)?", row)
            if not fields:
                continue
            start, second, third = fields.groups()
            low = int(start, 16)
            high = int(second, 16) if third else low
            first = int(third or second, 16)
            for code in range(low, high + 1):
                char = chr(first + code - low) if first + code - low <= 0x10FFFF else ""
                if char and (0xFB50 <= ord(char) <= 0xFDFF or 0xFE70 <= ord(char) <= 0xFEFF):
                    logical = unicodedata.normalize("NFKC", char).encode("utf-16-be").hex()
                    replacements.append(f"<{code:04x}> <{logical}>")
    if replacements:
        # Put explicit bfchar entries after the original maps, so later entries win.
        content = b""
        for start in range(0, len(replacements), 100):
            batch = replacements[start : start + 100]
            content += (f"{len(batch)} beginbfchar\n" + "\n".join(batch) + "\nendbfchar\n").encode()
        d.update_stream(xref, cmap.replace(b"endcmap", content + b"endcmap"))
d.save(out / "persian-text.pdf", deflate=True, garbage=4)
d.close()
d = pdf.open()
p = d.new_page()
p.insert_htmlbox(pdf.Rect(48, 48, 510, 160), '<p dir="rtl" lang="fa">كد پيگيري</p>',
                 css=css, archive=pdf.Archive(str(font)))
p.insert_text((48, 200), "01218", fontsize=18)
d.save(out / "arabic-variants.pdf", deflate=True, garbage=4)
d.close()
d = pdf.open()
p = d.new_page()
img = Image.new("RGB", (380, 100), "white")
ImageDraw.Draw(img).text((12, 12), "Sample image: 00218", fill="black")
buf = io.BytesIO()
img.save(buf, format="PNG")
p.insert_image(pdf.Rect(48, 48, 428, 148), stream=buf.getvalue())
d.save(out / "image-only.pdf", deflate=True, garbage=4)
