"""Build a compact, dependency-free PDF copy of LAPORAN.md."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
source = (ROOT / "LAPORAN.md").read_text(encoding="utf-8")
lines = []
for raw in source.splitlines():
    line = raw.strip()
    if not line or line.startswith("```"):
        continue
    if line.startswith("Alur data:"):
        lines.extend(["ALUR ARSITEKTUR", "Browser administrator -> Cloudflare Worker API", "Cloudflare Worker -> metadata JSON + file objects pada R2"])
        continue
    line = re.sub(r"^#+\s*", "", line)
    line = re.sub(r"\*\*|`", "", line)
    if line.startswith("|"):
        continue
    if line.startswith("flowchart") or "-->" in line:
        continue
    lines.append(line)

def ascii_pdf(s):
    s = s.replace("—", "-" ).replace("–", "-").replace("’", "'").replace("“", '"').replace("”", '"').replace("→", "->").replace("·", "-").replace("≤", "<=")
    return s.encode("ascii", "ignore").decode("ascii").replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

wrapped = []
for line in lines:
    if len(line) <= 93:
        wrapped.append(line)
    else:
        words = line.split()
        row = ""
        for word in words:
            if len(row) + len(word) + 1 > 93:
                wrapped.append(row)
                row = "  " + word
            else:
                row = (row + " " + word).strip()
        if row:
            wrapped.append(row)

pages = [wrapped[i:i + 47] for i in range(0, len(wrapped), 47)] or [[]]
objects = [None]
def add_obj(content):
    objects.append(content)
    return len(objects) - 1

font_id = add_obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
page_ids = []
for page_no, page in enumerate(pages, 1):
    commands = ["BT", "/F1 9 Tf", "48 800 Td", "12 TL"]
    for i, line in enumerate(page):
        commands.append(f"({ascii_pdf(line)}) Tj")
        commands.append("T*")
    commands.append(f"ET BT /F1 8 Tf 500 28 Td (Halaman {page_no} / {len(pages)}) Tj ET")
    stream = "\n".join(commands)
    content_id = add_obj(f"<< /Length {len(stream.encode('ascii'))} >>\nstream\n{stream}\nendstream")
    page_id = add_obj(f"<< /Type /Page /Parent PAGES_ID 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>")
    page_ids.append(page_id)
pages_id = add_obj("<< /Type /Pages /Kids [" + " ".join(f"{p} 0 R" for p in page_ids) + f"] /Count {len(page_ids)} >>")
for p in page_ids:
    objects[p] = objects[p].replace("PAGES_ID", str(pages_id))
catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_id} 0 R >>")

pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
offsets = [0]
for i, obj in enumerate(objects[1:], 1):
    offsets.append(len(pdf))
    pdf += f"{i} 0 obj\n".encode() + obj.encode("ascii") + b"\nendobj\n"
xref = len(pdf)
pdf += f"xref\n0 {len(objects)}\n0000000000 65535 f \n".encode()
for offset in offsets[1:]:
    pdf += f"{offset:010d} 00000 n \n".encode()
pdf += f"trailer\n<< /Size {len(objects)} /Root {catalog_id} 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
output_name = sys.argv[1] if len(sys.argv) > 1 else "LAPORAN.pdf"
(ROOT / output_name).write_bytes(pdf)
print(f"Created {output_name} ({len(pages)} pages, {len(pdf)} bytes)")
