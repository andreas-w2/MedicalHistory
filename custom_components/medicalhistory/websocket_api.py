from __future__ import annotations

from typing import Any

try:
    import probatio
except ImportError:
    import voluptuous as probatio

from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    websocket_command,
)
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .storage import MedicalHistoryStore

COMMANDS = (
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
)

PERSON_FIELDS = {
    probatio.Optional("name"): probatio.Any(None, str),
    probatio.Optional("gender"): probatio.Any(None, str),
    probatio.Optional("birth_date"): probatio.Any(None, str),
    probatio.Optional("image"): probatio.Any(None, str),
    probatio.Optional("archived"): bool,
}

MEDICATION_FIELDS = {
    probatio.Optional("person_id"): probatio.Any(None, int),
    probatio.Optional("medication"): probatio.Any(None, str),
    probatio.Optional("dosage"): probatio.Any(None, str),
    probatio.Optional("cycle"): probatio.Any(None, str),
    probatio.Optional("memo"): probatio.Any(None, str),
}

VITAL_VALUE_FIELDS = {
    probatio.Optional("person_id"): probatio.Any(None, int),
    probatio.Optional("date"): probatio.Any(None, str),
    probatio.Optional("temperature"): probatio.Any(None, int, float),
    probatio.Optional("pulse"): probatio.Any(None, int, float),
    probatio.Optional("spo2"): probatio.Any(None, int, float),
    probatio.Optional("blood_sugar"): probatio.Any(None, int, float),
    probatio.Optional("weight"): probatio.Any(None, int, float),
    probatio.Optional("medication"): probatio.Any(None, str),
    probatio.Optional("blood_pressure"): probatio.Any(None, str),
    probatio.Optional("general_condition"): probatio.Any(None, str),
    probatio.Optional("memo"): probatio.Any(None, str),
}


def _send_error(
    connection: ActiveConnection, msg: dict[str, Any], err: Exception
) -> None:
    if isinstance(err, LookupError):
        code = "not_found"
    elif isinstance(err, ValueError):
        code = "invalid_data"
    else:
        code = "medicalhistory_error"
    connection.send_error(msg["id"], code, str(err))


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/persons_list",
        probatio.Optional("include_archived"): bool,
    }
)
@async_response
async def websocket_persons_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.list_persons, msg.get("include_archived", False)
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/person_create",
        **PERSON_FIELDS,
    }
)
@async_response
async def websocket_person_create(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(store.create_person, msg)
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/person_update",
        probatio.Required("person_id"): int,
        **PERSON_FIELDS,
    }
)
@async_response
async def websocket_person_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.update_person, msg["person_id"], msg
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/person_delete",
        probatio.Required("person_id"): int,
        probatio.Required("confirm"): bool,
        probatio.Optional("delete_records"): bool,
    }
)
@async_response
async def websocket_person_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.delete_person,
            msg["person_id"],
            msg["confirm"],
            msg.get("delete_records", False),
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/medication_list",
        probatio.Optional("person_id"): probatio.Any(None, int),
        probatio.Optional("include_archived"): bool,
    }
)
@async_response
async def websocket_medication_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.list_medication,
            msg.get("person_id"),
            msg.get("include_archived", False),
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/medication_create",
        **MEDICATION_FIELDS,
    }
)
@async_response
async def websocket_medication_create(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(store.create_medication, msg)
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/medication_update",
        probatio.Required("medication_id"): int,
        **MEDICATION_FIELDS,
    }
)
@async_response
async def websocket_medication_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.update_medication, msg["medication_id"], msg
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/medication_delete",
        probatio.Required("medication_id"): int,
        probatio.Required("confirm"): bool,
    }
)
@async_response
async def websocket_medication_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.delete_medication, msg["medication_id"], msg["confirm"]
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/vital_values_list",
        probatio.Optional("person_id"): probatio.Any(None, int),
        probatio.Optional("date_from"): probatio.Any(None, str),
        probatio.Optional("date_to"): probatio.Any(None, str),
        probatio.Optional("include_archived"): bool,
    }
)
@async_response
async def websocket_vital_values_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.list_vital_values,
            msg.get("person_id"),
            msg.get("date_from"),
            msg.get("date_to"),
            msg.get("include_archived", False),
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/vital_value_create",
        **VITAL_VALUE_FIELDS,
    }
)
@async_response
async def websocket_vital_value_create(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(store.create_vital_value, msg)
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/vital_value_update",
        probatio.Required("vital_value_id"): int,
        **VITAL_VALUE_FIELDS,
    }
)
@async_response
async def websocket_vital_value_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.update_vital_value, msg["vital_value_id"], msg
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/vital_value_delete",
        probatio.Required("vital_value_id"): int,
        probatio.Required("confirm"): bool,
    }
)
@async_response
async def websocket_vital_value_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        result = await hass.async_add_executor_job(
            store.delete_vital_value, msg["vital_value_id"], msg["confirm"]
        )
        connection.send_result(msg["id"], result)
    except Exception as err:
        _send_error(connection, msg, err)


@websocket_command(
    {
        probatio.Required("type"): "medicalhistory/vital_values_export_csv",
        probatio.Optional("person_id"): probatio.Any(None, int),
        probatio.Optional("date_from"): probatio.Any(None, str),
        probatio.Optional("date_to"): probatio.Any(None, str),
        probatio.Optional("include_archived"): bool,
    }
)
@async_response
async def websocket_vital_values_export_csv(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    store: MedicalHistoryStore = hass.data[DOMAIN]
    try:
        content = await hass.async_add_executor_job(
            store.export_vital_values_csv,
            msg.get("person_id"),
            msg.get("date_from"),
            msg.get("date_to"),
            msg.get("include_archived", False),
        )
        connection.send_result(
            msg["id"],
            {
                "filename": "medicalhistory_vitalwerte_export.csv",
                "content_type": "text/csv; charset=utf-8",
                "content": content,
            },
        )
    except Exception as err:
        _send_error(connection, msg, err)


def async_register_medicalhistory_commands(
    hass: HomeAssistant, store: MedicalHistoryStore
) -> None:
    hass.data[DOMAIN] = store
    for handler in (
        websocket_persons_list,
        websocket_person_create,
        websocket_person_update,
        websocket_person_delete,
        websocket_medication_list,
        websocket_medication_create,
        websocket_medication_update,
        websocket_medication_delete,
        websocket_vital_values_list,
        websocket_vital_value_create,
        websocket_vital_value_update,
        websocket_vital_value_delete,
        websocket_vital_values_export_csv,
    ):
        async_register_command(hass, handler)


def async_unregister_medicalhistory_commands(hass: HomeAssistant) -> None:
    handlers = hass.data.get("websocket_api", {})
    for command in COMMANDS:
        handlers.pop(command, None)
