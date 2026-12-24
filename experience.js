/* ==========================================================================
   AMUL KOOL — CAMPAIGN INTERACTION & SCROLL CHOREOGRAPHY ENGINE
   Zero dependencies • GPU-composited • Reduced-motion aware
   Never touches the locked Hero scroll stage (app.js).
   ========================================================================== */
(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* 0. Transparent Fixed Navbar — Scroll Frost, Dark Adaptation & Scroll-Spy */
  const nav = document.getElementById("akNav");
  const navToggle = document.getElementById("akNavToggle");
  const navDrawer = document.getElementById("akNavDrawer");
  const navLinks = document.querySelectorAll("[data-nav-section]");
  const darkSections = Array.from(document.querySelectorAll(".ak-experience, .ak-cta, .ak-footer"));
  const spySections = ["intro", "flavors", "craft", "experience", "packs", "story", "reviews"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function closeMobileMenu() {
    if (!nav || !navToggle || !navDrawer) return;
    nav.classList.remove("is-menu-open");
    navToggle.setAttribute("aria-expanded", "false");
    navDrawer.setAttribute("aria-hidden", "true");
  }

  if (navToggle && nav && navDrawer) {
    navToggle.addEventListener("click", () => {
      const nextOpen = !nav.classList.contains("is-menu-open");
      nav.classList.toggle("is-menu-open", nextOpen);
      navToggle.setAttribute("aria-expanded", String(nextOpen));
      navDrawer.setAttribute("aria-hidden", String(!nextOpen));
    });

    navDrawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMobileMenu);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMobileMenu();
    });
  }

  function updateNavbarState() {
    if (!nav) return;
    const scrollY = window.scrollY || 0;
    nav.classList.toggle("is-scrolled", scrollY > 40);

    const probeY = 42;
    const onDark = darkSections.some((sec) => {
      const r = sec.getBoundingClientRect();
      return r.top <= probeY && r.bottom >= probeY;
    });
    nav.classList.toggle("is-dark", onDark);

    const spyProbe = Math.min(window.innerHeight * 0.32, 260);
    let activeId = "";
    for (const sec of spySections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= spyProbe && r.bottom > spyProbe * 0.45) {
        activeId = sec.id;
      }
    }

    navLinks.forEach((link) => {
      const match = link.getAttribute("data-nav-section") === activeId;
      link.classList.toggle("is-active", match);
      if (match) {
        link.setAttribute("aria-current", "true");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  window.addEventListener("scroll", updateNavbarState, { passive: true });
  window.addEventListener("resize", updateNavbarState);
  updateNavbarState();

  /* 1. Intersection Observer Scroll Reveals */
  const revealItems = document.querySelectorAll("[data-reveal]");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((el) => el.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -48px 0px" }
    );
    revealItems.forEach((el) => revealObserver.observe(el));
  }

  /* 2. Animated Counter Metrics */
  const metricValues = document.querySelectorAll("[data-count-to]");
  function animateCounter(el) {
    const target = Number(el.getAttribute("data-count-to"));
    const decimals = Number(el.getAttribute("data-count-decimals") || 0);
    const suffix = el.getAttribute("data-count-suffix") || "";
    if (!Number.isFinite(target)) return;

    if (reducedMotion) {
      el.textContent = `${target.toFixed(decimals)}${suffix}`;
      return;
    }

    const duration = 1200;
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = target * eased;
      el.textContent = `${val.toFixed(decimals)}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  if ("IntersectionObserver" in window) {
    const countObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.4 }
    );
    metricValues.forEach((el) => countObserver.observe(el));
  } else {
    metricValues.forEach(animateCounter);
  }

  /* 3. Scroll-Linked Parallax & Kinetic Typography */
  const parallaxTargets = document.querySelectorAll("[data-parallax]");
  const kineticLines = document.querySelectorAll("[data-kinetic-dir]");
  const droplets = document.querySelectorAll("[data-float-speed]");
  const introOrbs = document.querySelectorAll("[data-orb-speed]");
  let ticking = false;

  function updateScrollChoreography() {
    ticking = false;
    if (reducedMotion) return;

    const vh = window.innerHeight || 800;

    parallaxTargets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > vh + 120) return;
      const strength = Number(el.getAttribute("data-parallax") || 26);
      const progress = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
      const y = Math.max(-strength, Math.min(strength, progress * -strength));
      el.style.setProperty("--parallax-y", `${y.toFixed(2)}px`);
    });

    kineticLines.forEach((el) => {
      const parent = el.closest(".ak-experience");
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > vh + 100) return;
      const dir = Number(el.getAttribute("data-kinetic-dir") || 1);
      const norm = (vh - rect.top) / (vh + rect.height);
      const x = (norm - 0.5) * 260 * dir;
      el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    });

    droplets.forEach((el) => {
      const parent = el.closest(".ak-experience");
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > vh + 100) return;
      const speed = Number(el.getAttribute("data-float-speed") || 40);
      const norm = (vh * 0.5 - (rect.top + rect.height * 0.5)) / vh;
      el.style.transform = `translate3d(0, ${(norm * speed).toFixed(1)}px, 0)`;
    });

    introOrbs.forEach((el) => {
      const parent = el.closest(".ak-intro");
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > vh + 100) return;
      const speed = Number(el.getAttribute("data-orb-speed") || 32);
      const norm = (vh * 0.5 - (rect.top + rect.height * 0.5)) / vh;
      el.style.transform = `translate3d(0, ${(norm * speed).toFixed(1)}px, 0)`;
    });
  }

  function requestScrollTick() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateScrollChoreography);
    }
  }

  window.addEventListener("scroll", requestScrollTick, { passive: true });
  window.addEventListener("resize", requestScrollTick);
  updateScrollChoreography();

  /* 4. 3D Pointer Tilt + Specular Glare on Flavour Cards */
  if (finePointer && !reducedMotion) {
    const tiltCards = document.querySelectorAll("[data-tilt-card]");
    tiltCards.forEach((card) => {
      card.addEventListener("pointerenter", () => {
        card.classList.remove("is-resting");
      });

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotateY = (px - 0.5) * 11;
        const rotateX = (0.5 - py) * 9;

        card.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
        card.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      });

      card.addEventListener("pointerleave", () => {
        card.classList.add("is-resting");
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
      });
    });

    /* Subtle mouse parallax on final CTA bottle quartet */
    const lineupStage = document.querySelector(".ak-lineup-stage");
    if (lineupStage) {
      const bottles = lineupStage.querySelectorAll(".ak-lineup-card");
      const baseOffsets = [
        { x: -150, y: 28, z: -80, r: -12, d: 0.45 },
        { x: -52, y: -18, z: 10, r: -4, d: 1.0 },
        { x: 58, y: 12, z: 0, r: 5, d: 0.85 },
        { x: 156, y: 34, z: -70, r: 13, d: 0.5 }
      ];
      bottles.forEach((b, i) => {
        b.style.setProperty("--hover-x", `${baseOffsets[i].x}px`);
      });

      lineupStage.addEventListener("pointermove", (e) => {
        if (window.innerWidth <= 1024) return;
        const rect = lineupStage.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        bottles.forEach((b, i) => {
          if (b.matches(":hover")) return;
          const o = baseOffsets[i];
          const tx = o.x + nx * 24 * o.d;
          const ty = o.y + ny * 18 * o.d;
          b.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${o.z}px) rotate(${o.r}deg)`;
        });
      });

      lineupStage.addEventListener("pointerleave", () => {
        if (window.innerWidth <= 1024) return;
        bottles.forEach((b) => {
          b.style.transform = "";
        });
      });
    }
  }

  /* 5. Flavour Detail Modal */
  const FLAVOUR_DATA = {
    rose: {
      name: "Kool Rose",
      tag: "Signature Icon",
      bg: "linear-gradient(155deg, #f8dde0 0%, #f1c4c9 100%)",
      img: "assets/kool-rose.jpg",
      desc: "Our unmistakable rose-petal classic: rich double-toned milk gently kissed with fragrant Damask-inspired rose aroma and clean cane sweetness.",
      serve: "4°C over clear ice",
      pack: "180 ml PET • ₹25",
      protein: "5.4 g / bottle",
      energy: "135 kcal",
      notes: "Floral · Velvety · Crisp finish"
    },
    kesar: {
      name: "Kool Kesar",
      tag: "Royal Saffron",
      bg: "linear-gradient(155deg, #faeccb 0%, #f2daa2 100%)",
      img: "assets/kool-kesar.jpg",
      desc: "Inspired by festive Indian kesar doodh — sunlit golden milk infused with warm saffron aroma for an indulgent yet refreshingly light chilled sip.",
      serve: "4°C straight from bottle",
      pack: "180 ml PET • ₹25",
      protein: "5.4 g / bottle",
      energy: "140 kcal",
      notes: "Warm spice · Creamy · Festive"
    },
    elaichi: {
      name: "Kool Elaichi",
      tag: "Garden Cardamom",
      bg: "linear-gradient(155deg, #e9f2df 0%, #d4e3c5 100%)",
      img: "assets/kool-elaichi.jpg",
      desc: "Cool green cardamom notes meet velvety Amul dairy for an instantly uplifting palate cleanser that shines on bright sunny afternoons.",
      serve: "4°C chilled shake",
      pack: "180 ml PET • ₹25",
      protein: "5.4 g / bottle",
      energy: "134 kcal",
      notes: "Aromatic · Herbal · Smooth"
    },
    badam: {
      name: "Kool Badam",
      tag: "Toasted Almond",
      bg: "linear-gradient(155deg, #f3e8da 0%, #e5d2ba 100%)",
      img: "assets/kool-badam.jpg",
      desc: "Comforting roasted almond character suspended in chilled double-toned milk — hearty enough for an afternoon boost, smooth enough to savour slowly.",
      serve: "4–6°C lightly shaken",
      pack: "180 ml PET • ₹25",
      protein: "5.8 g / bottle",
      energy: "144 kcal",
      notes: "Nutty · Silky · Satisfying"
    }
  };

  const modal = document.getElementById("flavourModal");
  const modalBackdrop = modal?.querySelector(".ak-modal-backdrop");
  const modalClose = modal?.querySelector(".ak-modal-close");
  const modalMedia = modal?.querySelector(".ak-modal-media");
  const modalImg = document.getElementById("modalFlavourImg");
  const modalTag = document.getElementById("modalFlavourTag");
  const modalTitle = document.getElementById("modalFlavourTitle");
  const modalDesc = document.getElementById("modalFlavourDesc");
  const modalServe = document.getElementById("modalFlavourServe");
  const modalPack = document.getElementById("modalFlavourPack");
  const modalProtein = document.getElementById("modalFlavourProtein");
  const modalEnergy = document.getElementById("modalFlavourEnergy");
  const modalNotes = document.getElementById("modalFlavourNotes");
  let lastTrigger = null;

  function openFlavourModal(key, triggerEl) {
    const info = FLAVOUR_DATA[key];
    if (!info || !modal) return;
    lastTrigger = triggerEl || null;
    modalMedia.style.setProperty("--modal-bg", info.bg);
    modalImg.src = info.img;
    modalImg.alt = `Amul ${info.name} chilled 180 ml bottle`;
    modalTag.textContent = info.tag;
    modalTitle.textContent = info.name;
    modalDesc.textContent = info.desc;
    modalServe.textContent = info.serve;
    modalPack.textContent = info.pack;
    modalProtein.textContent = info.protein;
    modalEnergy.textContent = info.energy;
    modalNotes.textContent = info.notes;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    window.dispatchEvent(new CustomEvent("ak:flavour-open", { detail: { key, name: info.name } }));
    modalClose?.focus();
  }

  function closeFlavourModal() {
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    lastTrigger?.focus();
  }

  document.querySelectorAll("[data-flavour-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openFlavourModal(btn.getAttribute("data-flavour-key"), btn);
    });
  });

  modalBackdrop?.addEventListener("click", closeFlavourModal);
  modalClose?.addEventListener("click", closeFlavourModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeFlavourModal();
  });

  /* 6. Interactive Nutrition Serving Toggle */
  const nutriButtons = document.querySelectorAll("[data-nutri-mode]");
  const nutriRows = document.querySelectorAll("[data-nutri-100]");
  nutriButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-nutri-mode");
      nutriButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
      nutriRows.forEach((row) => {
        const valEl = row.querySelector(".ak-nutri-val");
        const barEl = row.querySelector(".ak-nutri-bar");
        const nextVal = row.getAttribute(mode === "180" ? "data-nutri-180" : "data-nutri-100");
        const nextPct = row.getAttribute(mode === "180" ? "data-pct-180" : "data-pct-100");
        if (valEl && nextVal) valEl.textContent = nextVal;
        if (barEl && nextPct) barEl.style.setProperty("--bar-pct", `${nextPct}%`);
      });
    });
  });

  /* 7. Interactive Chill-o-Meter Ritual Dial */
  const TEMP_STATES = {
    "28": {
      temp: "28°C",
      badge: "Room Pantry",
      title: "Shelf-ready, waiting to chill",
      desc: "Aseptically sealed to stay fresh without refrigeration — great for travel bags, but give it an hour in the fridge to unlock its magic.",
      aroma: "Mellow",
      texture: "Light",
      refresh: "4 / 10",
      progress: "26%",
      hue: "28"
    },
    "12": {
      temp: "12°C",
      badge: "Lightly Cool",
      title: "Soft floral aroma opens up",
      desc: "Fragrant rose notes bloom gently on the nose with a silky, comforting milk body ideal for relaxed evening sips.",
      aroma: "Balanced",
      texture: "Creamy",
      refresh: "7 / 10",
      progress: "56%",
      hue: "352"
    },
    "4": {
      temp: "4°C",
      badge: "Sweet Spot",
      title: "Pure peak refreshment",
      desc: "Condensation beads on the bottle, rose petals taste crisp and bright, and every cold sip cools you from the first gulp to the last drop.",
      aroma: "Vibrant",
      texture: "Velvety",
      refresh: "10 / 10",
      progress: "86%",
      hue: "340"
    },
    "2": {
      temp: "2°C",
      badge: "Icehouse Frost",
      title: "Brisk, crisp & dessert-worthy",
      desc: "Nearly frosted at the rim — pour slowly over crushed ice cubes for a sparkling summer cooler that feels like a boutique café treat.",
      aroma: "Crisp",
      texture: "Thick",
      refresh: "9.5 / 10",
      progress: "98%",
      hue: "212"
    }
  };

  const tempBtns = document.querySelectorAll("[data-temp-btn]");
  const chillRing = document.getElementById("chillRing");
  const chillTemp = document.getElementById("chillTemp");
  const chillBadge = document.getElementById("chillBadge");
  const chillTitle = document.getElementById("chillTitle");
  const chillDesc = document.getElementById("chillDesc");
  const chillAroma = document.getElementById("chillAroma");
  const chillTexture = document.getElementById("chillTexture");
  const chillRefresh = document.getElementById("chillRefresh");

  tempBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-temp-btn");
      const state = TEMP_STATES[key];
      if (!state) return;

      tempBtns.forEach((b) => {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
      if (chillRing) {
        chillRing.style.setProperty("--chill-progress", state.progress);
        chillRing.style.setProperty("--chill-hue", state.hue);
      }
      if (chillTemp) chillTemp.textContent = state.temp;
      if (chillBadge) chillBadge.textContent = state.badge;
      if (chillTitle) chillTitle.textContent = state.title;
      if (chillDesc) chillDesc.textContent = state.desc;
      if (chillAroma) chillAroma.textContent = state.aroma;
      if (chillTexture) chillTexture.textContent = state.texture;
      if (chillRefresh) chillRefresh.textContent = state.refresh;
    });
  });

  /* 8. Pack Selection (preserves existing working feature!) */
  const packButtons = document.querySelectorAll("[data-pack-btn]");
  const packCards = document.querySelectorAll(".ak-pack-card");
  const packStatusText = document.getElementById("pack-selection-status");

  packButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const label = btn.getAttribute("data-pack-btn");
      if (packStatusText && label) {
        packStatusText.textContent = `Selected: ${label}`;
      }
      packCards.forEach((c) => c.classList.remove("is-selected"));
      btn.closest(".ak-pack-card")?.classList.add("is-selected");
      window.dispatchEvent(new CustomEvent("ak:pack-change", { detail: { label } }));
    });
  });

  /* 9. Store Locator Pincode Check is handled in firebase-db.js (Firestore-backed). */
})();
