async function ensureAuthenticatedOrRedirect() {
  if (
    window.location.pathname.endsWith("/login.html") ||
    window.location.pathname === "/login.html"
  ) {
    return true;
  }
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) {
      window.location.replace("/login.html");
      return false;
    }
    const data = await res.json();
    if (!data || !data.authenticated) {
      window.location.replace("/login.html");
      return false;
    }
    return true;
  } catch (_) {
    window.location.replace("/login.html");
    return false;
  }
}

function injectLogoutButton() {
  if (window.location.pathname.endsWith("/login.html")) return;
  if (document.getElementById("logoutBtn")) return;
  const btn = document.createElement("button");
  btn.id = "logoutBtn";
  btn.type = "button";
  btn.textContent = "Odjavi se";
  btn.className = "logout-btn";
  btn.addEventListener("click", async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch (_) {}
    window.location.replace("/login.html");
  });

  const headerTarget =
    document.querySelector(
      "header .header-actions, header .user-actions, nav .nav-actions, header",
    ) || document.querySelector("aside nav, .sidebar nav, aside");
  if (headerTarget) {
    headerTarget.appendChild(btn);
  }
}

const origFetch = window.fetch.bind(window);
window.fetch = async function (input, init = {}) {
  const mergedInit = Object.assign({ credentials: "same-origin" }, init);
  const resp = await origFetch(input, mergedInit);
  const url = typeof input === "string" ? input : (input && input.url) || "";
  if (
    resp.status === 401 &&
    url.includes("/api/") &&
    !url.includes("/api/auth/login") &&
    !url.includes("/api/auth/register")
  ) {
    if (!window.location.pathname.endsWith("/login.html")) {
      window.location.replace("/login.html");
    }
  }
  return resp;
};

document.addEventListener("DOMContentLoaded", () => {
  // --- 1. LIGHT / DARK TEMA ---
  const lightBtn = document.getElementById("btn-light");
  const darkBtn = document.getElementById("btn-dark");
  const root = document.documentElement;

  const savedTheme = localStorage.getItem("studvault-theme") || "light";
  applyTheme(savedTheme);

  function applyTheme(theme) {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
      darkBtn?.classList.add("active");
      lightBtn?.classList.remove("active");
    } else {
      root.removeAttribute("data-theme");
      lightBtn?.classList.add("active");
      darkBtn?.classList.remove("active");
    }
    localStorage.setItem("studvault-theme", theme);
  }

  lightBtn?.addEventListener("click", () => applyTheme("light"));
  darkBtn?.addEventListener("click", () => applyTheme("dark"));

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getInitials(firstName, lastName) {
    const f = (firstName || "").trim()[0] || "";
    const l = (lastName || "").trim()[0] || "";
    return (f + l).toUpperCase() || "AS";
  }

  function renderAvatarContainer(
    container,
    avatarUrl,
    initials,
    altText = "Profilna slika",
  ) {
    if (!container) return;
    if (avatarUrl) {
      const sep = avatarUrl.includes("?") ? "&" : "?";
      container.innerHTML = `<img src="${escapeHtml(avatarUrl)}${sep}t=${Date.now()}" alt="${escapeHtml(altText)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;" />`;
    } else {
      container.textContent = initials;
    }
  }

  function syncGlobalUserChrome(row) {
    if (!row) return;
    const fullName =
      `${row.first_name || ""} ${row.last_name || ""}`.trim() || "Ime Prezime";
    const initials = getInitials(row.first_name, row.last_name);
    const indexMeta = row.index_number
      ? `Student · ${row.index_number}`
      : "Student";

    document.querySelectorAll(".sidebar-user-name").forEach((el) => {
      el.textContent = fullName;
    });
    document.querySelectorAll(".sidebar-user-meta").forEach((el) => {
      el.textContent = indexMeta;
    });
    document.querySelectorAll(".topbar-profile > span").forEach((el) => {
      el.textContent = fullName;
    });

    document
      .querySelectorAll(".sidebar-user .avatar, .topbar-profile .avatar")
      .forEach((av) => {
        renderAvatarContainer(av, row.avatar_url, initials, fullName);
      });

    const profPreview = document.getElementById("profile-avatar-preview");
    if (profPreview) {
      renderAvatarContainer(profPreview, row.avatar_url, initials, fullName);
    }
    const cardSub = document.querySelector(".avatar-card-sub");
    if (cardSub && row.index_number) {
      cardSub.textContent = indexMeta;
    }
  }

  const LAT_MONTHS_SHORT = [
    "jan",
    "feb",
    "mar",
    "apr",
    "maj",
    "jun",
    "jul",
    "avg",
    "sep",
    "okt",
    "nov",
    "dec",
  ];
  function formatShortLatinDate(dt) {
    if (!dt || Number.isNaN(dt.getTime())) return "—";
    const day = String(dt.getDate()).padStart(2, "0");
    return `${day} ${LAT_MONTHS_SHORT[dt.getMonth()]}`;
  }
  function formatFullLatinDate(dt) {
    if (!dt || Number.isNaN(dt.getTime())) return "—";
    const day = String(dt.getDate()).padStart(2, "0");
    return `${day}. ${LAT_MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}.`;
  }

  async function initDashboard() {
    const statsGrid = document.querySelector(".stats-grid");
    const greetingTitle = document.querySelector(".page-header h1");
    if (!statsGrid || !greetingTitle) return;

    const dateBadge = document.querySelector(".date-badge");
    if (dateBadge) {
      const now = new Date();
      const formatted = now.toLocaleDateString("sr-Latn-RS", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      dateBadge.textContent =
        formatted.charAt(0).toUpperCase() + formatted.slice(1);
    }

    try {
      const [
        profileRes,
        subjectsRes,
        assessmentsRes,
        projectsRes,
        deadlinesRes,
      ] = await Promise.all([
        fetch("/api/profile"),
        fetch("/api/subjects"),
        fetch("/api/assessments"),
        fetch("/api/projects"),
        fetch("/api/deadlines"),
      ]);

      const profile = profileRes.ok ? await profileRes.json() : null;
      const subjects = subjectsRes.ok ? await subjectsRes.json() : [];
      const assessments = assessmentsRes.ok ? await assessmentsRes.json() : [];
      const projects = projectsRes.ok ? await projectsRes.json() : [];
      const deadlines = deadlinesRes.ok ? await deadlinesRes.json() : [];

      if (profile) {
        syncGlobalUserChrome(profile);
        if (profile.first_name) {
          greetingTitle.textContent = `Dobro došao, ${profile.first_name}`;
        }
        const profileCard = document.querySelector("main.content .card");
        const vals = profileCard
          ? profileCard.querySelectorAll(".profile-grid .field-value")
          : [];
        if (vals.length >= 4) {
          vals[0].textContent = profile.first_name || "—";
          vals[1].textContent = profile.last_name || "—";
          vals[2].textContent = profile.faculty || "—";
          vals[3].textContent = profile.program || "—";
        }
      }

      const subjArr = Array.isArray(subjects) ? subjects : [];
      const assessArr = Array.isArray(assessments) ? assessments : [];
      const projArr = Array.isArray(projects) ? projects : [];
      const deadArr = Array.isArray(deadlines) ? deadlines : [];

      // Kartica 1: Aktivni predmeti
      const statCards = statsGrid.querySelectorAll(".stat-card");
      if (statCards[0]) {
        const valEl = statCards[0].querySelector(".stat-value");
        if (valEl) valEl.textContent = String(subjArr.length);
      }

      // Kartica 2 + Napredak: Položene obaveze
      const passedAssess = assessArr.filter((a) =>
        /položen|završen|completed|passed/i.test(String(a.status || "")),
      ).length;
      const totalAssess = assessArr.length;
      const pct =
        totalAssess > 0 ? Math.round((passedAssess / totalAssess) * 100) : 0;

      if (statCards[1]) {
        const valEl = statCards[1].querySelector(".stat-value");
        const subEl = statCards[1].querySelector(".stat-sub");
        if (valEl) valEl.textContent = `${passedAssess} / ${totalAssess}`;
        if (subEl) subEl.textContent = `${pct}% ukupnih obaveza`;
      }

      const progressPctEl = document.querySelector(
        ".bottom-grid .progress-percent",
      );
      const progressFillEl = document.querySelector(
        ".bottom-grid .progress-fill",
      );
      const progressSubEl = document.querySelector(
        ".bottom-grid .card .stat-sub",
      );
      if (progressPctEl) progressPctEl.textContent = `${pct}%`;
      if (progressFillEl) progressFillEl.style.width = `${pct}%`;
      if (progressSubEl)
        progressSubEl.textContent = `${passedAssess} od ${totalAssess} obaveza je uspešno položeno.`;

      // Kartica 3: Projekti
      const inProgressProj = projArr.filter((p) =>
        /toku|progress/i.test(String(p.status || "")),
      ).length;
      const doneProj = projArr.filter((p) =>
        /završen|položen|done|completed/i.test(String(p.status || "")),
      ).length;

      if (statCards[2]) {
        const valEl = statCards[2].querySelector(".stat-value");
        const subEl = statCards[2].querySelector(".stat-sub");
        if (valEl) valEl.textContent = String(projArr.length);
        if (subEl)
          subEl.textContent = `${inProgressProj} u toku · ${doneProj} završen`;
      }

      // Kartica 4: Sledeći rok + Top 5 rokova
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const sortedDeadlines = [...deadArr].sort((a, b) => {
        const da = new Date(
          a.due_date || a.deadline_date || a.date || 0,
        ).getTime();
        const db = new Date(
          b.due_date || b.deadline_date || b.date || 0,
        ).getTime();
        return da - db;
      });

      const upcoming = sortedDeadlines.filter((d) => {
        const raw = d.due_date || d.deadline_date || d.date;
        if (!raw) return false;
        const dt = new Date(raw);
        dt.setHours(0, 0, 0, 0);
        return dt.getTime() >= today.getTime();
      });

      const nextDeadline = upcoming[0] || sortedDeadlines[0] || null;
      if (statCards[3]) {
        const valEl = statCards[3].querySelector(".stat-value");
        const subEl = statCards[3].querySelector(".stat-sub");
        if (nextDeadline) {
          const rawDate =
            nextDeadline.due_date ||
            nextDeadline.deadline_date ||
            nextDeadline.date;
          const dt = new Date(rawDate);
          const shortDate = formatShortLatinDate(dt);
          const diffDays = Math.round(
            (dt.setHours(0, 0, 0, 0) - today.getTime()) / (1000 * 60 * 60 * 24),
          );
          const whenText =
            diffDays === 0
              ? "Danas"
              : diffDays === 1
                ? "Sutra"
                : diffDays > 1
                  ? `Za ${diffDays} dana`
                  : "Istekao rok";
          const subjLabel =
            nextDeadline.subject_name ||
            nextDeadline.subject ||
            nextDeadline.title ||
            "";
          if (valEl) valEl.textContent = shortDate;
          if (subEl)
            subEl.innerHTML = `<a href="nadolazece.html">${escapeHtml(whenText)} · ${escapeHtml(subjLabel)}</a>`;
        } else {
          if (valEl) valEl.textContent = "—";
          if (subEl)
            subEl.innerHTML = `<a href="nadolazece.html">Nema unetih rokova</a>`;
        }
      }

      const tbody = document.querySelector(".table-card tbody");
      if (tbody) {
        const top5 = (upcoming.length ? upcoming : sortedDeadlines).slice(0, 5);
        if (!top5.length) {
          tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-secondary);">Nema nadolazećih rokova.</td></tr>`;
        } else {
          tbody.innerHTML = top5
            .map((d) => {
              const rawDate = d.due_date || d.deadline_date || d.date;
              const dt = rawDate ? new Date(rawDate) : null;
              const dateStr =
                dt && !Number.isNaN(dt.getTime())
                  ? formatFullLatinDate(dt)
                  : rawDate || "—";
              const name = d.title || d.name || "Obaveza";
              const subj = d.subject_name || d.subject || "—";
              const type = d.type || d.category || "Rok";
              const status = d.status || "U pripremi";
              const badgeClass = /prijav|polož|završen/i.test(status)
                ? "badge-green"
                : /toku/i.test(status)
                  ? "badge-blue"
                  : "badge-gray";
              return `<tr>
              <td>${escapeHtml(dateStr)}</td>
              <td class="td-bold">${escapeHtml(name)}</td>
              <td>${escapeHtml(subj)}</td>
              <td>${escapeHtml(type)}</td>
              <td><span class="badge ${badgeClass}">${escapeHtml(status)}</span></td>
            </tr>`;
            })
            .join("");
        }
      }
    } catch (err) {
      console.error("Greška pri učitavanju Dashboard-a:", err);
    }
  }

  initDashboard();
  fetch("/api/profile")
    .then((r) => (r.ok ? r.json() : null))
    .then((row) => {
      if (row) syncGlobalUserChrome(row);
    })
    .catch(() => {});

  const editIconSvg = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  `;

  const deleteIconSvg = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
    </svg>
  `;

  // --- 2. STRANICA PREDMETI ---
  const predmetiTbody = document.getElementById("predmeti-tbody");
  if (predmetiTbody) {
    let predmeti = [];
    let activeFilter = "Svi";
    let searchQuery = "";
    let currentPage = 1;
    const pageSize = 5;
    let editingId = null;

    const filterTabs = document.querySelectorAll(".filter-tab");
    const searchInput = document.getElementById("search-predmeti");
    const summaryEl = document.getElementById("table-summary");
    const pageIndicator = document.getElementById("page-indicator");
    const prevBtn = document.getElementById("btn-prev");
    const nextBtn = document.getElementById("btn-next");

    const modal = document.getElementById("predmet-modal");
    const modalTitle = document.getElementById("modal-title");
    const form = document.getElementById("predmet-form");
    const openModalBtn = document.getElementById("btn-open-modal");
    const closeModalBtn = document.getElementById("btn-close-modal");
    const cancelModalBtn = document.getElementById("btn-cancel-modal");

    function mapSubjectFromApi(row) {
      return {
        id: row.id,
        naziv: row.name || "",
        sifra: row.code || "",
        espb: Number(row.ects) || 6,
        tip: row.teaching_type || "Semestarski",
        profesor: row.professor || "",
        asistent: row.assistant || "",
        mesec: row.execution_month || "",
      };
    }

    function mapSubjectToApi(payload) {
      return {
        name: payload.naziv,
        code: payload.sifra,
        ects: Number(payload.espb) || 6,
        teaching_type: payload.tip || "Semestarski",
        professor: payload.profesor || null,
        assistant: payload.asistent || null,
        execution_month: payload.mesec || null,
      };
    }

    async function loadSubjects() {
      try {
        const res = await fetch("/api/subjects");
        if (!res.ok) throw new Error("Greška pri učitavanju predmeta.");
        const data = await res.json();
        predmeti = Array.isArray(data) ? data.map(mapSubjectFromApi) : [];
        render();
      } catch (err) {
        console.error(err);
        predmetiTbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center; padding: 28px; color: var(--text-secondary);">
              Greška pri učitavanju predmeta sa servera.
            </td>
          </tr>
        `;
      }
    }

    function getBadgeClass(tip) {
      return tip === "Semestarski" ? "badge-blue" : "badge-gray";
    }

    function updateCounts() {
      document.getElementById("count-svi").textContent = predmeti.length;
      document.getElementById("count-semestarski").textContent =
        predmeti.filter((p) => p.tip === "Semestarski").length;
      document.getElementById("count-blokovski").textContent = predmeti.filter(
        (p) => p.tip === "Blokovski",
      ).length;
      document.getElementById("count-celogodisnji").textContent =
        predmeti.filter((p) => p.tip === "Celogodišnji").length;
    }

    function getFilteredItems() {
      const q = searchQuery.trim().toLowerCase();
      return predmeti.filter((item) => {
        const matchesFilter =
          activeFilter === "Svi" || item.tip === activeFilter;
        const matchesSearch =
          !q ||
          item.naziv.toLowerCase().includes(q) ||
          item.sifra.toLowerCase().includes(q) ||
          item.profesor.toLowerCase().includes(q) ||
          item.asistent.toLowerCase().includes(q) ||
          item.tip.toLowerCase().includes(q) ||
          (item.mesec && item.mesec.toLowerCase().includes(q));
        return matchesFilter && matchesSearch;
      });
    }

    function render() {
      updateCounts();
      const filtered = getFilteredItems();
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;

      const start = (currentPage - 1) * pageSize;
      const pageItems = filtered.slice(start, start + pageSize);

      if (pageItems.length === 0) {
        predmetiTbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center; padding: 28px; color: var(--text-secondary);">
              Nema predmeta koji odgovaraju izabranom filteru ili pretrazi.
            </td>
          </tr>
        `;
      } else {
        predmetiTbody.innerHTML = pageItems
          .map(
            (p) => `
            <tr>
              <td>
                <div class="td-bold">${escapeHtml(p.naziv)}</div>
                <div class="course-sub">${escapeHtml(p.sifra)} &middot; ${Number(p.espb)} ESPB</div>
              </td>
              <td>${escapeHtml(p.profesor)}</td>
              <td>${escapeHtml(p.asistent)}</td>
              <td><span class="badge ${getBadgeClass(p.tip)}">${escapeHtml(p.tip)}</span></td>
              <td>${
                p.mesec && p.mesec.trim()
                  ? escapeHtml(p.mesec)
                  : '<span class="text-muted-italic">Nije uneto</span>'
              }</td>
              <td>
                <div class="action-btns">
                  <button type="button" class="icon-btn edit" data-id="${p.id}" title="Izmeni predmet">${editIconSvg}</button>
                  <button type="button" class="icon-btn delete" data-id="${p.id}" title="Obriši predmet">${deleteIconSvg}</button>
                </div>
              </td>
            </tr>
          `,
          )
          .join("");
      }

      summaryEl.textContent = `Prikazano ${pageItems.length} od ${filtered.length} predmeta`;
      pageIndicator.textContent = String(currentPage);
      prevBtn.disabled = currentPage <= 1;
      nextBtn.disabled = currentPage >= totalPages;
    }

    filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        filterTabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        activeFilter = tab.dataset.filter;
        currentPage = 1;
        render();
      });
    });

    searchInput?.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      currentPage = 1;
      render();
    });

    prevBtn?.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage--;
        render();
      }
    });

    nextBtn?.addEventListener("click", () => {
      currentPage++;
      render();
    });

    function openModal(item = null) {
      if (item) {
        editingId = item.id;
        modalTitle.textContent = "Izmeni predmet";
        document.getElementById("inp-naziv").value = item.naziv;
        document.getElementById("inp-sifra").value = item.sifra;
        document.getElementById("inp-espb").value = item.espb;
        document.getElementById("inp-tip").value = item.tip;
        document.getElementById("inp-profesor").value = item.profesor;
        document.getElementById("inp-asistent").value = item.asistent;
        document.getElementById("inp-mesec").value = item.mesec || "";
      } else {
        editingId = null;
        modalTitle.textContent = "Dodaj predmet";
        form.reset();
        document.getElementById("inp-espb").value = 6;
      }
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    }

    function closeModal() {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      editingId = null;
    }

    openModalBtn?.addEventListener("click", () => openModal(null));
    closeModalBtn?.addEventListener("click", closeModal);
    cancelModalBtn?.addEventListener("click", closeModal);

    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("inp-naziv").value.trim(),
        sifra: document.getElementById("inp-sifra").value.trim(),
        espb: Number(document.getElementById("inp-espb").value) || 6,
        tip: document.getElementById("inp-tip").value,
        profesor: document.getElementById("inp-profesor").value.trim(),
        asistent: document.getElementById("inp-asistent").value.trim(),
        mesec: document.getElementById("inp-mesec").value.trim(),
      };

      try {
        if (editingId !== null) {
          const res = await fetch(`/api/subjects/${editingId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapSubjectToApi(payload)),
          });
          if (!res.ok) throw new Error("Greška pri izmeni predmeta.");
          const updated = mapSubjectFromApi(await res.json());
          predmeti = predmeti.map((p) => (p.id === editingId ? updated : p));
        } else {
          const res = await fetch("/api/subjects", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapSubjectToApi(payload)),
          });
          if (!res.ok) throw new Error("Greška pri dodavanju predmeta.");
          const created = mapSubjectFromApi(await res.json());
          predmeti.unshift(created);
        }

        closeModal();
        render();
      } catch (err) {
        console.error(err);
        alert(
          err.message || "Došlo je do greške pri komunikaciji sa serverom.",
        );
      }
    });

    predmetiTbody.addEventListener("click", async (e) => {
      const editBtn = e.target.closest(".icon-btn.edit");
      const deleteBtn = e.target.closest(".icon-btn.delete");

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = predmeti.find((p) => p.id === id);
        if (item) openModal(item);
      }

      if (deleteBtn) {
        const id = Number(deleteBtn.dataset.id);
        try {
          const res = await fetch(`/api/subjects/${id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Greška pri brisanju predmeta.");
          predmeti = predmeti.filter((p) => p.id !== id);
          render();
        } catch (err) {
          console.error(err);
          alert(err.message || "Nije uspelo brisanje predmeta.");
        }
      }
    });

    loadSubjects();
    return;
  }

  // --- 3. EVIDENCIJA OBAVEZA & PROJEKTI ---
  const obavezeTbody = document.getElementById("obaveze-tbody");
  const projektiTbody = document.getElementById("projekti-tbody");
  if (obavezeTbody && projektiTbody) {
    let subjectsList = [];
    let assessmentsRows = [];
    let obaveze = [];
    let projekti = [];

    function normalizeCol(category) {
      const val = String(category || "")
        .trim()
        .toLowerCase();
      if (val === "k1" || val === "kolokvijum 1") return "k1";
      if (val === "k2" || val === "kolokvijum 2") return "k2";
      return "ispit";
    }

    function defaultCellFor(col) {
      return {
        id: null,
        status: "U toku",
        rezultat: col === "ispit" ? "Ocena —" : "— poena",
        datum: "Nije zakazano",
      };
    }

    function rebuildObavezeMatrix() {
      const mapBySubject = new Map();

      subjectsList.forEach((s) => {
        mapBySubject.set(Number(s.id), {
          id: Number(s.id),
          subject_id: Number(s.id),
          predmet: s.name || "",
          sifra: s.code || "",
          k1: defaultCellFor("k1"),
          k2: defaultCellFor("k2"),
          ispit: defaultCellFor("ispit"),
        });
      });

      assessmentsRows.forEach((a) => {
        const sid = Number(a.subject_id);
        if (!mapBySubject.has(sid)) {
          mapBySubject.set(sid, {
            id: sid,
            subject_id: sid,
            predmet: a.subject_name || `Predmet #${sid}`,
            sifra: a.subject_code || "",
            k1: defaultCellFor("k1"),
            k2: defaultCellFor("k2"),
            ispit: defaultCellFor("ispit"),
          });
        }
        const row = mapBySubject.get(sid);
        const col = normalizeCol(a.category);
        row[col] = {
          id: a.id,
          status: a.status || "U toku",
          rezultat:
            a.score_or_grade || (col === "ispit" ? "Ocena —" : "— poena"),
          datum: a.exam_date || "Nije zakazano",
        };
      });

      obaveze = Array.from(mapBySubject.values());
    }

    function mapProjectFromApi(row) {
      return {
        id: row.id,
        naziv: row.title || "",
        predmet: row.subject_name || "",
        rok: row.deadline || "",
        status: row.status || "U toku",
        ocena: row.grade || "—",
      };
    }

    function mapProjectToApi(payload) {
      return {
        title: payload.naziv,
        subject_name: payload.predmet || null,
        focus: null,
        deadline: payload.rok || null,
        status: payload.status || "U toku",
        grade: payload.ocena === "—" ? null : payload.ocena || null,
      };
    }

    async function loadEvidencijaData() {
      try {
        const [subjRes, assRes, projRes] = await Promise.all([
          fetch("/api/subjects"),
          fetch("/api/assessments"),
          fetch("/api/projects"),
        ]);

        subjectsList = subjRes.ok ? await subjRes.json() : [];
        assessmentsRows = assRes.ok ? await assRes.json() : [];
        const projData = projRes.ok ? await projRes.json() : [];

        rebuildObavezeMatrix();
        projekti = Array.isArray(projData)
          ? projData.map(mapProjectFromApi)
          : [];

        renderObaveze();
        renderProjekti();
      } catch (err) {
        console.error(err);
      }
    }

    function getStatusBadgeClass(status) {
      if (status === "Položeno" || status === "Završen") return "badge-green";
      if (status === "U toku") return "badge-blue";
      return "badge-red";
    }

    function renderObavezeCell(rowId, kolona, item) {
      return `
      <div class="obligation-cell">
        <div class="obligation-top">
          <span class="badge ${getStatusBadgeClass(item.status)}">${escapeHtml(item.status)}</span>
          <span class="obligation-actions">
            <button type="button" class="icon-btn icon-btn-sm edit-ob" data-row="${rowId}" data-col="${kolona}" title="Izmeni">${editIconSvg}</button>
            <button type="button" class="icon-btn icon-btn-sm delete delete-ob" data-row="${rowId}" data-col="${kolona}" title="Resetuj">${deleteIconSvg}</button>
          </span>
        </div>
        <div class="obligation-meta">${escapeHtml(item.rezultat)} &middot; ${escapeHtml(item.datum)}</div>
      </div>
    `;
    }

    function updateObavezeCounter() {
      let passed = 0;
      let total = 0;
      obaveze.forEach((r) => {
        ["k1", "k2", "ispit"].forEach((col) => {
          total++;
          if (r[col].status === "Položeno") passed++;
        });
      });
      const el = document.getElementById("obaveze-counter");
      if (el) el.textContent = `${passed} od ${total} položeno`;
    }

    function renderObaveze() {
      if (!obaveze.length) {
        obavezeTbody.innerHTML = `
          <tr>
            <td colspan="4" style="text-align:center; padding: 24px; color: var(--text-secondary);">
              Nema unetih predmeta ili obaveza u bazi. Dodajte predmet ili ispitnu obavezu.
            </td>
          </tr>
        `;
        updateObavezeCounter();
        return;
      }

      obavezeTbody.innerHTML = obaveze
        .map(
          (r) => `
        <tr>
          <td>
            <div class="td-bold">${escapeHtml(r.predmet)}</div>
            <div class="course-sub">${escapeHtml(r.sifra)}</div>
          </td>
          <td>${renderObavezeCell(r.id, "k1", r.k1)}</td>
          <td>${renderObavezeCell(r.id, "k2", r.k2)}</td>
          <td>${renderObavezeCell(r.id, "ispit", r.ispit)}</td>
        </tr>
      `,
        )
        .join("");
      updateObavezeCounter();
    }

    function updateProjektiCounter() {
      const inProgress = projekti.filter((p) => p.status === "U toku").length;
      const finished = projekti.filter((p) => p.status === "Završen").length;
      const el = document.getElementById("projekti-counter");
      if (el) el.textContent = `${inProgress} u toku · ${finished} završen`;
    }

    function renderProjekti() {
      if (!projekti.length) {
        projektiTbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center; padding: 24px; color: var(--text-secondary);">
              Nema sačuvanih projekata u bazi.
            </td>
          </tr>
        `;
        updateProjektiCounter();
        return;
      }

      projektiTbody.innerHTML = projekti
        .map(
          (p) => `
        <tr>
          <td class="td-bold">${escapeHtml(p.naziv)}</td>
          <td>${escapeHtml(p.predmet)}</td>
          <td>${escapeHtml(p.rok)}</td>
          <td><span class="badge ${getStatusBadgeClass(p.status)}">${escapeHtml(p.status)}</span></td>
          <td>${escapeHtml(p.ocena || "—")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="icon-btn edit-pr" data-id="${p.id}" title="Izmeni projekat">${editIconSvg}</button>
              <button type="button" class="icon-btn delete delete-pr" data-id="${p.id}" title="Obriši projekat">${deleteIconSvg}</button>
            </div>
          </td>
        </tr>
      `,
        )
        .join("");
      updateProjektiCounter();
    }

    // Modal obaveze
    const obModal = document.getElementById("obaveza-modal");
    const obForm = document.getElementById("obaveza-form");
    let activeObRowId = null;

    function openObavezaModal(rowId = null, col = "k1", isNew = false) {
      activeObRowId = isNew ? null : rowId;
      document.getElementById("obaveza-modal-title").textContent = isNew
        ? "Dodaj obavezu"
        : "Izmeni obavezu";

      if (!isNew && rowId !== null) {
        const row = obaveze.find((r) => Number(r.id) === Number(rowId));
        const cell = row?.[col] || defaultCellFor(col);
        document.getElementById("ob-predmet").value = row?.predmet || "";
        document.getElementById("ob-sifra").value = row?.sifra || "";
        document.getElementById("ob-kolona").value = col;
        document.getElementById("ob-status").value = cell.status || "U toku";
        document.getElementById("ob-rezultat").value = cell.rezultat || "";
        document.getElementById("ob-datum").value =
          cell.datum === "Nije zakazano" ? "" : cell.datum || "";
      } else {
        obForm.reset();
        document.getElementById("ob-kolona").value = col || "k1";
      }

      obModal.classList.add("open");
      obModal.setAttribute("aria-hidden", "false");
    }

    function closeObavezaModal() {
      obModal.classList.remove("open");
      obModal.setAttribute("aria-hidden", "true");
      activeObRowId = null;
    }

    document
      .getElementById("btn-add-obaveza")
      ?.addEventListener("click", () => openObavezaModal(null, "k1", true));
    document
      .getElementById("close-obaveza-modal")
      ?.addEventListener("click", closeObavezaModal);
    document
      .getElementById("cancel-obaveza-modal")
      ?.addEventListener("click", closeObavezaModal);
    obModal?.addEventListener("click", (e) => {
      if (e.target === obModal) closeObavezaModal();
    });

    obForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const predmet = document.getElementById("ob-predmet").value.trim();
      const sifra = document.getElementById("ob-sifra").value.trim();
      const kolona = document.getElementById("ob-kolona").value;
      const status = document.getElementById("ob-status").value;
      const rezultat =
        document.getElementById("ob-rezultat").value.trim() ||
        (kolona === "ispit" ? "Ocena —" : "— poena");
      const datum =
        document.getElementById("ob-datum").value.trim() || "Nije zakazano";

      const matchedSubject = subjectsList.find(
        (s) =>
          String(s.name || "")
            .trim()
            .toLowerCase() === predmet.toLowerCase() ||
          (sifra &&
            String(s.code || "")
              .trim()
              .toLowerCase() === sifra.toLowerCase()),
      );

      if (!matchedSubject) {
        alert(
          "Predmet nije pronađen u bazi. Prvo dodajte predmet na stranici Predmeti.",
        );
        return;
      }

      const row = obaveze.find(
        (r) => Number(r.subject_id) === Number(matchedSubject.id),
      );
      const existingCell = row?.[kolona];

      try {
        if (existingCell && existingCell.id) {
          const res = await fetch(`/api/assessments/${existingCell.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subject_id: Number(matchedSubject.id),
              category: kolona,
              status,
              score_or_grade: rezultat,
              exam_date: datum,
            }),
          });
          if (!res.ok) throw new Error("Greška pri izmeni obaveze.");
        } else {
          const res = await fetch("/api/assessments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subject_id: Number(matchedSubject.id),
              category: kolona,
              status,
              score_or_grade: rezultat,
              exam_date: datum,
            }),
          });
          if (!res.ok) throw new Error("Greška pri čuvanju obaveze.");
        }

        closeObavezaModal();
        await loadEvidencijaData();
      } catch (err) {
        console.error(err);
        alert(err.message || "Greška pri komunikaciji sa serverom.");
      }
    });

    obavezeTbody.addEventListener("click", async (e) => {
      const editBtn = e.target.closest(".edit-ob");
      const delBtn = e.target.closest(".delete-ob");

      if (editBtn) {
        openObavezaModal(
          Number(editBtn.dataset.row),
          editBtn.dataset.col,
          false,
        );
      }

      if (delBtn) {
        const rowId = Number(delBtn.dataset.row);
        const col = delBtn.dataset.col;
        const row = obaveze.find((r) => Number(r.id) === rowId);
        const cell = row?.[col];
        if (!cell || !cell.id) return;

        try {
          const res = await fetch(`/api/assessments/${cell.id}`, {
            method: "DELETE",
          });
          if (!res.ok) throw new Error("Greška pri brisanju obaveze.");
          await loadEvidencijaData();
        } catch (err) {
          console.error(err);
          alert(err.message || "Greška pri brisanju obaveze.");
        }
      }
    });

    // Modal projekta
    const prModal = document.getElementById("projekat-modal");
    const prForm = document.getElementById("projekat-form");
    let editingProjekatId = null;

    function openProjekatModal(item = null) {
      if (item) {
        editingProjekatId = item.id;
        document.getElementById("projekat-modal-title").textContent =
          "Izmeni projekat";
        document.getElementById("pr-naziv").value = item.naziv;
        document.getElementById("pr-predmet").value = item.predmet;
        document.getElementById("pr-rok").value = item.rok;
        document.getElementById("pr-status").value = item.status;
        document.getElementById("pr-ocena").value =
          item.ocena === "—" ? "" : item.ocena;
      } else {
        editingProjekatId = null;
        document.getElementById("projekat-modal-title").textContent =
          "Dodaj projekat";
        prForm.reset();
      }
      prModal.classList.add("open");
      prModal.setAttribute("aria-hidden", "false");
    }

    function closeProjekatModal() {
      prModal.classList.remove("open");
      prModal.setAttribute("aria-hidden", "true");
      editingProjekatId = null;
    }

    document
      .getElementById("btn-add-projekat")
      ?.addEventListener("click", () => openProjekatModal(null));
    document
      .getElementById("close-projekat-modal")
      ?.addEventListener("click", closeProjekatModal);
    document
      .getElementById("cancel-projekat-modal")
      ?.addEventListener("click", closeProjekatModal);
    prModal?.addEventListener("click", (e) => {
      if (e.target === prModal) closeProjekatModal();
    });

    prForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("pr-naziv").value.trim(),
        predmet: document.getElementById("pr-predmet").value.trim(),
        rok: document.getElementById("pr-rok").value.trim(),
        status: document.getElementById("pr-status").value,
        ocena: document.getElementById("pr-ocena").value.trim() || "—",
      };

      try {
        if (editingProjekatId !== null) {
          const res = await fetch(`/api/projects/${editingProjekatId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapProjectToApi(payload)),
          });
          if (!res.ok) throw new Error("Greška pri izmeni projekta.");
          const updated = mapProjectFromApi(await res.json());
          projekti = projekti.map((p) =>
            p.id === editingProjekatId ? updated : p,
          );
        } else {
          const res = await fetch("/api/projects", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapProjectToApi(payload)),
          });
          if (!res.ok) throw new Error("Greška pri dodavanju projekta.");
          const created = mapProjectFromApi(await res.json());
          projekti.unshift(created);
        }

        closeProjekatModal();
        renderProjekti();
      } catch (err) {
        console.error(err);
        alert(err.message || "Greška pri komunikaciji sa serverom.");
      }
    });

    projektiTbody.addEventListener("click", async (e) => {
      const editBtn = e.target.closest(".edit-pr");
      const delBtn = e.target.closest(".delete-pr");

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = projekti.find((p) => p.id === id);
        if (item) openProjekatModal(item);
      }

      if (delBtn) {
        const id = Number(delBtn.dataset.id);
        try {
          const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Greška pri brisanju projekta.");
          projekti = projekti.filter((p) => p.id !== id);
          renderProjekti();
        } catch (err) {
          console.error(err);
          alert(err.message || "Nije uspelo brisanje projekta.");
        }
      }
    });

    loadEvidencijaData();
    return;
  }

  // --- 4. NADOLAZEĆE OBAVEZE ---
  const deadlineListEl = document.getElementById("deadline-list");
  if (deadlineListEl) {
    const REF_DATE = new Date(2026, 11, 6); // 06. decembar 2026.

    const MONTHS_SHORT = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAJ",
      "JUN",
      "JUL",
      "AVG",
      "SEP",
      "OKT",
      "NOV",
      "DEC",
    ];
    const MONTHS_SR_SHORT = [
      "jan",
      "feb",
      "mar",
      "apr",
      "maj",
      "jun",
      "jul",
      "avg",
      "sep",
      "okt",
      "nov",
      "dec",
    ];

    let rokovi = [];
    let activeType = "Svi rokovi";
    let sortOrder = "asc";
    let editingRokId = null;

    function normalizeDateStr(val) {
      if (!val) return "2026-12-20";
      return String(val).slice(0, 10);
    }

    function mapDeadlineFromApi(row) {
      return {
        id: row.id,
        naziv: row.title || "",
        predmet: row.subject_name || "",
        tip: row.obligation_type || "Kolokvijum",
        dateStr: normalizeDateStr(row.due_date),
        zavrseno: Boolean(row.is_completed),
      };
    }

    function mapDeadlineToApi(payload, isCompleted = false) {
      return {
        title: payload.naziv,
        obligation_type: payload.tip,
        subject_name: payload.predmet,
        due_date: payload.dateStr,
        is_completed: Boolean(isCompleted),
      };
    }

    async function loadDeadlines() {
      try {
        const res = await fetch("/api/deadlines");
        if (!res.ok) throw new Error("Greška pri učitavanju rokova.");
        const data = await res.json();
        rokovi = Array.isArray(data) ? data.map(mapDeadlineFromApi) : [];
        renderRokovi();
      } catch (err) {
        console.error(err);
        deadlineListEl.innerHTML = `
          <div style="padding: 28px; text-align: center; color: var(--text-secondary);">
            Greška pri učitavanju rokova sa servera.
          </div>
        `;
      }
    }

    function parseDate(dateStr) {
      const clean = normalizeDateStr(dateStr);
      const [y, m, d] = clean.split("-").map(Number);
      return new Date(y, (m || 1) - 1, d || 1);
    }

    function diffDays(dateStr) {
      const target = parseDate(dateStr);
      const msPerDay = 1000 * 60 * 60 * 24;
      return Math.round((target - REF_DATE) / msPerDay);
    }

    function formatDisplayDate(dateStr) {
      const d = parseDate(dateStr);
      const day = String(d.getDate()).padStart(2, "0");
      const monthShort = MONTHS_SHORT[d.getMonth()];
      const monthSr = MONTHS_SR_SHORT[d.getMonth()];
      const year = d.getFullYear();
      return {
        day,
        monthShort,
        fullSr: `${day}. ${monthSr} ${year}.`,
      };
    }

    function getUrgencyBadge(days, zavrseno) {
      if (zavrseno) {
        return '<span class="badge badge-green">Završeno</span>';
      }
      if (days < 0) {
        return `<span class="badge badge-red">Prošlo pre ${Math.abs(days)} d</span>`;
      }
      if (days === 0) {
        return '<span class="badge badge-amber">Danas</span>';
      }
      if (days <= 7) {
        return `<span class="badge badge-amber">Za ${days} ${days === 1 ? "dan" : "dana"}</span>`;
      }
      return `<span class="badge badge-gray">Za ${days} dana</span>`;
    }

    function updateDeadlineStats() {
      const activeItems = rokovi.filter((r) => !r.zavrseno);
      const inSevenDays = activeItems.filter((r) => {
        const d = diffDays(r.dateStr);
        return d >= 0 && d <= 7;
      }).length;
      const missed = activeItems.filter((r) => diffDays(r.dateStr) < 0).length;

      document.getElementById("stat-aktivni").textContent = activeItems.length;
      document.getElementById("stat-sedam-dana").textContent = inSevenDays;
      document.getElementById("stat-propusteni").textContent = missed;

      document.getElementById("cnt-svi").textContent = rokovi.length;
      document.getElementById("cnt-kolokvijumi").textContent = rokovi.filter(
        (r) => r.tip === "Kolokvijum",
      ).length;
      document.getElementById("cnt-ispiti").textContent = rokovi.filter(
        (r) => r.tip === "Ispit",
      ).length;
      document.getElementById("cnt-projekti").textContent = rokovi.filter(
        (r) => r.tip === "Projekat",
      ).length;
    }

    function renderRokovi() {
      updateDeadlineStats();

      const filtered = rokovi
        .filter((r) => activeType === "Svi rokovi" || r.tip === activeType)
        .sort((a, b) => {
          const diff = parseDate(a.dateStr) - parseDate(b.dateStr);
          return sortOrder === "asc" ? diff : -diff;
        });

      document.getElementById("month-count").textContent =
        `${filtered.length} ${filtered.length === 1 ? "obaveza" : "obaveza"}`;

      if (filtered.length === 0) {
        deadlineListEl.innerHTML = `
        <div style="padding: 28px; text-align: center; color: var(--text-secondary);">
          Nema rokova za izabrani filter.
        </div>
      `;
        return;
      }

      deadlineListEl.innerHTML = filtered
        .map((r) => {
          const { day, monthShort, fullSr } = formatDisplayDate(r.dateStr);
          const days = diffDays(r.dateStr);
          const isSoon = !r.zavrseno && days >= 0 && days <= 7;

          return `
          <div class="deadline-row ${r.zavrseno ? "done" : ""}">
            <div class="deadline-left">
              <div class="date-box ${isSoon ? "soon" : ""}">
                <span class="date-box-day">${day}</span>
                <span class="date-box-month">${monthShort}</span>
              </div>
              <div class="deadline-info">
                <div class="deadline-title-row">
                  <span class="deadline-title">${escapeHtml(r.naziv)}</span>
                  ${getUrgencyBadge(days, r.zavrseno)}
                </div>
                <div class="deadline-meta">${escapeHtml(r.predmet)} &middot; ${escapeHtml(r.tip)} &middot; ${fullSr}</div>
              </div>
            </div>

            <div class="deadline-right">
              <button type="button" class="btn-complete ${r.zavrseno ? "completed" : ""}" data-toggle-id="${r.id}">
                <span>&#10003;</span>
                <span>${r.zavrseno ? "Završeno" : "Označi završeno"}</span>
              </button>
              <button type="button" class="icon-btn edit-rok" data-id="${r.id}" title="Izmeni rok">${editIconSvg}</button>
              <button type="button" class="icon-btn delete delete-rok" data-id="${r.id}" title="Obriši rok">${deleteIconSvg}</button>
            </div>
          </div>
        `;
        })
        .join("");
    }

    document.querySelectorAll(".filter-tab[data-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document
          .querySelectorAll(".filter-tab[data-type]")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeType = btn.dataset.type;
        renderRokovi();
      });
    });

    document.getElementById("sort-rokovi")?.addEventListener("change", (e) => {
      sortOrder = e.target.value;
      renderRokovi();
    });

    const rokModal = document.getElementById("rok-modal");
    const rokForm = document.getElementById("rok-form");

    function openRokModal(item = null) {
      if (item) {
        editingRokId = item.id;
        document.getElementById("rok-modal-title").textContent = "Izmeni rok";
        document.getElementById("rok-naziv").value = item.naziv;
        document.getElementById("rok-tip").value = item.tip;
        document.getElementById("rok-predmet").value = item.predmet;
        document.getElementById("rok-datum-iso").value = normalizeDateStr(
          item.dateStr,
        );
      } else {
        editingRokId = null;
        document.getElementById("rok-modal-title").textContent = "Novi rok";
        rokForm.reset();
        document.getElementById("rok-datum-iso").value = "2026-12-20";
      }
      rokModal.classList.add("open");
      rokModal.setAttribute("aria-hidden", "false");
    }

    function closeRokModal() {
      rokModal.classList.remove("open");
      rokModal.setAttribute("aria-hidden", "true");
      editingRokId = null;
    }

    document
      .getElementById("btn-open-rok-modal")
      ?.addEventListener("click", () => openRokModal(null));
    document
      .getElementById("close-rok-modal")
      ?.addEventListener("click", closeRokModal);
    document
      .getElementById("cancel-rok-modal")
      ?.addEventListener("click", closeRokModal);
    rokModal?.addEventListener("click", (e) => {
      if (e.target === rokModal) closeRokModal();
    });

    rokForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("rok-naziv").value.trim(),
        tip: document.getElementById("rok-tip").value,
        predmet: document.getElementById("rok-predmet").value.trim(),
        dateStr: document.getElementById("rok-datum-iso").value,
      };

      try {
        if (editingRokId !== null) {
          const currentItem = rokovi.find(
            (r) => Number(r.id) === Number(editingRokId),
          );
          const res = await fetch(`/api/deadlines/${editingRokId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              mapDeadlineToApi(
                payload,
                currentItem ? currentItem.zavrseno : false,
              ),
            ),
          });
          if (!res.ok) throw new Error("Greška pri izmeni roka.");
          const updated = mapDeadlineFromApi(await res.json());
          rokovi = rokovi.map((r) =>
            Number(r.id) === Number(editingRokId) ? updated : r,
          );
        } else {
          const res = await fetch("/api/deadlines", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapDeadlineToApi(payload, false)),
          });
          if (!res.ok) throw new Error("Greška pri dodavanju roka.");
          const created = mapDeadlineFromApi(await res.json());
          rokovi.push(created);
        }

        closeRokModal();
        renderRokovi();
      } catch (err) {
        console.error(err);
        alert(err.message || "Greška pri komunikaciji sa serverom.");
      }
    });

    deadlineListEl.addEventListener("click", async (e) => {
      const toggleBtn = e.target.closest("[data-toggle-id]");
      const editBtn = e.target.closest(".edit-rok");
      const delBtn = e.target.closest(".delete-rok");

      if (toggleBtn) {
        const id = Number(toggleBtn.dataset.toggleId);
        const item = rokovi.find((r) => Number(r.id) === id);
        if (!item) return;

        try {
          const res = await fetch(`/api/deadlines/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapDeadlineToApi(item, !item.zavrseno)),
          });
          if (!res.ok) throw new Error("Greška pri promeni statusa roka.");
          const updated = mapDeadlineFromApi(await res.json());
          rokovi = rokovi.map((r) => (Number(r.id) === id ? updated : r));
          renderRokovi();
        } catch (err) {
          console.error(err);
          alert(err.message || "Greška pri promeni statusa roka.");
        }
      }

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = rokovi.find((r) => Number(r.id) === id);
        if (item) openRokModal(item);
      }

      if (delBtn) {
        const id = Number(delBtn.dataset.id);
        try {
          const res = await fetch(`/api/deadlines/${id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Greška pri brisanju roka.");
          rokovi = rokovi.filter((r) => Number(r.id) !== id);
          renderRokovi();
        } catch (err) {
          console.error(err);
          alert(err.message || "Nije uspelo brisanje roka.");
        }
      }
    });

    loadDeadlines();
  }

  // --- 5. PROFIL I BEZBEDNOST ---
  const personalForm = document.getElementById("personal-info-form");
  if (personalForm) {
    let savedProfile = {
      ime: document.getElementById("prof-ime").value,
      prezime: document.getElementById("prof-prezime").value,
      grad: document.getElementById("prof-grad").value,
      drzava: document.getElementById("prof-drzava").value,
      fakultet: document.getElementById("prof-fakultet").value,
      smer: document.getElementById("prof-smer").value,
      indeks: document.getElementById("prof-indeks")?.value || null,
      email: document.getElementById("sec-current-email")?.value || null,
    };

    function showFeedback(el, message, isError = false) {
      if (!el) return;
      el.textContent = message;
      el.className = `feedback-banner ${isError ? "error" : "success"}`;
    }

    function applyProfileToForm(row) {
      if (!row) return;
      syncGlobalUserChrome(row);
      savedProfile = {
        ime: row.first_name || "",
        prezime: row.last_name || "",
        grad: row.city || "",
        drzava: row.country || "",
        fakultet: row.faculty || "",
        smer: row.program || "",
        indeks: row.index_number || null,
        email: row.email || null,
      };
      document.getElementById("prof-ime").value = savedProfile.ime;
      document.getElementById("prof-prezime").value = savedProfile.prezime;
      document.getElementById("prof-grad").value = savedProfile.grad;
      document.getElementById("prof-drzava").value = savedProfile.drzava;
      document.getElementById("prof-fakultet").value = savedProfile.fakultet;
      document.getElementById("prof-smer").value = savedProfile.smer;

      const fullNameEl = document.getElementById("card-full-name");
      if (fullNameEl) {
        fullNameEl.textContent =
          `${savedProfile.ime} ${savedProfile.prezime}`.trim();
      }
      const currentEmailEl = document.getElementById("sec-current-email");
      if (currentEmailEl && savedProfile.email) {
        currentEmailEl.value = savedProfile.email;
      }
    }

    async function loadProfile() {
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) throw new Error("Greška pri učitavanju profila.");
        const row = await res.json();
        if (row) applyProfileToForm(row);
      } catch (err) {
        console.error(err);
      }
    }

    document
      .getElementById("btn-cancel-personal")
      ?.addEventListener("click", () => {
        document.getElementById("prof-ime").value = savedProfile.ime;
        document.getElementById("prof-prezime").value = savedProfile.prezime;
        document.getElementById("prof-grad").value = savedProfile.grad;
        document.getElementById("prof-drzava").value = savedProfile.drzava;
        document.getElementById("prof-fakultet").value = savedProfile.fakultet;
        document.getElementById("prof-smer").value = savedProfile.smer;
        showFeedback(
          document.getElementById("personal-feedback"),
          "Izmene su otkazane.",
          false,
        );
      });

    personalForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nextProfile = {
        ime: document.getElementById("prof-ime").value.trim(),
        prezime: document.getElementById("prof-prezime").value.trim(),
        grad: document.getElementById("prof-grad").value.trim(),
        drzava: document.getElementById("prof-drzava").value.trim(),
        fakultet: document.getElementById("prof-fakultet").value.trim(),
        smer: document.getElementById("prof-smer").value.trim(),
        indeks:
          document.getElementById("prof-indeks")?.value.trim() ||
          savedProfile.indeks ||
          null,
        email:
          document.getElementById("sec-current-email")?.value.trim() ||
          savedProfile.email ||
          null,
      };

      try {
        const res = await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            first_name: nextProfile.ime,
            last_name: nextProfile.prezime,
            index_number: nextProfile.indeks,
            city: nextProfile.grad || null,
            country: nextProfile.drzava || null,
            faculty: nextProfile.fakultet || null,
            program: nextProfile.smer || null,
            email: nextProfile.email,
          }),
        });
        if (!res.ok) throw new Error("Greška pri čuvanju profila.");
        const updated = await res.json();
        applyProfileToForm(updated);
        showFeedback(
          document.getElementById("personal-feedback"),
          "Lični i akademski podaci su sačuvani.",
          false,
        );
      } catch (err) {
        console.error(err);
        showFeedback(
          document.getElementById("personal-feedback"),
          err.message || "Greška pri čuvanju podataka.",
          true,
        );
      }
    });

    // Upload slike avatara
    const avatarInput = document.getElementById("avatar-file-input");
    const avatarPreview = document.getElementById("profile-avatar-preview");
    const avatarFeedback = document.getElementById("avatar-feedback");

    document
      .getElementById("btn-change-avatar")
      ?.addEventListener("click", () => {
        avatarInput?.click();
      });

    avatarInput?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const validTypes = ["image/jpeg", "image/png"];
      if (!validTypes.includes(file.type)) {
        showFeedback(
          avatarFeedback,
          "Dozvoljeni su samo JPG i PNG fajlovi.",
          true,
        );
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        showFeedback(avatarFeedback, "Slika ne sme biti veća od 2 MB.", true);
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch("/api/profile/avatar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageBase64: reader.result }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || "Greška pri čuvanju profilne slike.");
          }
          if (data.profile) {
            syncGlobalUserChrome(data.profile);
          } else if (data.avatar_url) {
            renderAvatarContainer(
              avatarPreview,
              data.avatar_url,
              getInitials(savedProfile.ime, savedProfile.prezime),
            );
          }
          showFeedback(avatarFeedback, "Profilna slika je ažurirana.", false);
        } catch (err) {
          console.error(err);
          showFeedback(
            avatarFeedback,
            err.message || "Greška pri uploadu slike.",
            true,
          );
        }
      };
      reader.readAsDataURL(file);
    });

    // Prikaz / skrivanje lozinke
    document.querySelectorAll(".eye-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.target;
        const input = document.getElementById(targetId);
        if (!input) return;
        input.type = input.type === "password" ? "text" : "password";
      });
    });

    // Forma Email i lozinka
    const securityForm = document.getElementById("security-form");
    const securityFeedback = document.getElementById("security-feedback");

    securityForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newEmail = document.getElementById("sec-new-email").value.trim();
      const newPass = document.getElementById("sec-new-password").value;
      const confirmPass = document.getElementById("sec-confirm-password").value;
      const currentPass = document.getElementById("sec-current-password").value;

      if (!currentPass) {
        showFeedback(
          securityFeedback,
          "Unesi trenutnu lozinku radi potvrde.",
          true,
        );
        return;
      }

      if (!newEmail && !newPass) {
        showFeedback(
          securityFeedback,
          "Unesi novi email ili novu lozinku za izmenu.",
          true,
        );
        return;
      }

      if (newPass) {
        const hasLetter = /[A-Za-z]/.test(newPass);
        const hasNumber = /\d/.test(newPass);
        if (newPass.length < 8 || !hasLetter || !hasNumber) {
          showFeedback(
            securityFeedback,
            "Nova lozinka mora imati najmanje 8 karaktera, uz slova i brojeve.",
            true,
          );
          return;
        }
        if (newPass !== confirmPass) {
          showFeedback(
            securityFeedback,
            "Nova lozinka i potvrda lozinke se ne poklapaju.",
            true,
          );
          return;
        }
      }

      try {
        const res = await fetch("/api/profile/security", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            newEmail,
            newPassword: newPass,
            confirmPassword: confirmPass,
            currentPassword: currentPass,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Greška pri ažuriranju podešavanja.");
        }

        if (data.profile) {
          applyProfileToForm(data.profile);
        } else if (data.email && document.getElementById("sec-current-email")) {
          document.getElementById("sec-current-email").value = data.email;
        }

        document.getElementById("sec-new-email").value = "";
        document.getElementById("sec-new-password").value = "";
        document.getElementById("sec-confirm-password").value = "";
        document.getElementById("sec-current-password").value = "";

        showFeedback(
          securityFeedback,
          data.message || "Bezbednosna podešavanja su uspešno ažurirana.",
          false,
        );
      } catch (err) {
        console.error(err);
        showFeedback(
          securityFeedback,
          err.message || "Greška pri ažuriranju podešavanja.",
          true,
        );
      }
    });

    loadProfile();
  }

  // --- 6. STRANICA PROJEKTI ---
  const projektiPageTbody = document.getElementById("projekti-page-tbody");
  if (projektiPageTbody) {
    let projektiList = [];
    let activeProjFilter = "Svi";
    let projSearchQuery = "";
    let editingProjId = null;

    function mapProjectPageFromApi(row) {
      return {
        id: row.id,
        naziv: row.title || "",
        opis: row.focus || "",
        predmet: row.subject_name || "",
        rok: row.deadline || "",
        status: row.status || "U toku",
        ocena: row.grade || "—",
      };
    }

    function mapProjectPageToApi(payload) {
      return {
        title: payload.naziv,
        subject_name: payload.predmet || null,
        focus: payload.opis || null,
        deadline: payload.rok || null,
        status: payload.status || "U toku",
        grade: payload.ocena === "—" ? null : payload.ocena || null,
      };
    }

    async function loadProjectsPage() {
      try {
        const res = await fetch("/api/projects");
        if (!res.ok) throw new Error("Greška pri učitavanju projekata.");
        const data = await res.json();
        projektiList = Array.isArray(data)
          ? data.map(mapProjectPageFromApi)
          : [];
        renderProjektiPage();
      } catch (err) {
        console.error(err);
        projektiPageTbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center; padding: 28px; color: var(--text-secondary);">
              Greška pri učitavanju projekata sa servera.
            </td>
          </tr>
        `;
      }
    }

    function updateProjectStats() {
      const total = projektiList.length;
      const activeCount = projektiList.filter(
        (p) => p.status === "U toku",
      ).length;
      const doneCount = projektiList.filter(
        (p) => p.status === "Završen",
      ).length;

      const numericGrades = projektiList
        .map((p) => parseFloat(String(p.ocena).replace(",", ".")))
        .filter((n) => !Number.isNaN(n) && n >= 5 && n <= 10);

      const avgGrade = numericGrades.length
        ? (
            numericGrades.reduce((sum, n) => sum + n, 0) / numericGrades.length
          ).toFixed(1)
        : "—";

      document.getElementById("p-stat-total").textContent = String(total);
      document.getElementById("p-stat-active").textContent =
        String(activeCount);
      document.getElementById("p-stat-done").textContent = String(doneCount);
      document.getElementById("p-stat-avg").textContent = String(avgGrade);

      document.getElementById("p-cnt-svi").textContent = String(total);
      document.getElementById("p-cnt-utoku").textContent = String(activeCount);
      document.getElementById("p-cnt-zavrsen").textContent = String(doneCount);
    }

    function renderProjektiPage() {
      updateProjectStats();
      const q = projSearchQuery.trim().toLowerCase();

      const filtered = projektiList.filter((p) => {
        const matchesFilter =
          activeProjFilter === "Svi" || p.status === activeProjFilter;
        const matchesSearch =
          !q ||
          p.naziv.toLowerCase().includes(q) ||
          p.predmet.toLowerCase().includes(q) ||
          p.rok.toLowerCase().includes(q) ||
          (p.opis && p.opis.toLowerCase().includes(q));
        return matchesFilter && matchesSearch;
      });

      if (filtered.length === 0) {
        projektiPageTbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding: 28px; color: var(--text-secondary);">
            Nema projekata koji odgovaraju filteru ili pretrazi.
          </td>
        </tr>
      `;
      } else {
        projektiPageTbody.innerHTML = filtered
          .map((p) => {
            const badgeClass =
              p.status === "Završen" ? "badge-green" : "badge-blue";
            return `
            <tr>
              <td>
                <div class="td-bold">${escapeHtml(p.naziv)}</div>
                ${p.opis ? `<div class="project-meta-sub">${escapeHtml(p.opis)}</div>` : ""}
              </td>
              <td>${escapeHtml(p.predmet)}</td>
              <td>${escapeHtml(p.rok)}</td>
              <td><span class="badge ${badgeClass}">${escapeHtml(p.status)}</span></td>
              <td>${escapeHtml(p.ocena || "—")}</td>
              <td>
                <div class="action-btns">
                  <button type="button" class="icon-btn edit-pp" data-id="${p.id}" title="Izmeni projekat">${editIconSvg}</button>
                  <button type="button" class="icon-btn delete delete-pp" data-id="${p.id}" title="Obriši projekat">${deleteIconSvg}</button>
                </div>
              </td>
            </tr>
          `;
          })
          .join("");
      }

      document.getElementById("projekti-page-summary").textContent =
        `Prikazano ${filtered.length} od ${projektiList.length} ${projektiList.length === 1 ? "projekta" : "projekata"}`;
    }

    document.querySelectorAll("[data-proj-filter]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document
          .querySelectorAll("[data-proj-filter]")
          .forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        activeProjFilter = tab.dataset.projFilter;
        renderProjektiPage();
      });
    });

    document
      .getElementById("search-projekti-page")
      ?.addEventListener("input", (e) => {
        projSearchQuery = e.target.value;
        renderProjektiPage();
      });

    const ppModal = document.getElementById("projekti-page-modal");
    const ppForm = document.getElementById("projekti-page-form");

    function openProjektiPageModal(item = null) {
      if (item) {
        editingProjId = item.id;
        document.getElementById("projekti-page-modal-title").textContent =
          "Izmeni projekat";
        document.getElementById("pp-naziv").value = item.naziv;
        document.getElementById("pp-predmet").value = item.predmet;
        document.getElementById("pp-opis").value = item.opis || "";
        document.getElementById("pp-rok").value = item.rok;
        document.getElementById("pp-status").value = item.status;
        document.getElementById("pp-ocena").value =
          item.ocena === "—" ? "" : item.ocena;
      } else {
        editingProjId = null;
        document.getElementById("projekti-page-modal-title").textContent =
          "Dodaj projekat";
        ppForm.reset();
      }
      ppModal.classList.add("open");
      ppModal.setAttribute("aria-hidden", "false");
    }

    function closeProjektiPageModal() {
      ppModal.classList.remove("open");
      ppModal.setAttribute("aria-hidden", "true");
      editingProjId = null;
    }

    document
      .getElementById("btn-open-projekat-page-modal")
      ?.addEventListener("click", () => openProjektiPageModal(null));
    document
      .getElementById("close-projekti-page-modal")
      ?.addEventListener("click", closeProjektiPageModal);
    document
      .getElementById("cancel-projekti-page-modal")
      ?.addEventListener("click", closeProjektiPageModal);
    ppModal?.addEventListener("click", (e) => {
      if (e.target === ppModal) closeProjektiPageModal();
    });

    ppForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("pp-naziv").value.trim(),
        predmet: document.getElementById("pp-predmet").value.trim(),
        opis: document.getElementById("pp-opis").value.trim(),
        rok: document.getElementById("pp-rok").value.trim(),
        status: document.getElementById("pp-status").value,
        ocena: document.getElementById("pp-ocena").value.trim() || "—",
      };

      try {
        if (editingProjId !== null) {
          const res = await fetch(`/api/projects/${editingProjId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapProjectPageToApi(payload)),
          });
          if (!res.ok) throw new Error("Greška pri izmeni projekta.");
          const updated = mapProjectPageFromApi(await res.json());
          projektiList = projektiList.map((p) =>
            Number(p.id) === Number(editingProjId) ? updated : p,
          );
        } else {
          const res = await fetch("/api/projects", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mapProjectPageToApi(payload)),
          });
          if (!res.ok) throw new Error("Greška pri dodavanju projekta.");
          const created = mapProjectPageFromApi(await res.json());
          projektiList.unshift(created);
        }

        closeProjektiPageModal();
        renderProjektiPage();
      } catch (err) {
        console.error(err);
        alert(err.message || "Greška pri komunikaciji sa serverom.");
      }
    });

    projektiPageTbody.addEventListener("click", async (e) => {
      const editBtn = e.target.closest(".edit-pp");
      const delBtn = e.target.closest(".delete-pp");

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = projektiList.find((p) => Number(p.id) === id);
        if (item) openProjektiPageModal(item);
      }

      if (delBtn) {
        const id = Number(delBtn.dataset.id);
        try {
          const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Greška pri brisanju projekta.");
          projektiList = projektiList.filter((p) => Number(p.id) !== id);
          renderProjektiPage();
        } catch (err) {
          console.error(err);
          alert(err.message || "Nije uspelo brisanje projekta.");
        }
      }
    });

    loadProjectsPage();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  injectLogoutButton();
  initAvatarCropper();
});

function initAvatarCropper() {
  if (document.getElementById("avatarCropModal")) return;

  const modal = document.createElement("div");
  modal.id = "avatarCropModal";
  modal.innerHTML = `
      <div id="avatarCropDialog" role="dialog" aria-modal="true" aria-labelledby="avatarCropTitle">
        <h3 id="avatarCropTitle">Iseci profilnu sliku</h3>
        <p id="avatarCropSubtitle">Pomeri sliku i podesi zum da lice bude lepo uokvireno.</p>
        <div id="avatarCropViewport">
          <canvas id="avatarCropCanvas" width="280" height="280"></canvas>
        </div>
        <div class="avatar-crop-zoom-row">
          <span>Zum</span>
          <input id="avatarCropZoom" type="range" min="1" max="4" step="0.02" value="1.35" />
          <span id="avatarCropZoomVal">1.4x</span>
        </div>
        <div class="avatar-crop-actions">
          <button type="button" class="avatar-crop-btn" id="avatarCropCancel">Otkaži</button>
          <button type="button" class="avatar-crop-btn primary" id="avatarCropSave">Sačuvaj sliku</button>
        </div>
      </div>`;
  document.body.appendChild(modal);

  const viewport = document.getElementById("avatarCropViewport");
  const canvas = document.getElementById("avatarCropCanvas");
  const ctx = canvas.getContext("2d");
  const zoomInput = document.getElementById("avatarCropZoom");
  const zoomVal = document.getElementById("avatarCropZoomVal");
  const cancelBtn = document.getElementById("avatarCropCancel");
  const saveBtn = document.getElementById("avatarCropSave");

  const viewSize = 280;
  let img = null;
  let sourceInput = null;
  let baseScale = 1;
  let zoom = 1.35;
  let offsetX = 0;
  let offsetY = 0;
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;

  function clampOffsets() {
    if (!img) return;
    const drawW = img.naturalWidth * baseScale * zoom;
    const drawH = img.naturalHeight * baseScale * zoom;
    const maxX = Math.max(0, (drawW - viewSize) / 2);
    const maxY = Math.max(0, (drawH - viewSize) / 2);
    offsetX = Math.min(maxX, Math.max(-maxX, offsetX));
    offsetY = Math.min(maxY, Math.max(-maxY, offsetY));
  }

  function renderCrop() {
    ctx.clearRect(0, 0, viewSize, viewSize);
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, viewSize, viewSize);
    if (!img) return;

    clampOffsets();
    const drawW = img.naturalWidth * baseScale * zoom;
    const drawH = img.naturalHeight * baseScale * zoom;
    const x = (viewSize - drawW) / 2 + offsetX;
    const y = (viewSize - drawH) / 2 + offsetY;
    ctx.drawImage(img, x, y, drawW, drawH);
    zoomVal.textContent = zoom.toFixed(1) + "x";
  }

  function closeModal(resetInput = true) {
    modal.classList.remove("open");
    dragging = false;
    viewport.classList.remove("dragging");
    if (resetInput && sourceInput) {
      sourceInput.value = "";
    }
    sourceInput = null;
    img = null;
  }

  function openWithFile(file, inputEl) {
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png)$/i.test(file.type)) {
      alert("Dozvoljeni su samo JPG i PNG fajlovi.");
      if (inputEl) inputEl.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const loaded = new Image();
      loaded.onload = () => {
        img = loaded;
        sourceInput = inputEl || null;
        // Pokrij ceo kvadrat 280x280 pri zoom = 1
        baseScale = Math.max(
          viewSize / loaded.naturalWidth,
          viewSize / loaded.naturalHeight,
        );
        zoom = 1.35;
        zoomInput.value = String(zoom);
        offsetX = 0;
        // Blago pomjeri gore da glava/oči budu prirodno centrirane
        offsetY = Math.round(viewSize * 0.08);
        renderCrop();
        modal.classList.add("open");
      };
      loaded.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  zoomInput.addEventListener("input", () => {
    zoom = parseFloat(zoomInput.value) || 1;
    renderCrop();
  });

  viewport.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      zoom = Math.min(4, Math.max(1, Number((zoom + delta).toFixed(2))));
      zoomInput.value = String(zoom);
      renderCrop();
    },
    { passive: false },
  );

  viewport.addEventListener("pointerdown", (e) => {
    if (!img) return;
    dragging = true;
    viewport.classList.add("dragging");
    viewport.setPointerCapture(e.pointerId);
    dragStartX = e.clientX - offsetX;
    dragStartY = e.clientY - offsetY;
  });

  viewport.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    offsetX = e.clientX - dragStartX;
    offsetY = e.clientY - dragStartY;
    renderCrop();
  });

  const stopDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    viewport.classList.remove("dragging");
    if (e && viewport.hasPointerCapture(e.pointerId)) {
      viewport.releasePointerCapture(e.pointerId);
    }
  };
  viewport.addEventListener("pointerup", stopDrag);
  viewport.addEventListener("pointercancel", stopDrag);

  cancelBtn.addEventListener("click", () => closeModal(true));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal(true);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("open")) {
      closeModal(true);
    }
  });

  saveBtn.addEventListener("click", async () => {
    if (!img) return;
    saveBtn.disabled = true;
    try {
      const outSize = 640;
      const outCanvas = document.createElement("canvas");
      outCanvas.width = outSize;
      outCanvas.height = outSize;
      const outCtx = outCanvas.getContext("2d");

      clampOffsets();
      const ratio = outSize / viewSize;
      const drawW = img.naturalWidth * baseScale * zoom * ratio;
      const drawH = img.naturalHeight * baseScale * zoom * ratio;
      const x =
        ((viewSize - img.naturalWidth * baseScale * zoom) / 2 + offsetX) *
        ratio;
      const y =
        ((viewSize - img.naturalHeight * baseScale * zoom) / 2 + offsetY) *
        ratio;

      outCtx.fillStyle = "#ffffff";
      outCtx.fillRect(0, 0, outSize, outSize);
      outCtx.drawImage(img, x, y, drawW, drawH);

      let quality = 0.88;
      let dataUrl = outCanvas.toDataURL("image/jpeg", quality);
      // Osiguraj da base64 ostane uredno ispod 2 MB limita servera
      while (dataUrl.length > 1.85 * 1024 * 1024 && quality > 0.5) {
        quality -= 0.08;
        dataUrl = outCanvas.toDataURL("image/jpeg", quality);
      }

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ imageBase64: dataUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || "Greška pri čuvanju slike.");
        return;
      }

      if (data.avatar_url) {
        const cacheBusted = data.avatar_url + "?t=" + Date.now();
        document.querySelectorAll("img").forEach((el) => {
          const src = el.getAttribute("src") || "";
          if (
            src.includes("/uploads/avatars/") ||
            el.closest(
              ".profile-card, .avatar-box, .profile-avatar-wrap, .user-chip, .topbar, .sidebar-footer",
            )
          ) {
            el.src = cacheBusted;
          }
        });
      }

      closeModal(true);
    } catch (_) {
      alert("Greška u komunikaciji sa serverom.");
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Presretni izbor fajla u capture fazi da korisnik prvo kropuje sliku
  document.addEventListener(
    "change",
    (e) => {
      const input = e.target;
      if (!input || input.tagName !== "INPUT" || input.type !== "file") return;
      const file = input.files && input.files[0];
      if (!file) return;
      const isAvatarInput =
        /avatar|profile|slik/i.test(input.id || "") ||
        /avatar|profile|slik/i.test(input.name || "") ||
        Boolean(
          input.closest(
            ".profile-card, .avatar-box, .profile-avatar-wrap, form[action*='avatar']",
          ),
        );
      if (!isAvatarInput) return;

      e.stopImmediatePropagation();
      e.preventDefault();
      openWithFile(file, input);
    },
    true,
  );
}

/* --- MOBILNI DRAWER MENI --- */
document.addEventListener("DOMContentLoaded", () => {
  const sidebar = document.querySelector(".sidebar");
  const topbar = document.querySelector(".topbar");
  if (!sidebar || !topbar) return;

  if (!document.getElementById("mobileNavToggle")) {
    const toggleBtn = document.createElement("button");
    toggleBtn.id = "mobileNavToggle";
    toggleBtn.type = "button";
    toggleBtn.className = "mobile-nav-toggle";
    toggleBtn.setAttribute("aria-label", "Otvori navigaciju");
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`;
    topbar.insertBefore(toggleBtn, topbar.firstChild);
  }

  let overlay = document.getElementById("mobileSidebarOverlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "mobileSidebarOverlay";
    overlay.className = "mobile-sidebar-overlay";
    document.body.appendChild(overlay);
  }

  const toggleBtn = document.getElementById("mobileNavToggle");

  function closeDrawer() {
    sidebar.classList.remove("mobile-open");
    overlay.classList.remove("active");
    document.body.classList.remove("drawer-locked");
    toggleBtn?.setAttribute("aria-expanded", "false");
  }

  function openDrawer() {
    sidebar.classList.add("mobile-open");
    overlay.classList.add("active");
    document.body.classList.add("drawer-locked");
    toggleBtn?.setAttribute("aria-expanded", "true");
  }

  toggleBtn?.addEventListener("click", () => {
    if (sidebar.classList.contains("mobile-open")) closeDrawer();
    else openDrawer();
  });

  overlay.addEventListener("click", closeDrawer);

  sidebar.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeDrawer);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sidebar.classList.contains("mobile-open")) {
      closeDrawer();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) closeDrawer();
  });
});

/* --- PREMJEŠTANJE ODJAVE U SIDEBAR NA MOBILNOM --- */
document.addEventListener("DOMContentLoaded", () => {
  const logoutBtn = document.getElementById("logoutBtn");
  const sidebarBottom = document.querySelector(".sidebar-bottom");
  const topbarActions = document.querySelector(".topbar-actions");
  if (!logoutBtn || !sidebarBottom || !topbarActions) return;

  function placeLogoutButton() {
    if (window.innerWidth <= 768) {
      if (logoutBtn.parentElement !== sidebarBottom) {
        sidebarBottom.appendChild(logoutBtn);
      }
    } else {
      if (logoutBtn.parentElement !== topbarActions) {
        topbarActions.appendChild(logoutBtn);
      }
    }
  }

  placeLogoutButton();
  window.addEventListener("resize", placeLogoutButton);
});

/* --- ZAKLJUČAVANJE SKROLA POZADINE KADA JE MODAL OTVOREN --- */
document.addEventListener("DOMContentLoaded", () => {
  const backdrops = document.querySelectorAll(".modal-backdrop");
  if (!backdrops.length) return;

  function syncModalScrollLock() {
    const anyOpen = Array.from(document.querySelectorAll(".modal-backdrop")).some((el) =>
      el.classList.contains("open"),
    );
    document.body.style.overflow = anyOpen ? "hidden" : "";
  }

  const observer = new MutationObserver(syncModalScrollLock);
  backdrops.forEach((el) =>
    observer.observe(el, { attributes: true, attributeFilter: ["class"] }),
  );
});
