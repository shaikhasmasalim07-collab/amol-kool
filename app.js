(() => {
  "use strict";

  const TOTAL_FRAMES = 96;
  const FRAME_PREFIX = "frames/ezgif-frame-";
  const FRAME_EXT = ".png";
  const MAX_CONCURRENCY = 6;

  const canvas = document.getElementById("frameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const scrollStage = document.getElementById("scrollStage");
  const progressFill = document.getElementById("progressFill");
  const loaderPill = document.getElementById("loaderPill");
  const loaderText = document.getElementById("loaderText");
  const loaderBarFill = document.getElementById("loaderBarFill");

  const images = new Array(TOTAL_FRAMES);
  const loaded = new Array(TOTAL_FRAMES).fill(false);
  let loadedCount = 0;

  let targetProgress = 0;
  let smoothProgress = 0;
  let lastDrawnIndex = -1;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function framePath(index) {
    const num = String(index + 1).padStart(3, "0");
    return `${FRAME_PREFIX}${num}${FRAME_EXT}`;
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastDrawnIndex = -1;
    renderCurrentFrame();
  }

  function findClosestLoadedFrame(desiredIndex) {
    if (loaded[desiredIndex]) return desiredIndex;
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const lo = desiredIndex - offset;
      const hi = desiredIndex + offset;
      if (lo >= 0 && loaded[lo]) return lo;
      if (hi < TOTAL_FRAMES && loaded[hi]) return hi;
    }
    return -1;
  }

  function drawCover(img) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const iw = img.naturalWidth || 1280;
    const ih = img.naturalHeight || 720;

    const scale = Math.max(vw / iw, vh / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (vw - dw) * 0.5;
    const dy = (vh - dh) * 0.5;

    ctx.fillStyle = "#f5d8d6";
    ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function renderCurrentFrame() {
    const desired = Math.round(smoothProgress * (TOTAL_FRAMES - 1));
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, desired));
    const resolved = findClosestLoadedFrame(clamped);
    if (resolved === -1) return;

    if (resolved !== lastDrawnIndex) {
      drawCover(images[resolved]);
      lastDrawnIndex = resolved;
    }
  }

  function updateProgressFromScroll() {
    const rect = scrollStage.getBoundingClientRect();
    const maxScroll = Math.max(1, scrollStage.offsetHeight - window.innerHeight);
    const raw = -rect.top / maxScroll;
    targetProgress = Math.max(0, Math.min(1, raw));
  }

  function tick() {
    const lerpFactor = reducedMotion ? 1 : 0.16;
    const diff = targetProgress - smoothProgress;
    if (Math.abs(diff) > 0.0002) {
      smoothProgress += diff * lerpFactor;
    } else {
      smoothProgress = targetProgress;
    }

    renderCurrentFrame();
    progressFill.style.width = `${(smoothProgress * 100).toFixed(2)}%`;
    requestAnimationFrame(tick);
  }

  function buildLoadOrder() {
    const order = [];
    const seen = new Set();
    const push = (idx) => {
      if (idx >= 0 && idx < TOTAL_FRAMES && !seen.has(idx)) {
        seen.add(idx);
        order.push(idx);
      }
    };
    push(0);
    push(TOTAL_FRAMES - 1);
    for (const step of [16, 8, 4, 2, 1]) {
      for (let i = 0; i < TOTAL_FRAMES; i += step) push(i);
    }
    return order;
  }

  function preloadFrames() {
    const queue = buildLoadOrder();
    let cursor = 0;

    function updateLoader() {
      const pct = Math.round((loadedCount / TOTAL_FRAMES) * 100);
      loaderText.textContent = `Loading frames… ${loadedCount} / ${TOTAL_FRAMES}`;
      loaderBarFill.style.width = `${pct}%`;
      if (loadedCount >= TOTAL_FRAMES) {
        loaderPill.classList.add("is-done");
      }
    }

    function loadNext() {
      if (cursor >= queue.length) return;
      const idx = queue[cursor++];
      const img = new Image();
      img.decoding = "async";
      img.src = framePath(idx);

      const finish = () => {
        images[idx] = img;
        loaded[idx] = true;
        loadedCount++;
        updateLoader();

        const desired = Math.round(smoothProgress * (TOTAL_FRAMES - 1));
        if (idx === 0 || lastDrawnIndex === -1 || Math.abs(idx - desired) < Math.abs(lastDrawnIndex - desired)) {
          lastDrawnIndex = -1;
          renderCurrentFrame();
        }
        loadNext();
      };

      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(finish).catch(finish);
        } else {
          finish();
        }
      };
      img.onerror = finish;
    }

    for (let i = 0; i < MAX_CONCURRENCY; i++) {
      loadNext();
    }
  }

  window.addEventListener("scroll", updateProgressFromScroll, { passive: true });
  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  updateProgressFromScroll();
  smoothProgress = targetProgress;
  progressFill.style.width = `${(smoothProgress * 100).toFixed(2)}%`;
  preloadFrames();
  requestAnimationFrame(tick);
})();
