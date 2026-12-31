from __future__ import annotations

import csv
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date, datetime, timezone
import io
import math
from pathlib import Path
import sqlite3
from typing import Any

GENDERS = ("m", "w", "d")

PERSON_TEXT_FIELDS = ("name", "gender", "image")
PERSON_DATE_FIELDS = ("birth_date",)

MEDICATION_TEXT_FIELDS = ("medication", "dosage", "cycle", "memo")

VITAL_VALUE_TEXT_FIELDS = ("medication", "blood_pressure", "general_condition", "memo")
VITAL_VALUE_DATETIME_FIELDS = ("date",)
VITAL_VALUE_NUMBER_FIELDS = ("temperature", "pulse", "spo2", "blood_sugar", "weight")


class MedicalHistoryStore:
    def __init__(self, database_path: str | Path) -> None:
        self.database_path = Path(database_path)
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.initialize()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        connection = sqlite3.connect(self.database_path, timeout=5)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 5000")
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def initialize(self) -> None:
        gender_list = ", ".join(f"'{gender}'" for gender in GENDERS)
        with self._connect() as connection:
            connection.executescript(
                f"""
                PRAGMA journal_mode = WAL;
                CREATE TABLE IF NOT EXISTS persons (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT,
                    gender TEXT CHECK (
                        gender IS NULL OR gender IN ({gender_list})
                    ),
                    birth_date TEXT,
                    image TEXT,
                    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS medication (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    person_id INTEGER REFERENCES persons(id) ON DELETE RESTRICT,
                    medication TEXT,
                    dosage TEXT,
                    cycle TEXT,
                    memo TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS vital_values (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    person_id INTEGER REFERENCES persons(id) ON DELETE RESTRICT,
                    date TEXT,
                    temperature REAL,
                    pulse REAL,
                    spo2 REAL,
                    blood_sugar REAL,
                    weight REAL,
                    medication TEXT,
                    blood_pressure TEXT,
                    general_condition TEXT,
                    memo TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_medicalhistory_medication_person
                    ON medication(person_id);
                CREATE INDEX IF NOT EXISTS idx_medicalhistory_vital_person
                    ON vital_values(person_id);
                CREATE INDEX IF NOT EXISTS idx_medicalhistory_vital_date
                    ON vital_values(date);
                PRAGMA user_version = 3;
                """
            )
            vital_columns = {
                row["name"]
                for row in connection.execute("PRAGMA table_info(vital_values)")
            }
            if "medication" not in vital_columns:
                connection.execute("ALTER TABLE vital_values ADD COLUMN medication TEXT")
            if "blood_sugar" not in vital_columns:
                connection.execute("ALTER TABLE vital_values ADD COLUMN blood_sugar REAL")
            if "weight" not in vital_columns:
                connection.execute("ALTER TABLE vital_values ADD COLUMN weight REAL")

    @staticmethod
    def _now() -> str:
        return datetime.now(timezone.utc).isoformat()

    @staticmethod
    def _text(value: Any, field: str) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError(f"{field} must be a string")
        value = value.strip()
        return value or None

    @staticmethod
    def _date(value: Any, field: str) -> str | None:
        value = MedicalHistoryStore._text(value, field)
        if value is None:
            return None
        try:
            return date.fromisoformat(value).isoformat()
        except ValueError as err:
            raise ValueError(f"{field} must use YYYY-MM-DD") from err

    @staticmethod
    def _datetime(value: Any, field: str) -> str | None:
        value = MedicalHistoryStore._text(value, field)
        if value is None:
            return None
        normalized = value.replace(" ", "T")
        try:
            parsed = datetime.fromisoformat(normalized)
        except ValueError:
            try:
                return date.fromisoformat(value).isoformat() + "T00:00:00"
            except ValueError as err:
                raise ValueError(
                    f"{field} must use YYYY-MM-DD or YYYY-MM-DDTHH:MM"
                ) from err
        if parsed.tzinfo is not None:
            parsed = parsed.replace(tzinfo=None)
        return parsed.isoformat(timespec="seconds")

    @staticmethod
    def _number(value: Any, field: str) -> float | None:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if isinstance(value, bool):
            raise ValueError(f"{field} must be a number")
        try:
            number = float(value)
        except (TypeError, ValueError) as err:
            raise ValueError(f"{field} must be a number") from err
        if not math.isfinite(number):
            raise ValueError(f"{field} must be finite")
        return number

    @staticmethod
    def _integer(value: Any, field: str = "id") -> int | None:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if isinstance(value, bool):
            raise ValueError(f"{field} must be an integer")
        if isinstance(value, float) and not value.is_integer():
            raise ValueError(f"{field} must be an integer")
        try:
            return int(value)
        except (TypeError, ValueError) as err:
            raise ValueError(f"{field} must be an integer") from err

    @staticmethod
    def _identifier(value: Any, field: str = "id") -> int | None:
        identifier = MedicalHistoryStore._integer(value, field)
        if identifier is not None and identifier <= 0:
            raise ValueError(f"{field} must be positive")
        return identifier

    @staticmethod
    def _gender(value: Any) -> str | None:
        gender = MedicalHistoryStore._text(value, "gender")
        if gender is not None and gender not in GENDERS:
            raise ValueError("invalid gender")
        return gender

    @staticmethod
    def _archived(value: Any) -> bool:
        if value is None:
            return False
        if isinstance(value, bool):
            return value
        if value in (0, 1):
            return bool(value)
        raise ValueError("archived must be a boolean")

    def _person_values(self, data: dict[str, Any], creating: bool) -> dict[str, Any]:
        values: dict[str, Any] = {}
        for field in PERSON_TEXT_FIELDS:
            if creating or field in data:
                if field == "gender":
                    values[field] = self._gender(data.get(field))
                else:
                    values[field] = self._text(data.get(field), field)
        for field in PERSON_DATE_FIELDS:
            if creating or field in data:
                values[field] = self._date(data.get(field), field)
        if creating or "archived" in data:
            values["archived"] = int(self._archived(data.get("archived")))
        return values

    def _medication_values(
        self, data: dict[str, Any], partial: bool = False
    ) -> dict[str, Any]:
        values: dict[str, Any] = {}

        def include(field: str) -> bool:
            return not partial or field in data

        if include("person_id"):
            values["person_id"] = self._identifier(
                data.get("person_id"), "person_id"
            )
        for field in MEDICATION_TEXT_FIELDS:
            if include(field):
                values[field] = self._text(data.get(field), field)
        return values

    def _vital_value_values(
        self, data: dict[str, Any], partial: bool = False
    ) -> dict[str, Any]:
        values: dict[str, Any] = {}

        def include(field: str) -> bool:
            return not partial or field in data

        if include("person_id"):
            values["person_id"] = self._identifier(
                data.get("person_id"), "person_id"
            )
        for field in VITAL_VALUE_DATETIME_FIELDS:
            if include(field):
                values[field] = self._datetime(data.get(field), field)
        for field in VITAL_VALUE_NUMBER_FIELDS:
            if include(field):
                values[field] = self._number(data.get(field), field)
        for field in VITAL_VALUE_TEXT_FIELDS:
            if include(field):
                values[field] = self._text(data.get(field), field)
        return values

    @staticmethod
    def _person_dict(row: sqlite3.Row) -> dict[str, Any]:
        item = dict(row)
        item["archived"] = bool(item["archived"])
        return item

    @staticmethod
    def _person_label(row: sqlite3.Row) -> str:
        if row["person_id"] is None:
            return ""
        if row["name"]:
            return row["name"]
        return f"#{row['person_id']}"

    def _medication_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        item = {
            key: row[key]
            for key in (
                "id",
                "person_id",
                "medication",
                "dosage",
                "cycle",
                "memo",
                "created_at",
                "updated_at",
            )
        }
        item["person_label"] = self._person_label(row)
        item["person_archived"] = (
            bool(row["person_archived"]) if row["person_id"] is not None else False
        )
        return item

    def _vital_value_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        item = {
            key: row[key]
            for key in (
                "id",
                "person_id",
                "date",
                "temperature",
                "pulse",
                "spo2",
                "blood_sugar",
                "weight",
                "medication",
                "blood_pressure",
                "general_condition",
                "memo",
                "created_at",
                "updated_at",
            )
        }
        item["person_label"] = self._person_label(row)
        item["person_archived"] = (
            bool(row["person_archived"]) if row["person_id"] is not None else False
        )
        return item

    def _get_person(
        self, connection: sqlite3.Connection, person_id: int
    ) -> sqlite3.Row:
        row = connection.execute(
            "SELECT * FROM persons WHERE id = ?", (person_id,)
        ).fetchone()
        if row is None:
            raise LookupError("person_not_found")
        return row

    def _get_medication(
        self, connection: sqlite3.Connection, medication_id: int
    ) -> sqlite3.Row:
        row = connection.execute(
            """
            SELECT m.*, p.name, p.archived AS person_archived
            FROM medication m
            LEFT JOIN persons p ON p.id = m.person_id
            WHERE m.id = ?
            """,
            (medication_id,),
        ).fetchone()
        if row is None:
            raise LookupError("medication_not_found")
        return row

    def _get_vital_value(
        self, connection: sqlite3.Connection, vital_value_id: int
    ) -> sqlite3.Row:
        row = connection.execute(
            """
            SELECT v.*, p.name, p.archived AS person_archived
            FROM vital_values v
            LEFT JOIN persons p ON p.id = v.person_id
            WHERE v.id = ?
            """,
            (vital_value_id,),
        ).fetchone()
        if row is None:
            raise LookupError("vital_value_not_found")
        return row

    def list_persons(self, include_archived: bool = False) -> list[dict[str, Any]]:
        include_archived = self._archived(include_archived)
        where = "" if include_archived else "WHERE archived = 0"
        with self._connect() as connection:
            rows = connection.execute(
                f"""
                SELECT p.*,
                       (SELECT COUNT(*) FROM medication m WHERE m.person_id = p.id) AS medication_count,
                       (SELECT COUNT(*) FROM vital_values v WHERE v.person_id = p.id) AS vital_value_count
                FROM persons p
                {where}
                ORDER BY p.archived, p.name COLLATE NOCASE, p.id
                """
            ).fetchall()
            return [self._person_dict(row) for row in rows]

    def create_person(self, data: dict[str, Any]) -> dict[str, Any]:
        values = self._person_values(data, creating=True)
        now = self._now()
        with self._connect() as connection:
            cursor = connection.execute(
                """
                INSERT INTO persons (
                    name, gender, birth_date, image, archived, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    values["name"],
                    values["gender"],
                    values["birth_date"],
                    values["image"],
                    values["archived"],
                    now,
                    now,
                ),
            )
            return self._person_dict(
                self._get_person(connection, cursor.lastrowid)
            )

    def update_person(
        self, person_id: int, data: dict[str, Any]
    ) -> dict[str, Any]:
        person_id = self._identifier(person_id, "person_id")
        values = self._person_values(data, creating=False)
        with self._connect() as connection:
            self._get_person(connection, person_id)
            if values:
                values["updated_at"] = self._now()
                assignments = ", ".join(f"{field} = ?" for field in values)
                connection.execute(
                    f"UPDATE persons SET {assignments} WHERE id = ?",
                    (*values.values(), person_id),
                )
            return self._person_dict(self._get_person(connection, person_id))

    def delete_person(
        self, person_id: int, confirm: bool = False, delete_records: bool = False
    ) -> dict[str, Any]:
        if confirm is not True:
            raise ValueError("confirmation_required")
        person_id = self._identifier(person_id, "person_id")
        with self._connect() as connection:
            self._get_person(connection, person_id)
            medication_count = connection.execute(
                "SELECT COUNT(*) FROM medication WHERE person_id = ?", (person_id,)
            ).fetchone()[0]
            vital_count = connection.execute(
                "SELECT COUNT(*) FROM vital_values WHERE person_id = ?", (person_id,)
            ).fetchone()[0]
            record_count = medication_count + vital_count
            if delete_records:
                connection.execute(
                    "DELETE FROM medication WHERE person_id = ?", (person_id,)
                )
                connection.execute(
                    "DELETE FROM vital_values WHERE person_id = ?", (person_id,)
                )
                connection.execute("DELETE FROM persons WHERE id = ?", (person_id,))
                return {
                    "id": person_id,
                    "action": "deleted_with_records",
                    "record_count": record_count,
                }
            if record_count:
                connection.execute(
                    "UPDATE persons SET archived = 1, updated_at = ? WHERE id = ?",
                    (self._now(), person_id),
                )
                return {"id": person_id, "action": "archived"}
            connection.execute("DELETE FROM persons WHERE id = ?", (person_id,))
            return {"id": person_id, "action": "deleted"}

    def list_medication(
        self, person_id: Any = None, include_archived: bool = False
    ) -> list[dict[str, Any]]:
        include_archived = self._archived(include_archived)
        where: list[str] = []
        parameters: list[Any] = []
        if person_id is not None:
            normalized_id = self._identifier(person_id, "person_id")
            if normalized_id is not None:
                where.append("m.person_id = ?")
                parameters.append(normalized_id)
        if not include_archived:
            where.append("(m.person_id IS NULL OR p.archived = 0)")
        query = """
            SELECT m.*, p.name, p.archived AS person_archived
            FROM medication m
            LEFT JOIN persons p ON p.id = m.person_id
        """
        if where:
            query += " WHERE " + " AND ".join(where)
        query += " ORDER BY m.id DESC"
        with self._connect() as connection:
            rows = connection.execute(query, parameters).fetchall()
            return [self._medication_dict(row) for row in rows]

    def create_medication(self, data: dict[str, Any]) -> dict[str, Any]:
        values = self._medication_values(data)
        now = self._now()
        with self._connect() as connection:
            if values["person_id"] is not None:
                self._get_person(connection, values["person_id"])
            cursor = connection.execute(
                """
                INSERT INTO medication (
                    person_id, medication, dosage, cycle, memo, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    values["person_id"],
                    values["medication"],
                    values["dosage"],
                    values["cycle"],
                    values["memo"],
                    now,
                    now,
                ),
            )
            return self._medication_dict(
                self._get_medication(connection, cursor.lastrowid)
            )

    def update_medication(
        self, medication_id: int, data: dict[str, Any]
    ) -> dict[str, Any]:
        medication_id = self._identifier(medication_id, "medication_id")
        values = self._medication_values(data, partial=True)
        with self._connect() as connection:
            self._get_medication(connection, medication_id)
            if values.get("person_id") is not None:
                self._get_person(connection, values["person_id"])
            if values:
                values["updated_at"] = self._now()
                assignments = ", ".join(f"{field} = ?" for field in values)
                connection.execute(
                    f"UPDATE medication SET {assignments} WHERE id = ?",
                    (*values.values(), medication_id),
                )
            return self._medication_dict(
                self._get_medication(connection, medication_id)
            )

    def delete_medication(
        self, medication_id: int, confirm: bool = False
    ) -> dict[str, Any]:
        if confirm is not True:
            raise ValueError("confirmation_required")
        medication_id = self._identifier(medication_id, "medication_id")
        with self._connect() as connection:
            self._get_medication(connection, medication_id)
            connection.execute(
                "DELETE FROM medication WHERE id = ?", (medication_id,)
            )
            return {"id": medication_id, "action": "deleted"}

    def list_vital_values(
        self,
        person_id: Any = None,
        date_from: Any = None,
        date_to: Any = None,
        include_archived: bool = False,
    ) -> list[dict[str, Any]]:
        include_archived = self._archived(include_archived)
        where: list[str] = []
        parameters: list[Any] = []
        if person_id is not None:
            normalized_id = self._identifier(person_id, "person_id")
            if normalized_id is not None:
                where.append("v.person_id = ?")
                parameters.append(normalized_id)
        if date_from is not None:
            normalized_from = self._date(date_from, "date_from")
            if normalized_from is not None:
                where.append("date(v.date) >= date(?)")
                parameters.append(normalized_from)
        if date_to is not None:
            normalized_to = self._date(date_to, "date_to")
            if normalized_to is not None:
                where.append("date(v.date) <= date(?)")
                parameters.append(normalized_to)
        if not include_archived:
            where.append("(v.person_id IS NULL OR p.archived = 0)")
        query = """
            SELECT v.*, p.name, p.archived AS person_archived
            FROM vital_values v
            LEFT JOIN persons p ON p.id = v.person_id
        """
        if where:
            query += " WHERE " + " AND ".join(where)
        query += " ORDER BY v.date IS NULL, v.date DESC, v.id DESC"
        with self._connect() as connection:
            rows = connection.execute(query, parameters).fetchall()
            return [self._vital_value_dict(row) for row in rows]

    def create_vital_value(self, data: dict[str, Any]) -> dict[str, Any]:
        values = self._vital_value_values(data)
        now = self._now()
        with self._connect() as connection:
            if values["person_id"] is not None:
                self._get_person(connection, values["person_id"])
            cursor = connection.execute(
                """
                INSERT INTO vital_values (
                    person_id, date, temperature, pulse, spo2,
                    blood_sugar, weight, medication, blood_pressure,
                    general_condition, memo, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    values["person_id"],
                    values["date"],
                    values["temperature"],
                    values["pulse"],
                    values["spo2"],
                    values["blood_sugar"],
                    values["weight"],
                    values["medication"],
                    values["blood_pressure"],
                    values["general_condition"],
                    values["memo"],
                    now,
                    now,
                ),
            )
            return self._vital_value_dict(
                self._get_vital_value(connection, cursor.lastrowid)
            )

    def update_vital_value(
        self, vital_value_id: int, data: dict[str, Any]
    ) -> dict[str, Any]:
        vital_value_id = self._identifier(vital_value_id, "vital_value_id")
        values = self._vital_value_values(data, partial=True)
        with self._connect() as connection:
            self._get_vital_value(connection, vital_value_id)
            if values.get("person_id") is not None:
                self._get_person(connection, values["person_id"])
            if values:
                values["updated_at"] = self._now()
                assignments = ", ".join(f"{field} = ?" for field in values)
                connection.execute(
                    f"UPDATE vital_values SET {assignments} WHERE id = ?",
                    (*values.values(), vital_value_id),
                )
            return self._vital_value_dict(
                self._get_vital_value(connection, vital_value_id)
            )

    def delete_vital_value(
        self, vital_value_id: int, confirm: bool = False
    ) -> dict[str, Any]:
        if confirm is not True:
            raise ValueError("confirmation_required")
        vital_value_id = self._identifier(vital_value_id, "vital_value_id")
        with self._connect() as connection:
            self._get_vital_value(connection, vital_value_id)
            connection.execute(
                "DELETE FROM vital_values WHERE id = ?", (vital_value_id,)
            )
            return {"id": vital_value_id, "action": "deleted"}

    def export_vital_values_csv(
        self,
        person_id: Any = None,
        date_from: Any = None,
        date_to: Any = None,
        include_archived: bool = False,
    ) -> str:
        records = self.list_vital_values(
            person_id=person_id,
            date_from=date_from,
            date_to=date_to,
            include_archived=include_archived,
        )
        output = io.StringIO()
        writer = csv.writer(output, lineterminator="\r\n")
        writer.writerow(
            [
                "Person",
                "Datum",
                "Temperatur",
                "Puls",
                "SpO2",
                "Blutzucker",
                "Gewicht",
                "Medikament",
                "Blutdruck",
                "Allgemeinzustand",
                "Memo",
            ]
        )
        for record in records:
            writer.writerow(
                [
                    record["person_label"],
                    record["date"],
                    record["temperature"],
                    record["pulse"],
                    record["spo2"],
                    record["blood_sugar"],
                    record["weight"],
                    record["medication"],
                    record["blood_pressure"],
                    record["general_condition"],
                    record["memo"],
                ]
            )
        return "\ufeff" + output.getvalue()
