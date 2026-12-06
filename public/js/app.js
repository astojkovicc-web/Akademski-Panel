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
    let predmeti = [
      {
        id: 1,
        naziv: "Baze podataka",
        sifra: "SI 301",
        espb: 6,
        profesor: "Dr Ana Jovanović",
        asistent: "Milan Ilić",
        tip: "Semestarski",
        mesec: "Decembar",
      },
      {
        id: 2,
        naziv: "Veb programiranje",
        sifra: "SI 302",
        espb: 6,
        profesor: "Dr Nikola Simić",
        asistent: "Jelena Marić",
        tip: "Semestarski",
        mesec: "Decembar",
      },
      {
        id: 3,
        naziv: "Matematika 2",
        sifra: "MA 201",
        espb: 7,
        profesor: "Dr Ivana Nikolić",
        asistent: "Stefan Lukić",
        tip: "Blokovski",
        mesec: "Decembar",
      },
      {
        id: 4,
        naziv: "Softversko inženjerstvo",
        sifra: "SI 303",
        espb: 6,
        profesor: "Dr Petar Aleksavić",
        asistent: "Milica Popović",
        tip: "Celogodišnji",
        mesec: "",
      },
      {
        id: 5,
        naziv: "Računarske mreže",
        sifra: "RM 301",
        espb: 5,
        profesor: "Dr Marija Kostić",
        asistent: "Luka Stanković",
        tip: "Blokovski",
        mesec: "Decembar",
      },
      {
        id: 6,
        naziv: "Operativni sistemi",
        sifra: "OS 301",
        espb: 6,
        profesor: "Dr Aleksandar Ilić",
        asistent: "Sara Pavlović",
        tip: "Semestarski",
        mesec: "",
      },
    ];

    let activeFilter = "Svi";
    let searchQuery = "";
    let currentPage = 1;
    const pageSize = 6;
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

    form?.addEventListener("submit", (e) => {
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

      if (editingId !== null) {
        predmeti = predmeti.map((p) =>
          p.id === editingId ? { ...p, ...payload } : p,
        );
      } else {
        const nextId = predmeti.length
          ? Math.max(...predmeti.map((p) => p.id)) + 1
          : 1;
        predmeti.push({ id: nextId, ...payload });
      }

      closeModal();
      render();
    });

    predmetiTbody.addEventListener("click", (e) => {
      const editBtn = e.target.closest(".icon-btn.edit");
      const deleteBtn = e.target.closest(".icon-btn.delete");

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = predmeti.find((p) => p.id === id);
        if (item) openModal(item);
      }

      if (deleteBtn) {
        const id = Number(deleteBtn.dataset.id);
        predmeti = predmeti.filter((p) => p.id !== id);
        render();
      }
    });

    render();
    return;
  }

  // --- 3. EVIDENCIJA OBAVEZA & PROJEKTI ---
  const obavezeTbody = document.getElementById("obaveze-tbody");
  const projektiTbody = document.getElementById("projekti-tbody");
  if (obavezeTbody && projektiTbody) {
    let obaveze = [
      {
        id: 1,
        predmet: "Baze podataka",
        sifra: "SI 301",
        k1: {
          status: "Položeno",
          rezultat: "26/30 poena",
          datum: "05. nov 2026.",
        },
        k2: { status: "U toku", rezultat: "— poena", datum: "07. dec 2026." },
        ispit: {
          status: "Nije položeno",
          rezultat: "Ocena 5",
          datum: "20. nov 2026.",
        },
      },
      {
        id: 2,
        predmet: "Veb programiranje",
        sifra: "SI 302",
        k1: {
          status: "Položeno",
          rezultat: "28/30 poena",
          datum: "06. nov 2026.",
        },
        k2: {
          status: "Položeno",
          rezultat: "25/30 poena",
          datum: "27. nov 2026.",
        },
        ispit: {
          status: "U toku",
          rezultat: "Ocena —",
          datum: "Nije zakazano",
        },
      },
      {
        id: 3,
        predmet: "Matematika 2",
        sifra: "MA 201",
        k1: {
          status: "Položeno",
          rezultat: "24/30 poena",
          datum: "09. nov 2026.",
        },
        k2: { status: "U toku", rezultat: "— poena", datum: "12. dec 2026." },
        ispit: {
          status: "U toku",
          rezultat: "Ocena —",
          datum: "Nije zakazano",
        },
      },
      {
        id: 4,
        predmet: "Softversko inženjerstvo",
        sifra: "SI 303",
        k1: {
          status: "Položeno",
          rezultat: "29/30 poena",
          datum: "03. nov 2026.",
        },
        k2: {
          status: "Položeno",
          rezultat: "27/30 poena",
          datum: "24. nov 2026.",
        },
        ispit: {
          status: "Položeno",
          rezultat: "Ocena 10",
          datum: "30. nov 2026.",
        },
      },
      {
        id: 5,
        predmet: "Računarske mreže",
        sifra: "RM 301",
        k1: {
          status: "Položeno",
          rezultat: "25/30 poena",
          datum: "10. nov 2026.",
        },
        k2: {
          status: "Položeno",
          rezultat: "26/30 poena",
          datum: "26. nov 2026.",
        },
        ispit: {
          status: "U toku",
          rezultat: "Ocena —",
          datum: "18. dec 2026.",
        },
      },
      {
        id: 6,
        predmet: "Operativni sistemi",
        sifra: "OS 301",
        k1: {
          status: "Položeno",
          rezultat: "27/30 poena",
          datum: "04. nov 2026.",
        },
        k2: {
          status: "Položeno",
          rezultat: "24/30 poena",
          datum: "25. nov 2026.",
        },
        ispit: {
          status: "Položeno",
          rezultat: "Ocena 9",
          datum: "01. dec 2026.",
        },
      },
    ];

    let projekti = [
      {
        id: 1,
        naziv: "Studentski portal",
        predmet: "Veb programiranje",
        rok: "10. dec 2026.",
        status: "U toku",
        ocena: "—",
      },
      {
        id: 2,
        naziv: "Sistem biblioteke",
        predmet: "Softversko inženjerstvo",
        rok: "15. dec 2026.",
        status: "U toku",
        ocena: "—",
      },
      {
        id: 3,
        naziv: "SQL analiza podataka",
        predmet: "Baze podataka",
        rok: "30. nov 2026.",
        status: "Završen",
        ocena: "10",
      },
    ];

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

    function openObavezaModal(rowId, kolona = "k1", isNewRow = false) {
      activeObRowId = isNewRow ? null : rowId;
      document.getElementById("obaveza-modal-title").textContent = isNewRow
        ? "Dodaj obavezu / predmet"
        : "Izmeni obavezu";

      if (!isNewRow) {
        const row = obaveze.find((r) => r.id === rowId);
        if (!row) return;
        document.getElementById("ob-predmet").value = row.predmet;
        document.getElementById("ob-sifra").value = row.sifra;
        document.getElementById("ob-kolona").value = kolona;
        document.getElementById("ob-status").value = row[kolona].status;
        document.getElementById("ob-rezultat").value = row[kolona].rezultat;
        document.getElementById("ob-datum").value = row[kolona].datum;
      } else {
        obForm.reset();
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
      ?.addEventListener("click", () => {
        openObavezaModal(null, "k1", true);
      });
    document
      .getElementById("close-obaveza-modal")
      ?.addEventListener("click", closeObavezaModal);
    document
      .getElementById("cancel-obaveza-modal")
      ?.addEventListener("click", closeObavezaModal);
    obModal?.addEventListener("click", (e) => {
      if (e.target === obModal) closeObavezaModal();
    });

    obForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const predmet = document.getElementById("ob-predmet").value.trim();
      const sifra = document.getElementById("ob-sifra").value.trim();
      const kolona = document.getElementById("ob-kolona").value;
      const cellData = {
        status: document.getElementById("ob-status").value,
        rezultat:
          document.getElementById("ob-rezultat").value.trim() || "— poena",
        datum:
          document.getElementById("ob-datum").value.trim() || "Nije zakazano",
      };

      if (activeObRowId !== null) {
        obaveze = obaveze.map((r) =>
          r.id === activeObRowId
            ? { ...r, predmet, sifra, [kolona]: cellData }
            : r,
        );
      } else {
        const nextId = obaveze.length
          ? Math.max(...obaveze.map((r) => r.id)) + 1
          : 1;
        const defaultCell = {
          status: "U toku",
          rezultat: "— poena",
          datum: "Nije zakazano",
        };
        obaveze.push({
          id: nextId,
          predmet,
          sifra,
          k1: { ...defaultCell },
          k2: { ...defaultCell },
          ispit: {
            status: "U toku",
            rezultat: "Ocena —",
            datum: "Nije zakazano",
          },
          [kolona]: cellData,
        });
      }

      closeObavezaModal();
      renderObaveze();
    });

    obavezeTbody.addEventListener("click", (e) => {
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
        obaveze = obaveze.map((r) => {
          if (r.id !== rowId) return r;
          return {
            ...r,
            [col]: {
              status: "U toku",
              rezultat: col === "ispit" ? "Ocena —" : "— poena",
              datum: "Nije zakazano",
            },
          };
        });
        renderObaveze();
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

    prForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("pr-naziv").value.trim(),
        predmet: document.getElementById("pr-predmet").value.trim(),
        rok: document.getElementById("pr-rok").value.trim(),
        status: document.getElementById("pr-status").value,
        ocena: document.getElementById("pr-ocena").value.trim() || "—",
      };

      if (editingProjekatId !== null) {
        projekti = projekti.map((p) =>
          p.id === editingProjekatId ? { ...p, ...payload } : p,
        );
      } else {
        const nextId = projekti.length
          ? Math.max(...projekti.map((p) => p.id)) + 1
          : 1;
        projekti.push({ id: nextId, ...payload });
      }

      closeProjekatModal();
      renderProjekti();
    });

    projektiTbody.addEventListener("click", (e) => {
      const editBtn = e.target.closest(".edit-pr");
      const delBtn = e.target.closest(".delete-pr");

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = projekti.find((p) => p.id === id);
        if (item) openProjekatModal(item);
      }

      if (delBtn) {
        const id = Number(delBtn.dataset.id);
        projekti = projekti.filter((p) => p.id !== id);
        renderProjekti();
      }
    });

    renderObaveze();
    renderProjekti();
  }

  // --- 4. NADOLAZEĆE OBAVEZE ---
  const deadlineListEl = document.getElementById("deadline-list");
  if (deadlineListEl) {
    const REF_DATE = new Date(2026, 11, 3); // 03. decembar 2026.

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

    let rokovi = [
      {
        id: 1,
        naziv: "Kolokvijum 2",
        predmet: "Baze podataka",
        tip: "Kolokvijum",
        dateStr: "2026-12-07",
        zavrseno: false,
      },
      {
        id: 2,
        naziv: "Predaja projekta",
        predmet: "Veb programiranje",
        tip: "Projekat",
        dateStr: "2026-12-10",
        zavrseno: false,
      },
      {
        id: 3,
        naziv: "Kolokvijum 2",
        predmet: "Matematika 2",
        tip: "Kolokvijum",
        dateStr: "2026-12-12",
        zavrseno: false,
      },
      {
        id: 4,
        naziv: "Odbrana projekta",
        predmet: "Softversko inženjerstvo",
        tip: "Projekat",
        dateStr: "2026-12-15",
        zavrseno: false,
      },
      {
        id: 5,
        naziv: "Završni ispit",
        predmet: "Računarske mreže",
        tip: "Ispit",
        dateStr: "2026-12-18",
        zavrseno: false,
      },
    ];

    let activeType = "Svi rokovi";
    let sortOrder = "asc";
    let editingRokId = null;

    function parseDate(dateStr) {
      const [y, m, d] = dateStr.split("-").map(Number);
      return new Date(y, m - 1, d);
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
                <span>${r.zavrseno ? "Završeno" : "Označeno završeno".replace("Označeno završeno", "Označi završeno")}</span>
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
        document.getElementById("rok-datum-iso").value = item.dateStr;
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

    rokForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("rok-naziv").value.trim(),
        tip: document.getElementById("rok-tip").value,
        predmet: document.getElementById("rok-predmet").value.trim(),
        dateStr: document.getElementById("rok-datum-iso").value,
      };

      if (editingRokId !== null) {
        rokovi = rokovi.map((r) =>
          r.id === editingRokId ? { ...r, ...payload } : r,
        );
      } else {
        const nextId = rokovi.length
          ? Math.max(...rokovi.map((r) => r.id)) + 1
          : 1;
        rokovi.push({ id: nextId, ...payload, zavrseno: false });
      }

      closeRokModal();
      renderRokovi();
    });

    deadlineListEl.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-toggle-id]");
      const editBtn = e.target.closest(".edit-rok");
      const delBtn = e.target.closest(".delete-rok");

      if (toggleBtn) {
        const id = Number(toggleBtn.dataset.toggleId);
        rokovi = rokovi.map((r) =>
          r.id === id ? { ...r, zavrseno: !r.zavrseno } : r,
        );
        renderRokovi();
      }

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = rokovi.find((r) => r.id === id);
        if (item) openRokModal(item);
      }

      if (delBtn) {
        const id = Number(delBtn.dataset.id);
        rokovi = rokovi.filter((r) => r.id !== id);
        renderRokovi();
      }
    });

    renderRokovi();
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
    };

    function showFeedback(el, message, isError = false) {
      if (!el) return;
      el.textContent = message;
      el.className = `feedback-banner ${isError ? "error" : "success"}`;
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

    personalForm.addEventListener("submit", (e) => {
      e.preventDefault();
      savedProfile = {
        ime: document.getElementById("prof-ime").value.trim(),
        prezime: document.getElementById("prof-prezime").value.trim(),
        grad: document.getElementById("prof-grad").value.trim(),
        drzava: document.getElementById("prof-drzava").value.trim(),
        fakultet: document.getElementById("prof-fakultet").value.trim(),
        smer: document.getElementById("prof-smer").value.trim(),
      };
      const fullName = `${savedProfile.ime} ${savedProfile.prezime}`.trim();
      document.getElementById("card-full-name").textContent = fullName;
      showFeedback(
        document.getElementById("personal-feedback"),
        "Lični i akademski podaci su sačuvani.",
        false,
      );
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
      reader.onload = () => {
        avatarPreview.innerHTML = `<img src="${reader.result}" alt="Profilna slika" />`;
        showFeedback(avatarFeedback, "Profilna slika je ažurirana.", false);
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

    securityForm?.addEventListener("submit", (e) => {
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

      if (newEmail) {
        document.getElementById("sec-current-email").value = newEmail;
      }

      document.getElementById("sec-new-email").value = "";
      document.getElementById("sec-new-password").value = "";
      document.getElementById("sec-confirm-password").value = "";
      document.getElementById("sec-current-password").value = "";

      showFeedback(
        securityFeedback,
        "Bezbednosna podešavanja su uspešno ažurirana.",
        false,
      );
    });
  }

  // --- 6. STRANICA PROJEKTI ---
  const projektiPageTbody = document.getElementById("projekti-page-tbody");
  if (projektiPageTbody) {
    let projektiList = [
      {
        id: 1,
        naziv: "Studentski portal",
        opis: "Korisnički interfejs i evidencija studentskih aktivnosti",
        predmet: "Veb programiranje",
        rok: "10. dec 2026.",
        status: "U toku",
        ocena: "—",
      },
      {
        id: 2,
        naziv: "Sistem biblioteke",
        opis: "Modelovanje domena, pozajmice i upravljanje fondom",
        predmet: "Softversko inženjerstvo",
        rok: "15. dec 2026.",
        status: "U toku",
        ocena: "—",
      },
      {
        id: 3,
        naziv: "SQL analiza podataka",
        opis: "Upiti, agregacije i izveštaji nad relacionom bazom",
        predmet: "Baze podataka",
        rok: "30. nov 2026.",
        status: "Završen",
        ocena: "10",
      },
    ];

    let activeProjFilter = "Svi";
    let projSearchQuery = "";
    let editingProjId = null;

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

    ppForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        naziv: document.getElementById("pp-naziv").value.trim(),
        predmet: document.getElementById("pp-predmet").value.trim(),
        opis: document.getElementById("pp-opis").value.trim(),
        rok: document.getElementById("pp-rok").value.trim(),
        status: document.getElementById("pp-status").value,
        ocena: document.getElementById("pp-ocena").value.trim() || "—",
      };

      if (editingProjId !== null) {
        projektiList = projektiList.map((p) =>
          p.id === editingProjId ? { ...p, ...payload } : p,
        );
      } else {
        const nextId = projektiList.length
          ? Math.max(...projektiList.map((p) => p.id)) + 1
          : 1;
        projektiList.push({ id: nextId, ...payload });
      }

      closeProjektiPageModal();
      renderProjektiPage();
    });

    projektiPageTbody.addEventListener("click", (e) => {
      const editBtn = e.target.closest(".edit-pp");
      const delBtn = e.target.closest(".delete-pp");

      if (editBtn) {
        const id = Number(editBtn.dataset.id);
        const item = projektiList.find((p) => p.id === id);
        if (item) openProjektiPageModal(item);
      }

      if (delBtn) {
        const id = Number(delBtn.dataset.id);
        projektiList = projektiList.filter((p) => p.id !== id);
        renderProjektiPage();
      }
    });

    renderProjektiPage();
  }
});
