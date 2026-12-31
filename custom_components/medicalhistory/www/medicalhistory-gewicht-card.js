import {
  cardStyles,
  escapeHtml,
  applyCardConfig,
  cardGridOptions,
  loadPersons,
  loadVitalValues,
  errorMessage,
  t,
  personDisplayLabel,
  visiblePersons,
} from "./medicalhistory-common.js";

const palette = ["#03a9f4", "#4caf50", "#ff9800", "#9c27b0"];

const gewichtStyles = `
  .medicalhistory-chart { display: block; width: 100%; height: auto; min-height: 300px; margin-bottom: 16px; }
  .medicalhistory-chart text { fill: var(--primary-text-color, #212121); font-size: 12px; }
  .medicalhistory-chart .medicalhistory-grid { stroke: var(--divider-color, #e0e0e0); stroke-width: 1; }
  .medicalhistory-chart .medicalhistory-axis { stroke: var(--divider-color, #bdbdbd); stroke-width: 1; }
  .medicalhistory-legend { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 8px; font-size: 13px; }
  .medicalhistory-legend-item { display: flex; align-items: center; gap: 6px; }
  .medicalhistory-legend-color { display: inline-block; width: 12px; height: 12px; border-radius: 2px; }
`;

function emptyChart(hass) {
  return `<div class="medicalhistory-empty">${escapeHtml(t(hass, "no_chart_data"))}</div>`;
}

function valueRange(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min || 1) * 0.1;
  return { min: min - padding, max: max + padding, range: max - min + padding * 2 || 1 };
}

function weightChart(hass, seriesList) {
  const allPoints = seriesList.flatMap((s) => s.points);
  if (allPoints.length === 0) return emptyChart(hass);
  const width = 800;
  const height = 340;
  const left = 60;
  const right = 20;
  const top = 20;
  const bottom = 60;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const allValues = allPoints.map((p) => p.value);
  const { min, max, range } = valueRange(allValues);
  const dates = [...new Set(allPoints.map((p) => p.date))].sort();
  const xFor = (date) => {
    const index = dates.indexOf(date);
    return dates.length <= 1
      ? left + plotWidth / 2
      : left + (index / (dates.length - 1)) * plotWidth;
  };
  const yFor = (value) => top + ((max - value) / range) * plotHeight;
  const gridLines = [];
  for (let i = 0; i <= 4; i++) {
    const value = min + (range / 4) * i;
    const y = yFor(value);
    gridLines.push(
      `<line class="medicalhistory-grid" x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" />`
    );
    gridLines.push(
      `<text x="${left - 8}" y="${y + 4}" text-anchor="end">${value.toFixed(1)}</text>`
    );
  }
  const dateLabels = dates
    .map((date, index) => {
      if (
        dates.length > 8 &&
        index % Math.ceil(dates.length / 8) !== 0 &&
        index !== dates.length - 1
      )
        return "";
      const x = xFor(date);
      return `<text x="${x}" y="${height - bottom + 20}" text-anchor="middle" transform="rotate(-30 ${x} ${height - bottom + 20})">${escapeHtml(date)}</text>`;
    })
    .join("");
  const lines = seriesList
    .map((s, index) => {
      const color = palette[index % palette.length];
      const sorted = [...s.points].sort((a, b) =>
        (a.date + a.time).localeCompare(b.date + b.time)
      );
      const path = sorted
        .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(p.date)} ${yFor(p.value)}`)
        .join(" ");
      const dots = sorted
        .map(
          (p) => `<circle cx="${xFor(p.date)}" cy="${yFor(p.value)}" r="4" fill="${color}">
            <title>${escapeHtml(s.name)}: ${p.value} kg (${escapeHtml(p.date)}${p.time ? " " + escapeHtml(p.time) : ""})</title>
          </circle>`
        )
        .join("");
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2" />${dots}`;
    })
    .join("");
  const legend = seriesList
    .map((s, index) => {
      const color = palette[index % palette.length];
      return `<span class="medicalhistory-legend-item"><span class="medicalhistory-legend-color" style="background:${color}"></span>${escapeHtml(s.name)}</span>`;
    })
    .join("");
  return `
    <svg class="medicalhistory-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(t(hass, "chart_weight"))}">
      ${gridLines.join("")}
      <line class="medicalhistory-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height - bottom}" />
      <line class="medicalhistory-axis" x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}" />
      ${dateLabels}
      ${lines}
    </svg>
    <div class="medicalhistory-legend">${legend}</div>`;
}

class MedicalHistoryGewichtCard extends HTMLElement {
  constructor() {
    super();
    this._persons = [];
    this._entries = [];
    this._filters = {
      person_id: "",
      date_from: "",
      date_to: "",
      include_archived: false,
    };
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
      this._entries = await loadVitalValues(this._hass, this._filters);
      this._render();
    } catch (error) {
      this._render();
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

  _personOptions(selected) {
    const options = [
      `<option value="" ${!selected ? "selected" : ""}>${escapeHtml(t(this._hass, "all_persons"))}</option>`,
    ];
    options.push(
      ...this._visiblePersons().map(
        (person) => `
      <option value="${person.id}" ${String(person.id) === String(selected) ? "selected" : ""}>
        ${escapeHtml(personDisplayLabel(this._hass, person))}
      </option>`
      )
    );
    return options.join("");
  }

  _buildWeightSeries() {
    const personMap = new Map(this._persons.map((p) => [String(p.id), p]));
    const grouped = new Map();
    for (const entry of this._entries) {
      const value = entry.weight;
      if (value === null || value === undefined || value === "") continue;
      if (!entry.date) continue;
      const personId = entry.person_id ? String(entry.person_id) : "none";
      const person = personMap.get(personId);
      const name = person
        ? personDisplayLabel(this._hass, person)
        : t(this._hass, "no_person");
      if (!grouped.has(personId)) {
        grouped.set(personId, { name, points: [] });
      }
      const dateLabel = String(entry.date).slice(0, 10);
      const timeLabel =
        String(entry.date).length > 10 ? String(entry.date).slice(11, 16) : "";
      grouped.get(personId).points.push({
        date: dateLabel,
        time: timeLabel,
        value: Number(value),
      });
    }
    return [...grouped.values()];
  }

  _render() {
    if (!this._hass) return;
    const title = this._config?.title || t(this._hass, "chart_weight");
    const statusClass = this._status.error
      ? "medicalhistory-status medicalhistory-status-error"
      : "medicalhistory-status";
    const series = this._buildWeightSeries();
    this.innerHTML = `
      <style>${cardStyles}${gewichtStyles}</style>
      <div class="medicalhistory-card">
        <div class="medicalhistory-header"><h2>${escapeHtml(title)} [kg]</h2></div>
        <div class="medicalhistory-filters">
          <div class="medicalhistory-filter">
            <label for="medicalhistory-filter-person">${escapeHtml(t(this._hass, "filter_person"))}</label>
            <select id="medicalhistory-filter-person">${this._personOptions(this._filters.person_id)}</select>
          </div>
          <div class="medicalhistory-filter">
            <label for="medicalhistory-filter-date-from">${escapeHtml(t(this._hass, "filter_date_from"))}</label>
            <input id="medicalhistory-filter-date-from" type="date" value="${escapeHtml(this._filters.date_from)}">
          </div>
          <div class="medicalhistory-filter">
            <label for="medicalhistory-filter-date-to">${escapeHtml(t(this._hass, "filter_date_to"))}</label>
            <input id="medicalhistory-filter-date-to" type="date" value="${escapeHtml(this._filters.date_to)}">
          </div>
          <label class="medicalhistory-checkbox">
            <input id="medicalhistory-show-archived" type="checkbox" ${this._showArchived ? "checked" : ""}>
            ${escapeHtml(t(this._hass, "show_archived"))}
          </label>
        </div>
        ${weightChart(this._hass, series)}
        <div class="${statusClass}" role="status">${escapeHtml(this._status.message)}</div>
      </div>`;
    this._bindEvents();
  }

  _bindEvents() {
    this.querySelector("#medicalhistory-filter-person")?.addEventListener("change", (event) => {
      this._filters.person_id = event.target.value ? Number(event.target.value) : "";
      this._load();
    });
    this.querySelector("#medicalhistory-filter-date-from")?.addEventListener("change", (event) => {
      this._filters.date_from = event.target.value;
      this._load();
    });
    this.querySelector("#medicalhistory-filter-date-to")?.addEventListener("change", (event) => {
      this._filters.date_to = event.target.value;
      this._load();
    });
    this.querySelector("#medicalhistory-show-archived")?.addEventListener("change", (event) => {
      this._showArchived = event.target.checked;
      this._filters.include_archived = this._showArchived;
      this._ensureVisibleFilter();
      this._load();
    });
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

customElements.define("medicalhistory-gewicht-card", MedicalHistoryGewichtCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "medicalhistory-gewicht-card",
  name: "MedicalHistory: Gewicht",
  description: "Separates Diagramm für den Gewichtsverlauf",
});
