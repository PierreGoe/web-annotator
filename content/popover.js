// Floating "add/edit note" popover, rendered in a closed Shadow DOM attached
// directly to <html> so page CSS can never leak in (or the popover's CSS leak out),
// and so it survives a page that clears/replaces its own <body>.
(function () {
  const { CATEGORIES, PRIORITIES, DEFAULT_PRIORITY } = window.WA.Constants;
  const t = window.WA.I18n.t;

  let hostEl = null;
  let shadow = null;
  let onSave = null;
  let onDelete = null;

  const LOGO_SVG = `
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="6" fill="#1E2340"/>
      <rect x="-3" y="14.5" width="30" height="6.4" rx="2.4" fill="#FFC94D" transform="rotate(-7 12 17.5)"/>
      <text x="12" y="16.6" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="13" fill="#ffffff">A</text>
    </svg>
  `;

  function ensureHost() {
    if (hostEl) return;
    hostEl = document.createElement("div");
    hostEl.style.position = "fixed";
    hostEl.style.top = "0";
    hostEl.style.left = "0";
    hostEl.style.zIndex = "2147483647";
    hostEl.style.display = "none";
    document.documentElement.appendChild(hostEl);
    shadow = hostEl.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        * { box-sizing: border-box; }
        .wa-card {
          position: absolute;
          width: 300px;
          background: #FFFFFF;
          border: 1px solid #E4E4EC;
          border-radius: 12px;
          box-shadow: 0 12px 32px rgba(20, 22, 40, 0.18), 0 2px 6px rgba(20, 22, 40, 0.08);
          font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
          color: #1B1E2B;
          overflow: hidden;
        }
        .wa-header {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 10px 14px;
          border-bottom: 1px solid #EFEFF5;
          background: #FAFAFD;
        }
        .wa-brand { font-weight: 700; font-size: 12.5px; color: #1E2340; letter-spacing: 0.01em; }
        .wa-sub { margin-left: auto; font-size: 10.5px; color: #9497A6; text-transform: uppercase; letter-spacing: 0.04em; }
        .wa-body { padding: 12px 14px 14px; }
        label {
          display: block; font-size: 10.5px; font-weight: 600; color: #6B7280;
          text-transform: uppercase; letter-spacing: 0.035em; margin-bottom: 4px;
        }
        .wa-field { margin-bottom: 10px; }
        .wa-hint { font-size: 11px; color: #9497A6; margin: -2px 0 6px; text-transform: none; letter-spacing: 0; }
        input[type="text"], textarea, select {
          width: 100%; border-radius: 7px; border: 1px solid #DCDEE7; background: #FFFFFF;
          color: #1B1E2B; padding: 7px 9px; font: inherit; resize: vertical;
        }
        input[type="text"]:focus, textarea:focus, select:focus {
          outline: none; border-color: #6C5DD3; box-shadow: 0 0 0 3px rgba(108, 93, 211, 0.15);
        }
        select { appearance: none; background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="6"><path d="M0 0l5 6 5-6z" fill="%236B7280"/></svg>'); background-repeat: no-repeat; background-position: right 10px center; padding-right: 26px; }
        .wa-priority-group { display: flex; gap: 5px; }
        .wa-priority-btn {
          flex: 1; display: flex; align-items: center; justify-content: center; gap: 4px;
          border: 1px solid #DCDEE7; border-radius: 7px; background: #FFFFFF; color: #4B5060;
          padding: 6px 4px; font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer;
        }
        .wa-priority-btn.active { border-width: 1.5px; font-weight: 700; }
        .wa-actions { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
        button { border: none; border-radius: 7px; padding: 7px 12px; font: inherit; font-weight: 600; cursor: pointer; transition: opacity 0.15s; }
        button:hover { opacity: 0.88; }
        .wa-save { background: #6C5DD3; color: white; margin-left: auto; }
        .wa-delete { background: #FDECEC; color: #DC2626; }
        .wa-cancel { background: transparent; color: #6B7280; }
      </style>
      <div class="wa-card">
        <div class="wa-header">
          ${LOGO_SVG}
          <span class="wa-brand">Annota</span>
          <span class="wa-sub" data-role="mode-label">${t("popoverNewNote")}</span>
        </div>
        <div class="wa-body">
          <div class="wa-field">
            <label>${t("titleFieldLabel")}</label>
            <input type="text" class="wa-title" placeholder="${t("titleFieldPlaceholder")}" />
          </div>
          <div class="wa-field">
            <label>${t("typeFieldLabel")}</label>
            <select class="wa-category">
              ${CATEGORIES.map((c) => `<option value="${c.value}">${c.label}</option>`).join("")}
            </select>
          </div>
          <div class="wa-field">
            <label>${t("descriptionFieldLabel")}</label>
            <textarea class="wa-note" rows="3" placeholder="${t("descriptionFieldPlaceholder")}"></textarea>
          </div>
          <div class="wa-field">
            <label>${t("replacementFieldLabel")}</label>
            <input type="text" class="wa-replacement" placeholder="${t("replacementFieldPlaceholder")}" />
          </div>
          <div class="wa-field">
            <label>${t("importanceFieldLabel")}</label>
            <div class="wa-hint">${t("importanceFieldHint")}</div>
            <div class="wa-priority-group" role="radiogroup">
              ${PRIORITIES.map(
                (p) => `<button type="button" class="wa-priority-btn" data-value="${p.value}">${p.dot} ${p.label}</button>`
              ).join("")}
            </div>
          </div>
          <div class="wa-actions">
            <button class="wa-delete" type="button">${t("deleteAction")}</button>
            <button class="wa-cancel" type="button">${t("cancelAction")}</button>
            <button class="wa-save" type="button">${t("saveAction")}</button>
          </div>
        </div>
      </div>
    `;

    const priorityGroup = shadow.querySelector(".wa-priority-group");
    priorityGroup.dataset.value = DEFAULT_PRIORITY;
    priorityGroup.querySelectorAll(".wa-priority-btn").forEach((btn) => {
      btn.addEventListener("click", () => setPriority(btn.dataset.value));
    });

    shadow.querySelector(".wa-cancel").addEventListener("click", hide);
    shadow.querySelector(".wa-save").addEventListener("click", () => {
      const note = shadow.querySelector(".wa-note").value.trim();
      if (!note) return;
      const payload = {
        title: shadow.querySelector(".wa-title").value.trim() || null,
        category: shadow.querySelector(".wa-category").value,
        note,
        suggestedReplacement: shadow.querySelector(".wa-replacement").value.trim() || null,
        priority: priorityGroup.dataset.value,
      };
      const save = onSave;
      hide();
      if (save) save(payload);
    });
    shadow.querySelector(".wa-delete").addEventListener("click", () => {
      const del = onDelete;
      hide();
      if (del) del();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && hostEl.style.display !== "none") hide();
    });
  }

  function setPriority(value) {
    const priority = window.WA.Constants.PRIORITIES_BY_VALUE[value] ? value : DEFAULT_PRIORITY;
    const group = shadow.querySelector(".wa-priority-group");
    group.dataset.value = priority;
    group.querySelectorAll(".wa-priority-btn").forEach((btn) => {
      const active = btn.dataset.value === priority;
      btn.classList.toggle("active", active);
      const color = window.WA.Constants.PRIORITIES_BY_VALUE[btn.dataset.value].color;
      btn.style.borderColor = active ? color : "#DCDEE7";
      btn.style.color = active ? color : "#4B5060";
      btn.style.background = active ? `${color}1A` : "#FFFFFF";
    });
  }

  // rect: a viewport-relative DOMRect (from range.getBoundingClientRect()).
  function show(rect, { existing = null, onSave: save, onDelete: del } = {}) {
    ensureHost();
    onSave = save;
    onDelete = del;
    const card = shadow.querySelector(".wa-card");
    // hostEl is position:fixed at the viewport origin, so viewport coords map directly.
    card.style.top = `${rect.bottom + 8}px`;
    card.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 316))}px`;

    shadow.querySelector(".wa-title").value = existing?.title || "";
    shadow.querySelector(".wa-category").value = existing?.category || CATEGORIES[0].value;
    shadow.querySelector(".wa-note").value = existing?.note || "";
    shadow.querySelector(".wa-replacement").value = existing?.suggestedReplacement || "";
    shadow.querySelector(".wa-delete").style.display = existing ? "" : "none";
    shadow.querySelector('[data-role="mode-label"]').textContent = existing ? t("popoverEditNote") : t("popoverNewNote");
    setPriority(existing?.priority || DEFAULT_PRIORITY);

    hostEl.style.display = "block";
    shadow.querySelector(".wa-note").focus();
  }

  function hide() {
    if (hostEl) hostEl.style.display = "none";
  }

  window.WA = window.WA || {};
  window.WA.Popover = { show, hide };
})();
