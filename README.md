# MedicalHistory

HomeAssistant-Custom-Integration zur Verwaltung medizinischer Daten für mehrere Personen.

> **Wichtiger Hinweis:** Diese Integration ersetzt **keine medizinische Dokumentation**. Medikamente sollten nur nach ärztlicher Konsultation oder Beratung bei einer pharmazeutischen Fachkraft eingenommen werden.

## Features

- **Personenverwaltung**: Anlegen, Bearbeiten, Löschen (mit Sicherheitsabfrage) von Personen mit Name, Geschlecht, Geburtsdatum und Bild
- **Medikation**: Erfassung und Verwaltung von Medikationseinträgen (Medikament, Dosierung, Einnahmezyklus, Memo)
- **Vitalwerte**: Erfassung von Vitalwerte-Messungen (Temperatur, Puls, SpO2, Blutdruck, Allgemeinzustand, Memo)
- **Diagramme**: Visualisierung von Temperatur, Puls, SpO2, Blutzucker und Blutdruck in einem Diagramm mit Checkbox-Auswahl der Werte
- **Gewichts-Diagramm**: Separates Diagramm für den Gewichtsverlauf
- **Lokale Speicherung**: SQLite-Datenbank, Daten bleiben dauerhaft erhalten
- **Mehrsprachig**: Deutsch und Englisch (weitere Sprachen vorbereitet)
- **Lovelace-Cards**: Vier Cards für Personen, Medikation, Vitalwerte und Diagramme

## Installation

### Via HACS (empfohlen)

1. Füge dieses Repository in HACS als Custom Repository hinzu
2. Installiere die Integration "MedicalHistory"
3. Starte HomeAssistant neu

### Manuell

1. Kopiere den Ordner `custom_components/medicalhistory` in dein HomeAssistant `config/custom_components/` Verzeichnis
2. Starte HomeAssistant neu
3. Füge die Integration über **Einstellungen → Geräte & Dienste → Integration hinzufügen → MedicalHistory** hinzu

## Verwendung

Nach der Installation werden die Cards automatisch als JavaScript-Module geladen. Du kannst sie über die Card-Auswahl oder per YAML zu deinem Dashboard hinzufügen:

```yaml
type: custom:medicalhistory-persons-card
---
type: custom:medicalhistory-medikation-card
---
type: custom:medicalhistory-vitalwerte-card
---
type: custom:medicalhistory-diagramme-card
---
type: custom:medicalhistory-gewicht-card
```

Weitere Details zu den Cards findest du in [docs/cards.md](docs/cards.md).

## Datenmodell

### Personen
- Name
- Geschlecht (`m`, `w`, `d`)
- Geburtsdatum
- Bild (URL oder Upload, max. 2 MB)

### Medikation
- Person
- Medikament
- Dosierung
- Einnahmezyklus
- Memo

### Vitalwerte
- Person
- Datum und Uhrzeit
- Temperatur
- Puls
- SpO2
- Blutzucker
- Gewicht
- Medikament
- Blutdruck
- Allgemeinzustand
- Memo

### Export
- CSV-Export der Vitalwerte mit Filtern (Person, Datumsbereich)

## Entwicklung

Tests ausführen:

```bash
python -m unittest discover tests/
```

## Lizenz

Apache License 2.0
