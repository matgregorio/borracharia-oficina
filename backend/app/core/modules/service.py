from datetime import datetime, timezone
import uuid

from fastapi import status
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.contracts import service_registry
from app.core.contracts.fiscal import FiscalConfigStatusContract
from app.core.exceptions import AppException
from app.core.modules.catalog import (
    MODULE_CATALOG,
    MODULES_BY_CODE,
    ModuleDefinition,
)
from app.core.modules.models import UnitModule
from app.core.modules.schemas import UnitModuleResponse
from app.core.units.models import Unit
from app.core.users.models import User, UserRole


def _enabled_map(db: Session, unit: Unit) -> dict[str, UnitModule]:
    rows = db.query(UnitModule).filter(UnitModule.unit_id == unit.id).all()
    return {row.module_code: row for row in rows}


def _is_module_enabled(
    module_def: ModuleDefinition, rows_by_code: dict[str, UnitModule]
) -> bool:
    row = rows_by_code.get(module_def.module_code)
    if row is not None:
        return row.is_enabled
    return module_def.default_enabled


def _active_dependents_for(
    target_code: str, rows_by_code: dict[str, UnitModule]
) -> list[ModuleDefinition]:
    dependents: list[ModuleDefinition] = []
    for candidate in MODULE_CATALOG:
        if target_code in candidate.depends_on and _is_module_enabled(
            candidate, rows_by_code
        ):
            dependents.append(candidate)
    return dependents


def _build_module_response(
    module_def: ModuleDefinition, rows_by_code: dict[str, UnitModule]
) -> UnitModuleResponse:
    is_enabled = _is_module_enabled(module_def, rows_by_code)
    active_deps = _active_dependents_for(module_def.module_code, rows_by_code)
    return UnitModuleResponse(
        module_code=module_def.module_code,
        name=module_def.name,
        description=module_def.description,
        phase=module_def.phase,
        is_enabled=is_enabled,
        depends_on=list(module_def.depends_on),
        active_dependents=[dep.module_code for dep in active_deps],
        owner_only=module_def.owner_only,
    )


def _is_fiscal_config_complete(
    db: Session,
    unit_id: uuid.UUID,
    row: UnitModule | None = None,
) -> bool:
    contract = service_registry.get(FiscalConfigStatusContract)
    if contract is not None:
        return contract.is_config_complete(db, unit_id)

    # Fallback seguro enquanto o módulo fiscal ainda não estiver registrado no service_registry
    if row is None or not isinstance(row.config_json, dict):
        return False
    cfg = row.config_json
    if cfg.get("fiscal_configured") is True:
        return True
    required_keys = ("cnpj", "tax_regime", "environment")
    return all(bool(cfg.get(k)) for k in required_keys)


def list_unit_modules(
    db: Session,
    *,
    unit: Unit,
    current_user: User,
) -> list[UnitModuleResponse]:
    rows_by_code = _enabled_map(db, unit)
    is_employee = current_user.role == UserRole.EMPLOYEE.value

    result: list[UnitModuleResponse] = []
    for module_def in MODULE_CATALOG:
        response = _build_module_response(module_def, rows_by_code)
        if is_employee and (module_def.owner_only or not response.is_enabled):
            continue
        result.append(response)
    return result


def update_unit_module(
    db: Session,
    *,
    unit: Unit,
    module_code: str,
    is_enabled: bool,
    actor: User,
    ip_address: str | None,
) -> UnitModuleResponse:
    module_def = MODULES_BY_CODE.get(module_code)
    if module_def is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="MODULE_NOT_FOUND",
            message="Módulo não encontrado.",
        )

    rows_by_code = _enabled_map(db, unit)

    if not is_enabled:
        active_deps = _active_dependents_for(module_code, rows_by_code)
        if active_deps:
            dep_names = ", ".join(dep.name for dep in active_deps)
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="MODULE_HAS_ACTIVE_DEPENDENTS",
                message=(
                    f"Não é possível desligar {module_def.name} porque os seguintes "
                    f"módulos ativos dependem dele nesta unidade: {dep_names}."
                ),
            )
    else:
        disabled_deps = [
            MODULES_BY_CODE[dep_code]
            for dep_code in module_def.depends_on
            if not _is_module_enabled(MODULES_BY_CODE[dep_code], rows_by_code)
        ]
        if disabled_deps:
            dep_names = ", ".join(dep.name for dep in disabled_deps)
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="MODULE_DEPENDENCY_DISABLED",
                message=(
                    f"Não é possível ligar {module_def.name} porque as dependências "
                    f"obrigatórias estão desligadas nesta unidade: {dep_names}."
                ),
            )

        if module_code == "fiscal":
            existing_row = rows_by_code.get("fiscal")
            if not _is_fiscal_config_complete(db, unit.id, existing_row):
                raise AppException(
                    status_code=status.HTTP_409_CONFLICT,
                    code="FISCAL_CONFIG_INCOMPLETE",
                    message=(
                        "Não é possível ligar Nota Fiscal porque a configuração fiscal "
                        "da unidade ainda não foi concluída."
                    ),
                )

    row = rows_by_code.get(module_code)
    now = datetime.now(timezone.utc)
    if row is None:
        row = UnitModule(
            unit_id=unit.id,
            module_code=module_code,
            is_enabled=is_enabled,
            config_json={},
            updated_by=actor.id,
            updated_at=now,
        )
        db.add(row)
        rows_by_code[module_code] = row
    else:
        row.is_enabled = is_enabled
        row.updated_by = actor.id
        row.updated_at = now

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit.id,
        action="MODULE_TOGGLED",
        entity_type="unit_module",
        entity_id=module_code,
        ip_address=ip_address,
        details={"module_code": module_code, "is_enabled": is_enabled},
    )
    db.commit()

    return _build_module_response(module_def, rows_by_code)
