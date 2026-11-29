"""Render the final report and create compact contact sheets for visual QA."""

from pathlib import Path
import shutil
import subprocess

from PIL import Image, ImageDraw

try:
    import pymupdf
except ModuleNotFoundError:
    pymupdf = None


HERE = Path(__file__).resolve().parent
PDF = HERE / "MediScan_Trusted_Project_Report_Final.pdf"
OUT = HERE / "rendered_110"


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for pattern in ("page-*.png", "contact-*.png"):
        for old_file in OUT.glob(pattern):
            old_file.unlink()
    page_paths: list[Path] = []
    if pymupdf is not None:
        doc = pymupdf.open(PDF)
        for number, page in enumerate(doc, 1):
            pixmap = page.get_pixmap(matrix=pymupdf.Matrix(1.35, 1.35), alpha=False)
            path = OUT / f"page-{number:02d}.png"
            pixmap.save(path)
            page_paths.append(path)
    else:
        pdftoppm = shutil.which("pdftoppm")
        if not pdftoppm:
            raise RuntimeError("Install Poppler or PyMuPDF to render the report")
        prefix = OUT / "page"
        subprocess.run([pdftoppm, "-png", "-r", "120", str(PDF), str(prefix)], check=True)
        for number, source in enumerate(sorted(OUT.glob("page-*.png")), 1):
            target = OUT / f"page-{number:02d}.png"
            if source != target:
                source.replace(target)
            page_paths.append(target)

    thumb_width = 420
    margin = 20
    label_height = 34
    for start in range(0, len(page_paths), 4):
        paths = page_paths[start : start + 4]
        thumbnails = []
        for path in paths:
            image = Image.open(path).convert("RGB")
            height = round(image.height * thumb_width / image.width)
            thumbnails.append(image.resize((thumb_width, height)))
        cell_height = max(image.height for image in thumbnails) + label_height
        sheet = Image.new("RGB", (margin * 3 + thumb_width * 2, margin * 3 + cell_height * 2), "#d8dde5")
        draw = ImageDraw.Draw(sheet)
        for offset, image in enumerate(thumbnails):
            row, column = divmod(offset, 2)
            x = margin + column * (thumb_width + margin)
            y = margin + row * (cell_height + margin)
            page_number = start + offset + 1
            draw.text((x, y), f"Page {page_number}", fill="#111827")
            sheet.paste(image, (x, y + label_height))
        sheet.save(OUT / f"contact-{start + 1:02d}-{start + len(paths):02d}.png")

    print(f"Rendered {len(page_paths)} pages to {OUT}")


if __name__ == "__main__":
    main()
