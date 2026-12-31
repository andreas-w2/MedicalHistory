import {
  cardStyles,
  escapeHtml,
  applyCardConfig,
  cardGridOptions,
  displayValue,
  inputValue,
  personThumbnail,
  loadPersons,
  loadMedication,
  errorMessage,
  notifyUpdated,
  numberValue,
  t,
  personDisplayLabel,
  visiblePersons,
} from "./medicalhistory-common.js";

const pencilIcon = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13 5l4 4"/></svg>`;
const trashIcon = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>`;

const sortColumns = [
  { key: "person_label", label: "person" },
  { key: "medication", label: "medication" },
  { key: "dosage", label: "dosage" },
  { key: "cycle", label: "cycle" },
  { key: "memo", label: "memo" },
];

const medicationStyles = `
  .medicalhistory-record-person { display: block; margin-top: 3px; font-size: 11px; opacity: .65; }
`;

class MedicalHistoryMedikationCard extends HTMLElement {
  constructor() {
    super();
    this._persons = [];
    this._entries = [];
    this._filters = { person_id: "", include_archived: false };
    this._showArchived = false;
    this._sort = { key: "id", direction: "desc" };
    this._editingId = null;
    this._status = { message: "", error: false };
    this._onUpdated = this._onUpdated.bind(this);
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = config || {};
    applyCardConfig(this, this._config);
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._loadStarted) {
      this._loadStarted = true;
      this._load();
    }
  }

  connectedCallback() {
    this.style.display = "block";
    applyCardConfig(this, this._config);
    window.addEventListener("medicalhistory-updated", this._onUpdated);
  }

  disconnectedCallback() {
    window.removeEventListener("medicalhistory-updated", this._onUpdated);
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return cardGridOptions(this._config);
  }

  _onUpdated(event) {
    if (event.detail?.source !== this) this._load();
  }

  async _load() {
    if (!this._hass) return;
    try {
      this._persons = await loadPersons(this._hass, true);
      this._ensureVisibleFilter();
      this._entries = await loadMedication(this._hass, this._filters);
      this._render();
    } catch (error) {
      this._render();
      this._showStatus(errorMessage(this._hass, error), true);
    }
  }

  async _loadEntries() {
    try {
      this._entries = await loadMedication(this._hass, this._filters);
      this._renderEntries();
    } catch (error) {
      this._showStatus(errorMessage(this._hass, error), true);
    }
  }

  _visiblePersons() {
    return visiblePersons(this._persons, this._showArchived);
  }

  _ensureVisibleFilter() {
    if (
      this._filters.person_id &&
      !this._visiblePersons().some(
        (person) => String(person.id) === String(this._filters.person_id)
      )
    ) {
      this._filters.person_id = "";
    }
  }

  _personOptions(selected, includeAll) {
    const options = [];
    if (includeAll) {
      options.push(`<option value="" ${!selected ? "selected" : ""}>${escapeHtml(t(this._hass, "all_persons"))}</option>`);
    } else {
      options.push(`<option value="" ${!selected ? "selected" : ""}>${escapeHtml(t(this._hass, "no_person"))}</option>`);
    }
    options.push(...this._visiblePersons().map((person) => `
      <option value="${person.id}" ${String(person.id) === String(selected) ? "selected" : ""}>
        ${escapeHtml(personDisplayLabel(this._hass, person))}
      </option>`));
    return options.join("");
  }

  _render() {
    if (!this._hass) return;
    const title = this._config?.title || t(this._hass, "medication_title");
    const statusClass = this._status.error
      ? "medicalhistory-status medicalhistory-status-error"
      : "medicalhistory-status";
    this.innerHTML = `
      <style>${cardStyles}${medicationStyles}</style>
      <div class="medicalhistory-card">
        <div class="medicalhistory-header"><h2>${escapeHtml(title)}</h2></div>
        <form id="medicalhistory-medication-form" class="medicalhistory-form">
          <div class="medicalhistory-field">
            <label for="medicalhistory-medication-person">${escapeHtml(t(this._hass, "person"))}</label>
            <select id="medicalhistory-medication-person" name="person_id">${this._personOptions("", false)}</select>
          </div>
          <div class="medicalhistory-field">
            <label for="medicalhistory-medication-name">${escapeHtml(t(this._hass, "medication"))}</label>
            <input id="medicalhistory-medication-name" name="medication" type="text">
          </div>
          <div class="medicalhistory-field">
            <label for="medicalhistory-medication-dosage">${escapeHtml(t(this._hass, "dosage"))}</label>
            <input id="medicalhistory-medication-dosage" name="dosage" type="text">
          </div>
          <div class="medicalhistory-field">
            <label for="medicalhistory-medication-cycle">${escapeHtml(t(this._hass, "cycle"))}</label>
            <input id="medicalhistory-medication-cycle" name="cycle" type="text">
          </div>
          <div class="medicalhistory-field">
            <label for="medicalhistory-medication-memo">${escapeHtml(t(this._hass, "memo"))}</label>
            <input id="medicalhistory-medication-memo" name="memo" type="text">
          </div>
          <div class="medicalhistory-actions">
            <button id="medicalhistory-medication-submit" class="medicalhistory-primary" type="submit">${escapeHtml(t(this._hass, "save"))}</button>
            <button id="medicalhistory-cancel-edit" class="medicalhistory-secondary" type="button" hidden>${escapeHtml(t(this._hass, "cancel"))}</button>
          </div>
        </form>
        <div class="medicalhistory-filters">
          <div class="medicalhistory-filter">
            <label for="medicalhistory-filter-person">${escapeHtml(t(this._hass, "filter_person"))}</label>
            <select id="medicalhistory-filter-person">${this._personOptions(this._filters.person_id, true)}</select>
          </div>
          <label class="medicalhistory-checkbox">
            <input id="medicalhistory-show-archived" type="checkbox" ${this._showArchived ? "checked" : ""}>
            ${escapeHtml(t(this._hass, "show_archived"))}
          </label>
        </div>
        <div id="medicalhistory-entries"></div>
        <div class="${statusClass}" role="status">${escapeHtml(this._status.message)}</div>
      </div>`;
    this._bindEvents();
    this._renderEntries();
  }

  _bindEvents() {
    this.querySelector("#medicalhistory-medication-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      this._save();
    });
    this.querySelector("#medicalhistory-cancel-edit")?.addEventListener("click", () => this._resetForm());
    this.querySelector("#medicalhistory-show-archived")?.addEventListener("change", (event) => {
      this._showArchived = event.target.checked;
      this._filters.include_archived = this._showArchived;
      this._ensureVisibleFilter();
      this._load();
    });
    this.querySelector("#medicalhistory-filter-person")?.addEventListener("change", (event) => {
      this._filters.person_id = event.target.value ? Number(event.target.value) : "";
      this._loadEntries();
    });
  }

  _sortHeader(key, label) {
    const active = this._sort.key === key;
    const arrow = active ? (this._sort.direction === "asc" ? "▲" : "▼") : "↕";
    return `<th><button type="button" class="medicalhistory-sort-button" data-sort="${key}">${escapeHtml(label)} <span class="medicalhistory-sort-arrow" aria-hidden="true">${arrow}</span></button></th>`;
  }

  _sortedEntries() {
    const { key, direction } = this._sort;
    const isEmpty = (value) => value === null || value === undefined || value === "";
    return [...this._entries].sort((a, b) => {
      const aValue = a[key];
      const bValue = b[key];
      if (isEmpty(aValue) && isEmpty(bValue)) return 0;
      if (isEmpty(aValue)) return 1;
      if (isEmpty(bValue)) return -1;
      const comparison =
        typeof aValue === "number" && typeof bValue === "number"
          ? aValue - bValue
          : String(aValue).localeCompare(String(bValue), undefined, {
              numeric: true,
              sensitivity: "base",
            });
      return direction === "asc" ? comparison : -comparison;
    });
  }

  _changeSort(key) {
    if (this._sort.key === key) {
      this._sort.direction = this._sort.direction === "asc" ? "desc" : "asc";
    } else {
      this._sort = { key, direction: "asc" };
    }
    this._renderEntries();
  }

  _renderEntries() {
    const container = this.querySelector("#medicalhistory-entries");
    if (!container) return;
    const entries = this._sortedEntries();
    if (entries.length === 0) {
      container.innerHTML = `<div class="medicalhistory-empty">${escapeHtml(t(this._hass, "no_medication"))}</div>`;
      return;
    }
    const rows = entries
      .map(
        (entry) => `
      <tr>
        <td>${personThumbnail(this._persons, entry.person_id)}${escapeHtml(displayValue(entry.person_label))}</td>
        <td>${escapeHtml(displayValue(entry.medication))}</td>
        <td>${escapeHtml(displayValue(entry.dosage))}</td>
        <td>${escapeHtml(displayValue(entry.cycle))}</td>
        <td>${escapeHtml(displayValue(entry.memo))}</td>
        <td class="medicalhistory-row-actions">
          <button type="button" class="medicalhistory-icon-button" data-entry-action="edit" data-entry-id="${entry.id}" title="${escapeHtml(t(this._hass, "edit"))}" aria-label="${escapeHtml(t(this._hass, "edit"))}">${pencilIcon}</button>
          <button type="button" class="medicalhistory-icon-button medicalhistory-delete-entry" data-entry-action="delete" data-entry-id="${entry.id}" title="${escapeHtml(t(this._hass, "delete"))}" aria-label="${escapeHtml(t(this._hass, "delete"))}">${trashIcon}</button>
        </td>
      </tr>`
      )
      .join("");
    const headers = sortColumns
      .map((column) => this._sortHeader(column.key, t(this._hass, column.label)))
      .join("");
    container.innerHTML = `
      <div class="medicalhistory-table-wrap">
        <table class="medicalhistory-table">
          <thead><tr>${headers}<th>${escapeHtml(t(this._hass, "actions"))}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
    this._bindEntryActions();
  }

  _bindEntryActions() {
    this.querySelectorAll("[data-sort]").forEach((button) => {
      button.addEventListener("click", () => this._changeSort(button.dataset.sort));
    });
    this.querySelectorAll("[data-entry-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const entry = this._entries.find(
          (item) => String(item.id) === button.dataset.entryId
        );
        if (!entry) return;
        if (button.dataset.entryAction === "edit") {
          this._editEntry(entry);
        } else {
          this._deleteEntry(entry);
        }
      });
    });
  }

  _editEntry(entry) {
    this._editingId = entry.id;
    const form = this.querySelector("#medicalhistory-medication-form");
    const values = {
      person_id: entry.person_id,
      medication: entry.medication,
      dosage: entry.dosage,
      cycle: entry.cycle,
      memo: entry.memo,
    };
    for (const [name, value] of Object.entries(values)) {
      const element = form.elements.namedItem(name);
      if (element) element.value = value ?? "";
    }
    const submit = this.querySelector("#medicalhistory-medication-submit");
    if (submit) submit.textContent = t(this._hass, "save");
    const cancel = this.querySelector("#medicalhistory-cancel-edit");
    if (cancel) cancel.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  _resetForm() {
    this._editingId = null;
    const form = this.querySelector("#medicalhistory-medication-form");
    if (form) form.reset();
    const submit = this.querySelector("#medicalhistory-medication-submit");
    if (submit) submit.textContent = t(this._hass, "save");
    const cancel = this.querySelector("#medicalhistory-cancel-edit");
    if (cancel) cancel.hidden = true;
  }

  _formData() {
    const form = this.querySelector("#medicalhistory-medication-form");
    const value = (name) => form.elements.namedItem(name).value;
    const text = (name) => value(name).trim() || null;
    return {
      person_id: numberValue(value("person_id")),
      medication: text("medication"),
      dosage: text("dosage"),
      cycle: text("cycle"),
      memo: text("memo"),
    };
  }

  async _save() {
    const editingId = this._editingId;
    const payload = this._formData();
    try {
      if (editingId) {
        await this._hass.callWS({
          type: "medicalhistory/medication_update",
          medication_id: editingId,
          ...payload,
        });
      } else {
        await this._hass.callWS({
          type: "medicalhistory/medication_create",
          ...payload,
        });
      }
      this._editingId = null;
      this._showStatus(t(this._hass, "saved"));
      notifyUpdated(this);
      await this._load();
    } catch (error) {
      this._showStatus(errorMessage(this._hass, error), true);
    }
  }

  async _deleteEntry(entry) {
    if (!window.confirm(t(this._hass, "confirm_delete_medication"))) return;
    try {
      await this._hass.callWS({
        type: "medicalhistory/medication_delete",
        medication_id: entry.id,
        confirm: true,
      });
      if (this._editingId === entry.id) this._resetForm();
      this._showStatus(t(this._hass, "deleted_medication"));
      notifyUpdated(this);
      await this._load();
    } catch (error) {
      this._showStatus(errorMessage(this._hass, error), true);
    }
  }

  _showStatus(message, error = false) {
    this._status = { message, error };
    const element = this.querySelector(".medicalhistory-status");
    if (element) {
      element.textContent = message;
      element.className = error
        ? "medicalhistory-status medicalhistory-status-error"
        : "medicalhistory-status";
    }
  }
}

customElements.define(
  "medicalhistory-medikation-card",
  MedicalHistoryMedikationCard
);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "medicalhistory-medikation-card",
  name: "MedicalHistory: Medikation",
  description: "Erfassung, Sortierung, Bearbeiten und Löschen von Medikationseinträgen",
});
