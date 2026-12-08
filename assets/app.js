(() => {
  "use strict";
  const { PDFDocument, degrees } = PDFLib;
  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const $ = id => document.getElementById(id);
  const state = { tool: "image-pdf", files: [], outputUrl: null, outputName: "murmu-pdf.pdf" };
  const toolInfo = {
    "image-pdf": ["Image to PDF", "Convert your images into a single PDF document.", "Images: JPG, PNG, WEBP", "image/*"],
    "merge": ["Merge PDF", "Combine multiple PDF files into one document.", "PDF files only", "application/pdf,.pdf"],
    "split": ["Split PDF", "Extract selected pages into a new PDF document.", "One PDF file", "application/pdf,.pdf"],
    "pdf-images": ["PDF to Images", "Render PDF pages and download them as PNG images.", "One PDF file", "application/pdf,.pdf"],
    "rotate": ["Rotate PDF", "Rotate every page in your PDF document.", "One PDF file", "application/pdf,.pdf"],
    "compress": ["Compress PDF", "Optimize image-based PDF pages to reduce file size.", "One PDF file (image-based PDFs work best)", "application/pdf,.pdf"]
  };
  const imageTypes = ["image/jpeg", "image/png", "image/webp"];

  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => $("toast").classList.remove("show"), 3200);
  }
  function setStatus(message) { $("status").textContent = message; }
  function bytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / 1024 / 1024).toFixed(2) + " MB";
  }
  function cleanupOutput() {
    if (state.outputUrl) URL.revokeObjectURL(state.outputUrl);
    state.outputUrl = null;
    $("result").hidden = true;
  }
  function renderFiles() {
    $("fileArea").hidden = state.files.length === 0;
    $("fileCount").textContent = `${state.files.length} file${state.files.length === 1 ? "" : "s"} selected`;
    $("fileList").innerHTML = "";
    state.files.forEach((file, index) => {
      const row = document.createElement("div");
      row.className = "file-row";
      const symbol = document.createElement("span"); symbol.className = "file-symbol"; symbol.textContent = file.type === "application/pdf" ? "PDF" : "IMG";
      const meta = document.createElement("span"); meta.className = "file-meta";
      const name = document.createElement("strong"); name.textContent = file.name;
      const size = document.createElement("small"); size.textContent = bytes(file.size);
      meta.append(name, size);
      const remove = document.createElement("button"); remove.className = "remove-file"; remove.type = "button"; remove.textContent = "×"; remove.setAttribute("aria-label", "Remove " + file.name);
      remove.addEventListener("click", () => { state.files.splice(index, 1); cleanupOutput(); renderFiles(); updateButton(); });
      row.append(symbol, meta, remove); $("fileList").append(row);
    });
    updateButton();
  }
  function updateButton() {
    const count = state.files.length;
    let valid = count > 0;
    if (["split", "pdf-images", "rotate", "compress"].includes(state.tool)) valid = count === 1 && isPdf(state.files[0]);
    if (state.tool === "merge") valid = count >= 2 && state.files.every(isPdf);
    if (state.tool === "image-pdf") valid = count > 0 && state.files.every(f => imageTypes.includes(f.type));
    $("convertBtn").disabled = !valid;
  }
  function isPdf(file) { return file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")); }

  function selectTool(tool) {
    state.tool = tool;
    cleanupOutput();
    const info = toolInfo[tool];
    $("workspaceTitle").textContent = info[0];
    $("workspaceDescription").textContent = info[1];
    $("acceptedTypes").textContent = info[2];
    $("fileInput").accept = info[3];
    $("fileInput").multiple = ["image-pdf", "merge"].includes(tool);
    $("fileInput").value = "";
    state.files = [];
    renderFiles();
    $("dropzone").hidden = false;
    $("pageSizeGroup").hidden = tool !== "image-pdf";
    $("orientationGroup").hidden = tool !== "image-pdf";
    $("marginGroup").hidden = tool !== "image-pdf";
    $("rotationGroup").hidden = tool !== "rotate";
    $("pageRangeGroup").hidden = tool !== "split";
    $("qualityGroup").hidden = tool !== "compress";
    $("convertBtn").textContent = tool === "image-pdf" ? "Convert to PDF →" :
      tool === "merge" ? "Merge PDFs →" : tool === "split" ? "Extract pages →" :
      tool === "pdf-images" ? "Convert to PNG →" : tool === "rotate" ? "Rotate PDF →" : "Optimize PDF →";
    document.querySelectorAll("[data-tool]").forEach(el => el.classList.toggle("active", el.dataset.tool === tool && el.classList.contains("tab")));
    setStatus("Ready when you are.");
    $("workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function addFiles(files) {
    const accepted = [...files].filter(file => {
      if (state.tool === "image-pdf") return imageTypes.includes(file.type);
      return isPdf(file);
    });
    if (accepted.length !== files.length) toast("Some files were skipped because their format isn't supported by this tool.");
    const max = ["split", "pdf-images", "rotate", "compress"].includes(state.tool) ? 1 : 30;
    state.files = [...state.files, ...accepted].slice(0, max);
    cleanupOutput();
    renderFiles();
    setStatus(state.files.length ? "Files ready to process." : "Choose supported files to begin.");
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image: " + file.name)); };
      img.src = url;
    });
  }
  function imageToDataUrl(img, mime = "image/jpeg", quality = .92) {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (mime === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL(mime, quality);
  }
  function dataUrlBytes(dataUrl) { return Uint8Array.from(atob(dataUrl.split(",")[1]), c => c.charCodeAt(0)); }

  async function makeImagePdf() {
    const pdf = await PDFDocument.create();
    const size = $("pageSize").value, orientation = $("orientation").value, margin = Number($("margin").value);
    for (let i = 0; i < state.files.length; i++) {
      setStatus(`Preparing image ${i + 1} of ${state.files.length}…`);
      const img = await loadImage(state.files[i]);
      const jpeg = imageToDataUrl(img, "image/jpeg", .94);
      const embedded = await pdf.embedJpg(dataUrlBytes(jpeg));
      let pageW, pageH;
      if (size === "fit") { pageW = embedded.width + margin * 2; pageH = embedded.height + margin * 2; }
      else {
        [pageW, pageH] = size === "letter" ? [612, 792] : [595.28, 841.89];
        if (orientation === "landscape") [pageW, pageH] = [pageH, pageW];
      }
      const page = pdf.addPage([pageW, pageH]);
      const maxW = pageW - margin * 2, maxH = pageH - margin * 2;
      const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
      const w = embedded.width * scale, h = embedded.height * scale;
      page.drawImage(embedded, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h });
    }
    return await pdf.save();
  }
  async function mergePdfs() {
    const out = await PDFDocument.create();
    for (let i = 0; i < state.files.length; i++) {
      setStatus(`Adding PDF ${i + 1} of ${state.files.length}…`);
      const src = await PDFDocument.load(await state.files[i].arrayBuffer());
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(p => out.addPage(p));
    }
    return await out.save();
  }
  function parsePageRange(text, total) {
    const indexes = new Set();
    if (!text.trim()) return Array.from({length: total}, (_, i) => i);
    for (const part of text.split(",")) {
      const match = part.trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/);
      if (!match) throw new Error("Page range format should look like 1, 3-5.");
      const start = Number(match[1]), end = Number(match[2] || match[1]);
      if (start < 1 || end < start || end > total) throw new Error(`Page numbers must be between 1 and ${total}.`);
      for (let p = start; p <= end; p++) indexes.add(p - 1);
    }
    return [...indexes].sort((a,b) => a-b);
  }
  async function splitPdf() {
    const src = await PDFDocument.load(await state.files[0].arrayBuffer());
    const indexes = parsePageRange($("pageRange").value, src.getPageCount());
    if (!indexes.length) throw new Error("Enter at least one page number.");
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, indexes);
    pages.forEach(p => out.addPage(p));
    return await out.save();
  }
  async function rotatePdf() {
    const pdf = await PDFDocument.load(await state.files[0].arrayBuffer());
    const angle = Number($("rotation").value);
    pdf.getPages().forEach(page => page.setRotation(degrees((page.getRotation().angle + angle) % 360)));
    return await pdf.save();
  }
  async function pdfToImages() {
    if (!window.pdfjsLib) throw new Error("PDF renderer didn't load. Check your internet connection and reload.");
    const data = new Uint8Array(await state.files[0].arrayBuffer());
    const doc = await pdfjsLib.getDocument({data}).promise;
    const zipFiles = [];
    for (let p = 1; p <= doc.numPages; p++) {
      setStatus(`Rendering page ${p} of ${doc.numPages}…`);
      const page = await doc.getPage(p);
      const viewport = page.getViewport({scale: 1.7});
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({canvasContext: canvas.getContext("2d"), viewport}).promise;
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      zipFiles.push({name: `page-${String(p).padStart(3,"0")}.png`, bytes: new Uint8Array(await blob.arrayBuffer())});
      canvas.width = 0; canvas.height = 0;
    }
    return zipFiles;
  }
  // A lightweight ZIP writer is not bundled. PDF-to-Images therefore downloads each page individually.
  async function downloadImages(files) {
    const urls = [];
    files.forEach(file => {
      const url = URL.createObjectURL(new Blob([file.bytes], {type:"image/png"}));
      urls.push(url);
      const a = document.createElement("a"); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    });
    setTimeout(() => urls.forEach(URL.revokeObjectURL), 30000);
  }
  async function compressPdf() {
    // Re-rendering each page to JPEG makes a rasterized, image-based PDF.
    // Text/vector content may no longer be selectable, so this is an explicit trade-off.
    if (!window.pdfjsLib) throw new Error("PDF renderer didn't load. Check your internet connection and reload.");
    const source = new Uint8Array(await state.files[0].arrayBuffer());
    const doc = await pdfjsLib.getDocument({data:source}).promise;
    const out = await PDFDocument.create();
    const quality = Number($("quality").value);
    for (let p = 1; p <= doc.numPages; p++) {
      setStatus(`Optimizing page ${p} of ${doc.numPages}…`);
      const page = await doc.getPage(p);
      const viewport = page.getViewport({scale: 1.35});
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
      const jpg = canvas.toDataURL("image/jpeg", quality);
      const embedded = await out.embedJpg(dataUrlBytes(jpg));
      const pdfPage = out.addPage([embedded.width, embedded.height]);
      pdfPage.drawImage(embedded,{x:0,y:0,width:embedded.width,height:embedded.height});
      canvas.width = 0; canvas.height = 0;
    }
    return await out.save();
  }
  async function process() {
    if (!state.files.length) return;
    cleanupOutput();
    $("convertBtn").disabled = true;
    try {
      let result, name;
      if (state.tool === "image-pdf") { result = await makeImagePdf(); name = "images-to-pdf[@Bij4y].pdf"; }
      if (state.tool === "merge") { result = await mergePdfs(); name = "merged-document[@Bij4y].pdf"; }
      if (state.tool === "split") { result = await splitPdf(); name = "extracted-pages[@Bij4y].pdf"; }
      if (state.tool === "rotate") { result = await rotatePdf(); name = "rotated-document[@Bij4y].pdf"; }
      if (state.tool === "compress") { result = await compressPdf(); name = "optimized-document[@Bij4y].pdf"; }
      if (state.tool === "pdf-images") {
        const images = await pdfToImages();
        await downloadImages(images);
        setStatus("Rendered pages. Your PNG downloads should be starting.");
        toast("PNG pages exported. Check your downloads.");
        return;
      }
      const blob = new Blob([result], {type:"application/pdf"});
      state.outputUrl = URL.createObjectURL(blob);
      state.outputName = name;
      $("downloadLink").href = state.outputUrl;
      $("downloadLink").download = name;
      $("resultTitle").textContent = "Your file is ready";
      $("resultDetail").textContent = `${name} · ${bytes(blob.size)}`;
      $("result").hidden = false;
      setStatus("Done. Your file is ready to download.");
      toast("Your PDF is ready.");
    } catch (error) {
      console.error(error);
      setStatus("Could not complete this task.");
      toast(error.message || "Something went wrong while processing your file.");
    } finally { updateButton(); }
  }

  document.querySelectorAll(".tool-card,.tab").forEach(el => el.addEventListener("click", () => selectTool(el.dataset.tool)));
  $("browseBtn").addEventListener("click", () => $("fileInput").click());
  $("dropzone").addEventListener("click", e => { if (e.target.id !== "browseBtn" && e.target.tagName !== "BUTTON") $("fileInput").click(); });
  $("fileInput").addEventListener("change", e => addFiles(e.target.files));
  $("dropzone").addEventListener("dragover", e => { e.preventDefault(); $("dropzone").classList.add("dragover"); });
  $("dropzone").addEventListener("dragleave", () => $("dropzone").classList.remove("dragover"));
  $("dropzone").addEventListener("drop", e => { e.preventDefault(); $("dropzone").classList.remove("dragover"); addFiles(e.dataTransfer.files); });
  $("clearFiles").addEventListener("click", () => { state.files = []; cleanupOutput(); renderFiles(); setStatus("Files cleared."); });
  $("convertBtn").addEventListener("click", process);
  $("closeWorkspace").addEventListener("click", () => $("tools").scrollIntoView({behavior:"smooth"}));
  $("menuToggle").addEventListener("click", () => document.querySelector(".nav").classList.toggle("open"));
  $("year").textContent = new Date().getFullYear();
  selectTool("image-pdf");
  // Start at the top on initial load rather than jumping to the workspace.
  window.scrollTo(0, 0);
})();
