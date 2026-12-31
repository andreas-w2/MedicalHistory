from __future__ import annotations

import importlib.util
from pathlib import Path
import tempfile
import unittest


STORAGE_PATH = (
    Path(__file__).parents[1]
    / "custom_components"
    / "medicalhistory"
    / "storage.py"
)
SPEC = importlib.util.spec_from_file_location("medicalhistory_storage", STORAGE_PATH)
STORAGE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(STORAGE)


class MedicalHistoryStoreTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_directory = tempfile.TemporaryDirectory()
        self.database_path = Path(self.temp_directory.name) / "medicalhistory.sqlite3"
        self.store = STORAGE.MedicalHistoryStore(self.database_path)

    def tearDown(self) -> None:
        self.temp_directory.cleanup()

    def test_person_crud(self) -> None:
        person = self.store.create_person(
            {
                "name": "Max Mustermann",
                "gender": "m",
                "birth_date": "1980-01-15",
                "image": "https://example.com/person.jpg",
            }
        )
        self.assertEqual(person["name"], "Max Mustermann")
        self.assertEqual(person["gender"], "m")
        self.assertEqual(person["birth_date"], "1980-01-15")
        self.assertFalse(person["archived"])

        updated = self.store.update_person(
            person["id"], {"name": "Max M.", "gender": "w"}
        )
        self.assertEqual(updated["name"], "Max M.")
        self.assertEqual(updated["gender"], "w")
        self.assertEqual(updated["birth_date"], "1980-01-15")

        persons = self.store.list_persons()
        self.assertEqual(len(persons), 1)

    def test_person_gender_validation(self) -> None:
        with self.assertRaises(ValueError):
            self.store.create_person({"name": "Test", "gender": "x"})
        person = self.store.create_person({"name": "Test", "gender": "d"})
        self.assertEqual(person["gender"], "d")

    def test_person_delete_requires_confirmation(self) -> None:
        person = self.store.create_person({"name": "Test"})
        with self.assertRaises(ValueError):
            self.store.delete_person(person["id"], confirm=False)

    def test_person_delete_archives_when_records_exist(self) -> None:
        person = self.store.create_person({"name": "Test"})
        self.store.create_medication({"person_id": person["id"], "medication": "Aspirin"})
        result = self.store.delete_person(person["id"], confirm=True)
        self.assertEqual(result["action"], "archived")
        persons = self.store.list_persons()
        self.assertEqual(len(persons), 0)
        persons = self.store.list_persons(include_archived=True)
        self.assertEqual(len(persons), 1)
        self.assertTrue(persons[0]["archived"])

    def test_person_delete_empty_deletes(self) -> None:
        person = self.store.create_person({"name": "Test"})
        result = self.store.delete_person(person["id"], confirm=True)
        self.assertEqual(result["action"], "deleted")
        self.assertEqual(len(self.store.list_persons()), 0)

    def test_person_delete_with_records_deletes_all(self) -> None:
        person = self.store.create_person({"name": "Test"})
        self.store.create_medication({"person_id": person["id"], "medication": "Aspirin"})
        self.store.create_vital_value({"person_id": person["id"], "temperature": 37.5})
        result = self.store.delete_person(
            person["id"], confirm=True, delete_records=True
        )
        self.assertEqual(result["action"], "deleted_with_records")
        self.assertEqual(result["record_count"], 2)
        self.assertEqual(len(self.store.list_persons(include_archived=True)), 0)
        self.assertEqual(len(self.store.list_medication(include_archived=True)), 0)
        self.assertEqual(len(self.store.list_vital_values(include_archived=True)), 0)

    def test_medication_crud(self) -> None:
        person = self.store.create_person({"name": "Max"})
        entry = self.store.create_medication(
            {
                "person_id": person["id"],
                "medication": "Aspirin",
                "dosage": "100mg",
                "cycle": "täglich",
                "memo": "nach dem Essen",
            }
        )
        self.assertEqual(entry["medication"], "Aspirin")
        self.assertEqual(entry["person_label"], "Max")

        updated = self.store.update_medication(
            entry["id"], {"dosage": "500mg", "cycle": "wöchentlich"}
        )
        self.assertEqual(updated["dosage"], "500mg")
        self.assertEqual(updated["cycle"], "wöchentlich")
        self.assertEqual(updated["medication"], "Aspirin")

        entries = self.store.list_medication()
        self.assertEqual(len(entries), 1)

    def test_medication_delete_requires_confirmation(self) -> None:
        entry = self.store.create_medication({"medication": "Test"})
        with self.assertRaises(ValueError):
            self.store.delete_medication(entry["id"], confirm=False)
        result = self.store.delete_medication(entry["id"], confirm=True)
        self.assertEqual(result["action"], "deleted")
        self.assertEqual(len(self.store.list_medication()), 0)

    def test_medication_filter_by_person(self) -> None:
        person1 = self.store.create_person({"name": "Person1"})
        person2 = self.store.create_person({"name": "Person2"})
        self.store.create_medication({"person_id": person1["id"], "medication": "A"})
        self.store.create_medication({"person_id": person2["id"], "medication": "B"})
        self.store.create_medication({"medication": "C"})

        self.assertEqual(len(self.store.list_medication()), 3)
        self.assertEqual(len(self.store.list_medication(person_id=person1["id"])), 1)
        self.assertEqual(len(self.store.list_medication(person_id=person2["id"])), 1)

    def test_medication_hidden_when_person_archived(self) -> None:
        person = self.store.create_person({"name": "Test"})
        self.store.create_medication({"person_id": person["id"], "medication": "A"})
        self.store.delete_person(person["id"], confirm=True)
        self.assertEqual(len(self.store.list_medication()), 0)
        self.assertEqual(len(self.store.list_medication(include_archived=True)), 1)

    def test_vital_value_crud(self) -> None:
        person = self.store.create_person({"name": "Max"})
        entry = self.store.create_vital_value(
            {
                "person_id": person["id"],
                "date": "2025-01-15T14:30",
                "temperature": 37.5,
                "pulse": 80,
                "spo2": 98,
                "blood_sugar": 110,
                "weight": 75.5,
                "medication": "Aspirin",
                "blood_pressure": "120/80",
                "general_condition": "gut",
                "memo": "regulär",
            }
        )
        self.assertEqual(entry["temperature"], 37.5)
        self.assertEqual(entry["pulse"], 80)
        self.assertEqual(entry["spo2"], 98)
        self.assertEqual(entry["blood_sugar"], 110)
        self.assertEqual(entry["weight"], 75.5)
        self.assertEqual(entry["medication"], "Aspirin")
        self.assertEqual(entry["blood_pressure"], "120/80")
        self.assertEqual(entry["person_label"], "Max")
        self.assertTrue(entry["date"].startswith("2025-01-15T14:30"))

        updated = self.store.update_vital_value(
            entry["id"], {"temperature": 38.2, "pulse": 95, "weight": 75.0}
        )
        self.assertEqual(updated["temperature"], 38.2)
        self.assertEqual(updated["pulse"], 95)
        self.assertEqual(updated["weight"], 75.0)
        self.assertTrue(updated["date"].startswith("2025-01-15T14:30"))
        self.assertEqual(updated["spo2"], 98)
        self.assertEqual(updated["blood_sugar"], 110)
        self.assertEqual(updated["medication"], "Aspirin")

    def test_vital_value_datetime_formats(self) -> None:
        entry = self.store.create_vital_value({"date": "2025-01-15"})
        self.assertEqual(entry["date"], "2025-01-15T00:00:00")

        entry = self.store.create_vital_value({"date": "2025-01-15 14:30"})
        self.assertEqual(entry["date"], "2025-01-15T14:30:00")

        entry = self.store.create_vital_value({"date": "2025-01-15T14:30:45"})
        self.assertEqual(entry["date"], "2025-01-15T14:30:45")

    def test_vital_value_delete_requires_confirmation(self) -> None:
        entry = self.store.create_vital_value({"temperature": 37.0})
        with self.assertRaises(ValueError):
            self.store.delete_vital_value(entry["id"], confirm=False)
        result = self.store.delete_vital_value(entry["id"], confirm=True)
        self.assertEqual(result["action"], "deleted")
        self.assertEqual(len(self.store.list_vital_values()), 0)

    def test_vital_value_filters(self) -> None:
        person1 = self.store.create_person({"name": "P1"})
        person2 = self.store.create_person({"name": "P2"})
        self.store.create_vital_value(
            {"person_id": person1["id"], "date": "2025-01-01T08:00", "temperature": 37.0}
        )
        self.store.create_vital_value(
            {"person_id": person1["id"], "date": "2025-02-01T09:30", "temperature": 38.0}
        )
        self.store.create_vital_value(
            {"person_id": person2["id"], "date": "2025-01-15T12:00", "temperature": 37.5}
        )

        self.assertEqual(len(self.store.list_vital_values()), 3)
        self.assertEqual(
            len(self.store.list_vital_values(person_id=person1["id"])), 2
        )
        self.assertEqual(
            len(self.store.list_vital_values(date_from="2025-01-15")), 2
        )
        self.assertEqual(
            len(self.store.list_vital_values(date_to="2025-01-31")), 2
        )
        self.assertEqual(
            len(
                self.store.list_vital_values(
                    person_id=person1["id"], date_from="2025-01-15"
                )
            ),
            1,
        )
        self.assertEqual(
            len(
                self.store.list_vital_values(
                    date_from="2025-01-01", date_to="2025-01-01"
                )
            ),
            1,
        )

    def test_vital_values_export_csv(self) -> None:
        person = self.store.create_person({"name": "Max"})
        self.store.create_vital_value(
            {
                "person_id": person["id"],
                "date": "2025-01-15T14:30",
                "temperature": 37.5,
                "pulse": 80,
                "spo2": 98,
                "medication": "Aspirin",
                "blood_pressure": "120/80",
            }
        )
        self.store.create_vital_value(
            {"date": "2025-01-16T09:00", "temperature": 36.8}
        )

        csv_content = self.store.export_vital_values_csv()
        self.assertTrue(csv_content.startswith("\ufeff"))
        self.assertIn(
            "Person,Datum,Temperatur,Puls,SpO2,Blutzucker,Gewicht,Medikament,Blutdruck,Allgemeinzustand,Memo",
            csv_content,
        )
        self.assertIn("Max", csv_content)
        self.assertIn("Aspirin", csv_content)
        self.assertIn("120/80", csv_content)

        filtered = self.store.export_vital_values_csv(person_id=person["id"])
        self.assertIn("Max", filtered)
        self.assertEqual(filtered.count("36.8"), 0)

    def test_validation(self) -> None:
        with self.assertRaises(ValueError):
            self.store.create_person({"birth_date": "15.01.1980"})
        with self.assertRaises(ValueError):
            self.store.create_vital_value({"date": "01/15/2025"})
        with self.assertRaises(ValueError):
            self.store.create_vital_value({"temperature": "nicht eine Zahl"})
        with self.assertRaises(LookupError):
            self.store.create_medication({"person_id": 9999})
        with self.assertRaises(LookupError):
            self.store.create_vital_value({"person_id": 9999})

    def test_persistence(self) -> None:
        person = self.store.create_person({"name": "Persistent"})
        self.store.create_medication({"person_id": person["id"], "medication": "Test"})
        self.store.create_vital_value(
            {"person_id": person["id"], "temperature": 37.0, "medication": "Aspirin"}
        )

        reopened = STORAGE.MedicalHistoryStore(self.database_path)
        self.assertEqual(len(reopened.list_persons()), 1)
        self.assertEqual(len(reopened.list_medication()), 1)
        self.assertEqual(len(reopened.list_vital_values()), 1)
        vital = reopened.list_vital_values()[0]
        self.assertEqual(vital["medication"], "Aspirin")

    def test_optional_fields(self) -> None:
        person = self.store.create_person({})
        self.assertIsNone(person["name"])
        self.assertIsNone(person["gender"])
        self.assertIsNone(person["birth_date"])
        self.assertIsNone(person["image"])

        entry = self.store.create_vital_value({})
        self.assertIsNone(entry["person_id"])
        self.assertIsNone(entry["date"])
        self.assertIsNone(entry["temperature"])
        self.assertIsNone(entry["blood_sugar"])
        self.assertIsNone(entry["weight"])
        self.assertIsNone(entry["medication"])

    def test_medication_migration(self) -> None:
        import sqlite3

        database_path = Path(self.temp_directory.name) / "legacy.sqlite3"
        connection = sqlite3.connect(database_path)
        connection.execute(
            """
            CREATE TABLE vital_values (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                person_id INTEGER,
                date TEXT,
                temperature REAL,
                pulse REAL,
                spo2 REAL,
                blood_pressure TEXT,
                general_condition TEXT,
                memo TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        connection.close()

        store = STORAGE.MedicalHistoryStore(database_path)
        entry = store.create_vital_value({"medication": "Aspirin", "temperature": 37.0})
        self.assertEqual(entry["medication"], "Aspirin")


if __name__ == "__main__":
    unittest.main()
