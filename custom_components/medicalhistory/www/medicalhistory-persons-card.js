import {
  cardStyles,
  escapeHtml,
  applyCardConfig,
  cardGridOptions,
  inputValue,
  loadPersons,
  errorMessage,
  notifyUpdated,
  t,
  genderLabel,
  personDisplayLabel,
  visiblePersons,
  safeImageSource,
} from "./medicalhistory-common.js";

const fields = [
  { name: "name", label: "name", type: "text" },
  { name: "birth_date", label: "birth_date", type: "date" },
  { name: "image", label: "image", type: "text" },
];

const personStyles = `
  .medicalhistory-person-image { display: block; max-width: 280px; max-height: 180px; margin: 8px 0 12px; border-radius: 6px; object-fit: cover; }
`;

class MedicalHistoryPersonsCard extends HTMLElement {
  constructor() {
    super();
    this._persons = [];
    this._selectedId = "new";
    this._editingId = null;
    this._selectionInitialized = false;
    this._showArchived = false;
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
    return 6;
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
      if (!this._selectionInitialized) {
        this._selectionInitialized = true;
        this._selectedId = "new";
      }
      this._ensureSelection();
      this._render();
    } catch (error) {
      this._render();
      this._showStatus(errorMessage(this._hass, error), true);
    }
  }

  _visiblePersons() {
    return visiblePersons(this._persons, this._showArchived);
  }

  _ensureSelection() {
    if (this._selectedId !== "new" && !this._selectedPerson()) {
      const first = this._visiblePersons()[0];
      this._selectedId = first ? String(first.id) : "new";
    }
  }

  _selectedPerson() {
    return this._visiblePersons().find(
      (person) => String(person.id) === String(this._selectedId)
    );
  }

  _render() {
    if (!this._hass) return;
    const selected = this._selectedPerson();
    this._editingId = selected ? selected.id : null;
    const values = selected || {};
    const options = [
      `<option value="new" ${this._selectedId === "new" ? "selected" : ""}>${escapeHtml(t(this._hass, "new_person"))}</option>`,
      ...this._visiblePersons().map((person) => `
        <option value="${person.id}" ${String(person.id) === String(this._selectedId) ? "selected" : ""}>
          ${escapeHtml(personDisplayLabel(this._hass, person))}
        </option>`),
    ].join("");
    const formFields = fields.map((field) => `
      <div class="medicalhistory-field">
        <label for="medicalhistory-${field.name}">${escapeHtml(t(this._hass, field.label))}</label>
        <input id="medicalhistory-${field.name}" name="${field.name}" type="${field.type}"
          value="${escapeHtml(inputValue(values[field.name]))}">
      </div>`).join("");
    const genderOptions = ["", "m", "w", "d"].map((gender) => `
      <option value="${gender}" ${inputValue(values.gender) === gender ? "selected" : ""}>
        ${gender ? escapeHtml(genderLabel(this._hass, gender)) : "—"}
      </option>`).join("");
    const title = this._config?.title || t(this._hass, "persons_title");
    const statusClass = this._status.error
      ? "medicalhistory-status medicalhistory-status-error"
      : "medicalhistory-status";
    const recordCount = (selected?.medication_count || 0) + (selected?.vital_value_count || 0);
    const deleteButtons = selected ? `
      <button class="medicalhistory-danger" id="medicalhistory-delete-person" type="button">${escapeHtml(t(this._hass, "delete"))}</button>
      ${recordCount > 0 ? `<button class="medicalhistory-danger" id="medicalhistory-delete-person-records" type="button">${escapeHtml(t(this._hass, "delete_with_records"))}</button>` : ""}` : "";
    this.innerHTML = `
      <style>${cardStyles}${personStyles}</style>
      <div class="medicalhistory-card">
        <div class="medicalhistory-header"><h2>${escapeHtml(title)}</h2></div>
        <div class="medicalhistory-toolbar">
          <div class="medicalhistory-field">
            <label for="medicalhistory-person-select">${escapeHtml(t(this._hass, "select_person"))}</label>
            <select id="medicalhistory-person-select" class="medicalhistory-select">${options}</select>
          </div>
          <label class="medicalhistory-checkbox">
            <input id="medicalhistory-show-archived" type="checkbox" ${this._showArchived ? "checked" : ""}>
            ${escapeHtml(t(this._hass, "show_archived"))}
          </label>
        </div>
        ${this._visiblePersons().length === 0 ? `<div class="medicalhistory-empty">${escapeHtml(t(this._hass, "no_persons"))}</div>` : ""}
        <img id="medicalhistory-person-preview" class="medicalhistory-person-image" ${safeImageSource(values.image) ? `src="${escapeHtml(safeImageSource(values.image))}"` : "hidden"} alt="${escapeHtml(selected ? personDisplayLabel(this._hass, selected) : t(this._hass, "person"))}">
        <form id="medicalhistory-person-form" class="medicalhistory-form">
          ${formFields}
          <div class="medicalhistory-field">
            <label for="medicalhistory-gender">${escapeHtml(t(this._hass, "gender"))}</label>
            <select id="medicalhistory-gender" name="gender">${genderOptions}</select>
          </div>
          <div class="medicalhistory-field">
            <label for="medicalhistory-image-upload">${escapeHtml(t(this._hass, "image_upload"))}</label>
            <input id="medicalhistory-image-upload" type="file" accept="image/png,image/jpeg,image/gif,image/webp">
          </div>
          <div class="medicalhistory-field">
            <label class="medicalhistory-checkbox">
              <input name="archived" type="checkbox" ${values.archived ? "checked" : ""}>
              ${escapeHtml(t(this._hass, "archived"))}
            </label>
          </div>
          <div class="medicalhistory-actions">
            <button class="medicalhistory-primary" type="submit">${escapeHtml(t(this._hass, "save"))}</button>
            ${deleteButtons}
          </div>
        </form>
        <div class="${statusClass}" role="status">${escapeHtml(this._status.message)}</div>
      </div>`;
    this._bindEvents();
  }

  _bindEvents() {
    this.querySelector("#medicalhistory-person-select")?.addEventListener("change", (event) => {
      this._selectedId = event.target.value;
      this._status = { message: "", error: false };
      this._render();
    });
    this.querySelector("#medicalhistory-show-archived")?.addEventListener("change", (event) => {
      this._showArchived = event.target.checked;
      this._ensureSelection();
      this._render();
    });
    this.querySelector("#medicalhistory-person-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      this._save();
    });
    this.querySelector("#medicalhistory-delete-person")?.addEventListener("click", () => this._delete());
    this.querySelector("#medicalhistory-delete-person-records")?.addEventListener("click", () => this._delete(true));
    this.querySelector('[name="image"]')?.addEventListener("input", (event) => this._updatePersonPreview(event.target.value));
    this.querySelector("#medicalhistory-image-upload")?.addEventListener("change", (event) => this._uploadImage(event));
  }

  _updatePersonPreview(source) {
    const preview = this.querySelector("#medicalhistory-person-preview");
    if (!preview) return;
    const safeSource = safeImageSource(source);
    if (safeSource) {
      preview.src = safeSource;
      preview.hidden = false;
    } else {
      preview.hidden = true;
      preview.removeAttribute("src");
    }
  }

  _uploadImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      this._showStatus(t(this._hass, "image_too_large"), true);
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const input = this.querySelector('[name="image"]');
      if (input) input.value = reader.result;
      this._updatePersonPreview(reader.result);
    };
    reader.onerror = () => this._showStatus(t(this._hass, "error"), true);
    reader.readAsDataURL(file);
  }

  _formData() {
    const data = {};
    for (const field of fields) {
      const element = this.querySelector(`[name="${field.name}"]`);
      data[field.name] = element.value.trim() || null;
    }
    data.gender = this.querySelector('[name="gender"]').value || null;
    data.archived = this.querySelector('[name="archived"]').checked;
    return data;
  }

  async _save() {
    const editingId = this._editingId;
    const payload = this._formData();
    try {
      const saved = await this._hass.callWS({
        type: editingId ? "medicalhistory/person_update" : "medicalhistory/person_create",
        ...(editingId ? { person_id: editingId } : {}),
        ...payload,
      });
      this._selectedId = String(saved.id);
      this._editingId = saved.id;
      this._selectionInitialized = true;
      this._showStatus(t(this._hass, "saved"));
      notifyUpdated(this);
      await this._load();
    } catch (error) {
      this._showStatus(errorMessage(this._hass, error), true);
    }
  }

  async _delete(deleteRecords = false) {
    const selected = this._selectedPerson();
    if (!selected) return;
    const recordCount = (selected.medication_count || 0) + (selected.vital_value_count || 0);
    const message = deleteRecords
      ? t(this._hass, "confirm_delete_records_final")
      : recordCount > 0
        ? t(this._hass, "confirm_delete_with_records")
        : t(this._hass, "confirm_delete_person");
    if (!window.confirm(message)) return;
    try {
      const result = await this._hass.callWS({
        type: "medicalhistory/person_delete",
        person_id: selected.id,
        confirm: true,
        delete_records: deleteRecords,
      });
      this._selectedId = "new";
      this._editingId = null;
      const statusKey = result.action === "archived"
        ? "archived_person"
        : result.action === "deleted_with_records"
          ? "deleted_with_records"
          : "deleted_person";
      this._showStatus(t(this._hass, statusKey));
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

customElements.define("medicalhistory-persons-card", MedicalHistoryPersonsCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "medicalhistory-persons-card",
  name: "MedicalHistory: Personen",
  description: "Verwaltung der Personen",
});
