# MURMU PDF

A static, browser-based PDF toolkit designed for GitHub Pages.

## Included tools
- Image to PDF (JPG, PNG, WebP; multiple images)
- Merge PDF
- Split PDF (select pages such as `1, 3-5`)
- PDF to Images (PNG downloads, one per page)
- Rotate PDF (90°, 180°, 270°)
- Compress PDF (rasterizes pages to JPEG; text/vector content is no longer selectable)

## Project structure
```text
murmu-pdf/
├── index.html
├── README.md
└── assets/
    ├── style.css
    └── app.js
```

## Run locally
Open `index.html` in a modern browser. For the most reliable PDF.js worker behavior, use a local static server (for example VS Code Live Server).

## Publish with GitHub Pages
1. Create a GitHub repository, for example `murmu-pdf`.
2. Upload `index.html`, `README.md`, and the `assets/` folder to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. Wait for the Pages deployment and open the published URL.

## Dependencies
Libraries are loaded from cdnjs:
- pdf-lib 1.17.1
- PDF.js 3.11.174
- jsPDF 2.5.1 (included for future extensions; current tools use pdf-lib and PDF.js)

An internet connection is needed to load these libraries and Google Fonts. The site itself is static and does not need a backend.

## Important behavior and limitations
- Files for the supported tools are processed locally in the browser; they are not sent to a MURMU PDF server.
- PDF-to-Images starts one PNG download per page. Browsers may ask permission or block multiple automatic downloads; allow multiple downloads for this site if prompted.
- Compression works by rendering each page to an image and rebuilding the PDF. This can reduce size for scanned/image-heavy files, but may increase size for text PDFs and makes text non-selectable. Compare the output size before using it.
- Password-protected PDFs, damaged PDFs, very large files and unusual image encodings may fail.
- This is a starter implementation. Test with representative files before relying on it for important documents.
