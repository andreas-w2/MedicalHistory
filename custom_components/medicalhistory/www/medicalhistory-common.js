const translations = {
  de: {
    persons_title: "Personen",
    medication_title: "Medikation",
    vital_values_title: "Vitalwerte",
    diagrams_title: "Vitalwerte-Diagramme",
    new_person: "Neue Person",
    select_person: "Person auswählen",
    no_person: "Keine Person",
    all_persons: "Alle Personen",
    save: "Speichern",
    delete: "Löschen",
    edit: "Bearbeiten",
    cancel: "Abbrechen",
    actions: "Aktionen",
    confirm_delete_person: "Person wirklich löschen?",
    confirm_delete_medication: "Medikationseintrag wirklich löschen?",
    confirm_delete_vital_value: "Vitalwerte-Eintrag wirklich löschen?",
    deleted_person: "Person gelöscht.",
    deleted_medication: "Medikationseintrag gelöscht.",
    deleted_vital_value: "Vitalwerte-Eintrag gelöscht.",
    archived_person: "Person archiviert.",
    name: "Name",
    gender: "Geschlecht",
    gender_m: "Männlich",
    gender_w: "Weiblich",
    gender_d: "Divers",
    birth_date: "Geburtsdatum",
    image: "Bild-URL",
    image_upload: "Bild hochladen (max. 2 MB)",
    image_too_large: "Das Bild ist größer als 2 MB.",
    archived: "Archiviert",
    show_archived: "Archivierte anzeigen",
    medication: "Medikament",
    dosage: "Dosierung",
    cycle: "Einnahmezyklus",
    memo: "Memo",
    date: "Datum",
    temperature: "Temperatur",
    pulse: "Puls",
    spo2: "SpO2",
    blood_sugar: "Blutzucker",
    weight: "Gewicht",
    blood_pressure: "Blutdruck",
    general_condition: "Allgemeinzustand",
    person: "Person",
    no_persons: "Keine Personen vorhanden.",
    no_medication: "Keine Medikationseinträge vorhanden.",
    no_vital_values: "Keine Vitalwerte-Einträge vorhanden.",
    loading: "Lade …",
    saved: "Gespeichert.",
    error: "Fehler",
    filter_person: "Person filtern",
    filter_date_from: "Datum von",
    filter_date_to: "Datum bis",
    all_values: "Alle Werte",
    chart_temperature: "Temperatur",
    chart_pulse: "Puls",
    chart_spo2: "SpO2",
    chart_blood_sugar: "Blutzucker",
    chart_weight: "Gewicht",
    chart_blood_pressure: "Blutdruck",
    chart_metrics: "Diagramm-Werte",
    filter_time_today: "Heute",
    filter_time_24h: "24 Stunden",
    filter_time_7d: "7 Tage",
    filter_time_1month: "1 Monat",
    filter_time_all: "Alles",
    filter_time_range: "Zeitraum",
    no_chart_data: "Keine Daten für diese Auswahl.",
    delete_with_records: "Person und Einträge löschen",
    confirm_delete_records_final: "Person und alle zugehörigen Einträge endgültig löschen? Dies kann nicht rückgängig gemacht werden.",
    deleted_with_records: "Person und zugehörige Einträge gelöscht.",
    confirm_delete_with_records: "Die Person hat Einträge und wird archiviert. Fortfahren?",
    export_csv: "CSV exportieren",
    export_started: "CSV-Download wurde gestartet.",
  },
  en: {
    persons_title: "Persons",
    medication_title: "Medication",
    vital_values_title: "Vital Values",
    diagrams_title: "Vital Signs Charts",
    new_person: "New person",
    select_person: "Select person",
    no_person: "No person",
    all_persons: "All persons",
    save: "Save",
    delete: "Delete",
    edit: "Edit",
    cancel: "Cancel",
    actions: "Actions",
    confirm_delete_person: "Delete this person?",
    confirm_delete_medication: "Delete this medication entry?",
    confirm_delete_vital_value: "Delete this vital values entry?",
    deleted_person: "Person deleted.",
    deleted_medication: "Medication entry deleted.",
    deleted_vital_value: "Vital values entry deleted.",
    archived_person: "Person archived.",
    name: "Name",
    gender: "Gender",
    gender_m: "Male",
    gender_w: "Female",
    gender_d: "Diverse",
    birth_date: "Date of birth",
    image: "Image URL",
    image_upload: "Upload image (max. 2 MB)",
    image_too_large: "The image is larger than 2 MB.",
    archived: "Archived",
    show_archived: "Show archived",
    medication: "Medication",
    dosage: "Dosage",
    cycle: "Intake cycle",
    memo: "Memo",
    date: "Date",
    temperature: "Temperature",
    pulse: "Pulse",
    spo2: "SpO2",
    blood_sugar: "Blood sugar",
    weight: "Weight",
    blood_pressure: "Blood pressure",
    general_condition: "General condition",
    person: "Person",
    no_persons: "No persons available.",
    no_medication: "No medication entries available.",
    no_vital_values: "No vital values entries available.",
    loading: "Loading …",
    saved: "Saved.",
    error: "Error",
    filter_person: "Filter by person",
    filter_date_from: "Date from",
    filter_date_to: "Date to",
    all_values: "All values",
    chart_temperature: "Temperature",
    chart_pulse: "Pulse",
    chart_spo2: "SpO2",
    chart_blood_sugar: "Blood sugar",
    chart_weight: "Weight",
    chart_blood_pressure: "Blood pressure",
    chart_metrics: "Chart values",
    filter_time_today: "Today",
    filter_time_24h: "24 hours",
    filter_time_7d: "7 days",
    filter_time_1month: "1 month",
    filter_time_all: "All",
    filter_time_range: "Time range",
    no_chart_data: "No data for this selection.",
    delete_with_records: "Delete person and entries",
    confirm_delete_records_final: "Permanently delete the person and all associated entries? This cannot be undone.",
    deleted_with_records: "Person and associated entries deleted.",
    confirm_delete_with_records: "This person has entries and will be archived. Continue?",
    export_csv: "Export CSV",
    export_started: "CSV download started.",
  },
};

export function language(hass) {
  const value = hass?.language || hass?.locale?.language || "de";
  const lang = String(value).toLowerCase().split("-")[0];
  return translations[lang] ? lang : "de";
}

export function t(hass, key, variables = {}) {
  const lang = language(hass);
  let value = translations[lang]?.[key] || translations.de[key] || key;
  for (const [name, replacement] of Object.entries(variables)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}

export function genderLabel(hass, gender) {
  if (!gender) return "";
  return t(hass, `gender_${gender}`);
}

export function personLabel(person) {
  if (!person) return "";
  return person.name || `#${person.id}`;
}

export function personDisplayLabel(hass, person) {
  const label = personLabel(person);
  return person.archived ? `${label} (${t(hass, "archived")})` : label;
}

export function visiblePersons(persons, showArchived) {
  return persons.filter((person) => showArchived || !person.archived);
}

export function fullWidthGridOptions() {
  return { columns: "full", rows: "auto" };
}

export function applyCardConfig(card, config = {}) {
  const background = config.background_color ?? config.backgroundColor;
  if (background) {
    card.style.setProperty("--medicalhistory-background", background);
    card.style.backgroundColor = background;
  } else {
    card.style.removeProperty("--medicalhistory-background");
    card.style.removeProperty("background-color");
  }
  const width = config.width ?? config.card_width ?? "100%";
  card.style.width = width === "full" ? "100%" : String(width);
}

export function cardGridOptions(config = {}) {
  const columns = config.grid_columns ?? config.gridColumns;
  if (columns !== undefined && columns !== null && columns !== "") {
    return { columns, rows: "auto" };
  }
  const width = config.width ?? config.card_width;
  if (typeof width === "string" && width.endsWith("%")) {
    const percent = Number.parseFloat(width);
    if (percent > 0 && percent < 100) {
      return {
        columns: Math.max(1, Math.min(12, Math.round((percent / 100) * 12))),
        rows: "auto",
      };
    }
  }
  return fullWidthGridOptions();
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function displayValue(value) {
  return value === null || value === undefined ? "" : String(value);
}

export function inputValue(value) {
  return value === null || value === undefined ? "" : String(value);
}

export function numberValue(value) {
  if (value === "" || value === null || value === undefined) return null;
  return Number(value);
}

export function formatNumber(value, maxDecimals = null, asInteger = false) {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  if (asInteger) return String(Math.round(num));
  if (maxDecimals !== null) {
    return String(Number(num.toFixed(maxDecimals)));
  }
  return String(num);
}

export function formatTemperature(value) {
  return formatNumber(value, 1);
}

export function formatPulse(value) {
  return formatNumber(value, null, true);
}

export function formatSpo2(value) {
  return formatNumber(value, null, true);
}

export function formatBloodSugar(value) {
  return formatNumber(value, 2);
}

export function formatWeight(value) {
  return formatNumber(value, 2);
}

export function formatBloodPressure(value) {
  if (value === null || value === undefined || value === "") return "";
  const str = String(value).replace(/\s/g, "");
  const match = str.match(/^(\d+(?:[.,]\d+)?)\/(\d+(?:[.,]\d+)?)$/);
  if (match) {
    const sys = Math.round(Number(match[1].replace(",", ".")));
    const dia = Math.round(Number(match[2].replace(",", ".")));
    return `${sys}/${dia}`;
  }
  return str.slice(0, 7);
}

export function timeRangeToDates(range) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  switch (range) {
    case "today":
      return { date_from: today, date_to: today };
    case "24h": {
      const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      return { date_from: from.toISOString().slice(0, 10), date_to: today };
    }
    case "7d": {
      const from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { date_from: from.toISOString().slice(0, 10), date_to: today };
    }
    case "1month": {
      const from = new Date(now);
      from.setMonth(from.getMonth() - 1);
      return { date_from: from.toISOString().slice(0, 10), date_to: today };
    }
    case "all":
    default:
      return { date_from: "", date_to: "" };
  }
}

export function personThumbnail(persons, personId) {
  if (personId === null || personId === undefined) return "";
  const person = persons.find((p) => String(p.id) === String(personId));
  if (!person || !person.image) return "";
  const src = safeImageSource(person.image);
  if (!src) return "";
  return `<img src="${escapeHtml(src)}" class="medicalhistory-person-thumb" alt="">`;
}

export function today() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function nowLocalInput() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function formatDateTime(value) {
  if (!value) return "";
  return String(value).replace("T", " ").slice(0, 16);
}

export function downloadCsv(filename, content, contentType) {
  const blob = new Blob([content], { type: contentType || "text/csv; charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "export.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function loadPersons(hass, includeArchived = false) {
  return hass.callWS({
    type: "medicalhistory/persons_list",
    include_archived: includeArchived === true,
  });
}

export async function loadMedication(hass, filters = {}) {
  return hass.callWS({
    type: "medicalhistory/medication_list",
    person_id: filters.person_id || null,
    include_archived: filters.include_archived === true,
  });
}

export async function loadVitalValues(hass, filters = {}) {
  return hass.callWS({
    type: "medicalhistory/vital_values_list",
    person_id: filters.person_id || null,
    date_from: filters.date_from || null,
    date_to: filters.date_to || null,
    include_archived: filters.include_archived === true,
  });
}

export function errorMessage(hass, error) {
  return error?.message || error?.error?.message || t(hass, "error");
}

export function notifyUpdated(source) {
  window.dispatchEvent(
    new CustomEvent("medicalhistory-updated", { detail: { source } })
  );
}

export function safeImageSource(value) {
  if (typeof value !== "string" || !value) return "";
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) return value;
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(value)) return value;
  return "";
}

export const cardStyles = `
  .medicalhistory-card { display: block; width: 100%; background: var(--medicalhistory-background, var(--card-background-color, #fff)); }
  .medicalhistory-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
  .medicalhistory-header h2 { margin: 0; font-size: 20px; font-weight: 500; }
  .medicalhistory-toolbar, .medicalhistory-actions, .medicalhistory-filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
  .medicalhistory-toolbar { margin-bottom: 12px; }
  .medicalhistory-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin-bottom: 12px; }
  .medicalhistory-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .medicalhistory-field label, .medicalhistory-filter label { font-size: 12px; opacity: .75; }
  .medicalhistory-field input, .medicalhistory-field select, .medicalhistory-filter select, .medicalhistory-select {
    box-sizing: border-box; width: 100%; min-height: 40px; padding: 8px; border: 1px solid var(--divider-color, #bdbdbd);
    border-radius: 4px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #212121); font: inherit;
  }
  .medicalhistory-field textarea { box-sizing: border-box; width: 100%; min-height: 60px; padding: 8px; border: 1px solid var(--divider-color, #bdbdbd);
    border-radius: 4px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #212121); font: inherit; resize: vertical; }
  .medicalhistory-checkbox { display: flex; align-items: center; gap: 8px; min-height: 40px; }
  .medicalhistory-actions { margin-top: 4px; }
  .medicalhistory-filters { margin: 12px 0; }
  .medicalhistory-filter { display: flex; flex-direction: column; gap: 4px; min-width: 180px; flex: 1; }
  button { min-height: 40px; padding: 8px 14px; border: 0; border-radius: 4px; cursor: pointer; font: inherit; }
  .medicalhistory-primary { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
  .medicalhistory-secondary { background: var(--secondary-background-color, #eee); color: var(--primary-text-color, #212121); }
  .medicalhistory-danger { background: var(--error-color, #b00020); color: #fff; }
  .medicalhistory-status { min-height: 20px; margin: 8px 0; font-size: 13px; }
  .medicalhistory-status-error { color: var(--error-color, #b00020); }
  .medicalhistory-table-wrap { overflow-x: auto; }
  .medicalhistory-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .medicalhistory-table th, .medicalhistory-table td { padding: 8px; border-bottom: 1px solid var(--divider-color, #e0e0e0); text-align: left; vertical-align: top; }
  .medicalhistory-table th { opacity: .75; white-space: nowrap; }
  .medicalhistory-empty { padding: 16px 0; opacity: .7; }
  .medicalhistory-sort-button { padding: 0; border: 0; background: transparent; color: inherit; font: inherit; font-weight: inherit; text-align: left; cursor: pointer; }
  .medicalhistory-sort-arrow { display: inline-block; margin-left: 4px; font-size: 11px; }
  .medicalhistory-row-actions { white-space: nowrap; }
  .medicalhistory-icon-button { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; min-height: 32px; padding: 4px; border: 0; border-radius: 4px; background: transparent; color: var(--primary-color, #03a9f4); cursor: pointer; }
  .medicalhistory-icon-button:hover { background: var(--secondary-background-color, #eee); }
  .medicalhistory-delete-entry { color: var(--error-color, #b00020); }
  .medicalhistory-person-thumb { display: inline-block; width: 24px; height: 24px; border-radius: 50%; object-fit: cover; margin-right: 6px; vertical-align: middle; }
  @media (max-width: 600px) { .medicalhistory-form { grid-template-columns: 1fr; } }
`;
