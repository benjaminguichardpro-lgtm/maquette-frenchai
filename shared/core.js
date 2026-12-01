/* French AI Talents mockups: tiny shared engine (i18n, hash router, helpers). */
(function () {
  const F = window.FAT;
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  F.lang = store.get("fat-lang") || "fr";

  F.L = (v) => (v && typeof v === "object" && ("fr" in v || "en" in v) ? v[F.lang] ?? v.fr : v);
  F.t = (k) => F.ui[F.lang][k] ?? k;
  /* Placeholder photos are bundled locally (assets/photos/<key>.jpg); w/h args kept for call compatibility */
  F.img = (key) => `../assets/photos/${key}.jpg`;
  F.type = (t) => F.L(F.types[t]);
  F.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* Dates */
  F.parse = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
  F.today = new Date(2026, 11, 1);
  F.fmt = (iso, opts = { day: "numeric", month: "long", year: "numeric" }) =>
    F.parse(iso).toLocaleDateString(F.lang === "fr" ? "fr-FR" : "en-GB", opts);
  F.evDate = (ev, opts) => (ev.date ? F.fmt(ev.date, opts) : `${F.t("mid_dec")} 2026`);
  F.evDay = (ev) => (ev.date ? F.parse(ev.date).getDate() : "15");
  F.evMonth = (ev, len = "short") =>
    F.parse(ev.date || ev.window[0]).toLocaleDateString(F.lang === "fr" ? "fr-FR" : "en-GB", { month: len });
  F.evPlace = (ev) => (ev.place ? F.L(ev.place) : F.t("place_tbc"));
  F.daysUntil = (ev) => Math.max(0, Math.round((F.parse(ev.date || "2026-12-15") - F.today) / 864e5));

  F.upcoming = () => F.events.filter((e) => e.status === "upcoming");
  F.past = () => F.events.filter((e) => e.status === "past");
  F.next = () => F.upcoming()[0];
  F.event = (id) => F.events.find((e) => e.id === id);

  /* Calendar: weeks (Mon-first) for a month, with events attached */
  F.calendar = (y, m) => {
    const first = new Date(y, m, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(y, m, 1 - offset);
    const weeks = [];
    for (let w = 0; w < 6; w++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
        const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        const events = F.events.filter((e) => e.date === iso);
        const tbc = F.events.filter((e) => !e.date && e.window && iso >= e.window[0] && iso <= e.window[1]);
        week.push({ d: date.getDate(), iso, inMonth: date.getMonth() === m, events, tbc });
      }
      if (w >= 4 && week.every((c) => !c.inMonth)) break;
      weeks.push(week);
    }
    return { title: `${F.t("months")[m]} ${y}`, weeks, weekdays: F.t("weekdays") };
  };
  F.calMonths = [[2026, 11], [2027, 0]];

  /* Deterministic fake QR code as SVG */
  F.qr = (fg = "#000", bg = "#fff", size = 25) => {
    let seed = 7, rects = "";
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const finder = (x, y) => x < 7 && y < 7 || x > size - 8 && y < 7 || x < 7 && y > size - 8;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let on;
      if (finder(x, y)) {
        const fx = x > size - 8 ? x - (size - 7) : x, fy = y > size - 8 ? y - (size - 7) : y;
        on = fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4);
      } else on = rnd() > 0.52;
      if (on) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
    }
    return `<svg viewBox="-2 -2 ${size + 4} ${size + 4}" xmlns="http://www.w3.org/2000/svg" style="background:${bg}"><g fill="${fg}">${rects}</g></svg>`;
  };

  /* Router */
  /* Hash routes: #home, #events, #podcast, #about, #join, #contact, #e-<event-id> */
  F.route = () => {
    const h = location.hash.replace(/^#\/?/, "");
    if (h.startsWith("e-")) return { name: "event", id: h.slice(2) };
    return { name: h || "home" };
  };
  F.link = (name, id) => (name === "event" ? `#e-${id}` : `#${name}`);
  F.nav = () => {
    const cur = F.route().name;
    return ["home", "events", "podcast", "about", "contact"].map((n) => ({
      name: n, href: F.link(n), label: F.t("nav_" + n), active: cur === n || (n === "events" && cur === "event"),
    }));
  };

  F.start = (render, opts = {}) => {
    const run = (scroll) => {
      document.documentElement.lang = F.lang;
      document.body.classList.remove("menu-open");
      render(F.route());
      document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === F.lang));
      if (scroll !== false) window.scrollTo({ top: 0, behavior: "instant" });
      F.reveal();
      F.counters();
      opts.after && opts.after(F.route());
    };
    window.addEventListener("hashchange", () => run());
    document.addEventListener("click", (e) => {
      const l = e.target.closest("[data-lang]");
      if (l) { e.preventDefault(); F.lang = l.dataset.lang; store.set("fat-lang", F.lang); run(false); }
      const lt = e.target.closest("[data-lang-toggle]");
      if (lt) { e.preventDefault(); F.lang = F.lang === "fr" ? "en" : "fr"; store.set("fat-lang", F.lang); run(false); }
      if (e.target.closest("[data-menu]")) document.body.classList.toggle("menu-open");
      const f = e.target.closest("[data-filter]");
      if (f) {
        const group = f.closest("[data-filter-group]") || document;
        group.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("is-active", b === f));
        const scope = document.querySelector(group.dataset.filterGroup || "body");
        scope.querySelectorAll("[data-type]").forEach((el) => {
          el.hidden = f.dataset.filter !== "all" && el.dataset.type !== f.dataset.filter;
        });
      }
    });
    document.addEventListener("submit", (e) => {
      const form = e.target.closest("form");
      if (!form) return;
      e.preventDefault();
      const t = form.querySelector("[data-thanks]");
      if (t) { t.hidden = false; form.querySelectorAll("input,textarea,select").forEach((i) => (i.value = "")); }
    });
    run();
  };

  /* Reveal on scroll */
  F.reveal = () => {
    const els = document.querySelectorAll("[data-reveal]:not(.in)");
    if (!("IntersectionObserver" in window)) return els.forEach((el) => el.classList.add("in"));
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  };

  /* Animated counters: <span data-count="200">0</span> */
  F.counters = () => {
    document.querySelectorAll("[data-count]").forEach((el) => {
      const target = +el.dataset.count, start = target > 1000 ? target - 30 : 0, t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 1400), v = Math.round(start + (target - start) * (1 - Math.pow(1 - p, 3)));
        el.textContent = v;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
})();
