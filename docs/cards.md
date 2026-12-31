# Anleitung für die MedicalHistory-Cards

> **Wichtiger Hinweis:** Diese Integration ersetzt **keine medizinische Dokumentation**. Medikamente sollten nur nach ärztlicher Konsultation oder Beratung bei einer pharmazeutischen Fachkraft eingenommen werden.

Die Integration lädt alle fünf Cards automatisch als JavaScript-Module. Es sind keine separat eingetragenen Dashboard-Ressourcen erforderlich. Die Cards werden per YAML oder über die Card-Auswahl zum Dashboard hinzugefügt.

## Gemeinsame Konfiguration

Alle vier Cards unterstützen diese optionalen Konfigurationsfelder:

- `title`: individueller Kartentitel
- `background_color`: Hintergrundfarbe als CSS-Farbwert, zum Beispiel `#fff4e5` oder `var(--secondary-background-color)`
- `width`: CSS-Breite, zum Beispiel `100%`, `800px` oder `full`
- `grid_columns`: optionale Spaltenanzahl für die Sections-Ansicht, von `1` bis `12` oder `full`

Ohne Konfiguration werden der jeweilige Standardtitel, der HomeAssistant-Hintergrund und volle Breite verwendet.

### Personen

```yaml
type: custom:medicalhistory-persons-card
title: Meine Personen
background_color: "#fff4e5"
width: 100%
grid_columns: full
```

### Medikation

```yaml
type: custom:medicalhistory-medikation-card
title: Medikationsplan
background_color: "#e8f4fd"
width: 100%
grid_columns: full
```

### Vitalwerte

```yaml
type: custom:medicalhistory-vitalwerte-card
title: Vitalwerte
background_color: "#f3e8ff"
width: 100%
grid_columns: full
```

### Vitalwerte-Diagramme

```yaml
type: custom:medicalhistory-diagramme-card
title: Vitalwerte-Verlauf
background_color: "#e8f5e9"
width: 100%
grid_columns: full
```

### Gewicht

```yaml
type: custom:medicalhistory-gewicht-card
title: Gewichtsverlauf
background_color: "#fff3e0"
width: 100%
grid_columns: full
```

Für eine schmalere Darstellung in der Sections-Ansicht kann beispielsweise `grid_columns: 6` verwendet werden. `width` steuert die CSS-Breite in anderen Dashboard-Layouts.

## Personenverwaltung

- Personen können ausgewählt, angelegt und bearbeitet werden.
- Felder: Name, Geschlecht (Männlich/Weiblich/Divers), Geburtsdatum, Bild-URL.
- Das optionale Feld **Bild-URL** akzeptiert HTTP(S)- und HomeAssistant-relative Bildadressen.
- Alternativ kann ein Bild über **Bild hochladen** ausgewählt werden. Unterstützt werden PNG, JPEG, GIF und WebP bis 2 MB. Das Bild wird als Data-URL in SQLite gespeichert und in der Karte als Vorschau angezeigt.
- **Archivierte anzeigen** blendet archivierte Personen nur auf ausdrücklichen Wunsch ein.
- Die normale Löschaktion archiviert eine Person mit vorhandenen Einträgen (Medikation oder Vitalwerte). Eine Person ohne Einträge wird nach Bestätigung gelöscht.
- Die zusätzliche Aktion **Person und Einträge löschen** löscht die Person und alle zugehörigen Einträge endgültig. Auch diese Aktion verlangt eine Sicherheitsabfrage und kann nicht rückgängig gemacht werden.

## Medikation

- Der obere Bereich dient zum Anlegen und Bearbeiten von Medikationseinträgen.
- Felder: Person, Medikament, Dosierung, Einnahmezyklus, Memo.
- Ein Klick auf das **Stift-Symbol** lädt den ausgewählten Datensatz in das Formular. **Speichern** aktualisiert den vorhandenen Datensatz.
- **Abbrechen** beendet den Bearbeitungsmodus ohne Speichern.
- Ein Klick auf das **Papierkorbsymbol** löscht den einzelnen Eintrag nach einer Sicherheitsabfrage.
- Alle Spaltenköpfe sind klickbar und wechseln zwischen aufsteigender und absteigender Sortierung.
- Leere Werte werden bei der Sortierung immer am Ende angezeigt.
- Der Filter **Person filtern** grenzt die Liste auf eine Person ein.

## Vitalwerte

- Der obere Bereich dient zum Anlegen und Bearbeiten von Vitalwerte-Einträgen.
- Felder: Person, Datum und Uhrzeit, Temperatur, Puls, SpO2, Blutzucker, Gewicht, Medikament, Blutdruck, Allgemeinzustand, Memo.
- Das Datumsfeld ist ein **Datum-Uhrzeit-Feld**. Bei neuer Erfassung wird automatisch die aktuelle Uhrzeit voreingestellt. Beim Bearbeiten bleiben Datum und Uhrzeit erhalten, sofern sie nicht manuell geändert werden.
- Ein Klick auf das **Stift-Symbol** lädt den ausgewählten Datensatz in das Formular. **Speichern** aktualisiert den vorhandenen Datensatz.
- **Abbrechen** beendet den Bearbeitungsmodus ohne Speichern.
- Ein Klick auf das **Papierkorbsymbol** löscht den einzelnen Eintrag nach einer Sicherheitsabfrage.
- Alle Spaltenköpfe sind klickbar und wechseln zwischen aufsteigender und absteigender Sortierung.
- Filter: Person, Datum von, Datum bis (reines Datum). Die Filter können kombiniert werden.
- **CSV-Export**: Der Button **CSV exportieren** exportiert die Vitalwerte entsprechend den aktiven Filtern als CSV-Datei.

## Vitalwerte-Diagramme

- Alle ausgewählten Werte werden in **einem gemeinsamen Diagramm** als Liniendiagramme dargestellt (SVG, keine externe Bibliothek).
- **X-Achse nach Uhrzeit**: Datenpunkte werden anhand des vollständigen Datums und der Uhrzeit positioniert — mehrere Messungen am selben Tag erscheinen zeitversetzt.
- **Zeitfilter**: Schnellfilter für **Heute**, **24 Stunden**, **7 Tage**, **1 Monat** oder **Alle** Daten.
- **Checkbox-Auswahl**: Über die Checkboxen können die darzustellenden Werte ausgewählt werden: Temperatur, Puls, SpO2, Blutzucker, Blutdruck (systolisch/diastolisch).
- Filter nach Person und Archivstatus.
- Blutdruck wird aus dem Format `systolisch/diastolisch` (z. B. `120/80`) parsed und als zwei Linien dargestellt.
- Ein Klick auf einen Datenpunkt zeigt den genauen Wert mit Datum und Uhrzeit als Tooltip.

## Gewicht

- Separates Diagramm nur für den **Gewichtsverlauf** (in kg).
- Filter nach Person, Zeitraum von/bis und Archivstatus.
- Ein Klick auf einen Datenpunkt zeigt den genauen Wert mit Datum und Uhrzeit als Tooltip.

## Vollbreite und Sections

Ohne `grid_columns` verwenden die Cards volle Breite, sofern das Dashboard dies unterstützt. Für die Sections-Ansicht kann die Breite über `grid_columns` festgelegt werden:

```yaml
type: custom:medicalhistory-diagramme-card
title: Diagramme
grid_columns: 6
```
