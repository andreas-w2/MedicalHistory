from __future__ import annotations

import json
from pathlib import Path
import struct
import unittest


ROOT = Path(__file__).parents[1]
INTEGRATION = ROOT / "custom_components" / "medicalhistory"


class RepositoryStructureTest(unittest.TestCase):
    def test_hacs_and_manifest_metadata(self) -> None:
        hacs = json.loads((ROOT / "hacs.json").read_text(encoding="utf-8"))
        manifest = json.loads((INTEGRATION / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(hacs["name"], "MedicalHistory")
        self.assertEqual(manifest["domain"], "medicalhistory")
        self.assertEqual(manifest["version"], "1.4.0")
        self.assertTrue(manifest["codeowners"])
        self.assertTrue(
            {"frontend", "http", "websocket_api"}.issubset(manifest["dependencies"])
        )

    def test_brand_assets_and_frontend_location(self) -> None:
        for filename, dimensions in (
            ("icon.png", (256, 256)),
            ("icon@2x.png", (512, 512)),
        ):
            data = (INTEGRATION / "brand" / filename).read_bytes()
            self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
            self.assertEqual(struct.unpack(">II", data[16:24]), dimensions)
        for filename in (
            "medicalhistory-common.js",
            "medicalhistory-persons-card.js",
            "medicalhistory-medikation-card.js",
            "medicalhistory-vitalwerte-card.js",
            "medicalhistory-diagramme-card.js",
            "medicalhistory-gewicht-card.js",
        ):
            self.assertTrue((INTEGRATION / "www" / filename).is_file())
        self.assertFalse((ROOT / "www").exists())
        init = (INTEGRATION / "__init__.py").read_text(encoding="utf-8")
        self.assertIn("async_register_static_paths", init)
        self.assertIn("add_extra_js_url", init)

    def test_translations_exist(self) -> None:
        for lang in ("de", "en"):
            translations = json.loads(
                (INTEGRATION / "translations" / f"{lang}.json").read_text(
                    encoding="utf-8"
                )
            )
            self.assertEqual(translations["title"], "MedicalHistory")
            self.assertIn("single_instance_allowed", translations["config"]["abort"])

    def test_websocket_commands_defined(self) -> None:
        websocket = (INTEGRATION / "websocket_api.py").read_text(encoding="utf-8")
        for command in (
            "medicalhistory/persons_list",
            "medicalhistory/person_create",
            "medicalhistory/person_update",
            "medicalhistory/person_delete",
            "medicalhistory/medication_list",
            "medicalhistory/medication_create",
            "medicalhistory/medication_update",
            "medicalhistory/medication_delete",
            "medicalhistory/vital_values_list",
            "medicalhistory/vital_value_create",
            "medicalhistory/vital_value_update",
            "medicalhistory/vital_value_delete",
            "medicalhistory/vital_values_export_csv",
        ):
            self.assertIn(command, websocket)

    def test_storage_tables_and_fields(self) -> None:
        storage = (INTEGRATION / "storage.py").read_text(encoding="utf-8")
        for table in ("persons", "medication", "vital_values"):
            self.assertIn(f"CREATE TABLE IF NOT EXISTS {table}", storage)
        for field in ("name", "gender", "birth_date", "image"):
            self.assertIn(field, storage)
        for field in ("medication", "dosage", "cycle", "memo"):
            self.assertIn(field, storage)
        for field in ("temperature", "pulse", "spo2", "blood_sugar", "weight", "medication", "blood_pressure", "general_condition"):
            self.assertIn(field, storage)
        self.assertIn("export_vital_values_csv", storage)

    def test_frontend_cards_registered(self) -> None:
        for card_file, card_type in (
            ("medicalhistory-persons-card.js", "medicalhistory-persons-card"),
            ("medicalhistory-medikation-card.js", "medicalhistory-medikation-card"),
            ("medicalhistory-vitalwerte-card.js", "medicalhistory-vitalwerte-card"),
            ("medicalhistory-diagramme-card.js", "medicalhistory-diagramme-card"),
            ("medicalhistory-gewicht-card.js", "medicalhistory-gewicht-card"),
        ):
            content = (INTEGRATION / "www" / card_file).read_text(encoding="utf-8")
            self.assertIn(card_type, content)
            self.assertIn("customElements.define", content)
            self.assertIn("window.customCards.push", content)

    def test_common_js_translations_and_helpers(self) -> None:
        common = (INTEGRATION / "www" / "medicalhistory-common.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("de: {", common)
        self.assertIn("en: {", common)
        self.assertIn("gender_m", common)
        self.assertIn("gender_w", common)
        self.assertIn("gender_d", common)
        self.assertIn("export function t(", common)
        self.assertIn("loadPersons", common)
        self.assertIn("loadMedication", common)
        self.assertIn("loadVitalValues", common)
        self.assertIn("medicalhistory-updated", common)

    def test_diagrams_card_datetime_axis_and_time_filter(self) -> None:
        diagrams = (INTEGRATION / "www" / "medicalhistory-diagramme-card.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("pointTimestamp", diagrams)
        self.assertIn("timeRangeToDates", diagrams)
        self.assertIn("filter-timerange", diagrams)
        self.assertIn("filter_time_today", diagrams)
        self.assertIn("filter_time_24h", diagrams)
        self.assertIn("filter_time_7d", diagrams)
        self.assertIn("filter_time_1month", diagrams)
        self.assertIn("filter_time_all", diagrams)
        self.assertNotIn("filter-date-from", diagrams)
        self.assertNotIn("filter-date-to", diagrams)

    def test_common_js_time_range_helper(self) -> None:
        common = (INTEGRATION / "www" / "medicalhistory-common.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("export function timeRangeToDates", common)
        self.assertIn('"today"', common)
        self.assertIn('"24h"', common)
        self.assertIn('"7d"', common)
        self.assertIn('"1month"', common)
        self.assertIn('"all"', common)

    def test_readme_has_no_testing_instructions(self) -> None:
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertNotIn("unittest", readme)
        self.assertNotIn("## Entwicklung", readme)

    def test_diagrams_card_has_all_metrics(self) -> None:
        diagrams = (INTEGRATION / "www" / "medicalhistory-diagramme-card.js").read_text(
            encoding="utf-8"
        )
        for metric in ("temperature", "pulse", "spo2", "blood_sugar", "blood_pressure"):
            self.assertIn(metric, diagrams)
        self.assertIn("parseBloodPressure", diagrams)
        self.assertIn("multiLineChart", diagrams)
        self.assertIn("data-metric", diagrams)
        self.assertIn("_selectedMetrics", diagrams)

    def test_gewicht_card_exists(self) -> None:
        gewicht = (INTEGRATION / "www" / "medicalhistory-gewicht-card.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("medicalhistory-gewicht-card", gewicht)
        self.assertIn("weightChart", gewicht)
        self.assertIn("entry.weight", gewicht)
        self.assertNotIn("temperature", gewicht)
        self.assertNotIn("blood_pressure", gewicht)

    def test_vitalwerte_card_has_filters(self) -> None:
        vitalwerte = (INTEGRATION / "www" / "medicalhistory-vitalwerte-card.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("filter_person", vitalwerte)
        self.assertIn("filter_date_from", vitalwerte)
        self.assertIn("filter_date_to", vitalwerte)
        self.assertIn("date_from", vitalwerte)
        self.assertIn("date_to", vitalwerte)

    def test_common_js_formatting_functions(self) -> None:
        common = (INTEGRATION / "www" / "medicalhistory-common.js").read_text(
            encoding="utf-8"
        )
        for func in (
            "formatNumber",
            "formatTemperature",
            "formatPulse",
            "formatSpo2",
            "formatBloodSugar",
            "formatWeight",
            "formatBloodPressure",
        ):
            self.assertIn(f"export function {func}", common)
        self.assertNotIn("personThumbnail", common)
        self.assertNotIn("medicalhistory-person-thumb", common)

    def test_vitalwerte_card_uses_formatters(self) -> None:
        vitalwerte = (INTEGRATION / "www" / "medicalhistory-vitalwerte-card.js").read_text(
            encoding="utf-8"
        )
        for func in (
            "formatTemperature",
            "formatPulse",
            "formatSpo2",
            "formatBloodSugar",
            "formatWeight",
            "formatBloodPressure",
        ):
            self.assertIn(func, vitalwerte)
        self.assertNotIn("personThumbnail", vitalwerte)

    def test_medikation_card_has_no_thumbnail(self) -> None:
        medikation = (INTEGRATION / "www" / "medicalhistory-medikation-card.js").read_text(
            encoding="utf-8"
        )
        self.assertNotIn("personThumbnail", medikation)

    def test_persons_card_uses_editing_id_pattern(self) -> None:
        persons = (INTEGRATION / "www" / "medicalhistory-persons-card.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("_editingId", persons)
        self.assertIn("this._editingId = selected ? selected.id : null", persons)
        self.assertIn("const editingId = this._editingId", persons)
        self.assertIn("editingId ? \"medicalhistory/person_update\"", persons)
        self.assertIn("person_id: editingId", persons)

    def test_vitalwerte_card_has_datetime_and_export(self) -> None:
        vitalwerte = (INTEGRATION / "www" / "medicalhistory-vitalwerte-card.js").read_text(
            encoding="utf-8"
        )
        self.assertIn("datetime-local", vitalwerte)
        self.assertIn("nowLocalInput", vitalwerte)
        self.assertIn("formatDateTime", vitalwerte)
        self.assertIn("vital_values_export_csv", vitalwerte)
        self.assertIn("downloadCsv", vitalwerte)
        self.assertIn('name="medication"', vitalwerte)
        self.assertIn('name="blood_sugar"', vitalwerte)
        self.assertIn('name="weight"', vitalwerte)

    def test_diagrams_card_excludes_medication(self) -> None:
        diagrams = (INTEGRATION / "www" / "medicalhistory-diagramme-card.js").read_text(
            encoding="utf-8"
        )
        self.assertNotIn('"medication"', diagrams)
        self.assertNotIn("entry.medication", diagrams)
        self.assertNotIn('key: "weight"', diagrams)
        self.assertNotIn("entry.weight", diagrams)


if __name__ == "__main__":
    unittest.main()
