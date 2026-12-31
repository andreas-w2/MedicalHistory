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
  timeRangeToDates,
} from "./medicalhistory-common.js";

const palette = ["#03a9f4", "#4caf50", "#ff9800", "#9c27b0", "#e91e63", "#00bcd4"];

const diagramStyles = `
  .medicalhistory-chart { display: block; width: 100%; height: auto; min-height: 300px; margin-bottom: 16px; }
  .medicalhistory-chart text { fill: var(--primary-text-color, #212121); font-size: 12px; }
  .medicalhistory-chart .medicalhistory-grid { stroke: var(--divider-color, #e0e0e0); stroke-width: 1; }
  .medicalhistory-chart .medicalhistory-axis { stroke: var(--divider-color, #bdbdbd); stroke-width: 1; }
  .medicalhistory-chart-title { margin: 12px 0 4px; font-size: 15px; font-weight: 500; }
  .medicalhistory-legend { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 8px; font-size: 13px; }
  .medicalhistory-legend-item { display: flex; align-items: center; gap: 6px; }
  .medicalhistory-legend-color { display: inline-block; width: 12px; height: 12px; border-radius: 2px; }
  .medicalhistory-metric-checkboxes { display: flex; flex-wrap: wrap; gap: 12px; margin: 8px 0 12px; }
  .medicalhistory-metric-checkboxes label { display: flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }
  .medicalhistory-metric-checkboxes input { margin: 0; }
`;

const metricDefinitions = [
  { key: "temperature", labelKey: "chart_temperature", unit: "°C" },
  { key: "pulse", labelKey: "chart_pulse", unit: "" },
  { key: "spo2", labelKey: "chart_spo2", unit: "%" },
  { key: "blood_sugar", labelKey: "chart_blood_sugar", unit: "mg/dL" },
  { key: "blood_pressure_systolic", labelKey: "chart_blood_pressure", unit: "mmHg", suffix: " (systolisch)" },
  { key: "blood_pressure_diastolic", labelKey: "chart_blood_pressure", unit: "mmHg", suffix: " (diastolisch)" },
];

const timeFilterOptions = [
  { value: "today", labelKey: "filter_time_today" },
  { value: "24h", labelKey: "filter_time_24h" },
  { value: "7d", labelKey: "filter_time_7d" },
  { value: "1month", labelKey: "filter_time_1month" },
  { value: "all", labelKey: "filter_time_all" },
];

function parseBloodPressure(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  return {
    systolic: Number(match[1].replace(",", ".")),
    diastolic: Number(match[2].replace(",", ".")),
  };
}

function pointTimestamp(point) {
  const dateStr = point.time ? `${point.date}T${point.time}:00` : `${point.date}T00:00:00`;
  const ts = new Date(dateStr).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function formatAxisLabel(timestamp, spanMs) {
  const d = new Date(timestamp);
  const dateStr = d.toISOString().slice(0, 10);
  if (spanMs <= 24 * 60 * 60 * 1000 * 2) {
    const timeStr = d.toISOString().slice(11, 16);
    return `${dateStr} ${timeStr}`;
  }
  return dateStr;
}

function emptyChart(hass) {
  return `<div class="medicalhistory-empty">${escapeHtml(t(hass, "no_chart_data"))}</div>`;
}

function valueRange(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min || 1) * 0.1;
  return { min: min - padding, max: max + padding, range: max - min + padding * 2 || 1 };
}

function multiLineChart(hass, seriesList) {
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

  const allTimestamps = allPoints.map(pointTimestamp);
  const minTs = Math.min(...allTimestamps);
  const maxTs = Math.max(...allTimestamps);
  const tsRange = maxTs - minTs || 1;
  const xFor = (ts) => left + ((ts - minTs) / tsRange) * plotWidth;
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

  const uniqueTimestamps = [...new Set(allTimestamps)].sort((a, b) => a - b);
  const maxLabels = 8;
  const labelStep = Math.max(1, Math.ceil(uniqueTimestamps.length / maxLabels));
  const dateLabels = uniqueTimestamps
    .map((ts, index) => {
      if (index % labelStep !== 0 && index !== uniqueTimestamps.length - 1) return "";
      const x = xFor(ts);
      const label = formatAxisLabel(ts, tsRange);
      return `<text x="${x}" y="${height - bottom + 20}" text-anchor="middle" transform="rotate(-30 ${x} ${height - bottom + 20})">${escapeHtml(label)}</text>`;
    })
    .join("");

  const lines = seriesList
    .map((s, index) => {
      const color = palette[index % palette.length];
      const sorted = [...s.points].sort((a, b) => pointTimestamp(a) - pointTimestamp(b));
      const path = sorted
        .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(pointTimestamp(p))} ${yFor(p.value)}`)
        .join(" ");
      const dots = sorted
        .map(
          (p) => `<circle cx="${xFor(pointTimestamp(p))}" cy="${yFor(p.value)}" r="4" fill="${color}">
            <title>${escapeHtml(s.name)}: ${p.value}${s.unit ? " " + escapeHtml(s.unit) : ""} (${escapeHtml(p.date)}${p.time ? " " + escapeHtml(p.time) : ""})</title>
          </circle>`
        )
        .join("");
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2" />${dots}`;
    })
    .join("");

  const legend = seriesList
    .map((s, index) => {
      const color = palette[index % palette.length];
      return `<span class="medicalhistory-legend-item"><span class="medicalhistory-legend-color" style="background:${color}"></span>${escapeHtml(s.name)}${s.unit ? ` [${escapeHtml(s.unit)}]` : ""}</span>`;
    })
    .join("");

  return `
    <svg class="medicalhistory-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(t(hass, "diagrams_title"))}">
      ${gridLines.join("")}
      <line class="medicalhistory-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height - bottom}" />
      <line class="medicalhistory-axis" x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}" />
      ${dateLabels}
      ${lines}
    </svg>
    <div class="medicalhistory-legend">${legend}</div>`;
}

class MedicalHistoryDiagrammeCard extends HTMLElement {
  constructor() {
    super();
    this._persons = [];
    this._entries = [];
    this._timeRange = "all";
    this._filters = {
      person_id: "",
      date_from: "",
      date_to: "",
      include_archived: false,
    };
    this._showArchived = false;
    this._selectedMetrics = new Set([
      "temperature",
      "pulse",
      "spo2",
      "blood_pressure_systolic",
      "blood_pressure_diastolic",
      "blood_sugar",
    ]);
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
    return 10;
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

  _timeFilterOptions() {
    return timeFilterOptions
      .map(
        (opt) => `
      <option value="${opt.value}" ${this._timeRange === opt.value ? "selected" : ""}>
        ${escapeHtml(t(this._hass, opt.labelKey))}
      </option>`
      )
      .join("");
  }

  _metricLabel(metric) {
    return t(this._hass, metric.labelKey) + (metric.suffix || "");
  }

  _buildSeries(metricKey) {
    const metric = metricDefinitions.find((m) => m.key === metricKey);
    const personMap = new Map(this._persons.map((p) => [String(p.id), p]));
    const grouped = new Map();
    for (const entry of this._entries) {
      let value = null;
      if (
        metricKey === "blood_pressure_systolic" ||
        metricKey === "blood_pressure_diastolic"
      ) {
        const bp = parseBloodPressure(entry.blood_pressure);
        if (bp)
          value =
            metricKey === "blood_pressure_systolic"
              ? bp.systolic
              : bp.diastolic;
      } else {
        value = entry[metricKey];
      }
      if (value === null || value === undefined || value === "") continue;
      if (!entry.date) continue;
      const personId = entry.person_id ? String(entry.person_id) : "none";
      const person = personMap.get(personId);
      const personName = person
        ? personDisplayLabel(this._hass, person)
        : t(this._hass, "no_person");
      const seriesKey = personId;
      if (!grouped.has(seriesKey)) {
        grouped.set(seriesKey, { name: personName, points: [] });
      }
      const dateLabel = String(entry.date).slice(0, 10);
      const timeLabel =
        String(entry.date).length > 10 ? String(entry.date).slice(11, 16) : "";
      grouped.get(seriesKey).points.push({
        date: dateLabel,
        time: timeLabel,
        value: Number(value),
      });
    }
    return [...grouped.values()].map((s) => ({
      ...s,
      name: `${metric ? this._metricLabel(metric) : metricKey} — ${s.name}`,
      unit: metric?.unit || "",
    }));
  }

  _render() {
    if (!this._hass) return;
    const title = this._config?.title || t(this._hass, "diagrams_title");
    const statusClass = this._status.error
      ? "medicalhistory-status medicalhistory-status-error"
      : "medicalhistory-status";
    const checkboxes = metricDefinitions
      .map(
        (metric) => `
      <label>
        <input type="checkbox" data-metric="${metric.key}" ${this._selectedMetrics.has(metric.key) ? "checked" : ""}>
        ${escapeHtml(this._metricLabel(metric))}${metric.unit ? ` [${escapeHtml(metric.unit)}]` : ""}
      </label>`
      )
      .join("");
    const allSeries = [];
    for (const metricKey of this._selectedMetrics) {
      allSeries.push(...this._buildSeries(metricKey));
    }
    this.innerHTML = `
      <style>${cardStyles}${diagramStyles}</style>
      <div class="medicalhistory-card">
        <div class="medicalhistory-header"><h2>${escapeHtml(title)}</h2></div>
        <div class="medicalhistory-filters">
          <div class="medicalhistory-filter">
            <label for="medicalhistory-filter-person">${escapeHtml(t(this._hass, "filter_person"))}</label>
            <select id="medicalhistory-filter-person">${this._personOptions(this._filters.person_id)}</select>
          </div>
          <div class="medicalhistory-filter">
            <label for="medicalhistory-filter-timerange">${escapeHtml(t(this._hass, "filter_time_range"))}</label>
            <select id="medicalhistory-filter-timerange">${this._timeFilterOptions()}</select>
          </div>
          <label class="medicalhistory-checkbox">
            <input id="medicalhistory-show-archived" type="checkbox" ${this._showArchived ? "checked" : ""}>
            ${escapeHtml(t(this._hass, "show_archived"))}
          </label>
        </div>
        <div class="medicalhistory-chart-title">${escapeHtml(t(this._hass, "chart_metrics"))}</div>
        <div class="medicalhistory-metric-checkboxes">${checkboxes}</div>
        ${multiLineChart(this._hass, allSeries)}
        <div class="${statusClass}" role="status">${escapeHtml(this._status.message)}</div>
      </div>`;
    this._bindEvents();
  }

  _bindEvents() {
    this.querySelector("#medicalhistory-filter-person")?.addEventListener("change", (event) => {
      this._filters.person_id = event.target.value ? Number(event.target.value) : "";
      this._load();
    });
    this.querySelector("#medicalhistory-filter-timerange")?.addEventListener("change", (event) => {
      this._timeRange = event.target.value;
      const range = timeRangeToDates(this._timeRange);
      this._filters.date_from = range.date_from;
      this._filters.date_to = range.date_to;
      this._load();
    });
    this.querySelector("#medicalhistory-show-archived")?.addEventListener("change", (event) => {
      this._showArchived = event.target.checked;
      this._filters.include_archived = this._showArchived;
      this._ensureVisibleFilter();
      this._load();
    });
    this.querySelectorAll("[data-metric]").forEach((checkbox) => {
      checkbox.addEventListener("change", (event) => {
        const key = event.target.dataset.metric;
        if (event.target.checked) {
          this._selectedMetrics.add(key);
        } else {
          this._selectedMetrics.delete(key);
        }
        this._render();
      });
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

customElements.define(
  "medicalhistory-diagramme-card",
  MedicalHistoryDiagrammeCard
);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "medicalhistory-diagramme-card",
  name: "MedicalHistory: Vitalwerte-Diagramme",
  description: "Diagramm nach Uhrzeit mit Zeitfilter (Heute, 24h, 7 Tage, 1 Monat, Alle) und Wert-Auswahl per Checkbox",
});
