/* PIXEL//CIPHER — Image Hashing Laboratory
   All image processing happens locally in the browser. */
(() => {
  "use strict";

  const MAX_FILE_SIZE = 25 * 1024 * 1024;
  const ALLOWED_MIME = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/bmp",
  ]);
  const ALLOWED_EXT = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp"]);
  const FORMAT_LABEL = {
    "image/png": "PNG",
    "image/jpeg": "JPG",
    "image/webp": "WEBP",
    "image/gif": "GIF",
    "image/bmp": "BMP",
  };
  const HASH_HEX_RE = /^[0-9a-fA-F]{64}$/;

  const state = {
    file: null,
    objectUrl: null,
    previewUrl: null,
    hash: null,
    hashBytes: null,
    duration: null,
    timestamp: null,
    mode: "image",
    text: "",
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const els = {
    dropzone: $("#dropzone"),
    fileInput: $("#fileInput"),
    filePreview: $("#filePreview"),
    previewImage: $("#previewImage"),
    formatBadge: $("#formatBadge"),
    previewStatus: $("#previewStatus"),
    previewStatusText: $("#previewStatusText"),
    replaceBtn: $("#replaceBtn"),
    removeBtn: $("#removeBtn"),
    metaName: $("#metaName"),
    metaFormat: $("#metaFormat"),
    metaSize: $("#metaSize"),
    metaDims: $("#metaDims"),
    metaStatus: $("#metaStatus"),
    uploadFeedback: $("#uploadFeedback"),
    uploadFeedbackText: $("#uploadFeedbackText"),
    generateBtn: $("#generateBtn"),
    generateLabel: $("#generateLabel"),
    generateNote: $("#generateNote"),
    resultBadge: $("#resultBadge"),
    resultEmpty: $("#resultEmpty"),
    resultEmptyTitle: $("#resultEmptyTitle"),
    resultEmptyText: $("#resultEmptyText"),
    resultLoading: $("#resultLoading"),
    resultContent: $("#resultContent"),
    hashOutput: $("#hashOutput"),
    metaDuration: $("#metaDuration"),
    metaTimestamp: $("#metaTimestamp"),
    resultSource: $("#resultSource"),
    resultSourceMeta: $("#resultSourceMeta"),
    copyHashBtn: $("#copyHashBtn"),
    copyHashLabel: $("#copyHashLabel"),
    downloadTxtBtn: $("#downloadTxtBtn"),
    regenerateBtn: $("#regenerateBtn"),
    clearResultBtn: $("#clearResultBtn"),
    verifyCurrentHash: $("#verifyCurrentHash"),
    verifyHashTag: $("#verifyHashTag"),
    expectedHash: $("#expectedHash"),
    clearExpectedBtn: $("#clearExpectedBtn"),
    hashCounter: $("#hashCounter"),
    hashError: $("#hashError"),
    hashErrorText: $("#hashErrorText"),
    compareBtn: $("#compareBtn"),
    compareHintText: $("#compareHintText"),
    verifyEmpty: $("#verifyEmpty"),
    verifyMatch: $("#verifyMatch"),
    verifyMismatch: $("#verifyMismatch"),
    matchComputed: $("#matchComputed"),
    matchExpected: $("#matchExpected"),
    diffComputed: $("#diffComputed"),
    diffExpected: $("#diffExpected"),
    mismatchCount: $("#mismatchCount"),
    resultAnnouncer: $("#resultAnnouncer"),
    toastRegion: $("#toastRegion"),
    year: $("#year"),
    // text mode
    modeImageBtn: $("#modeImageBtn"),
    modeTextBtn: $("#modeTextBtn"),
    imageMode: $("#imageMode"),
    textMode: $("#textMode"),
    textInput: $("#textInput"),
    textCharCount: $("#textCharCount"),
    textByteCount: $("#textByteCount"),
    metaTextChars: $("#metaTextChars"),
    metaTextBytes: $("#metaTextBytes"),
  };

  const toast = (message, kind = "info") => {
    const node = document.createElement("div");
    node.className = `toast toast--${kind}`;
    node.setAttribute("role", "status");
    node.textContent = message;
    els.toastRegion.appendChild(node);
    requestAnimationFrame(() => node.classList.add("is-visible"));
    setTimeout(() => {
      node.classList.remove("is-visible");
      setTimeout(() => node.remove(), 260);
    }, 2600);
  };

  const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const now = () => new Date();

  const announce = (msg) => {
    els.resultAnnouncer.textContent = "";
    requestAnimationFrame(() => {
      els.resultAnnouncer.textContent = msg;
    });
  };

  // ---------- Intake ----------
  const showFeedback = (msg) => {
    els.uploadFeedbackText.textContent = msg;
    els.uploadFeedback.hidden = false;
  };
  const hideFeedback = () => {
    els.uploadFeedback.hidden = true;
  };

  const validateFile = (file) => {
    if (!file) return "No file selected.";
    const name = file.name || "";
    const ext = name.toLowerCase().split(".").pop();
    const mime = (file.type || "").toLowerCase();
    const mimeOk = ALLOWED_MIME.has(mime);
    const extOk = ALLOWED_EXT.has(ext);
    if (!mimeOk && !extOk) return "Unsupported file type. Use PNG, JPG, JPEG, WEBP, GIF, or BMP.";
    if (file.size === 0) return "The file is empty.";
    if (file.size > MAX_FILE_SIZE) return `File is too large. Maximum 25 MB (got ${formatBytes(file.size)}).`;
    return null;
  };

  const clearImage = () => {
    if (state.objectUrl) {
      URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = null;
    }
    state.file = null;
    state.hash = null;
    state.hashBytes = null;
    state.duration = null;
    state.timestamp = null;
    els.filePreview.hidden = true;
    els.previewImage.removeAttribute("src");
    els.previewImage.alt = "";
    els.metaName.textContent = "—";
    els.metaFormat.textContent = "—";
    els.metaSize.textContent = "—";
    els.metaDims.textContent = "—";
    els.metaStatus.textContent = "Ready to hash";
    els.previewStatusText.textContent = "READY";
    els.previewStatus.classList.remove("is-busy");
    hideFeedback();
    updateControls();
    renderResult();
    renderVerify();
  };

  const loadFile = (file) => {
    const err = validateFile(file);
    if (err) {
      showFeedback(err);
      return;
    }
    hideFeedback();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.file = file;
    state.hash = null;
    state.hashBytes = null;
    state.duration = null;
    state.timestamp = null;
    state.objectUrl = URL.createObjectURL(file);
    els.previewImage.src = state.objectUrl;
    els.previewImage.alt = `Preview of ${file.name}`;

    const mime = (file.type || "").toLowerCase();
    const ext = (file.name || "").toLowerCase().split(".").pop();
    const label = FORMAT_LABEL[mime] || ext.toUpperCase();
    els.formatBadge.textContent = label;
    els.metaName.textContent = file.name;
    els.metaFormat.textContent = `${label} (${mime || "unknown"})`;
    els.metaSize.textContent = `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`;
    els.metaStatus.textContent = "Ready to hash";
    els.previewStatusText.textContent = "READY";
    els.previewStatus.classList.remove("is-busy");

    const img = new Image();
    img.onload = () => {
      if (state.file !== file) return;
      els.metaDims.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
    };
    img.onerror = () => {
      if (state.file !== file) return;
      els.metaDims.textContent = "—";
    };
    img.src = state.objectUrl;

    els.filePreview.hidden = false;
    updateControls();
    renderResult();
    renderVerify();
  };

  // ---------- Mode ----------
  const setMode = (mode) => {
    state.mode = mode;
    const isImage = mode === "image";
    els.modeImageBtn.classList.toggle("is-active", isImage);
    els.modeTextBtn.classList.toggle("is-active", !isImage);
    els.modeImageBtn.setAttribute("aria-selected", String(isImage));
    els.modeTextBtn.setAttribute("aria-selected", String(!isImage));
    els.imageMode.hidden = !isImage;
    els.textMode.hidden = isImage;
    // reset image-related state when switching to text
    if (!isImage && state.file) {
      clearImage();
    }
    if (isImage && state.text) {
      state.text = "";
      if (els.textInput) els.textInput.value = "";
      updateTextCounts();
    }
    updateMetaRows();
    updateControls();
    renderResult();
    renderVerify();
  };

  const updateMetaRows = () => {
    const isImage = state.mode === "image";
    $$(".meta-image").forEach((el) => (el.hidden = !isImage));
    $$(".meta-text").forEach((el) => (el.hidden = isImage));
  };

  const updateTextCounts = () => {
    const text = els.textInput ? els.textInput.value : "";
    state.text = text;
    const bytes = new TextEncoder().encode(text).length;
    const chars = [...text].length;
    if (els.textCharCount) els.textCharCount.textContent = `${chars} character${chars === 1 ? "" : "s"}`;
    if (els.textByteCount) els.textByteCount.textContent = `${bytes} byte${bytes === 1 ? "" : "s"} (UTF-8)`;
    if (els.metaTextChars) els.metaTextChars.textContent = `${chars} character${chars === 1 ? "" : "s"}`;
    if (els.metaTextBytes) els.metaTextBytes.textContent = `${bytes} byte${bytes === 1 ? "" : "s"}`;
  };

  // ---------- Hashing ----------
  const generateDigest = async () => {
    if (state.mode === "text") {
      const text = els.textInput ? els.textInput.value : "";
      if (!text) {
        toast("Enter some text to hash.", "warn");
        return;
      }
      state.text = text;
    } else {
      if (!state.file) {
        toast("Load an image first.", "warn");
        return;
      }
    }

    els.generateBtn.classList.add("is-busy");
    els.generateBtn.disabled = true;
    els.resultBadge.textContent = "COMPUTING";
    els.resultEmpty.hidden = true;
    els.resultContent.hidden = true;
    els.resultLoading.hidden = false;

    const start = performance.now();
    try {
      let buffer;
      if (state.mode === "text") {
        buffer = new TextEncoder().encode(state.text).buffer;
      } else {
        buffer = await state.file.arrayBuffer();
      }
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      const bytes = new Uint8Array(digest);
      state.hashBytes = bytes;
      state.hash = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
      state.duration = performance.now() - start;
      state.timestamp = now();
      els.resultBadge.textContent = "DIGEST READY";
      els.previewStatusText.textContent = "HASHED";
      els.previewStatus.classList.add("is-busy");
      announce(`SHA-256 fingerprint generated: ${state.hash}`);
      toast("Fingerprint generated.", "success");
    } catch (e) {
      console.error(e);
      state.hash = null;
      state.hashBytes = null;
      els.resultBadge.textContent = "ERROR";
      toast("Failed to compute hash.", "error");
    } finally {
      els.resultLoading.hidden = true;
      els.generateBtn.classList.remove("is-busy");
      updateControls();
      renderResult();
      renderVerify();
    }
  };

  const renderResult = () => {
    if (!state.hash) {
      els.resultContent.hidden = true;
      if (!els.resultLoading.hidden) return;
      els.resultEmpty.hidden = false;
      els.resultEmptyTitle.textContent = state.mode === "text" ? "No fingerprint yet" : "No fingerprint yet";
      els.resultEmptyText.textContent =
        state.mode === "text"
          ? "Type or paste text in the intake panel, then generate its SHA-256 digest."
          : "Load an image in the intake panel, then generate its SHA-256 digest. Your fingerprint will appear here.";
      els.resultBadge.textContent = "AWAITING INPUT";
      return;
    }
    els.resultEmpty.hidden = true;
    els.resultLoading.hidden = true;
    els.resultContent.hidden = false;
    els.hashOutput.textContent = state.hash;
    els.metaDuration.textContent = `${state.duration.toFixed(1)} ms`;
    els.metaTimestamp.textContent = state.timestamp.toLocaleString();
    if (state.mode === "text") {
      els.resultSource.textContent = "Text input";
      const bytes = new TextEncoder().encode(state.text).length;
      els.resultSourceMeta.textContent = `${bytes} UTF-8 byte${bytes === 1 ? "" : "s"}`;
    } else {
      els.resultSource.textContent = state.file ? state.file.name : "—";
      els.resultSourceMeta.textContent = state.file ? `${formatBytes(state.file.size)} · ${state.file.type || "unknown"}` : "—";
    }
  };

  const updateControls = () => {
    const canGenerate = state.mode === "text" ? (els.textInput && els.textInput.value.length > 0) : !!state.file;
    els.generateBtn.disabled = !canGenerate;
    els.copyHashBtn.disabled = !state.hash;
    els.downloadTxtBtn.disabled = !state.hash;
    els.regenerateBtn.disabled = !state.hash;
    els.clearResultBtn.disabled = !state.hash;
  };

  const clearResult = () => {
    state.hash = null;
    state.hashBytes = null;
    state.duration = null;
    state.timestamp = null;
    if (state.mode === "text") {
      state.text = els.textInput ? els.textInput.value : "";
    }
    els.resultBadge.textContent = "AWAITING INPUT";
    els.previewStatusText.textContent = state.file ? "READY" : "READY";
    els.previewStatus.classList.remove("is-busy");
    renderResult();
    renderVerify();
    updateControls();
  };

  // ---------- Verify ----------
  const normalizeHash = (v) => v.replace(/\s+/g, "").toLowerCase();

  const validateExpected = () => {
    const raw = els.expectedHash.value;
    const norm = normalizeHash(raw);
    els.hashCounter.textContent = `${norm.length} / 64`;
    els.clearExpectedBtn.hidden = raw.length === 0;
    if (raw.length === 0) {
      els.hashError.hidden = true;
      els.compareBtn.disabled = true;
      return { valid: false, value: "" };
    }
    if (norm.length !== 64) {
      els.hashError.hidden = false;
      els.hashErrorText.textContent = `Expected 64 hex characters (currently ${norm.length}).`;
      els.compareBtn.disabled = true;
      return { valid: false, value: norm };
    }
    if (!HASH_HEX_RE.test(norm)) {
      els.hashError.hidden = false;
      els.hashErrorText.textContent = "Only hexadecimal characters (0–9, a–f) are allowed.";
      els.compareBtn.disabled = true;
      return { valid: false, value: norm };
    }
    els.hashError.hidden = true;
    els.compareBtn.disabled = !state.hash;
    return { valid: true, value: norm };
  };

  const renderVerify = () => {
    const hasHash = !!state.hash;
    els.verifyCurrentHash.textContent = hasHash ? state.hash : "Generate a fingerprint above to enable comparison.";
    els.verifyCurrentHash.classList.toggle("is-empty", !hasHash);
    els.verifyHashTag.textContent = hasHash ? "READY" : "NO DIGEST";
    if (!hasHash) {
      els.verifyEmpty.hidden = false;
      els.verifyMatch.hidden = true;
      els.verifyMismatch.hidden = true;
      els.compareBtn.disabled = true;
      return;
    }
    validateExpected();
  };

  const compare = () => {
    const { valid, value } = validateExpected();
    if (!valid || !state.hash) return;
    const computed = state.hash.toLowerCase();
    const expected = value;
    let diff = 0;
    for (let i = 0; i < 64; i++) if (computed[i] !== expected[i]) diff++;
    els.verifyEmpty.hidden = true;
    if (diff === 0) {
      els.verifyMatch.hidden = false;
      els.verifyMismatch.hidden = true;
      els.matchComputed.textContent = computed;
      els.matchExpected.textContent = expected;
    } else {
      els.verifyMatch.hidden = true;
      els.verifyMismatch.hidden = false;
      els.diffComputed.textContent = computed;
      els.diffExpected.textContent = expected;
      els.mismatchCount.textContent = `${diff} of 64 characters differ`;
    }
  };

  // ---------- Clipboard / download ----------
  const copyHash = async () => {
    if (!state.hash) return;
    try {
      await navigator.clipboard.writeText(state.hash);
      toast("Fingerprint copied to clipboard.", "success");
      els.copyHashLabel.textContent = "Copied";
      setTimeout(() => (els.copyHashLabel.textContent = "Copy hash"), 1600);
    } catch (e) {
      toast("Copy failed. Select the hash manually.", "error");
    }
  };

  const downloadTxt = () => {
    if (!state.hash) return;
    const source = state.mode === "text" ? "text input" : (state.file ? state.file.name : "image");
    const content = `SHA-256 FINGERPRINT\n\nHash: ${state.hash}\nSource: ${source}\nAlgorithm: SHA-256\nBits: 256\nHex length: 64\nGenerated: ${state.timestamp ? state.timestamp.toISOString() : ""}\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sha256-${state.hash.slice(0, 12)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Downloaded as TXT.", "success");
  };

  // ---------- Wiring ----------
  const init = () => {
    els.year.textContent = new Date().getFullYear();

    // mode switch
    els.modeImageBtn.addEventListener("click", () => setMode("image"));
    els.modeTextBtn.addEventListener("click", () => setMode("text"));

    // text input
    if (els.textInput) {
      els.textInput.addEventListener("input", () => {
        updateTextCounts();
        updateControls();
      });
    }
    updateTextCounts();
    updateMetaRows();

    // dropzone
    els.dropzone.addEventListener("click", () => els.fileInput.click());
    els.dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        els.fileInput.click();
      }
    });
    els.fileInput.addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadFile(f);
      e.target.value = "";
    });

    // drag & drop
    const dz = els.dropzone;
    let dragDepth = 0;
    const showOverlay = () => els.dropzone.classList.add("is-dragging");
    const hideOverlay = () => els.dropzone.classList.remove("is-dragging");
    dz.addEventListener("dragenter", (e) => {
      e.preventDefault();
      dragDepth++;
      showOverlay();
    });
    dz.addEventListener("dragover", (e) => e.preventDefault());
    dz.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) hideOverlay();
    });
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dragDepth = 0;
      hideOverlay();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });

    els.replaceBtn.addEventListener("click", () => els.fileInput.click());
    els.removeBtn.addEventListener("click", clearImage);

    els.generateBtn.addEventListener("click", generateDigest);
    els.regenerateBtn.addEventListener("click", generateDigest);
    els.clearResultBtn.addEventListener("click", clearResult);
    els.copyHashBtn.addEventListener("click", copyHash);
    els.downloadTxtBtn.addEventListener("click", downloadTxt);

    els.expectedHash.addEventListener("input", () => {
      validateExpected();
    });
    els.clearExpectedBtn.addEventListener("click", () => {
      els.expectedHash.value = "";
      validateExpected();
      els.verifyEmpty.hidden = false;
      els.verifyMatch.hidden = true;
      els.verifyMismatch.hidden = true;
    });
    els.compareBtn.addEventListener("click", compare);

    // keyboard shortcut: Ctrl/Cmd+Enter to generate
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (document.activeElement && document.activeElement.tagName === "TEXTAREA") {
          e.preventDefault();
          generateDigest();
        }
      }
    });

    // nav active state
    const navLinks = $$(".nav-link");
    const setActive = (id) => {
      navLinks.forEach((a) => {
        a.setAttribute("aria-current", a.dataset.nav === id ? "location" : "false");
      });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) setActive(en.target.id);
        });
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 }
    );
    ["dashboard", "laboratory", "about"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    updateControls();
    renderResult();
    renderVerify();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
