(function () {
  document.documentElement.classList.add("js");
  const modal = document.getElementById("audit");
  const steps = Array.from(document.querySelectorAll(".step"));
  const progress = document.querySelector(".progress span");
  const errorEl = document.getElementById("modal-error");
  const backBtn = document.getElementById("modal-back");
  const closeBtn = document.getElementById("modal-close");
  const calendlyParent = document.getElementById("calendly-parent");
  const calendlyFallback = document.getElementById("calendly-fallback");
  const sheet = document.getElementById("nav-sheet");
  const menuBtn = document.getElementById("menu-btn");
  const sheetClose = document.getElementById("sheet-close");
  const sticky = document.getElementById("sticky-cta");
  const hero = document.querySelector(".hero");
  const STORAGE = "ph-audit";

  const state = loadState();
  let step = state.step || 0;
  let lastTrigger = null;

  function loadState() {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE)) || {};
    } catch (e) {
      return {};
    }
  }
  function save() {
    state.step = step;
    sessionStorage.setItem(STORAGE, JSON.stringify(state));
  }

  function showError(msg) {
    errorEl.textContent = msg || "";
    const slot = steps[step] && steps[step].querySelector(".modal-error-slot");
    if (slot && errorEl.parentNode !== slot) slot.appendChild(errorEl);
  }

  function render() {
    steps.forEach(function (panel, i) {
      panel.hidden = i !== step;
    });
    progress.style.width = ((step + 1) / steps.length) * 100 + "%";
    backBtn.hidden = step === 0;
    showError("");
    const nameSlots = document.querySelectorAll("[data-name]");
    nameSlots.forEach(function (el) {
      el.textContent = state.firstName || "";
    });
    const step9 = document.getElementById("step-handoff");
    const exploring = state.companyType === "Other" && state.timeline === "Just exploring";
    if (step9) {
      step9.querySelector("[data-fit]").hidden = exploring;
      step9.querySelector("[data-soft]").hidden = !exploring;
    }
    if (step === steps.length - 1) mountCalendly();
    const active = steps[step].querySelector("input, textarea, .option, .btn-primary");
    if (active && modal.open) active.focus({ preventScroll: true });
  }

  function openModal(trigger) {
    lastTrigger = trigger || document.activeElement;
    if (typeof state.step === "number") step = Math.min(state.step, steps.length - 1);
    document.body.style.overflow = "hidden";
    modal.showModal();
    render();
  }
  function closeModal() {
    modal.close();
    document.body.style.overflow = "";
    if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
  }

  document.querySelectorAll("[data-open-audit]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openModal(btn);
    });
  });
  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("cancel", function () {
    document.body.style.overflow = "";
  });
  modal.addEventListener("close", function () {
    document.body.style.overflow = "";
  });
  backBtn.addEventListener("click", function () {
    if (step > 0) {
      step -= 1;
      save();
      render();
    }
  });

  function requireText(key, input) {
    const value = input.value.trim();
    if (!value) {
      showError("Please complete this to continue.");
      input.focus();
      return false;
    }
    state[key] = value;
    return true;
  }

  document.getElementById("form-name").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!requireText("firstName", document.getElementById("first-name"))) return;
    step = 1;
    save();
    render();
  });

  document.getElementById("form-email").addEventListener("submit", function (e) {
    e.preventDefault();
    const input = document.getElementById("work-email");
    const value = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      showError("Please complete this to continue.");
      input.focus();
      return;
    }
    state.email = value;
    step = 2;
    save();
    render();
  });

  function bindSingle(group, key, next) {
    const buttons = group.querySelectorAll(".option");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
        btn.setAttribute("aria-pressed", "true");
        state[key] = btn.dataset.value;
        save();
        window.setTimeout(function () {
          step = next;
          save();
          render();
        }, 180);
      });
    });
  }
  bindSingle(document.getElementById("company-options"), "companyType", 3);
  bindSingle(document.getElementById("role-options"), "role", 4);
  bindSingle(document.getElementById("spend-options"), "spend", 6);
  bindSingle(document.getElementById("timeline-options"), "timeline", 8);

  function selectedValues(group) {
    return Array.from(group.querySelectorAll('.option[aria-pressed="true"]')).map(function (b) {
      return b.dataset.value;
    });
  }
  function bindMulti(group) {
    group.querySelectorAll(".option").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const on = btn.getAttribute("aria-pressed") === "true";
        btn.setAttribute("aria-pressed", on ? "false" : "true");
      });
    });
  }
  bindMulti(document.getElementById("channel-options"));
  bindMulti(document.getElementById("challenge-options"));

  document.getElementById("form-channels").addEventListener("submit", function (e) {
    e.preventDefault();
    const values = selectedValues(document.getElementById("channel-options"));
    if (!values.length) {
      showError("Please complete this to continue.");
      return;
    }
    state.channels = values;
    step = 5;
    save();
    render();
  });

  document.getElementById("form-challenge").addEventListener("submit", function (e) {
    e.preventDefault();
    const values = selectedValues(document.getElementById("challenge-options"));
    if (!values.length) {
      showError("Please complete this to continue.");
      return;
    }
    state.challenges = values;
    state.notes = document.getElementById("notes").value.trim();
    state.website = document.getElementById("website").value.trim();
    step = 7;
    save();
    render();
  });

  function summary() {
    return [
      state.companyType,
      state.role,
      (state.channels || []).join(", "),
      state.spend,
      (state.challenges || []).join(", "),
      state.timeline,
      state.website ? "Site: " + state.website : "",
      state.notes ? "Note: " + state.notes : ""
    ].filter(Boolean).join(" · ").slice(0, 450);
  }

  function calendlyUrl() {
    const params = new URLSearchParams();
    if (state.firstName) params.set("name", state.firstName);
    if (state.email) params.set("email", state.email);
    params.set("a1", summary());
    params.set("hide_gdpr_banner", "1");
    return "https://calendly.com/todd-piratehooked/30min?" + params.toString();
  }

  function mountCalendly() {
    const url = calendlyUrl();
    calendlyFallback.href = url;
    calendlyParent.innerHTML = "";
    const draw = function () {
      if (!window.Calendly) return;
      window.Calendly.initInlineWidget({
        url: url,
        parentElement: calendlyParent
      });
    };
    if (window.Calendly) {
      draw();
      return;
    }
    const existing = document.getElementById("calendly-script");
    if (existing) {
      existing.addEventListener("load", draw, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "calendly-script";
    script.src = "https://assets.calendly.com/assets/external/widget.js";
    script.async = true;
    script.onload = draw;
    document.body.appendChild(script);
  }

  function restorePressed(group, values) {
    if (!group || !values) return;
    const list = Array.isArray(values) ? values : [values];
    group.querySelectorAll(".option").forEach(function (btn) {
      btn.setAttribute("aria-pressed", list.indexOf(btn.dataset.value) !== -1 ? "true" : "false");
    });
  }

  const nameInput = document.getElementById("first-name");
  const emailInput = document.getElementById("work-email");
  if (state.firstName) nameInput.value = state.firstName;
  if (state.email) emailInput.value = state.email;
  if (state.notes) document.getElementById("notes").value = state.notes;
  if (state.website) document.getElementById("website").value = state.website;
  restorePressed(document.getElementById("company-options"), state.companyType);
  restorePressed(document.getElementById("role-options"), state.role);
  restorePressed(document.getElementById("spend-options"), state.spend);
  restorePressed(document.getElementById("timeline-options"), state.timeline);
  restorePressed(document.getElementById("channel-options"), state.channels);
  restorePressed(document.getElementById("challenge-options"), state.challenges);

  /* Mobile nav */
  function openSheet() {
    sheet.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    sheetClose.focus();
  }
  function closeSheet() {
    sheet.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    if (!modal.open) document.body.style.overflow = "";
    menuBtn.focus();
  }
  menuBtn.addEventListener("click", openSheet);
  sheetClose.addEventListener("click", closeSheet);
  sheet.querySelectorAll("a, button[data-open-audit]").forEach(function (el) {
    el.addEventListener("click", function () {
      sheet.hidden = true;
      menuBtn.setAttribute("aria-expanded", "false");
      if (!modal.open) document.body.style.overflow = "";
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !sheet.hidden) closeSheet();
  });

  /* FAQ — one open at a time */
  document.querySelectorAll(".faq-item button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const item = btn.closest(".faq-item");
      const open = item.classList.contains("open");
      document.querySelectorAll(".faq-item").forEach(function (other) {
        other.classList.remove("open");
        other.querySelector("button").setAttribute("aria-expanded", "false");
      });
      if (!open) {
        item.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });

  /* Hook cards — tap to pin open; hover handled in CSS */
  document.querySelectorAll(".hook-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const card = btn.closest(".hook-card");
      const open = card.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const revealEls = document.querySelectorAll(".reveal");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  } else {
    const revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* Sticky bar after the hero */
  if (sticky && hero && window.matchMedia("(max-width: 1023px)").matches) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        sticky.classList.toggle("show", !entry.isIntersecting);
        sticky.hidden = entry.isIntersecting;
      });
    }, { threshold: 0 });
    observer.observe(hero);
  } else if (sticky) {
    sticky.hidden = true;
  }
})();
