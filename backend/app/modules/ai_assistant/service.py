import base64
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, InvalidOperation
import json
import logging
import re
from typing import Any
import unicodedata
import uuid
from zoneinfo import ZoneInfo

import requests
import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.audit.service import log_audit
from app.core.clients.models import Client
from app.core.clients.schemas import normalize_cpf_cnpj
from app.core.exceptions import AppException
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.core.vehicles.models import Vehicle, VehicleType
from app.modules.ai_assistant.schemas import (
    AiActionType,
    AiExecutedItem,
    AiExecuteResponse,
    AiInterpretResponse,
    AiProposedAction,
    AiPurchaseForecastItem,
    AiPurchaseForecastResponse,
)
from app.modules.cash_register.models import (
    CashMovement,
    CashMovementType,
    CashRegister,
    CashRegisterStatus,
)
from app.modules.cash_register.service import cash_register_service
from app.modules.inventory.models import Product, StockMovement, StockMovementType
from app.modules.quotes.models import Quote, QuoteItem, QuoteStatus
from app.modules.scheduling.models import Schedule, ScheduleStatus
from app.modules.work_orders.models import (
    WorkOrder,
    WorkOrderItem,
    WorkOrderItemType,
    WorkOrderStatus,
)

logger = logging.getLogger(__name__)

_WEEKDAY_NAMES_PT = [
    "segunda-feira",
    "terça-feira",
    "quarta-feira",
    "quinta-feira",
    "sexta-feira",
    "sábado",
    "domingo",
]

_WEEKDAY_PATTERNS: list[tuple[str, int]] = [
    (r"\bsegunda(?:-feira)?\b", 0),
    (r"\bterca(?:-feira)?\b", 1),
    (r"\bquarta(?:-feira)?\b", 2),
    (r"\bquinta(?:-feira)?\b", 3),
    (r"\bsexta(?:-feira)?\b", 4),
    (r"\bsabado\b", 5),
    (r"\bdomingo\b", 6),
]

# (padrão normalizado, marca, modelo formatado, VehicleType)
_KNOWN_VEHICLES: list[tuple[str, str, str, str]] = [
    # Motos Honda
    ("cg 160", "Honda", "CG 160", VehicleType.MOTORCYCLE.value),
    ("cg160", "Honda", "CG 160", VehicleType.MOTORCYCLE.value),
    ("cg 150", "Honda", "CG 150", VehicleType.MOTORCYCLE.value),
    ("cg150", "Honda", "CG 150", VehicleType.MOTORCYCLE.value),
    ("cg 125", "Honda", "CG 125", VehicleType.MOTORCYCLE.value),
    ("titan 160", "Honda", "CG 160 Titan", VehicleType.MOTORCYCLE.value),
    ("titan 150", "Honda", "CG 150 Titan", VehicleType.MOTORCYCLE.value),
    ("titan", "Honda", "CG Titan", VehicleType.MOTORCYCLE.value),
    ("fan 160", "Honda", "CG 160 Fan", VehicleType.MOTORCYCLE.value),
    ("fan 150", "Honda", "CG 150 Fan", VehicleType.MOTORCYCLE.value),
    ("fan 125", "Honda", "CG 125 Fan", VehicleType.MOTORCYCLE.value),
    ("fan", "Honda", "CG Fan", VehicleType.MOTORCYCLE.value),
    ("start 160", "Honda", "CG 160 Start", VehicleType.MOTORCYCLE.value),
    ("bros 160", "Honda", "NXR 160 Bros", VehicleType.MOTORCYCLE.value),
    ("bros 150", "Honda", "NXR 150 Bros", VehicleType.MOTORCYCLE.value),
    ("bros", "Honda", "NXR Bros", VehicleType.MOTORCYCLE.value),
    ("xre 300", "Honda", "XRE 300", VehicleType.MOTORCYCLE.value),
    ("xre 190", "Honda", "XRE 190", VehicleType.MOTORCYCLE.value),
    ("xre", "Honda", "XRE", VehicleType.MOTORCYCLE.value),
    ("sahara 300", "Honda", "Sahara 300", VehicleType.MOTORCYCLE.value),
    ("sahara", "Honda", "Sahara", VehicleType.MOTORCYCLE.value),
    ("cb 300", "Honda", "CB 300", VehicleType.MOTORCYCLE.value),
    ("cb300", "Honda", "CB 300", VehicleType.MOTORCYCLE.value),
    ("cb 250", "Honda", "CB 250 Twister", VehicleType.MOTORCYCLE.value),
    ("twister", "Honda", "CB Twister", VehicleType.MOTORCYCLE.value),
    ("biz 125", "Honda", "Biz 125", VehicleType.MOTORCYCLE.value),
    ("biz 110", "Honda", "Biz 110", VehicleType.MOTORCYCLE.value),
    ("biz", "Honda", "Biz", VehicleType.MOTORCYCLE.value),
    ("pop 110", "Honda", "Pop 110i", VehicleType.MOTORCYCLE.value),
    ("pop 100", "Honda", "Pop 100", VehicleType.MOTORCYCLE.value),
    ("pcx 160", "Honda", "PCX 160", VehicleType.MOTORCYCLE.value),
    ("pcx 150", "Honda", "PCX 150", VehicleType.MOTORCYCLE.value),
    ("pcx", "Honda", "PCX", VehicleType.MOTORCYCLE.value),
    ("adv 150", "Honda", "ADV 150", VehicleType.MOTORCYCLE.value),
    ("elite 125", "Honda", "Elite 125", VehicleType.MOTORCYCLE.value),
    ("hornet", "Honda", "CB 600F Hornet", VehicleType.MOTORCYCLE.value),
    # Motos Yamaha
    ("fazer 250", "Yamaha", "Fazer 250", VehicleType.MOTORCYCLE.value),
    ("fz25", "Yamaha", "FZ25 Fazer", VehicleType.MOTORCYCLE.value),
    ("fazer 150", "Yamaha", "Fazer 150", VehicleType.MOTORCYCLE.value),
    ("fz15", "Yamaha", "FZ15", VehicleType.MOTORCYCLE.value),
    ("fazer", "Yamaha", "Fazer", VehicleType.MOTORCYCLE.value),
    ("factor 150", "Yamaha", "Factor 150", VehicleType.MOTORCYCLE.value),
    ("factor 125", "Yamaha", "Factor 125", VehicleType.MOTORCYCLE.value),
    ("factor", "Yamaha", "Factor", VehicleType.MOTORCYCLE.value),
    ("lander 250", "Yamaha", "XTZ 250 Lander", VehicleType.MOTORCYCLE.value),
    ("lander", "Yamaha", "Lander 250", VehicleType.MOTORCYCLE.value),
    ("crosser 150", "Yamaha", "Crosser 150", VehicleType.MOTORCYCLE.value),
    ("crosser", "Yamaha", "Crosser 150", VehicleType.MOTORCYCLE.value),
    ("nmax 160", "Yamaha", "NMAX 160", VehicleType.MOTORCYCLE.value),
    ("nmax", "Yamaha", "NMAX", VehicleType.MOTORCYCLE.value),
    ("fluo", "Yamaha", "Fluo 125", VehicleType.MOTORCYCLE.value),
    ("mt 03", "Yamaha", "MT-03", VehicleType.MOTORCYCLE.value),
    ("mt-03", "Yamaha", "MT-03", VehicleType.MOTORCYCLE.value),
    ("mt 07", "Yamaha", "MT-07", VehicleType.MOTORCYCLE.value),
    ("mt-07", "Yamaha", "MT-07", VehicleType.MOTORCYCLE.value),
    ("ybr", "Yamaha", "YBR 125", VehicleType.MOTORCYCLE.value),
    ("xtz", "Yamaha", "XTZ", VehicleType.MOTORCYCLE.value),
    # Outras motos
    ("intruder", "Suzuki", "Intruder 125", VehicleType.MOTORCYCLE.value),
    ("burgman", "Suzuki", "Burgman 125", VehicleType.MOTORCYCLE.value),
    ("v-strom", "Suzuki", "V-Strom", VehicleType.MOTORCYCLE.value),
    ("dk 150", "Haojue", "DK 150", VehicleType.MOTORCYCLE.value),
    ("dominar", "Bajaj", "Dominar", VehicleType.MOTORCYCLE.value),
    ("shineray", "Shineray", "Shineray", VehicleType.MOTORCYCLE.value),
    # Carros
    ("uno", "Fiat", "Uno", VehicleType.CAR.value),
    ("palio", "Fiat", "Palio", VehicleType.CAR.value),
    ("siena", "Fiat", "Siena", VehicleType.CAR.value),
    ("strada", "Fiat", "Strada", VehicleType.CAR.value),
    ("toro", "Fiat", "Toro", VehicleType.CAR.value),
    ("mobi", "Fiat", "Mobi", VehicleType.CAR.value),
    ("argo", "Fiat", "Argo", VehicleType.CAR.value),
    ("cronos", "Fiat", "Cronos", VehicleType.CAR.value),
    ("fiorino", "Fiat", "Fiorino", VehicleType.CAR.value),
    ("gol", "Volkswagen", "Gol", VehicleType.CAR.value),
    ("voyage", "Volkswagen", "Voyage", VehicleType.CAR.value),
    ("saveiro", "Volkswagen", "Saveiro", VehicleType.CAR.value),
    ("polo", "Volkswagen", "Polo", VehicleType.CAR.value),
    ("virtus", "Volkswagen", "Virtus", VehicleType.CAR.value),
    ("t-cross", "Volkswagen", "T-Cross", VehicleType.CAR.value),
    ("nivus", "Volkswagen", "Nivus", VehicleType.CAR.value),
    ("fox", "Volkswagen", "Fox", VehicleType.CAR.value),
    ("jetta", "Volkswagen", "Jetta", VehicleType.CAR.value),
    ("amarok", "Volkswagen", "Amarok", VehicleType.CAR.value),
    ("onix", "Chevrolet", "Onix", VehicleType.CAR.value),
    ("prisma", "Chevrolet", "Prisma", VehicleType.CAR.value),
    ("celta", "Chevrolet", "Celta", VehicleType.CAR.value),
    ("corsa", "Chevrolet", "Corsa", VehicleType.CAR.value),
    ("classic", "Chevrolet", "Classic", VehicleType.CAR.value),
    ("spin", "Chevrolet", "Spin", VehicleType.CAR.value),
    ("tracker", "Chevrolet", "Tracker", VehicleType.CAR.value),
    ("s10", "Chevrolet", "S10", VehicleType.CAR.value),
    ("montana", "Chevrolet", "Montana", VehicleType.CAR.value),
    ("cruze", "Chevrolet", "Cruze", VehicleType.CAR.value),
    ("hb20", "Hyundai", "HB20", VehicleType.CAR.value),
    ("creta", "Hyundai", "Creta", VehicleType.CAR.value),
    ("corolla", "Toyota", "Corolla", VehicleType.CAR.value),
    ("hilux", "Toyota", "Hilux", VehicleType.CAR.value),
    ("yaris", "Toyota", "Yaris", VehicleType.CAR.value),
    ("etios", "Toyota", "Etios", VehicleType.CAR.value),
    ("sw4", "Toyota", "SW4", VehicleType.CAR.value),
    ("civic", "Honda", "Civic", VehicleType.CAR.value),
    ("fit", "Honda", "Fit", VehicleType.CAR.value),
    ("city", "Honda", "City", VehicleType.CAR.value),
    ("hr-v", "Honda", "HR-V", VehicleType.CAR.value),
    ("fiesta", "Ford", "Fiesta", VehicleType.CAR.value),
    ("ecosport", "Ford", "EcoSport", VehicleType.CAR.value),
    ("focus", "Ford", "Focus", VehicleType.CAR.value),
    ("ranger", "Ford", "Ranger", VehicleType.CAR.value),
    ("ford ka", "Ford", "Ka", VehicleType.CAR.value),
    ("kwid", "Renault", "Kwid", VehicleType.CAR.value),
    ("sandero", "Renault", "Sandero", VehicleType.CAR.value),
    ("logan", "Renault", "Logan", VehicleType.CAR.value),
    ("duster", "Renault", "Duster", VehicleType.CAR.value),
    ("oroch", "Renault", "Oroch", VehicleType.CAR.value),
    ("kicks", "Nissan", "Kicks", VehicleType.CAR.value),
    ("versa", "Nissan", "Versa", VehicleType.CAR.value),
    ("frontier", "Nissan", "Frontier", VehicleType.CAR.value),
    ("compass", "Jeep", "Compass", VehicleType.CAR.value),
    ("renegade", "Jeep", "Renegade", VehicleType.CAR.value),
    ("l200", "Mitsubishi", "L200", VehicleType.CAR.value),
    # Caminhões / Ônibus
    ("caminhao", "Pesado", "Caminhão", VehicleType.TRUCK_BUS.value),
    ("carreta", "Pesado", "Carreta", VehicleType.TRUCK_BUS.value),
    ("onibus", "Pesado", "Ônibus", VehicleType.TRUCK_BUS.value),
    ("scania", "Scania", "Caminhão Scania", VehicleType.TRUCK_BUS.value),
    ("iveco", "Iveco", "Iveco", VehicleType.TRUCK_BUS.value),
    ("constellation", "Volkswagen", "Constellation", VehicleType.TRUCK_BUS.value),
    ("sprinter", "Mercedes-Benz", "Sprinter", VehicleType.TRUCK_BUS.value),
    ("ducato", "Fiat", "Ducato", VehicleType.TRUCK_BUS.value),
    # Tratores / Agrícolas
    ("trator", "Agrícola", "Trator", VehicleType.TRACTOR_AGRI.value),
    ("colheitadeira", "Agrícola", "Colheitadeira", VehicleType.TRACTOR_AGRI.value),
    ("retroescavadeira", "Agrícola", "Retroescavadeira", VehicleType.TRACTOR_AGRI.value),
    ("john deere", "John Deere", "Trator John Deere", VehicleType.TRACTOR_AGRI.value),
    ("massey", "Massey Ferguson", "Trator Massey", VehicleType.TRACTOR_AGRI.value),
]

_COLOR_MAP: dict[str, str] = {
    "preto": "Preta",
    "preta": "Preta",
    "branco": "Branca",
    "branca": "Branca",
    "prata": "Prata",
    "vermelho": "Vermelha",
    "vermelha": "Vermelha",
    "azul": "Azul",
    "cinza": "Cinza",
    "grafite": "Grafite",
    "verde": "Verde",
    "amarelo": "Amarela",
    "amarela": "Amarela",
    "vinho": "Vinho",
    "laranja": "Laranja",
}

_PLATE_FALSE_PREFIXES = {"CEP", "CPF", "TEL", "CEL", "PIX", "DIA", "ANO", "MES", "QTD", "HRS"}

_NAME_STOP_WORDS = {
    "placa",
    "telefone",
    "tel",
    "fone",
    "cel",
    "celular",
    "whatsapp",
    "zap",
    "cpf",
    "cnpj",
    "moto",
    "carro",
    "veiculo",
    "caminhao",
    "trator",
    "amanha",
    "hoje",
    "depois",
    "segunda",
    "terca",
    "quarta",
    "quinta",
    "sexta",
    "sabado",
    "domingo",
    "dia",
    "as",
    "para",
    "pra",
    "pro",
    "com",
    "valor",
    "troca",
    "trocar",
    "revisao",
    "pneu",
    "pneus",
    "remendo",
    "conserto",
    "vulcanizacao",
    "alinhamento",
    "balanceamento",
    "servico",
    "oleo",
    "relacao",
    "freio",
    "pastilha",
    "bateria",
    "motor",
    "orcamento",
    "agendamento",
    "agendar",
    "marcar",
    "os",
    "ordem",
    "caixa",
    "pix",
    "dinheiro",
    "cartao",
    "debito",
    "credito",
    "no",
    "na",
    "em",
    "por",
    "r",
    "reais",
    "da",
    "do",
    "de",
    "das",
    "dos",
    "e",
    "que",
    "fazer",
    "abrir",
    "criar",
    "novo",
    "nova",
    "cliente",
}


@dataclass
class _UnitContext:
    unit: Unit
    now_local: datetime
    clients: list[Client]
    vehicles: list[Vehicle]
    clients_by_id: dict[str, Client]
    vehicles_by_id: dict[str, Vehicle]
    vehicles_by_plate: dict[str, Vehicle]
    vehicles_by_client_id: dict[str, list[Vehicle]]


def _now_sao_paulo() -> datetime:
    try:
        return datetime.now(ZoneInfo("America/Sao_Paulo"))
    except Exception:
        return datetime.now(timezone(timedelta(hours=-3)))


def _strip_accents(value: str) -> str:
    nfkd = unicodedata.normalize("NFKD", value)
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def _normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", _strip_accents(value).lower()).strip()


def _normalize_plate(plate: str | None) -> str:
    if not plate:
        return ""
    return re.sub(r"[^A-Z0-9]", "", _strip_accents(plate).upper())[:10]


def _default_vehicle_type_for_unit(unit: Unit) -> str:
    if unit.slug == "mecanica_motos":
        return VehicleType.MOTORCYCLE.value
    return VehicleType.CAR.value


def _parse_decimal(value: Any, default: Decimal = Decimal("0.00")) -> Decimal:
    if value is None or value == "":
        return default
    if isinstance(value, Decimal):
        return value.quantize(Decimal("0.01"))
    if isinstance(value, (int, float)):
        return Decimal(str(value)).quantize(Decimal("0.01"))
    raw = str(value).strip().replace("R$", "").replace(" ", "")
    if "," in raw and "." in raw:
        raw = raw.replace(".", "").replace(",", ".")
    elif "," in raw:
        raw = raw.replace(",", ".")
    try:
        return Decimal(raw).quantize(Decimal("0.01"))
    except InvalidOperation:
        return default


def _parse_uuid(value: Any) -> uuid.UUID | None:
    if not value:
        return None
    try:
        return uuid.UUID(str(value).strip())
    except (ValueError, TypeError, AttributeError):
        return None


def _parse_date(value: Any) -> date:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    raw = str(value or "").strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    raise AppException(
        status_code=400,
        code="INVALID_DATE",
        message=f"Data inválida '{raw}'. Utilize o formato YYYY-MM-DD.",
    )


def _parse_time(value: Any) -> time:
    if isinstance(value, time):
        return value
    raw = str(value or "").strip()
    m = re.match(r"^(\d{1,2})[:hH](\d{2})(?::\d{2})?$", raw)
    if m:
        hh, mm = int(m.group(1)), int(m.group(2))
        if 0 <= hh <= 23 and 0 <= mm <= 59:
            return time(hh, mm)
    raise AppException(
        status_code=400,
        code="INVALID_TIME",
        message=f"Horário inválido '{raw}'. Utilize o formato HH:MM.",
    )


def _normalize_payment_method(raw: str | None) -> str:
    if not raw:
        return "CASH"
    norm = _normalize_text(raw)
    if "pix" in norm:
        return "PIX"
    if "debito" in norm or "debit" in norm:
        return "DEBIT_CARD"
    if "credito" in norm or "credit" in norm or "cartao" in norm:
        return "CREDIT_CARD"
    if "dinheiro" in norm or "cash" in norm or "especie" in norm:
        return "CASH"
    upper = re.sub(r"[^A-Z0-9_]", "_", _strip_accents(raw).upper()).strip("_")
    return (upper or "CASH")[:30]


def _parse_history(history_json: str | None) -> list[dict[str, str]]:
    if not history_json or not history_json.strip():
        return []
    try:
        parsed = json.loads(history_json)
    except (json.JSONDecodeError, TypeError):
        return []
    if not isinstance(parsed, list):
        return []
    result: list[dict[str, str]] = []
    for item in parsed[-6:]:
        if not isinstance(item, dict):
            continue
        role_raw = str(item.get("role") or item.get("sender") or "user").lower()
        role = "model" if role_raw in {"assistant", "model", "ai", "bot"} else "user"
        content = str(item.get("content") or item.get("text") or "").strip()
        if content:
            result.append({"role": role, "content": content[:1000]})
    return result


def _parse_screen_context(screen_context_json: str | None) -> dict[str, Any] | None:
    if not screen_context_json or not screen_context_json.strip():
        return None
    try:
        parsed = json.loads(screen_context_json)
    except (json.JSONDecodeError, TypeError):
        return None
    if not isinstance(parsed, dict):
        return None

    raw_type = str(parsed.get("screen_type") or "free").strip().lower()
    screen_type = raw_type if raw_type in {"free", "form", "list", "detail"} else "free"
    screen_id_raw = parsed.get("screen_id")
    screen_id = str(screen_id_raw).strip()[:100] if screen_id_raw else None
    screen_title = str(parsed.get("screen_title") or "").strip()[:150]
    route_raw = parsed.get("route")
    route = str(route_raw).strip()[:200] if route_raw else None

    raw_fields = parsed.get("form_fields")
    form_field_keys: list[str] = []
    form_fields_meta: list[dict[str, Any]] = []
    if isinstance(raw_fields, list):
        for entry in raw_fields:
            if isinstance(entry, str) and entry.strip():
                key = entry.strip()
                if key not in form_field_keys:
                    form_field_keys.append(key)
                    form_fields_meta.append({"name": key})
            elif isinstance(entry, dict):
                key = str(
                    entry.get("name") or entry.get("key") or entry.get("id") or ""
                ).strip()
                if key and key not in form_field_keys:
                    form_field_keys.append(key)
                    meta: dict[str, Any] = {"name": key}
                    if entry.get("label"):
                        meta["label"] = str(entry["label"]).strip()[:120]
                    if entry.get("type"):
                        meta["type"] = str(entry["type"]).strip()[:40]
                    if isinstance(entry.get("options"), list):
                        meta["options"] = entry["options"][:30]
                    if entry.get("description"):
                        meta["description"] = str(entry["description"]).strip()[:200]
                    form_fields_meta.append(meta)
    elif isinstance(raw_fields, dict):
        for k, v in raw_fields.items():
            key = str(k).strip()
            if key and key not in form_field_keys:
                form_field_keys.append(key)
                meta = {"name": key}
                if isinstance(v, str) and v.strip():
                    meta["label"] = v.strip()[:120]
                elif isinstance(v, dict):
                    meta.update(v)
                    meta["name"] = key
                form_fields_meta.append(meta)

    allowed_actions: list[str] = []
    raw_allowed = parsed.get("allowed_actions")
    if isinstance(raw_allowed, list):
        for act in raw_allowed:
            norm_act = str(act or "").strip().upper()
            if norm_act and norm_act not in allowed_actions:
                allowed_actions.append(norm_act)

    current_values = (
        parsed.get("current_values")
        if isinstance(parsed.get("current_values"), dict)
        else None
    )

    return {
        "screen_id": screen_id,
        "screen_type": screen_type,
        "screen_title": screen_title,
        "route": route,
        "form_field_keys": form_field_keys,
        "form_fields_meta": form_fields_meta,
        "allowed_actions": allowed_actions,
        "current_values": current_values,
    }


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class AiAssistantService:
    """Serviço do Assistente de IA (interpretação Gemini/NLP local + execução real em transação única)."""

    def _load_unit_context(self, db: Session, unit: Unit) -> _UnitContext:
        clients = list(
            db.execute(
                sa.select(Client)
                .where(Client.is_active.is_(True))
                .order_by(Client.updated_at.desc())
                .limit(40)
            )
            .scalars()
            .all()
        )
        vehicles = list(
            db.execute(
                sa.select(Vehicle)
                .where(Vehicle.is_active.is_(True))
                .order_by(Vehicle.updated_at.desc())
                .limit(60)
            )
            .scalars()
            .all()
        )

        clients_by_id = {str(c.id): c for c in clients}
        vehicles_by_id = {str(v.id): v for v in vehicles}
        vehicles_by_plate = {_normalize_plate(v.license_plate): v for v in vehicles}
        vehicles_by_client_id: dict[str, list[Vehicle]] = {}
        for v in vehicles:
            vehicles_by_client_id.setdefault(str(v.client_id), []).append(v)

        return _UnitContext(
            unit=unit,
            now_local=_now_sao_paulo(),
            clients=clients,
            vehicles=vehicles,
            clients_by_id=clients_by_id,
            vehicles_by_id=vehicles_by_id,
            vehicles_by_plate=vehicles_by_plate,
            vehicles_by_client_id=vehicles_by_client_id,
        )

    def interpret_input(
        self,
        *,
        db: Session,
        unit: Unit,
        current_user: User,
        text: str | None = None,
        audio_bytes: bytes | None = None,
        audio_mime: str | None = None,
        image_bytes: bytes | None = None,
        image_mime: str | None = None,
        history_json: str | None = None,
        screen_context_json: str | None = None,
    ) -> AiInterpretResponse:
        clean_text = (text or "").strip()
        history = _parse_history(history_json)
        screen_context = _parse_screen_context(screen_context_json)

        # Atalho direto no chat quando o usuário pede estimativa da próxima lista de compras
        if (
            clean_text
            and not audio_bytes
            and not image_bytes
            and re.search(
                r"\b(lista\s+de\s+compras|estimar\s+compras|pr[oó]xim[ao]s?\s+compras|o\s+que\s+comprar|reposi[cç][aã]o\s+de\s+estoque)\b",
                clean_text.lower(),
            )
            and UserRole.is_owner_or_above(current_user.role)
        ):
            forecast = self.estimate_purchase_forecast(
                db=db, unit=unit, current_user=current_user
            )
            if forecast.items:
                lines = [
                    f"• {it.product_name}: comprar {it.suggested_qty} un (atual: {it.current_stock}, mín: {it.min_stock}) — est. R$ {it.estimated_total_cost:.2f}"
                    for it in forecast.items[:8]
                ]
                msg = (
                    f"{forecast.summary}\n\n"
                    + "\n".join(lines)
                    + f"\n\nTotal estimado: R$ {forecast.total_estimated_cost:.2f} (abra Estoque > Estimar Compras para copiar a lista completa)."
                )
            else:
                msg = forecast.summary
            return AiInterpretResponse(
                transcript=clean_text,
                assistant_message=msg,
                actions=[],
                needs_clarification=False,
                provider=forecast.provider,
                form_fill=None,
                screen_id=screen_context.get("screen_id") if screen_context else None,
            )

        ctx = self._load_unit_context(db, unit)
        settings = get_settings()

        if settings.gemini_api_key.strip():
            gemini_result = self._interpret_with_gemini(
                ctx=ctx,
                current_user=current_user,
                text=clean_text,
                audio_bytes=audio_bytes,
                audio_mime=audio_mime,
                image_bytes=image_bytes,
                image_mime=image_mime,
                history=history,
                screen_context=screen_context,
                api_key=settings.gemini_api_key.strip(),
                model=settings.gemini_model.strip() or "gemini-3.5-flash-lite",
            )
            if gemini_result is not None:
                return gemini_result

        return self._interpret_local_nlp(
            ctx=ctx,
            current_user=current_user,
            text=clean_text,
            has_audio=bool(audio_bytes),
            has_image=bool(image_bytes),
            history=history,
            screen_context=screen_context,
        )

    # -------------------------------------------------------------------------
    # Interpretação via Gemini REST API
    # -------------------------------------------------------------------------
    def _build_screen_context_prompt(
        self, screen_context: dict[str, Any] | None
    ) -> str:
        if not screen_context or screen_context.get("screen_type") == "free":
            return (
                "CONTEXTO DA TELA ATUAL: MODO LIVRE (Home / Painel Principal).\n"
                "O usuário pode solicitar qualquer ação suportada na unidade "
                "(cadastrar cliente, veículo, agendamento, OS, orçamento ou movimentação de caixa). "
                "Defina \"form_fill\": null neste modo.\n"
            )

        screen_type = screen_context["screen_type"]
        screen_id = screen_context.get("screen_id") or ""
        screen_title = screen_context.get("screen_title") or screen_id or "Tela atual"
        allowed_actions = screen_context.get("allowed_actions") or []

        if screen_type == "form":
            fields_meta = screen_context.get("form_fields_meta") or []
            field_keys = screen_context.get("form_field_keys") or []
            current_values = screen_context.get("current_values")
            lines = [
                f"CONTEXTO DA TELA ATUAL: MODO FORMULÁRIO (Auto-Preenchimento) — '{screen_title}' (screen_id='{screen_id}').",
                "INSTRUÇÕES DE AUTO-PREENCHIMENTO:",
                "- Foque EXCLUSIVAMENTE nos dados relevantes para esta tela de formulário.",
                "- Extraia um objeto JSON limpo no campo \"form_fill\" utilizando EXCLUSIVAMENTE as chaves exatas listadas em form_fields abaixo.",
                "- Omita chaves que não puderem ser inferidas da mensagem, áudio ou imagem.",
                "- Cruze os valores com os clientes e veículos já cadastrados abaixo (ex.: preencher client_id, client_name, vehicle_id, license_plate, datas em YYYY-MM-DD, horários em HH:MM, preços numéricos, medidas de pneu como '195/55 R15').",
                "- Se houver IMAGEM anexada (foto de placa veicular, lateral de pneu/medida, documento, nota fiscal ou peça), extraia placa, medida de pneu, marca/modelo, valores ou dados visíveis diretamente para 'form_fill' e descreva brevemente o que leu em 'transcript'.",
                "- Inclua 'actions' SOMENTE se o usuário pedir explicitamente para salvar/cadastrar/registrar imediatamente (ex.: 'salva agora', 'já pode cadastrar', 'registra direto'). Caso contrário, retorne \"actions\": [] e \"needs_clarification\": false sempre que pelo menos 1 campo útil for preenchido em 'form_fill'.",
                f"CHAVES EXATAS PERMITIDAS EM form_fill: {json.dumps(field_keys, ensure_ascii=False)}",
                f"DETALHES DOS CAMPOS (form_fields): {json.dumps(fields_meta, ensure_ascii=False)}",
            ]
            if allowed_actions:
                lines.append(
                    f"Ações associadas a este formulário (somente se pedido para salvar direto): {json.dumps(allowed_actions, ensure_ascii=False)}"
                )
            if current_values:
                lines.append(
                    f"Valores atualmente preenchidos no formulário: {json.dumps(current_values, ensure_ascii=False)}"
                )
            return "\n".join(lines) + "\n"

        # list ou detail
        lines = [
            f"CONTEXTO DA TELA ATUAL: MODO {screen_type.upper()} — '{screen_title}' (screen_id='{screen_id}').",
            "Defina \"form_fill\": null neste modo.",
        ]
        if allowed_actions:
            lines.append(
                f"PRIORIZE as ações relevantes para esta tela (allowed_actions): {json.dumps(allowed_actions, ensure_ascii=False)}. "
                "Ainda assim, encadeie CREATE_CLIENT e/ou CREATE_VEHICLE antes quando necessário para concluir a ação."
            )
        return "\n".join(lines) + "\n"

    def _build_gemini_system_prompt(
        self,
        ctx: _UnitContext,
        current_user: User,
        screen_context: dict[str, Any] | None = None,
    ) -> str:
        now = ctx.now_local
        weekday_pt = _WEEKDAY_NAMES_PT[now.weekday()]
        default_vtype = _default_vehicle_type_for_unit(ctx.unit)
        is_owner = UserRole.is_owner_or_above(current_user.role)

        clients_brief = [
            {
                "id": str(c.id),
                "full_name": c.full_name,
                "nickname": c.nickname,
                "phone": c.phone,
            }
            for c in ctx.clients
        ]
        vehicles_brief = [
            {
                "id": str(v.id),
                "client_id": str(v.client_id),
                "license_plate": v.license_plate,
                "brand": v.brand,
                "model": v.model,
                "vehicle_type": v.vehicle_type,
                "year": v.year,
                "color": v.color,
            }
            for v in ctx.vehicles
        ]

        cash_rule = (
            "O usuário é proprietário/administrador (OWNER ou SUPER_ADMIN) e PODE criar movimentações de caixa (CREATE_CASH_MOVEMENT)."
            if is_owner
            else (
                "REGRA DE SEGURANÇA CRÍTICA: O usuário é EMPLOYEE (não é OWNER/SUPER_ADMIN). "
                "NUNCA proponha CREATE_CASH_MOVEMENT! Se ele pedir para lançar no caixa, "
                "retorne actions=[] e needs_clarification=true explicando que movimentações "
                "de caixa são exclusivas do proprietário."
            )
        )

        screen_prompt = self._build_screen_context_prompt(screen_context)

        return (
            "Você é o Assistente de IA operacional multimodal (texto, áudio e imagem) do sistema de gestão para Borracharia e Mecânica de Motos.\n"
            f"Unidade ativa: {ctx.unit.name} (slug: {ctx.unit.slug}).\n"
            f"Data e hora atual (America/Sao_Paulo): {now.strftime('%Y-%m-%d %H:%M')} ({weekday_pt}).\n"
            f"Usuário atual: {current_user.full_name} (perfil: {current_user.role}).\n"
            f"{cash_rule}\n\n"
            f"{screen_prompt}\n"
            "REGRAS DE NEGÓCIO:\n"
            f"1. Na unidade '{ctx.unit.slug}', o tipo padrão para veículos novos é vehicle_type='{default_vtype}'. "
            "Na 'mecanica_motos', veículos novos devem ter vehicle_type='MOTORCYCLE' (a menos que especificado carro/caminhão). "
            "Valores válidos para vehicle_type: 'CAR', 'MOTORCYCLE', 'TRUCK_BUS', 'TRACTOR_AGRI'.\n"
            "2. Resolva TODAS as datas relativas ('hoje', 'amanhã', 'depois de amanhã', 'sexta', 'próxima semana') "
            "para YYYY-MM-DD usando a data atual acima.\n"
            "3. Sempre consulte as listas de clientes e veículos já cadastrados abaixo para reutilizar 'client_id' e 'vehicle_id' "
            "sem duplicar cadastros.\n"
            "4. Se um cliente mencionado NÃO existir na lista abaixo, proponha CREATE_CLIENT ANTES de "
            "CREATE_VEHICLE, CREATE_SCHEDULE, CREATE_WORK_ORDER ou CREATE_QUOTE.\n"
            "5. Se um veículo mencionado NÃO existir na lista abaixo (ou for necessário para CREATE_WORK_ORDER / CREATE_QUOTE "
            "e o cliente ainda não tiver veículo), proponha CREATE_VEHICLE ANTES da OS/Orçamento/Agendamento.\n"
            "6. Para CREATE_CASH_MOVEMENT, use type 'INFLOW' ou 'OUTFLOW', payment_method entre "
            "'CASH', 'PIX', 'DEBIT_CARD', 'CREDIT_CARD', e category curta em PT-BR (ex: 'Serviço Rápido Avulso', "
            "'Venda Balcão', 'Marmita / Almoço', 'Café / Água', 'Peça no Concorrente', 'Combustível', 'Outro').\n"
            "7. Para CREATE_WORK_ORDER e CREATE_QUOTE, quando valores/serviços/peças forem citados, inclua o array 'items' "
            "com objetos {item_type: 'SERVICE'|'PRODUCT', name, quantity, unit_price}.\n"
            "8. Quando houver IMAGEM anexada, leia placas veiculares (padrão Mercosul ou antigo), medidas de pneu "
            "(ex.: 195/55 R15, 295/80 R22.5, 90/90-18), marca/modelo do veículo/pneu, valores ou dados de nota/documento.\n"
            "9. Se faltarem informações indispensáveis para executar com segurança (e não houver campos úteis para form_fill), "
            "defina needs_clarification=true, actions=[] e faça uma pergunta curta e objetiva em PT-BR.\n\n"
            "AÇÕES PERMITIDAS (action_type):\n"
            "- CREATE_CLIENT: {full_name, phone, nickname?, cpf_cnpj?, notes?}\n"
            "- CREATE_VEHICLE: {license_plate, model, brand?, vehicle_type?, year?, color?, client_id?, client_name?}\n"
            "- CREATE_SCHEDULE: {scheduled_date (YYYY-MM-DD), scheduled_time (HH:MM), service_description, estimated_duration_minutes?, notes?, client_id?, client_name?, vehicle_id?, vehicle_plate?}\n"
            "- CREATE_WORK_ORDER: {description, client_id?, client_name?, vehicle_id?, vehicle_plate?, items?: [{item_type, name, quantity, unit_price}]}\n"
            "- CREATE_QUOTE: {description, client_id?, client_name?, vehicle_id?, vehicle_plate?, valid_until?, items?: [{item_type, name, quantity, unit_price}]}\n"
            "- CREATE_CASH_MOVEMENT: {type ('INFLOW'|'OUTFLOW'), amount, payment_method, category, description}\n\n"
            "RESPONDA EXCLUSIVAMENTE EM JSON VÁLIDO no formato:\n"
            "{\n"
            '  "transcript": "texto transcrito fielmente em PT-BR (ou resumo do que foi lido na imagem/texto digitado)",\n'
            '  "assistant_message": "mensagem curta, clara e profissional em PT-BR resumindo o que foi entendido",\n'
            '  "needs_clarification": false,\n'
            '  "form_fill": null,\n'
            '  "actions": [\n'
            '    {"action_type": "CREATE_SCHEDULE", "summary": "resumo curto para o card de confirmação", "data": {}}\n'
            "  ]\n"
            "}\n\n"
            f"CLIENTES EXISTENTES ({len(clients_brief)}):\n{json.dumps(clients_brief, ensure_ascii=False)}\n\n"
            f"VEÍCULOS EXISTENTES ({len(vehicles_brief)}):\n{json.dumps(vehicles_brief, ensure_ascii=False)}"
        )

    def _build_gemini_model_chain(self, configured_model: str) -> list[str]:
        candidates = [
            configured_model.strip() if configured_model else "",
            "gemini-2.5-flash-lite",
            "gemini-2.5-flash",
        ]
        chain: list[str] = []
        for candidate in candidates:
            if candidate and candidate not in chain:
                chain.append(candidate)
        return chain

    def _normalize_gemini_contents(
        self, raw_contents: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """Garante alternância estrita user/model exigida pela API Gemini v1beta."""
        normalized: list[dict[str, Any]] = []
        for entry in raw_contents:
            role = "model" if entry.get("role") == "model" else "user"
            parts = entry.get("parts") or []
            if not parts:
                continue
            if not normalized and role == "model":
                continue
            if normalized and normalized[-1]["role"] == role:
                normalized[-1]["parts"].extend(parts)
            else:
                normalized.append({"role": role, "parts": list(parts)})
        return normalized

    def _post_gemini_generate_content(
        self,
        *,
        api_key: str,
        configured_model: str,
        payload: dict[str, Any],
        timeout: int = 25,
    ) -> str | None:
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        }
        for candidate_model in self._build_gemini_model_chain(configured_model):
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{candidate_model}:generateContent"
            )
            req_payload = dict(payload)
            gen_cfg = dict(req_payload.get("generationConfig") or {})
            if "3." in candidate_model:
                gen_cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
            elif "2.5" in candidate_model:
                gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
            req_payload["generationConfig"] = gen_cfg

            try:
                resp = requests.post(url, headers=headers, json=req_payload, timeout=timeout)
                if resp.status_code != 200:
                    logger.warning(
                        "Gemini API (%s) retornou status %s: %s",
                        candidate_model,
                        resp.status_code,
                        (resp.text or "")[:240],
                    )
                    continue

                body = resp.json()
                candidates = body.get("candidates") or []
                if not candidates:
                    logger.warning("Gemini API (%s) sem candidates.", candidate_model)
                    continue

                parts = candidates[0].get("content", {}).get("parts") or []
                raw_text = "".join(
                    str(part.get("text", ""))
                    for part in parts
                    if isinstance(part, dict) and not part.get("thought")
                )
                if raw_text.strip():
                    return raw_text
            except Exception:
                logger.warning(
                    "Falha na chamada ao Gemini (%s); tentando próximo modelo/fallback.",
                    candidate_model,
                    exc_info=True,
                )
        return None

    def _interpret_with_gemini(
        self,
        *,
        ctx: _UnitContext,
        current_user: User,
        text: str,
        audio_bytes: bytes | None,
        audio_mime: str | None,
        image_bytes: bytes | None,
        image_mime: str | None,
        history: list[dict[str, str]],
        screen_context: dict[str, Any] | None,
        api_key: str,
        model: str,
    ) -> AiInterpretResponse | None:
        contents: list[dict[str, Any]] = []
        for turn in history:
            contents.append(
                {
                    "role": turn["role"],
                    "parts": [{"text": turn["content"]}],
                }
            )

        user_parts: list[dict[str, Any]] = []
        if audio_bytes:
            clean_mime = (audio_mime or "audio/webm").split(";")[0].strip().lower()
            if not clean_mime.startswith("audio/"):
                clean_mime = "audio/webm"
            user_parts.append(
                {
                    "inline_data": {
                        "mime_type": clean_mime,
                        "data": base64.b64encode(audio_bytes).decode("ascii"),
                    }
                }
            )

        if image_bytes:
            clean_img_mime = (image_mime or "image/jpeg").split(";")[0].strip().lower()
            if clean_img_mime == "image/jpg":
                clean_img_mime = "image/jpeg"
            if not clean_img_mime.startswith("image/"):
                clean_img_mime = "image/jpeg"
            user_parts.append(
                {
                    "inline_data": {
                        "mime_type": clean_img_mime,
                        "data": base64.b64encode(image_bytes).decode("ascii"),
                    }
                }
            )

        instruction_chunks: list[str] = []
        if text:
            if audio_bytes or image_bytes:
                instruction_chunks.append(f"Contexto adicional digitado pelo usuário: {text}")
            else:
                instruction_chunks.append(text)
        if audio_bytes:
            instruction_chunks.append(
                "Transcreva fielmente o áudio em PT-BR no campo 'transcript'."
            )
        if image_bytes:
            instruction_chunks.append(
                "Analise a imagem enviada (placa, medida de pneu, veículo, documento, etiqueta ou comprovante) "
                "e extraia todas as informações relevantes."
            )
        if screen_context and screen_context.get("screen_type") == "form":
            instruction_chunks.append(
                "Preencha o objeto 'form_fill' usando apenas as chaves exatas do formulário atual."
            )
        elif audio_bytes or image_bytes:
            instruction_chunks.append("Gere as ações estruturadas correspondentes.")

        if instruction_chunks:
            user_parts.append({"text": "\n".join(instruction_chunks)})
        else:
            user_parts.append({"text": "Interprete a solicitação."})

        contents.append({"role": "user", "parts": user_parts})
        normalized_contents = self._normalize_gemini_contents(contents)

        payload = {
            "system_instruction": {
                "parts": [
                    {
                        "text": self._build_gemini_system_prompt(
                            ctx, current_user, screen_context=screen_context
                        )
                    }
                ]
            },
            "contents": normalized_contents,
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.1,
            },
        }

        try:
            raw_text = self._post_gemini_generate_content(
                api_key=api_key,
                configured_model=model,
                payload=payload,
                timeout=25,
            )
            if not raw_text:
                return None

            parsed = json.loads(_strip_json_fences(raw_text))
            if not isinstance(parsed, dict):
                return None

            return self._sanitize_gemini_response(
                parsed=parsed,
                ctx=ctx,
                current_user=current_user,
                fallback_text=text,
                screen_context=screen_context,
            )
        except Exception:
            logger.warning(
                "Falha ao interpretar JSON retornado pelo Gemini; acionando fallback local NLP.",
                exc_info=True,
            )
            return None

    def _sanitize_form_fill(
        self,
        raw_form_fill: Any,
        screen_context: dict[str, Any] | None,
    ) -> dict[str, Any] | None:
        if not isinstance(raw_form_fill, dict) or not raw_form_fill:
            return None

        allowed_keys = (
            set(screen_context.get("form_field_keys") or [])
            if screen_context
            else set()
        )
        cleaned: dict[str, Any] = {}
        for key, value in raw_form_fill.items():
            k = str(key).strip()
            if not k:
                continue
            if allowed_keys and k not in allowed_keys:
                continue
            if value is None:
                continue
            if isinstance(value, str):
                v_str = value.strip()
                if not v_str:
                    continue
                if k in {"license_plate", "vehicle_plate"}:
                    v_str = _normalize_plate(v_str)
                    if not v_str:
                        continue
                cleaned[k] = v_str
            else:
                cleaned[k] = value

        return cleaned or None

    def _sanitize_gemini_response(
        self,
        *,
        parsed: dict[str, Any],
        ctx: _UnitContext,
        current_user: User,
        fallback_text: str,
        screen_context: dict[str, Any] | None = None,
    ) -> AiInterpretResponse:
        transcript = str(parsed.get("transcript") or fallback_text or "").strip()
        assistant_message = str(
            parsed.get("assistant_message")
            or "Entendi sua solicitação. Revise os dados abaixo e confirme para salvar."
        ).strip()
        needs_clarification = bool(parsed.get("needs_clarification", False))
        raw_actions = parsed.get("actions") or []
        form_fill = self._sanitize_form_fill(parsed.get("form_fill"), screen_context)
        screen_id = screen_context.get("screen_id") if screen_context else None

        is_owner = UserRole.is_owner_or_above(current_user.role)
        blocked_cash = False
        sanitized_actions: list[AiProposedAction] = []

        if isinstance(raw_actions, list):
            for item in raw_actions:
                if not isinstance(item, dict):
                    continue
                raw_type = str(item.get("action_type") or "").strip().upper()
                try:
                    action_type = AiActionType(raw_type)
                except ValueError:
                    continue

                if action_type == AiActionType.CREATE_CASH_MOVEMENT and not is_owner:
                    blocked_cash = True
                    continue

                data = item.get("data") if isinstance(item.get("data"), dict) else {}
                clean_data = self._normalize_proposed_action_data(
                    action_type=action_type,
                    data=dict(data),
                    ctx=ctx,
                )
                summary = str(item.get("summary") or "").strip() or self._build_action_summary(
                    action_type, clean_data
                )
                sanitized_actions.append(
                    AiProposedAction(
                        action_type=action_type,
                        summary=summary[:300],
                        data=clean_data,
                    )
                )

        if blocked_cash and not sanitized_actions and not form_fill:
            assistant_message = (
                "Movimentações de caixa são restritas ao perfil Proprietário (OWNER). "
                "Peça a um proprietário para registrar esse lançamento."
            )
            needs_clarification = True

        if not sanitized_actions and not form_fill and not needs_clarification:
            needs_clarification = True

        return AiInterpretResponse(
            transcript=transcript,
            assistant_message=assistant_message,
            actions=sanitized_actions,
            needs_clarification=needs_clarification,
            provider="gemini",
            form_fill=form_fill,
            screen_id=screen_id,
        )

    def _normalize_proposed_action_data(
        self,
        *,
        action_type: AiActionType,
        data: dict[str, Any],
        ctx: _UnitContext,
    ) -> dict[str, Any]:
        # Valida client_id contra o banco carregado (ou limpa se inválido)
        if data.get("client_id"):
            cid = str(data["client_id"]).strip()
            if cid in ctx.clients_by_id:
                data.setdefault("client_name", ctx.clients_by_id[cid].full_name)
            elif _parse_uuid(cid) is None:
                data.pop("client_id", None)

        if data.get("vehicle_id"):
            vid = str(data["vehicle_id"]).strip()
            if vid in ctx.vehicles_by_id:
                v = ctx.vehicles_by_id[vid]
                data.setdefault("vehicle_plate", v.license_plate)
            elif _parse_uuid(vid) is None:
                data.pop("vehicle_id", None)

        if action_type == AiActionType.CREATE_VEHICLE:
            if data.get("license_plate"):
                data["license_plate"] = _normalize_plate(str(data["license_plate"]))
            if not data.get("vehicle_type"):
                data["vehicle_type"] = _default_vehicle_type_for_unit(ctx.unit)
            else:
                vtype = str(data["vehicle_type"]).strip().upper()
                valid_types = {vt.value for vt in VehicleType}
                data["vehicle_type"] = (
                    vtype if vtype in valid_types else _default_vehicle_type_for_unit(ctx.unit)
                )

        elif action_type == AiActionType.CREATE_CASH_MOVEMENT:
            data["type"] = (
                CashMovementType.OUTFLOW.value
                if str(data.get("type", "")).upper() == CashMovementType.OUTFLOW.value
                else CashMovementType.INFLOW.value
            )
            data["payment_method"] = _normalize_payment_method(
                str(data.get("payment_method") or "CASH")
            )
            data["amount"] = float(_parse_decimal(data.get("amount"), Decimal("0.00")))

        elif action_type in (AiActionType.CREATE_WORK_ORDER, AiActionType.CREATE_QUOTE):
            if data.get("vehicle_plate"):
                data["vehicle_plate"] = _normalize_plate(str(data["vehicle_plate"]))
            raw_items = data.get("items")
            if isinstance(raw_items, list):
                clean_items = []
                for it in raw_items:
                    if not isinstance(it, dict) or not str(it.get("name") or "").strip():
                        continue
                    itype = str(it.get("item_type") or "SERVICE").strip().upper()
                    if itype not in (
                        WorkOrderItemType.SERVICE.value,
                        WorkOrderItemType.PRODUCT.value,
                    ):
                        itype = WorkOrderItemType.SERVICE.value
                    qty = max(1, int(it.get("quantity") or 1))
                    unit_price = float(_parse_decimal(it.get("unit_price"), Decimal("0.00")))
                    clean_items.append(
                        {
                            "item_type": itype,
                            "name": str(it["name"]).strip()[:150],
                            "quantity": qty,
                            "unit_price": unit_price,
                        }
                    )
                data["items"] = clean_items

        elif action_type == AiActionType.CREATE_SCHEDULE:
            if data.get("vehicle_plate"):
                data["vehicle_plate"] = _normalize_plate(str(data["vehicle_plate"]))
            if not data.get("estimated_duration_minutes"):
                data["estimated_duration_minutes"] = 30

        return data

    # -------------------------------------------------------------------------
    # Fallback Local Inteligente PT-BR
    # -------------------------------------------------------------------------
    def _interpret_local_nlp(
        self,
        *,
        ctx: _UnitContext,
        current_user: User,
        text: str,
        has_audio: bool,
        has_image: bool = False,
        history: list[dict[str, str]],
        screen_context: dict[str, Any] | None = None,
    ) -> AiInterpretResponse:
        screen_id = screen_context.get("screen_id") if screen_context else None
        screen_type = (
            screen_context.get("screen_type", "free") if screen_context else "free"
        )
        screen_title = (
            (screen_context.get("screen_title") or screen_id or "formulário")
            if screen_context
            else ""
        )

        if not text:
            if has_image and has_audio:
                return AiInterpretResponse(
                    transcript="",
                    assistant_message=(
                        "Áudio e imagem recebidos! Para transcrever áudios e ler imagens "
                        "(placas, medidas de pneus, notas) diretamente no servidor, configure "
                        "a variável GEMINI_API_KEY (Google AI Studio). Enquanto isso, digite "
                        "os dados para auto-preenchimento."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    screen_id=screen_id,
                )
            if has_image:
                return AiInterpretResponse(
                    transcript="",
                    assistant_message=(
                        "Imagem recebida! Para ler placas, medidas de pneu ou documentos "
                        "automaticamente a partir da foto, configure a variável GEMINI_API_KEY "
                        "(Google AI Studio) no servidor. Enquanto isso, você pode digitar os dados."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    screen_id=screen_id,
                )
            if has_audio:
                return AiInterpretResponse(
                    transcript="",
                    assistant_message=(
                        "Áudio recebido! Para transcrever áudios diretamente no servidor, "
                        "configure a variável gratuita GEMINI_API_KEY (Google AI Studio) na Vercel. "
                        "Enquanto isso, você pode digitar o comando ou usar o ditado por voz do teclado."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    screen_id=screen_id,
                )
            if screen_type == "form":
                return AiInterpretResponse(
                    transcript="",
                    assistant_message=(
                        f"Estou pronto para preencher '{screen_title}'. "
                        "Digite, fale ou envie uma foto com os dados para auto-preencher o formulário."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    screen_id=screen_id,
                )
            return AiInterpretResponse(
                transcript="",
                assistant_message=(
                    "Como posso ajudar? Você pode pedir para agendar um serviço, abrir uma OS, "
                    "criar um orçamento, cadastrar cliente/veículo ou lançar no caixa."
                ),
                actions=[],
                needs_clarification=True,
                provider="local_nlp",
                screen_id=screen_id,
            )

        combined_text = text
        # Se a mensagem atual for curta (ex: resposta de esclarecimento) e houver turno anterior do usuário, combina contexto
        if len(text.split()) <= 5 and history:
            prev_user_turns = [t["content"] for t in history if t["role"] == "user"]
            if prev_user_turns:
                combined_text = f"{prev_user_turns[-1]} {text}"

        norm = _normalize_text(combined_text)

        # 1. Extrai entidades estruturadas
        extracted_date, explicit_date_found = self._extract_date_ptbr(norm, ctx.now_local.date())
        extracted_time, explicit_time_found = self._extract_time_ptbr(norm)
        plate = self._extract_plate(combined_text)
        phone = self._extract_phone(combined_text)
        amount = self._extract_amount(combined_text)
        payment_method = self._extract_payment_method(norm)
        explicit_payment_method = self._extract_explicit_payment_method(norm)
        vehicle_info = self._extract_vehicle_info(combined_text, norm, ctx.unit)
        tire_measure = self._extract_tire_measure(combined_text)
        cpf_cnpj = self._extract_cpf_cnpj(combined_text)
        duration_minutes = self._extract_duration_minutes(norm)

        # 2. Cruza placa e cliente contra o banco real
        matched_vehicle: Vehicle | None = ctx.vehicles_by_plate.get(plate) if plate else None
        matched_client: Client | None = None
        if matched_vehicle:
            matched_client = ctx.clients_by_id.get(str(matched_vehicle.client_id))

        if matched_client is None:
            matched_client = self._match_existing_client(norm, ctx.clients)

        if matched_vehicle is None and matched_client is not None:
            client_vehicles = ctx.vehicles_by_client_id.get(str(matched_client.id), [])
            if vehicle_info:
                # Verifica se o cliente já possui veículo compatível com o modelo mencionado
                target_model = _normalize_text(vehicle_info["model"])
                for cv in client_vehicles:
                    if target_model in _normalize_text(f"{cv.brand} {cv.model}"):
                        matched_vehicle = cv
                        break
            if matched_vehicle is None and not plate and not vehicle_info and client_vehicles:
                # Escolhe preferencialmente moto na mecânica de motos
                preferred_type = _default_vehicle_type_for_unit(ctx.unit)
                matched_vehicle = next(
                    (cv for cv in client_vehicles if cv.vehicle_type == preferred_type),
                    client_vehicles[0],
                )

        extracted_client_name = (
            matched_client.full_name
            if matched_client is not None
            else self._extract_new_client_name(combined_text)
        )
        service_desc = self._extract_service_description(combined_text, ctx.unit)

        # 2b. Se a tela atual for um formulário ('form'), gera form_fill para Auto-Preenchimento ao vivo
        local_form_fill: dict[str, Any] | None = None
        if screen_type == "form" and screen_context is not None:
            local_form_fill = self._build_local_form_fill(
                screen_context=screen_context,
                original_text=combined_text,
                norm=norm,
                matched_client=matched_client,
                matched_vehicle=matched_vehicle,
                extracted_client_name=extracted_client_name,
                plate=plate,
                phone=phone,
                cpf_cnpj=cpf_cnpj,
                extracted_date=extracted_date,
                explicit_date_found=explicit_date_found,
                extracted_time=extracted_time,
                explicit_time_found=explicit_time_found,
                duration_minutes=duration_minutes,
                service_desc=service_desc,
                amount=amount,
                explicit_payment_method=explicit_payment_method,
                vehicle_info=vehicle_info,
                tire_measure=tire_measure,
            )
            wants_immediate_save = bool(
                re.search(
                    r"\b(salva(?:r)?\s+(?:agora|direto|ja)|ja\s+pode\s+salvar|"
                    r"registra(?:r)?\s+(?:agora|direto)|confirma(?:r)?\s+e\s+salva(?:r)?)\b",
                    norm,
                )
            )
            if local_form_fill and not wants_immediate_save:
                count = len(local_form_fill)
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        f"Preenchi {count} campo{'s' if count != 1 else ''} em {screen_title}. "
                        "Confira os dados no formulário e salve quando estiver pronto."
                    ),
                    actions=[],
                    needs_clarification=False,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            if not local_form_fill and not wants_immediate_save:
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        f"Não consegui extrair campos para '{screen_title}'. "
                        "Informe os dados (ex.: nome, telefone, placa, data/horário, valor ou medida de pneu)."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=None,
                    screen_id=screen_id,
                )

        # 3. Classifica intenção principal
        allowed_actions = (
            screen_context.get("allowed_actions") if screen_context else None
        )
        intent = self._classify_intent(
            norm=norm,
            explicit_date_found=explicit_date_found,
            explicit_time_found=explicit_time_found,
            amount=amount,
            has_vehicle_info=bool(plate or vehicle_info),
            has_client_name=bool(extracted_client_name),
            allowed_actions=allowed_actions,
        )

        # 4. Regra de segurança para movimentação de caixa
        if intent == AiActionType.CREATE_CASH_MOVEMENT:
            if not UserRole.is_owner_or_above(current_user.role):
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        "Movimentações de caixa são restritas ao perfil Proprietário (OWNER). "
                        "Peça a um proprietário para lançar essa entrada ou saída."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            return self._build_cash_movement_response(
                original_text=text,
                norm=norm,
                amount=amount,
                payment_method=payment_method,
                form_fill=local_form_fill,
                screen_id=screen_id,
            )

        actions: list[AiProposedAction] = []

        # 5. Encadeamento de CREATE_CLIENT se cliente mencionado não existir no banco
        will_create_client = False
        if matched_client is None and extracted_client_name:
            client_data: dict[str, Any] = {
                "full_name": extracted_client_name,
                "phone": phone or "Não informado",
            }
            actions.append(
                AiProposedAction(
                    action_type=AiActionType.CREATE_CLIENT,
                    summary=self._build_action_summary(AiActionType.CREATE_CLIENT, client_data),
                    data=client_data,
                )
            )
            will_create_client = True

        # 6. Encadeamento de CREATE_VEHICLE se placa/modelo novos forem citados
        will_create_vehicle = False
        if matched_vehicle is None and (plate or vehicle_info):
            if matched_client is not None or will_create_client:
                v_model = (
                    vehicle_info["model"]
                    if vehicle_info
                    else ("Motocicleta" if ctx.unit.slug == "mecanica_motos" else "Veículo")
                )
                v_brand = (
                    vehicle_info["brand"]
                    if vehicle_info
                    else ("Honda" if ctx.unit.slug == "mecanica_motos" else "Não informada")
                )
                v_type = (
                    vehicle_info["vehicle_type"]
                    if vehicle_info
                    else _default_vehicle_type_for_unit(ctx.unit)
                )
                vehicle_data: dict[str, Any] = {
                    "license_plate": plate or "",
                    "brand": v_brand,
                    "model": v_model,
                    "vehicle_type": v_type,
                }
                if vehicle_info and vehicle_info.get("year"):
                    vehicle_data["year"] = vehicle_info["year"]
                if vehicle_info and vehicle_info.get("color"):
                    vehicle_data["color"] = vehicle_info["color"]
                if matched_client is not None:
                    vehicle_data["client_id"] = str(matched_client.id)
                    vehicle_data["client_name"] = matched_client.full_name
                elif extracted_client_name:
                    vehicle_data["client_name"] = extracted_client_name

                actions.append(
                    AiProposedAction(
                        action_type=AiActionType.CREATE_VEHICLE,
                        summary=self._build_action_summary(
                            AiActionType.CREATE_VEHICLE, vehicle_data
                        ),
                        data=vehicle_data,
                    )
                )
                will_create_vehicle = True

        # 7. Monta ação principal conforme intenção
        if intent == AiActionType.CREATE_CLIENT:
            if not actions:
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        "Qual o nome completo (e telefone, se tiver) do cliente que deseja cadastrar?"
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            return AiInterpretResponse(
                transcript=text,
                assistant_message=self._build_confirmation_message(actions),
                actions=actions,
                needs_clarification=False,
                provider="local_nlp",
                form_fill=local_form_fill,
                screen_id=screen_id,
            )

        if intent == AiActionType.CREATE_VEHICLE:
            if not (matched_client or will_create_client):
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        "Para cadastrar o veículo, informe de qual cliente ele pertence "
                        "(ex.: 'cadastrar CG 160 placa ABC1D23 do João Silva')."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            if not will_create_vehicle and matched_vehicle is not None:
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        f"O veículo {matched_vehicle.brand} {matched_vehicle.model} "
                        f"({matched_vehicle.license_plate}) já está cadastrado para "
                        f"{matched_client.full_name if matched_client else 'este cliente'}."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            if not actions:
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message="Informe o modelo e a placa do veículo que deseja cadastrar.",
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            return AiInterpretResponse(
                transcript=text,
                assistant_message=self._build_confirmation_message(actions),
                actions=actions,
                needs_clarification=False,
                provider="local_nlp",
                form_fill=local_form_fill,
                screen_id=screen_id,
            )

        if intent == AiActionType.CREATE_SCHEDULE:
            if not (matched_client or will_create_client):
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        "Para qual cliente devo criar o agendamento? "
                        "Informe o nome do cliente (ex.: 'agendar troca de óleo pro Carlos amanhã 14h')."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            sched_data: dict[str, Any] = {
                "scheduled_date": extracted_date.isoformat(),
                "scheduled_time": extracted_time,
                "service_description": service_desc,
                "estimated_duration_minutes": duration_minutes or 30,
            }
            if matched_client is not None:
                sched_data["client_id"] = str(matched_client.id)
                sched_data["client_name"] = matched_client.full_name
            elif extracted_client_name:
                sched_data["client_name"] = extracted_client_name
            if matched_vehicle is not None:
                sched_data["vehicle_id"] = str(matched_vehicle.id)
                sched_data["vehicle_plate"] = matched_vehicle.license_plate
            elif plate:
                sched_data["vehicle_plate"] = plate

            actions.append(
                AiProposedAction(
                    action_type=AiActionType.CREATE_SCHEDULE,
                    summary=self._build_action_summary(AiActionType.CREATE_SCHEDULE, sched_data),
                    data=sched_data,
                )
            )
            return AiInterpretResponse(
                transcript=text,
                assistant_message=self._build_confirmation_message(actions),
                actions=actions,
                needs_clarification=False,
                provider="local_nlp",
                form_fill=local_form_fill,
                screen_id=screen_id,
            )

        if intent in (AiActionType.CREATE_WORK_ORDER, AiActionType.CREATE_QUOTE):
            doc_label = "a Ordem de Serviço" if intent == AiActionType.CREATE_WORK_ORDER else "o Orçamento"
            if not (matched_client or will_create_client):
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        f"Para qual cliente devo abrir {doc_label}? "
                        "Informe o nome do cliente e o veículo (modelo ou placa)."
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )
            if matched_vehicle is None and not will_create_vehicle:
                return AiInterpretResponse(
                    transcript=text,
                    assistant_message=(
                        f"Qual veículo (modelo e placa) devo vincular a {doc_label} "
                        f"de {extracted_client_name}?"
                    ),
                    actions=[],
                    needs_clarification=True,
                    provider="local_nlp",
                    form_fill=local_form_fill,
                    screen_id=screen_id,
                )

            items = self._extract_line_items(combined_text, service_desc, amount)
            doc_data: dict[str, Any] = {
                "description": service_desc,
            }
            if matched_client is not None:
                doc_data["client_id"] = str(matched_client.id)
                doc_data["client_name"] = matched_client.full_name
            elif extracted_client_name:
                doc_data["client_name"] = extracted_client_name

            if matched_vehicle is not None:
                doc_data["vehicle_id"] = str(matched_vehicle.id)
                doc_data["vehicle_plate"] = matched_vehicle.license_plate
            elif plate:
                doc_data["vehicle_plate"] = plate

            if items:
                doc_data["items"] = items

            if intent == AiActionType.CREATE_QUOTE:
                doc_data["valid_until"] = (ctx.now_local.date() + timedelta(days=7)).isoformat()

            actions.append(
                AiProposedAction(
                    action_type=intent,
                    summary=self._build_action_summary(intent, doc_data),
                    data=doc_data,
                )
            )
            return AiInterpretResponse(
                transcript=text,
                assistant_message=self._build_confirmation_message(actions),
                actions=actions,
                needs_clarification=False,
                provider="local_nlp",
                form_fill=local_form_fill,
                screen_id=screen_id,
            )

        return AiInterpretResponse(
            transcript=text,
            assistant_message=(
                "Não consegui identificar exatamente o que cadastrar. "
                "Tente dizer por exemplo: 'Agendar troca de óleo pro João amanhã às 14h' "
                "ou 'Abrir OS para Maria, placa ABC1D23, conserto de pneu R$ 50'."
            ),
            actions=[],
            needs_clarification=True,
            provider="local_nlp",
            form_fill=local_form_fill,
            screen_id=screen_id,
        )

    def _build_cash_movement_response(
        self,
        *,
        original_text: str,
        norm: str,
        amount: Decimal | None,
        payment_method: str,
        form_fill: dict[str, Any] | None = None,
        screen_id: str | None = None,
    ) -> AiInterpretResponse:
        if amount is None or amount <= Decimal("0.00"):
            return AiInterpretResponse(
                transcript=original_text,
                assistant_message=(
                    "Qual o valor em reais dessa movimentação de caixa? "
                    "(Ex.: 'Saída de R$ 35 no dinheiro para marmita')."
                ),
                actions=[],
                needs_clarification=True,
                provider="local_nlp",
                form_fill=form_fill,
                screen_id=screen_id,
            )

        mtype, category = self._classify_cash_movement(norm)

        description = original_text.strip()[:255]
        data = {
            "type": mtype,
            "amount": float(amount),
            "payment_method": payment_method,
            "category": category,
            "description": description,
        }
        action = AiProposedAction(
            action_type=AiActionType.CREATE_CASH_MOVEMENT,
            summary=self._build_action_summary(AiActionType.CREATE_CASH_MOVEMENT, data),
            data=data,
        )
        return AiInterpretResponse(
            transcript=original_text,
            assistant_message=self._build_confirmation_message([action]),
            actions=[action],
            needs_clarification=False,
            provider="local_nlp",
            form_fill=form_fill,
            screen_id=screen_id,
        )

    def _classify_cash_movement(self, norm: str) -> tuple[str, str]:
        outflow_cues = (
            "saida",
            "despesa",
            "gasto",
            "gastei",
            "paguei",
            "pagamento de",
            "sangria",
            "retirada",
            "comprei",
            "compra de",
            "marmita",
            "almoco",
            "cafe",
            "lanche",
            "combustivel",
            "gasolina",
            "vale",
            "agua",
        )
        inflow_cues = ("entrada", "recebi", "recebimento", "venda", "aporte", "suprimento", "entrou")

        is_outflow = any(cue in norm for cue in outflow_cues) and not any(
            cue in norm for cue in inflow_cues
        )
        mtype = CashMovementType.OUTFLOW.value if is_outflow else CashMovementType.INFLOW.value

        if is_outflow:
            if any(w in norm for w in ("marmita", "almoco", "lanche", "comida")):
                category = "Marmita / Almoço"
            elif any(w in norm for w in ("cafe", "agua")):
                category = "Café / Água"
            elif any(w in norm for w in ("combustivel", "gasolina", "etanol", "diesel")):
                category = "Combustível"
            elif "vale" in norm:
                category = "Vale Funcionário"
            elif any(w in norm for w in ("peca", "concorrente", "fornecedor")):
                category = "Peça no Concorrente"
            else:
                category = "Outro"
        else:
            if any(w in norm for w in ("troco", "aporte", "suprimento")):
                category = "Aporte Troco"
            elif any(w in norm for w in ("venda", "balcao", "produto", "pneu", "oleo")):
                category = "Venda Balcão"
            else:
                category = "Serviço Rápido Avulso"

        return mtype, category

    def _build_local_form_fill(
        self,
        *,
        screen_context: dict[str, Any],
        original_text: str,
        norm: str,
        matched_client: Client | None,
        matched_vehicle: Vehicle | None,
        extracted_client_name: str | None,
        plate: str | None,
        phone: str | None,
        cpf_cnpj: str | None,
        extracted_date: date,
        explicit_date_found: bool,
        extracted_time: str,
        explicit_time_found: bool,
        duration_minutes: int | None,
        service_desc: str,
        amount: Decimal | None,
        explicit_payment_method: str | None,
        vehicle_info: dict[str, Any] | None,
        tire_measure: str | None,
    ) -> dict[str, Any] | None:
        resolved_plate = (
            matched_vehicle.license_plate if matched_vehicle is not None else plate
        )
        resolved_brand = (
            vehicle_info.get("brand")
            if vehicle_info
            else (matched_vehicle.brand if matched_vehicle else None)
        )
        resolved_model = (
            vehicle_info.get("model")
            if vehicle_info
            else (matched_vehicle.model if matched_vehicle else None)
        )
        resolved_vtype = (
            vehicle_info.get("vehicle_type")
            if vehicle_info
            else (matched_vehicle.vehicle_type if matched_vehicle else None)
        )
        resolved_year = (
            vehicle_info.get("year")
            if vehicle_info and vehicle_info.get("year")
            else (matched_vehicle.year if matched_vehicle else None)
        )
        resolved_color = (
            vehicle_info.get("color")
            if vehicle_info and vehicle_info.get("color")
            else (matched_vehicle.color if matched_vehicle else None)
        )

        mtype, cash_category = self._classify_cash_movement(norm)
        has_cash_cue = any(
            cue in norm
            for cue in (
                "saida",
                "entrada",
                "despesa",
                "gasto",
                "gastei",
                "paguei",
                "recebi",
                "sangria",
                "suprimento",
                "marmita",
                "almoco",
                "combustivel",
                "venda",
            )
        )

        candidates: dict[str, Any] = {}
        if matched_client is not None:
            candidates["client_id"] = str(matched_client.id)
        if extracted_client_name:
            candidates["client_name"] = extracted_client_name
            candidates["full_name"] = extracted_client_name
        if phone or (matched_client and matched_client.phone):
            candidates["phone"] = phone or (matched_client.phone if matched_client else None)
        if cpf_cnpj or (matched_client and matched_client.cpf_cnpj):
            candidates["cpf_cnpj"] = cpf_cnpj or (
                matched_client.cpf_cnpj if matched_client else None
            )
        if matched_vehicle is not None:
            candidates["vehicle_id"] = str(matched_vehicle.id)
        if resolved_plate:
            candidates["license_plate"] = resolved_plate
            candidates["vehicle_plate"] = resolved_plate
        if resolved_brand and resolved_brand != "Não informada":
            candidates["brand"] = resolved_brand
            candidates["tire_brand"] = resolved_brand
        if resolved_model:
            candidates["model"] = resolved_model
            candidates["tire_model"] = resolved_model
        if resolved_vtype:
            candidates["vehicle_type"] = resolved_vtype
        if resolved_year:
            candidates["year"] = resolved_year
        if resolved_color:
            candidates["color"] = resolved_color
        if explicit_date_found:
            iso_date = extracted_date.isoformat()
            candidates["scheduled_date"] = iso_date
            candidates["due_date"] = iso_date
            candidates["valid_until"] = iso_date
        if explicit_time_found:
            candidates["scheduled_time"] = extracted_time
        if duration_minutes is not None:
            candidates["estimated_duration_minutes"] = duration_minutes
        if tire_measure:
            candidates["tire_measure"] = tire_measure
            candidates["is_tire"] = True
        if amount is not None and amount > Decimal("0.00"):
            amt_float = float(amount)
            candidates["amount"] = amt_float
            candidates["sale_price"] = amt_float
            candidates["unit_price"] = amt_float
        if explicit_payment_method:
            candidates["payment_method"] = explicit_payment_method
        if has_cash_cue:
            candidates["type"] = mtype
            candidates["movement_type"] = mtype
            candidates["category"] = cash_category

        if service_desc and len(service_desc) >= 4:
            candidates["service_description"] = service_desc
            candidates["description"] = original_text.strip()[:255] if has_cash_cue else service_desc

        allowed_keys = screen_context.get("form_field_keys") or []
        if allowed_keys:
            filtered: dict[str, Any] = {}
            for key in allowed_keys:
                if key in candidates and candidates[key] not in (None, ""):
                    filtered[key] = candidates[key]
            return filtered or None

        # Se a tela não listou form_fields explícitos, retorna o conjunto canônico extraído
        canonical_keys = (
            "client_id",
            "client_name",
            "phone",
            "cpf_cnpj",
            "vehicle_id",
            "license_plate",
            "brand",
            "model",
            "vehicle_type",
            "year",
            "color",
            "scheduled_date",
            "scheduled_time",
            "service_description",
            "description",
            "amount",
            "payment_method",
            "tire_measure",
        )
        result = {
            k: candidates[k]
            for k in canonical_keys
            if k in candidates and candidates[k] not in (None, "")
        }
        return result or None

    def _classify_intent(
        self,
        *,
        norm: str,
        explicit_date_found: bool,
        explicit_time_found: bool,
        amount: Decimal | None,
        has_vehicle_info: bool,
        has_client_name: bool,
        allowed_actions: list[str] | None = None,
    ) -> AiActionType | None:
        preferred_actions: list[AiActionType] = []
        if allowed_actions:
            for act in allowed_actions:
                try:
                    preferred_actions.append(AiActionType(act))
                except ValueError:
                    continue

        cash_keywords = (
            "caixa",
            "sangria",
            "suprimento",
            "despesa",
            "gastei",
            "paguei",
            "recebi",
            "marmita",
            "almoco",
            "combustivel",
            "vale funcionario",
            "lancar entrada",
            "lancar saida",
            "registrar entrada",
            "registrar saida",
            "entrada de",
            "saida de",
        )
        if any(kw in norm for kw in cash_keywords):
            # Evita confundir "agendar" / "orçamento" que por acaso cite pagamento
            if not any(kw in norm for kw in ("agend", "marcar", "orcamento", "ordem de servico")):
                return AiActionType.CREATE_CASH_MOVEMENT

        quote_keywords = ("orcamento", "cotacao", "orcar", "quanto fica", "proposta")
        if any(kw in norm for kw in quote_keywords):
            return AiActionType.CREATE_QUOTE

        schedule_keywords = ("agend", "marcar", "marca ", "horario", "reservar")
        if any(kw in norm for kw in schedule_keywords):
            return AiActionType.CREATE_SCHEDULE

        wo_keywords = (
            "ordem de servico",
            "abrir os",
            "nova os",
            "criar os",
            "lancar os",
            "fazer os",
            " os ",
            "os para",
            "os do",
            "os da",
            "os pro",
            "os pra",
        )
        if any(kw in f" {norm} " for kw in wo_keywords):
            return AiActionType.CREATE_WORK_ORDER

        # Se informou data ou horário explícito (ex: "amanhã às 14h troca de óleo pro João") -> Agendamento
        if explicit_date_found or explicit_time_found:
            return AiActionType.CREATE_SCHEDULE

        service_keywords = (
            "troca de",
            "trocar",
            "conserto",
            "consertar",
            "remendo",
            "vulcanizacao",
            "revisao",
            "balanceamento",
            "alinhamento",
            "calibragem",
            "pneu",
            "oleo",
            "relacao",
            "freio",
            "pastilha",
            "bateria",
            "embreagem",
            "carburador",
            "injecao",
            "suspensao",
            "camara de ar",
        )
        if any(kw in norm for kw in service_keywords):
            if (
                AiActionType.CREATE_QUOTE in preferred_actions
                and AiActionType.CREATE_WORK_ORDER not in preferred_actions
            ):
                return AiActionType.CREATE_QUOTE
            if (
                AiActionType.CREATE_SCHEDULE in preferred_actions
                and AiActionType.CREATE_WORK_ORDER not in preferred_actions
            ):
                return AiActionType.CREATE_SCHEDULE
            return AiActionType.CREATE_WORK_ORDER

        vehicle_keywords = (
            "cadastrar veiculo",
            "novo veiculo",
            "adicionar veiculo",
            "cadastrar moto",
            "nova moto",
            "adicionar moto",
            "cadastrar carro",
            "novo carro",
            "adicionar carro",
        )
        if any(kw in norm for kw in vehicle_keywords):
            return AiActionType.CREATE_VEHICLE

        client_keywords = (
            "cadastrar cliente",
            "novo cliente",
            "adicionar cliente",
            "salvar cliente",
            "cadastra o ",
            "cadastra a ",
            "cadastrar o ",
            "cadastrar a ",
        )
        if any(kw in norm for kw in client_keywords):
            return AiActionType.CREATE_CLIENT

        if preferred_actions:
            return preferred_actions[0]

        if has_vehicle_info:
            return AiActionType.CREATE_VEHICLE
        if has_client_name:
            return AiActionType.CREATE_CLIENT
        if amount is not None and amount > Decimal("0.00"):
            return AiActionType.CREATE_CASH_MOVEMENT

        return None

    def _extract_date_ptbr(self, norm: str, today: date) -> tuple[date, bool]:
        if "depois de amanha" in norm:
            return today + timedelta(days=2), True
        if re.search(r"\bamanha\b", norm):
            return today + timedelta(days=1), True
        if re.search(r"\bhoje\b", norm):
            return today, True
        if "proxima semana" in norm or "semana que vem" in norm:
            return today + timedelta(days=7), True

        # DD/MM/YYYY ou DD/MM
        m_full = re.search(r"\b(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?\b", norm)
        if m_full:
            day_i, month_i = int(m_full.group(1)), int(m_full.group(2))
            year_raw = m_full.group(3)
            year_i = (
                int(year_raw) + 2000
                if year_raw and len(year_raw) == 2
                else (int(year_raw) if year_raw else today.year)
            )
            try:
                parsed = date(year_i, month_i, day_i)
                if not year_raw and parsed < today:
                    parsed = date(year_i + 1, month_i, day_i)
                return parsed, True
            except ValueError:
                pass

        # "dia 25"
        m_day = re.search(r"\bdia\s+(\d{1,2})\b", norm)
        if m_day:
            day_i = int(m_day.group(1))
            try:
                candidate = date(today.year, today.month, day_i)
                if candidate < today:
                    next_month = today.month + 1
                    next_year = today.year + (1 if next_month > 12 else 0)
                    next_month = 1 if next_month > 12 else next_month
                    candidate = date(next_year, next_month, day_i)
                return candidate, True
            except ValueError:
                pass

        # Dias da semana ("segunda", "sexta", ...)
        for pattern, weekday_idx in _WEEKDAY_PATTERNS:
            if re.search(pattern, norm):
                delta = (weekday_idx - today.weekday()) % 7
                if delta == 0:
                    delta = 7
                return today + timedelta(days=delta), True

        return today, False

    def _extract_time_ptbr(self, norm: str) -> tuple[str, bool]:
        # HH:MM ou HHhMM
        m_hhmm = re.search(r"\b([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)\b", norm)
        if m_hhmm:
            hh, mm = int(m_hhmm.group(1)), int(m_hhmm.group(2))
            if hh <= 7 and ("tarde" in norm or "noite" in norm):
                hh += 12
            return f"{hh:02d}:{mm:02d}", True

        # "14h" ou "9 horas"
        m_h = re.search(r"\b([01]?\d|2[0-3])\s*(?:h|hs|hora|horas)\b", norm)
        if m_h:
            hh = int(m_h.group(1))
            if hh <= 7 and ("tarde" in norm or "noite" in norm):
                hh += 12
            return f"{hh:02d}:00", True

        # "as 9", "as 14"
        m_as = re.search(r"\bas\s+([01]?\d|2[0-3])\b", norm)
        if m_as:
            hh = int(m_as.group(1))
            if hh <= 7 and ("tarde" in norm or "noite" in norm):
                hh += 12
            return f"{hh:02d}:00", True

        # "2 da tarde", "9 da manha"
        m_period_h = re.search(r"\b([1-9]|1[0-2])\s+da\s+(manha|tarde|noite)\b", norm)
        if m_period_h:
            hh = int(m_period_h.group(1))
            period = m_period_h.group(2)
            if period in ("tarde", "noite") and hh < 12:
                hh += 12
            return f"{hh:02d}:00", True

        if "meio dia" in norm or "meio-dia" in norm:
            return "12:00", True
        if "final da tarde" in norm or "fim da tarde" in norm:
            return "17:00", True
        if re.search(r"\bmanha\b|\bcedinho\b", norm):
            return "09:00", True
        if re.search(r"\btarde\b", norm):
            return "14:00", True
        if re.search(r"\bnoite\b", norm):
            return "18:30", True

        return "09:00", False

    def _extract_plate(self, text: str) -> str | None:
        # 1. Placa explicitamente precedida por "placa" (aceita espaço entre letras e dígitos)
        m_explicit = re.search(
            r"\bplaca\s*[:\-]?\s*([A-Za-z]{3})[- ]?([0-9][A-Za-z0-9][0-9]{2})\b",
            text,
            flags=re.IGNORECASE,
        )
        if m_explicit:
            return f"{m_explicit.group(1).upper()}{m_explicit.group(2).upper()}"

        # 2. Placa sem espaço ou com hífen (ex.: ABC1D23, ABC-1234, ABC1234)
        for match in re.finditer(r"\b([A-Za-z]{3})-?([0-9][A-Za-z0-9][0-9]{2})\b", text):
            prefix = match.group(1).upper()
            suffix = match.group(2).upper()
            if prefix in _PLATE_FALSE_PREFIXES and "-" not in match.group(0):
                continue
            return f"{prefix}{suffix}"
        return None

    def _extract_phone(self, text: str) -> str | None:
        # Formato completo com DDD (10 ou 11 dígitos)
        m = re.search(
            r"(?<!\d)(?:\+?55\s*)?(?:\(?([1-9]{2})\)?\s*)(9?\d{4})[-.\s]?(\d{4})(?!\d)",
            text,
        )
        if m:
            ddd, p1, p2 = m.group(1), m.group(2), m.group(3)
            return f"({ddd}) {p1}-{p2}"

        # Telefone sem DDD explicitamente precedido por cue
        m_cue = re.search(
            r"(?:tel(?:efone)?|fone|cel(?:ular)?|zap|whatsapp|contato)\s*[:\-]?\s*(9?\d{4})[-.\s]?(\d{4})\b",
            text,
            flags=re.IGNORECASE,
        )
        if m_cue:
            return f"{m_cue.group(1)}-{m_cue.group(2)}"
        return None

    def _extract_amount(self, text: str) -> Decimal | None:
        patterns = [
            r"R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{1,2})?)",
            r"(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{1,2})?)\s*(?:reais|real|conto|pila)\b",
            r"(?:valor(?:\s+de)?|de|por)\s+R?\$?\s*(\d+(?:[.,]\d{1,2})?)\s*(?:reais|no pix|no dinheiro|no cartao|no debito|no credito)",
        ]
        for pat in patterns:
            m = re.search(pat, text, flags=re.IGNORECASE)
            if m:
                val = _parse_decimal(m.group(1), Decimal("0.00"))
                if val > Decimal("0.00"):
                    return val
        return None

    def _extract_payment_method(self, norm: str) -> str:
        explicit = self._extract_explicit_payment_method(norm)
        return explicit if explicit is not None else "CASH"

    def _extract_explicit_payment_method(self, norm: str) -> str | None:
        if "pix" in norm:
            return "PIX"
        if "debito" in norm:
            return "DEBIT_CARD"
        if "credito" in norm or "cartao" in norm:
            return "CREDIT_CARD"
        if any(w in norm for w in ("dinheiro", "especie", "cash")):
            return "CASH"
        return None

    def _extract_tire_measure(self, text: str) -> str | None:
        m = re.search(
            r"\b(\d{2,3})\s*/\s*(\d{2,3})\s*(?:[-/\s]*([Zz]?[Rr])?\s*[-]?\s*(\d{2}(?:\.\d)?))\b",
            text,
        )
        if m:
            width, aspect, radial, rim = (
                m.group(1),
                m.group(2),
                m.group(3),
                m.group(4),
            )
            if radial:
                return f"{width}/{aspect} {radial.upper()}{rim}"
            return f"{width}/{aspect}-{rim}"
        return None

    def _extract_cpf_cnpj(self, text: str) -> str | None:
        m_cnpj = re.search(
            r"\b(\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2})\b",
            text,
        )
        if m_cnpj:
            digits = re.sub(r"\D+", "", m_cnpj.group(1))
            if len(digits) == 14:
                return digits
        m_cpf = re.search(
            r"\b(\d{3}\.?\d{3}\.?\d{3}-?\d{2})\b",
            text,
        )
        if m_cpf:
            digits = re.sub(r"\D+", "", m_cpf.group(1))
            if len(digits) == 11:
                return digits
        return None

    def _extract_duration_minutes(self, norm: str) -> int | None:
        m_min = re.search(r"\b(\d{1,3})\s*(?:min|mins|minuto|minutos)\b", norm)
        if m_min:
            val = int(m_min.group(1))
            if 5 <= val <= 480:
                return val
        m_hr = re.search(r"\bduracao(?:\s+de)?\s+(\d)\s*(?:h|hora|horas)\b", norm)
        if m_hr:
            return max(5, min(480, int(m_hr.group(1)) * 60))
        return None

    def _extract_vehicle_info(
        self, original_text: str, norm: str, unit: Unit
    ) -> dict[str, Any] | None:
        matched: dict[str, Any] | None = None
        for key, brand, model, vtype in _KNOWN_VEHICLES:
            if re.search(rf"\b{re.escape(key)}\b", norm):
                matched = {
                    "brand": brand,
                    "model": model,
                    "vehicle_type": vtype,
                }
                break

        if matched is None:
            # Verifica menção genérica "moto <modelo>" ou "carro <modelo>"
            m_gen = re.search(
                r"\b(moto|motocicleta|carro|veiculo)\s+([A-Za-z0-9][A-Za-z0-9\-]{1,20}(?:\s+\d{2,4})?)",
                original_text,
                flags=re.IGNORECASE,
            )
            if m_gen:
                kind = _normalize_text(m_gen.group(1))
                candidate = m_gen.group(2).strip()
                if _normalize_text(candidate.split()[0]) not in _NAME_STOP_WORDS:
                    vtype = (
                        VehicleType.MOTORCYCLE.value
                        if kind in ("moto", "motocicleta")
                        else (
                            VehicleType.CAR.value
                            if kind == "carro"
                            else _default_vehicle_type_for_unit(unit)
                        )
                    )
                    matched = {
                        "brand": "Não informada",
                        "model": candidate,
                        "vehicle_type": vtype,
                    }

        if matched is not None:
            m_year = re.search(r"\b(19[89]\d|20[0-3]\d)\b", original_text)
            if m_year:
                matched["year"] = int(m_year.group(1))
            for color_key, color_label in _COLOR_MAP.items():
                if re.search(rf"\b{color_key}\b", norm):
                    matched["color"] = color_label
                    break

        return matched

    def _match_existing_client(self, norm: str, clients: list[Client]) -> Client | None:
        # 1. Nome completo ou apelido completo
        best_match: Client | None = None
        best_len = 0
        for client in clients:
            candidates = [client.full_name]
            if client.nickname:
                candidates.append(client.nickname)
            for cand in candidates:
                cnorm = _normalize_text(cand)
                if len(cnorm) >= 3 and re.search(rf"\b{re.escape(cnorm)}\b", norm):
                    if len(cnorm) > best_len:
                        best_match = client
                        best_len = len(cnorm)
        if best_match is not None:
            return best_match

        # 2. Primeiro + segundo nome
        for client in clients:
            parts = _normalize_text(client.full_name).split()
            if len(parts) >= 2:
                two_words = f"{parts[0]} {parts[1]}"
                if re.search(rf"\b{re.escape(two_words)}\b", norm):
                    return client

        # 3. Primeiro nome único (somente se for único entre clientes carregados e >= 4 letras)
        first_name_hits: list[Client] = []
        for client in clients:
            parts = _normalize_text(client.full_name).split()
            if parts and len(parts[0]) >= 4 and parts[0] not in _NAME_STOP_WORDS:
                if re.search(rf"\b{re.escape(parts[0])}\b", norm):
                    first_name_hits.append(client)
        if len(first_name_hits) == 1:
            return first_name_hits[0]

        return None

    def _extract_new_client_name(self, original_text: str) -> str | None:
        cue_patterns: list[tuple[str, int]] = [
            (
                r"(?:novo\s+cliente|cadastrar\s+cliente|cliente)\s+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'\- ]{1,60})",
                re.IGNORECASE,
            ),
            (
                r"(?:para\s+(?:o\s+|a\s+)?|pro\s+|pra\s+|com\s+(?:o\s+|a\s+)|do\s+cliente\s+|da\s+cliente\s+|cadastra\s+(?:o\s+|a\s+)?|cadastrar\s+(?:o\s+|a\s+)?|nome\s+)([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'\- ]{1,60})",
                re.IGNORECASE,
            ),
            (
                r"(?:do|da)\s+([A-ZÀ-Ý][a-zà-öø-ÿ]+(?:\s+[A-ZÀ-Ý][a-zà-öø-ÿ]+){0,3})",
                0,
            ),
        ]
        for pat, flags in cue_patterns:
            for m in re.finditer(pat, original_text, flags=flags):
                raw_chunk = m.group(1).strip()
                name_words: list[str] = []
                for word in raw_chunk.split():
                    clean_w = word.strip(",.;:!?()[]{}")
                    wnorm = _normalize_text(clean_w)
                    if not wnorm or any(ch.isdigit() for ch in clean_w):
                        break
                    if wnorm in _NAME_STOP_WORDS:
                        # Permite conectores "de/da/do/dos/das" no meio de nome composto
                        if wnorm in {"de", "da", "do", "dos", "das"} and name_words:
                            name_words.append(wnorm)
                            continue
                        break
                    # Evita capturar modelos de veículo como nome de pessoa
                    if any(wnorm == vk for vk, _, _, _ in _KNOWN_VEHICLES):
                        break
                    name_words.append(clean_w.capitalize())
                    if len(name_words) >= 4:
                        break
                while name_words and name_words[-1].lower() in {"de", "da", "do", "dos", "das"}:
                    name_words.pop()
                if name_words and len(" ".join(name_words)) >= 3:
                    return " ".join(name_words)
        return None

    def _extract_service_description(self, original_text: str, unit: Unit) -> str:
        # Remove comandos iniciais genéricos mantendo o núcleo do serviço legível
        cleaned = re.sub(
            r"^\s*(?:por favor|oi|olá|ola|ei|pode|preciso|quero)?\s*"
            r"(?:agendar|agenda|agendamento|marcar|marca|abrir\s+os|nova\s+os|criar\s+os|"
            r"fazer\s+os|fazer\s+or[çc]amento|criar\s+or[çc]amento|novo\s+or[çc]amento|or[çc]amento)\s*"
            r"(?:de|para|pra|pro|um|uma)?\s*",
            "",
            original_text.strip(),
            flags=re.IGNORECASE,
        ).strip(" ,.-:")
        if len(cleaned) >= 4:
            return cleaned[0].upper() + cleaned[1:]
        return (
            "Manutenção de motocicleta"
            if unit.slug == "mecanica_motos"
            else "Serviço de borracharia"
        )

    def _extract_line_items(
        self, original_text: str, service_desc: str, fallback_amount: Decimal | None
    ) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        product_cues = (
            "pneu",
            "pneus",
            "oleo",
            "óleo",
            "kit",
            "relacao",
            "relação",
            "pastilha",
            "bateria",
            "camara",
            "câmara",
            "vela",
            "filtro",
            "peca",
            "peça",
            "corrente",
            "lona",
            "cabo",
            "lampada",
            "lâmpada",
        )

        # Tenta extrair múltiplos pares "<descrição> R$ <valor>" ou "<qtd> <item> R$ <valor>"
        segments = re.split(r"\s*(?:,|;|\be\b)\s*", original_text)
        for seg in segments:
            seg_amount = self._extract_amount(seg)
            if seg_amount is None or seg_amount <= Decimal("0.00"):
                continue
            qty = 1
            m_qty = re.search(r"\b(\d{1,2})\s*(?:x\b|un\b|pneus?\b|litros?\b|pe[çc]as?\b)?", seg)
            if m_qty:
                cand_qty = int(m_qty.group(1))
                # Garante que o número não seja o próprio valor monetário
                if 1 <= cand_qty <= 20 and Decimal(cand_qty) != seg_amount:
                    qty = cand_qty
            label = re.sub(
                r"R\$\s*\d+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?\s*(?:reais|real)|cada",
                "",
                seg,
                flags=re.IGNORECASE,
            ).strip(" ,.-:")
            if len(label) < 3:
                continue
            norm_label = _normalize_text(label)
            itype = (
                WorkOrderItemType.PRODUCT.value
                if any(cue in norm_label for cue in product_cues)
                else WorkOrderItemType.SERVICE.value
            )
            items.append(
                {
                    "item_type": itype,
                    "name": (label[0].upper() + label[1:])[:150],
                    "quantity": qty,
                    "unit_price": float(seg_amount),
                }
            )

        if not items and fallback_amount is not None and fallback_amount > Decimal("0.00"):
            norm_desc = _normalize_text(service_desc)
            itype = (
                WorkOrderItemType.PRODUCT.value
                if any(cue in norm_desc for cue in product_cues)
                else WorkOrderItemType.SERVICE.value
            )
            items.append(
                {
                    "item_type": itype,
                    "name": service_desc[:150],
                    "quantity": 1,
                    "unit_price": float(fallback_amount),
                }
            )

        return items

    def _build_action_summary(self, action_type: AiActionType, data: dict[str, Any]) -> str:
        if action_type == AiActionType.CREATE_CLIENT:
            name = data.get("full_name") or "Novo cliente"
            phone = data.get("phone") or "sem telefone"
            return f"Cadastrar cliente {name} ({phone})"
        if action_type == AiActionType.CREATE_VEHICLE:
            brand = data.get("brand") or ""
            model = data.get("model") or "Veículo"
            plate = data.get("license_plate") or "placa pendente"
            return f"Cadastrar veículo {brand} {model}".strip() + f" ({plate})"
        if action_type == AiActionType.CREATE_SCHEDULE:
            sdate = data.get("scheduled_date") or ""
            stime = data.get("scheduled_time") or ""
            cname = data.get("client_name") or "cliente"
            desc = str(data.get("service_description") or "serviço")[:60]
            return f"Agendar {desc} para {cname} em {sdate} às {stime}"
        if action_type == AiActionType.CREATE_WORK_ORDER:
            cname = data.get("client_name") or "cliente"
            desc = str(data.get("description") or "serviço")[:60]
            return f"Abrir OS para {cname}: {desc}"
        if action_type == AiActionType.CREATE_QUOTE:
            cname = data.get("client_name") or "cliente"
            desc = str(data.get("description") or "orçamento")[:60]
            return f"Criar orçamento para {cname}: {desc}"
        if action_type == AiActionType.CREATE_CASH_MOVEMENT:
            kind = "Entrada" if data.get("type") == CashMovementType.INFLOW.value else "Saída"
            amount = _parse_decimal(data.get("amount"), Decimal("0.00"))
            cat = data.get("category") or "Caixa"
            return f"{kind} de R$ {amount:.2f} ({cat})"
        return "Executar ação"

    def _build_confirmation_message(self, actions: list[AiProposedAction]) -> str:
        if len(actions) == 1:
            return f"Pronto! Preparei a seguinte ação para sua confirmação: {actions[0].summary}."
        return (
            f"Pronto! Preparei {len(actions)} ações encadeadas para sua revisão. "
            "Confira os cards abaixo e toque em confirmar para salvar no sistema."
        )

    # -------------------------------------------------------------------------
    # Execução Real em 1 Transação SQLAlchemy
    # -------------------------------------------------------------------------
    def execute_actions(
        self,
        *,
        db: Session,
        unit: Unit,
        current_user: User,
        actions: list[AiProposedAction],
        ip_address: str | None = None,
    ) -> AiExecuteResponse:
        # Defesa em profundidade: valida acesso à unidade
        if (
            current_user.role == UserRole.EMPLOYEE.value
            and current_user.unit_id != unit.id
        ):
            raise AppException(
                status_code=403,
                code="UNIT_ACCESS_DENIED",
                message="Você não tem permissão para acessar esta unidade.",
            )

        # Bloqueia CREATE_CASH_MOVEMENT para não-OWNER/SUPER_ADMIN antes de abrir escrita
        is_owner = UserRole.is_owner_or_above(current_user.role)
        for action in actions:
            if action.action_type == AiActionType.CREATE_CASH_MOVEMENT and not is_owner:
                raise AppException(
                    status_code=403,
                    code="FORBIDDEN",
                    message="Apenas proprietários podem registrar movimentações no caixa.",
                )

        created_items: list[AiExecutedItem] = []
        created_client_id: uuid.UUID | None = None
        created_vehicle_id: uuid.UUID | None = None
        clients_by_norm_name: dict[str, Client] = {}
        vehicles_by_plate: dict[str, Vehicle] = {}

        try:
            for action in actions:
                data = action.data or {}

                if action.action_type == AiActionType.CREATE_CLIENT:
                    client, item = self._exec_create_client(
                        db=db,
                        data=data,
                        current_user=current_user,
                    )
                    created_client_id = client.id
                    clients_by_norm_name[_normalize_text(client.full_name)] = client
                    created_items.append(item)

                elif action.action_type == AiActionType.CREATE_VEHICLE:
                    client = self._resolve_client_for_exec(
                        db=db,
                        data=data,
                        created_client_id=created_client_id,
                        clients_by_norm_name=clients_by_norm_name,
                    )
                    if client is None:
                        raise AppException(
                            status_code=400,
                            code="CLIENT_REQUIRED",
                            message="É necessário informar ou criar um cliente antes de cadastrar o veículo.",
                        )
                    vehicle, item = self._exec_create_vehicle(
                        db=db,
                        unit=unit,
                        client=client,
                        data=data,
                    )
                    created_vehicle_id = vehicle.id
                    vehicles_by_plate[_normalize_plate(vehicle.license_plate)] = vehicle
                    created_items.append(item)

                elif action.action_type == AiActionType.CREATE_SCHEDULE:
                    client = self._resolve_client_for_exec(
                        db=db,
                        data=data,
                        created_client_id=created_client_id,
                        clients_by_norm_name=clients_by_norm_name,
                    )
                    if client is None:
                        raise AppException(
                            status_code=400,
                            code="CLIENT_REQUIRED",
                            message="Cliente não encontrado para criar o agendamento.",
                        )
                    vehicle = self._resolve_vehicle_for_exec(
                        db=db,
                        unit=unit,
                        client=client,
                        data=data,
                        created_vehicle_id=created_vehicle_id,
                        vehicles_by_plate=vehicles_by_plate,
                        required=False,
                    )
                    item = self._exec_create_schedule(
                        db=db,
                        unit=unit,
                        client=client,
                        vehicle=vehicle,
                        data=data,
                        current_user=current_user,
                    )
                    created_items.append(item)

                elif action.action_type == AiActionType.CREATE_WORK_ORDER:
                    client = self._resolve_client_for_exec(
                        db=db,
                        data=data,
                        created_client_id=created_client_id,
                        clients_by_norm_name=clients_by_norm_name,
                    )
                    if client is None:
                        raise AppException(
                            status_code=400,
                            code="CLIENT_REQUIRED",
                            message="Cliente não encontrado para abrir a Ordem de Serviço.",
                        )
                    vehicle = self._resolve_vehicle_for_exec(
                        db=db,
                        unit=unit,
                        client=client,
                        data=data,
                        created_vehicle_id=created_vehicle_id,
                        vehicles_by_plate=vehicles_by_plate,
                        required=True,
                    )
                    assert vehicle is not None
                    item = self._exec_create_work_order(
                        db=db,
                        unit=unit,
                        client=client,
                        vehicle=vehicle,
                        data=data,
                        current_user=current_user,
                    )
                    created_items.append(item)

                elif action.action_type == AiActionType.CREATE_QUOTE:
                    client = self._resolve_client_for_exec(
                        db=db,
                        data=data,
                        created_client_id=created_client_id,
                        clients_by_norm_name=clients_by_norm_name,
                    )
                    if client is None:
                        raise AppException(
                            status_code=400,
                            code="CLIENT_REQUIRED",
                            message="Cliente não encontrado para criar o Orçamento.",
                        )
                    vehicle = self._resolve_vehicle_for_exec(
                        db=db,
                        unit=unit,
                        client=client,
                        data=data,
                        created_vehicle_id=created_vehicle_id,
                        vehicles_by_plate=vehicles_by_plate,
                        required=True,
                    )
                    assert vehicle is not None
                    item = self._exec_create_quote(
                        db=db,
                        unit=unit,
                        client=client,
                        vehicle=vehicle,
                        data=data,
                        current_user=current_user,
                    )
                    created_items.append(item)

                elif action.action_type == AiActionType.CREATE_CASH_MOVEMENT:
                    item = self._exec_create_cash_movement(
                        db=db,
                        unit=unit,
                        data=data,
                        current_user=current_user,
                    )
                    created_items.append(item)

            log_audit(
                db,
                user_id=current_user.id,
                unit_id=unit.id,
                action="AI_ASSISTANT_EXECUTE",
                entity_type="ai_assistant",
                entity_id=unit.id,
                ip_address=ip_address,
                details={
                    "actions_count": len(created_items),
                    "created": [
                        {
                            "action_type": it.action_type.value,
                            "id": it.id,
                            "title": it.title,
                        }
                        for it in created_items
                    ],
                },
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        summary_msg = (
            f"Cadastro concluído com sucesso! {created_items[0].title} salvo no sistema."
            if len(created_items) == 1
            else f"Tudo certo! {len(created_items)} registros foram salvos com sucesso no sistema."
        )
        return AiExecuteResponse(
            assistant_message=summary_msg,
            created=created_items,
        )

    def _resolve_client_for_exec(
        self,
        *,
        db: Session,
        data: dict[str, Any],
        created_client_id: uuid.UUID | None,
        clients_by_norm_name: dict[str, Client],
    ) -> Client | None:
        cid = _parse_uuid(data.get("client_id"))
        if cid is not None:
            client = db.get(Client, cid)
            if client is not None:
                return client

        cname = str(data.get("client_name") or "").strip()
        if cname:
            norm_name = _normalize_text(cname)
            if norm_name in clients_by_norm_name:
                return clients_by_norm_name[norm_name]
            existing = db.execute(
                sa.select(Client)
                .where(
                    sa.or_(
                        sa.func.lower(Client.full_name) == cname.lower(),
                        sa.func.lower(Client.nickname) == cname.lower(),
                    )
                )
                .limit(1)
            ).scalar_one_or_none()
            if existing is not None:
                return existing

        if created_client_id is not None:
            return db.get(Client, created_client_id)

        return None

    def _resolve_vehicle_for_exec(
        self,
        *,
        db: Session,
        unit: Unit,
        client: Client,
        data: dict[str, Any],
        created_vehicle_id: uuid.UUID | None,
        vehicles_by_plate: dict[str, Vehicle],
        required: bool,
    ) -> Vehicle | None:
        vid = _parse_uuid(data.get("vehicle_id"))
        if vid is not None:
            vehicle = db.get(Vehicle, vid)
            if vehicle is not None:
                if vehicle.client_id != client.id:
                    raise AppException(
                        status_code=400,
                        code="VEHICLE_CLIENT_MISMATCH",
                        message="O veículo informado não pertence ao cliente selecionado.",
                    )
                return vehicle

        plate = _normalize_plate(str(data.get("vehicle_plate") or ""))
        if plate:
            vehicle = vehicles_by_plate.get(plate)
            if vehicle is None:
                vehicle = db.execute(
                    sa.select(Vehicle).where(Vehicle.license_plate == plate)
                ).scalar_one_or_none()
            if vehicle is not None:
                if vehicle.client_id != client.id:
                    raise AppException(
                        status_code=400,
                        code="VEHICLE_CLIENT_MISMATCH",
                        message="A placa informada pertence a outro cliente.",
                    )
                return vehicle

        if created_vehicle_id is not None:
            vehicle = db.get(Vehicle, created_vehicle_id)
            if vehicle is not None and vehicle.client_id == client.id:
                return vehicle

        if required:
            client_vehicles = list(
                db.execute(
                    sa.select(Vehicle)
                    .where(Vehicle.client_id == client.id, Vehicle.is_active.is_(True))
                    .order_by(Vehicle.updated_at.desc())
                )
                .scalars()
                .all()
            )
            if client_vehicles:
                preferred = _default_vehicle_type_for_unit(unit)
                return next(
                    (v for v in client_vehicles if v.vehicle_type == preferred),
                    client_vehicles[0],
                )
            raise AppException(
                status_code=400,
                code="VEHICLE_REQUIRED",
                message=(
                    f"O cliente {client.full_name} não possui veículo cadastrado. "
                    "Informe o modelo/placa do veículo para concluir o cadastro."
                ),
            )

        return None

    def _exec_create_client(
        self,
        *,
        db: Session,
        data: dict[str, Any],
        current_user: User,
    ) -> tuple[Client, AiExecutedItem]:
        full_name = str(data.get("full_name") or "").strip()[:150]
        if len(full_name) < 2:
            raise AppException(
                status_code=400,
                code="INVALID_CLIENT_NAME",
                message="Nome completo do cliente é obrigatório.",
            )

        phone = str(data.get("phone") or "").strip()[:30] or "Não informado"
        nickname_raw = str(data.get("nickname") or "").strip()
        nickname = nickname_raw[:100] if nickname_raw else None
        cpf_cnpj = normalize_cpf_cnpj(str(data["cpf_cnpj"])) if data.get("cpf_cnpj") else None
        notes_raw = str(data.get("notes") or "").strip()
        notes = notes_raw if notes_raw else None

        if cpf_cnpj:
            existing = db.execute(
                sa.select(Client).where(Client.cpf_cnpj == cpf_cnpj)
            ).scalar_one_or_none()
            if existing is not None:
                raise AppException(
                    status_code=409,
                    code="CPF_CNPJ_ALREADY_EXISTS",
                    message="CPF/CNPJ já cadastrado para outro cliente.",
                )

        client = Client(
            full_name=full_name,
            nickname=nickname,
            phone=phone,
            cpf_cnpj=cpf_cnpj,
            notes=notes,
            credit_limit=Decimal("0.00"),
            is_active=True,
            created_by=current_user.id,
        )
        db.add(client)
        db.flush()

        return client, AiExecutedItem(
            action_type=AiActionType.CREATE_CLIENT,
            id=str(client.id),
            title=client.full_name,
            subtitle=f"Cliente cadastrado · Tel: {client.phone}",
            route=f"/clientes/{client.id}",
        )

    def _exec_create_vehicle(
        self,
        *,
        db: Session,
        unit: Unit,
        client: Client,
        data: dict[str, Any],
    ) -> tuple[Vehicle, AiExecutedItem]:
        model = str(data.get("model") or "").strip()[:100]
        if not model:
            raise AppException(
                status_code=400,
                code="INVALID_VEHICLE_MODEL",
                message="Modelo do veículo é obrigatório.",
            )

        brand = str(data.get("brand") or "").strip()[:80] or "Não informada"
        raw_vtype = str(data.get("vehicle_type") or "").strip().upper()
        valid_vtypes = {vt.value for vt in VehicleType}
        vehicle_type = (
            raw_vtype if raw_vtype in valid_vtypes else _default_vehicle_type_for_unit(unit)
        )

        plate = _normalize_plate(str(data.get("license_plate") or ""))
        if not plate or plate in {"SP", "SEMPLACA"}:
            plate = f"SP{uuid.uuid4().hex[:5].upper()}"
        elif len(plate) < 7:
            raise AppException(
                status_code=400,
                code="INVALID_LICENSE_PLATE",
                message=f"Placa '{plate}' inválida. Informe 7 caracteres (ex.: ABC1D23).",
            )

        existing = db.execute(
            sa.select(Vehicle).where(Vehicle.license_plate == plate)
        ).scalar_one_or_none()
        if existing is not None:
            if existing.client_id == client.id:
                return existing, AiExecutedItem(
                    action_type=AiActionType.CREATE_VEHICLE,
                    id=str(existing.id),
                    title=f"{existing.brand} {existing.model}".strip(),
                    subtitle=f"Veículo já cadastrado · Placa {existing.license_plate}",
                    route=f"/clientes/{client.id}",
                )
            raise AppException(
                status_code=409,
                code="LICENSE_PLATE_EXISTS",
                message=f"A placa {plate} já está cadastrada para outro cliente.",
            )

        year_val: int | None = None
        if data.get("year") is not None and str(data.get("year")).strip() != "":
            try:
                y = int(data["year"])
                if 1930 <= y <= 2100:
                    year_val = y
            except (ValueError, TypeError):
                pass

        color_raw = str(data.get("color") or "").strip()
        color = color_raw[:40] if color_raw else None

        vehicle = Vehicle(
            client_id=client.id,
            license_plate=plate,
            vehicle_type=vehicle_type,
            brand=brand,
            model=model,
            year=year_val,
            color=color,
            notes=str(data.get("notes") or "").strip() or None,
            is_active=True,
        )
        db.add(vehicle)
        db.flush()

        return vehicle, AiExecutedItem(
            action_type=AiActionType.CREATE_VEHICLE,
            id=str(vehicle.id),
            title=f"{vehicle.brand} {vehicle.model}".strip(),
            subtitle=f"Placa {vehicle.license_plate} · {client.full_name}",
            route=f"/clientes/{client.id}",
        )

    def _exec_create_schedule(
        self,
        *,
        db: Session,
        unit: Unit,
        client: Client,
        vehicle: Vehicle | None,
        data: dict[str, Any],
        current_user: User,
    ) -> AiExecutedItem:
        sched_date = _parse_date(data.get("scheduled_date"))
        sched_time = _parse_time(data.get("scheduled_time"))
        service_desc = str(data.get("service_description") or "").strip()
        if not service_desc:
            raise AppException(
                status_code=400,
                code="INVALID_SCHEDULE_DESCRIPTION",
                message="Descrição do serviço é obrigatória para o agendamento.",
            )

        duration = 30
        if data.get("estimated_duration_minutes") is not None:
            try:
                duration = max(5, min(480, int(data["estimated_duration_minutes"])))
            except (ValueError, TypeError):
                duration = 30

        conflict = db.execute(
            sa.select(Schedule).where(
                Schedule.unit_id == unit.id,
                Schedule.scheduled_date == sched_date,
                Schedule.scheduled_time == sched_time,
                Schedule.status.not_in(
                    [ScheduleStatus.CANCELED.value, ScheduleStatus.NO_SHOW.value]
                ),
            )
        ).scalar_one_or_none()
        if conflict is not None:
            raise AppException(
                status_code=409,
                code="SCHEDULE_CONFLICT",
                message=(
                    f"Já existe um agendamento em {sched_date.strftime('%d/%m/%Y')} "
                    f"às {sched_time.strftime('%H:%M')} nesta unidade."
                ),
            )

        sched = Schedule(
            unit_id=unit.id,
            client_id=client.id,
            vehicle_id=vehicle.id if vehicle else None,
            scheduled_date=sched_date,
            scheduled_time=sched_time,
            estimated_duration_minutes=duration,
            service_description=service_desc,
            notes=str(data.get("notes") or "").strip() or None,
            status=ScheduleStatus.SCHEDULED.value,
            created_by=current_user.id,
        )
        db.add(sched)
        db.flush()

        return AiExecutedItem(
            action_type=AiActionType.CREATE_SCHEDULE,
            id=str(sched.id),
            title=f"Agendamento · {sched_date.strftime('%d/%m/%Y')} às {sched_time.strftime('%H:%M')}",
            subtitle=f"{client.full_name} · {service_desc[:80]}",
            route="/agendamentos",
        )

    def _exec_create_work_order(
        self,
        *,
        db: Session,
        unit: Unit,
        client: Client,
        vehicle: Vehicle,
        data: dict[str, Any],
        current_user: User,
    ) -> AiExecutedItem:
        description = str(data.get("description") or "").strip()
        if not description:
            raise AppException(
                status_code=400,
                code="INVALID_WORK_ORDER_DESCRIPTION",
                message="Descrição da Ordem de Serviço é obrigatória.",
            )

        db.execute(sa.select(Unit.id).where(Unit.id == unit.id).with_for_update())
        current_max = db.execute(
            sa.select(sa.func.coalesce(sa.func.max(WorkOrder.number), 0)).where(
                WorkOrder.unit_id == unit.id
            )
        ).scalar_one()
        next_number = int(current_max) + 1

        wo = WorkOrder(
            unit_id=unit.id,
            number=next_number,
            client_id=client.id,
            vehicle_id=vehicle.id,
            status=WorkOrderStatus.OPEN.value,
            description=description,
            internal_notes="Criada via Assistente de IA.",
            subtotal_services=Decimal("0.00"),
            subtotal_products=Decimal("0.00"),
            discount=Decimal("0.00"),
            total_amount=Decimal("0.00"),
            created_by=current_user.id,
        )
        db.add(wo)
        db.flush()

        subtotal_services = Decimal("0.00")
        subtotal_products = Decimal("0.00")
        raw_items = data.get("items") or []
        if isinstance(raw_items, list):
            for it in raw_items:
                if not isinstance(it, dict):
                    continue
                name = str(it.get("name") or "").strip()[:150]
                if not name:
                    continue
                itype = str(it.get("item_type") or WorkOrderItemType.SERVICE.value).upper()
                if itype not in (
                    WorkOrderItemType.SERVICE.value,
                    WorkOrderItemType.PRODUCT.value,
                ):
                    itype = WorkOrderItemType.SERVICE.value
                try:
                    qty = max(1, int(it.get("quantity") or 1))
                except (ValueError, TypeError):
                    qty = 1
                unit_price = max(Decimal("0.00"), _parse_decimal(it.get("unit_price")))
                total_price = (unit_price * Decimal(qty)).quantize(Decimal("0.01"))

                wo_item = WorkOrderItem(
                    work_order_id=wo.id,
                    item_type=itype,
                    name=name,
                    quantity=qty,
                    unit_price=unit_price,
                    total_price=total_price,
                )
                db.add(wo_item)
                if itype == WorkOrderItemType.SERVICE.value:
                    subtotal_services += total_price
                else:
                    subtotal_products += total_price

        wo.subtotal_services = subtotal_services
        wo.subtotal_products = subtotal_products
        wo.total_amount = subtotal_services + subtotal_products
        db.flush()

        return AiExecutedItem(
            action_type=AiActionType.CREATE_WORK_ORDER,
            id=str(wo.id),
            title=f"OS #{wo.number:04d}",
            subtitle=f"{client.full_name} · {vehicle.license_plate} · R$ {wo.total_amount:.2f}",
            route=f"/ordens-servico/{wo.id}",
        )

    def _exec_create_quote(
        self,
        *,
        db: Session,
        unit: Unit,
        client: Client,
        vehicle: Vehicle,
        data: dict[str, Any],
        current_user: User,
    ) -> AiExecutedItem:
        description = str(data.get("description") or "").strip()
        if not description:
            raise AppException(
                status_code=400,
                code="INVALID_QUOTE_DESCRIPTION",
                message="Descrição do Orçamento é obrigatória.",
            )

        valid_until: date | None = None
        if data.get("valid_until"):
            valid_until = _parse_date(data.get("valid_until"))

        db.execute(sa.select(Unit.id).where(Unit.id == unit.id).with_for_update())
        current_max = db.execute(
            sa.select(sa.func.coalesce(sa.func.max(Quote.number), 0)).where(
                Quote.unit_id == unit.id
            )
        ).scalar_one()
        next_number = int(current_max) + 1

        quote = Quote(
            unit_id=unit.id,
            number=next_number,
            client_id=client.id,
            vehicle_id=vehicle.id,
            status=QuoteStatus.OPEN.value,
            description=description,
            valid_until=valid_until,
            subtotal_services=Decimal("0.00"),
            subtotal_products=Decimal("0.00"),
            discount=Decimal("0.00"),
            total_amount=Decimal("0.00"),
            created_by=current_user.id,
        )
        db.add(quote)
        db.flush()

        subtotal_services = Decimal("0.00")
        subtotal_products = Decimal("0.00")
        raw_items = data.get("items") or []
        if isinstance(raw_items, list):
            for it in raw_items:
                if not isinstance(it, dict):
                    continue
                name = str(it.get("name") or "").strip()[:150]
                if not name:
                    continue
                itype = str(it.get("item_type") or WorkOrderItemType.SERVICE.value).upper()
                if itype not in (
                    WorkOrderItemType.SERVICE.value,
                    WorkOrderItemType.PRODUCT.value,
                ):
                    itype = WorkOrderItemType.SERVICE.value
                try:
                    qty = max(1, int(it.get("quantity") or 1))
                except (ValueError, TypeError):
                    qty = 1
                unit_price = max(Decimal("0.00"), _parse_decimal(it.get("unit_price")))
                total_price = (unit_price * Decimal(qty)).quantize(Decimal("0.01"))

                q_item = QuoteItem(
                    quote_id=quote.id,
                    item_type=itype,
                    name=name,
                    quantity=qty,
                    unit_price=unit_price,
                    total_price=total_price,
                )
                db.add(q_item)
                if itype == WorkOrderItemType.SERVICE.value:
                    subtotal_services += total_price
                else:
                    subtotal_products += total_price

        quote.subtotal_services = subtotal_services
        quote.subtotal_products = subtotal_products
        quote.total_amount = subtotal_services + subtotal_products
        db.flush()

        return AiExecutedItem(
            action_type=AiActionType.CREATE_QUOTE,
            id=str(quote.id),
            title=f"Orçamento #{quote.number:04d}",
            subtitle=f"{client.full_name} · {vehicle.license_plate} · R$ {quote.total_amount:.2f}",
            route=f"/orcamentos/{quote.id}",
        )

    def _exec_create_cash_movement(
        self,
        *,
        db: Session,
        unit: Unit,
        data: dict[str, Any],
        current_user: User,
    ) -> AiExecutedItem:
        if not UserRole.is_owner_or_above(current_user.role):
            raise AppException(
                status_code=403,
                code="FORBIDDEN",
                message="Apenas proprietários podem registrar movimentações no caixa.",
            )

        reg = cash_register_service.get_or_create_open_register(
            db,
            unit_id=unit.id,
            actor_user_id=current_user.id,
            for_update=True,
        )

        raw_type = str(data.get("type") or "").strip().upper()
        if raw_type not in (
            CashMovementType.INFLOW.value,
            CashMovementType.OUTFLOW.value,
        ):
            raise AppException(
                status_code=400,
                code="INVALID_MOVEMENT_TYPE",
                message="Tipo de movimentação inválido. Utilize INFLOW ou OUTFLOW.",
            )

        amount = _parse_decimal(data.get("amount"), Decimal("0.00"))
        if amount <= Decimal("0.00"):
            raise AppException(
                status_code=400,
                code="INVALID_AMOUNT",
                message="O valor da movimentação deve ser maior que zero.",
            )

        if raw_type == CashMovementType.OUTFLOW.value:
            if reg.expected_balance < amount:
                raise AppException(
                    status_code=409,
                    code="INSUFFICIENT_FUNDS",
                    message="Saldo insuficiente no caixa para realizar a saída.",
                )
            reg.total_outflows += amount
            reg.expected_balance -= amount
        else:
            reg.total_inflows += amount
            reg.expected_balance += amount

        payment_method = _normalize_payment_method(str(data.get("payment_method") or "CASH"))
        category = str(data.get("category") or "Outro").strip()[:40] or "Outro"
        description = str(data.get("description") or category).strip()[:255] or category

        mov = CashMovement(
            cash_register_id=reg.id,
            unit_id=unit.id,
            movement_type=raw_type,
            category=category,
            payment_method=payment_method,
            amount=amount,
            description=description,
            created_by=current_user.id,
        )
        db.add(mov)
        db.flush()

        label = "Entrada" if raw_type == CashMovementType.INFLOW.value else "Saída"
        return AiExecutedItem(
            action_type=AiActionType.CREATE_CASH_MOVEMENT,
            id=str(mov.id),
            title=f"{label} de R$ {amount:.2f}",
            subtitle=f"{category} · {description[:70]}",
            route="/caixa",
        )

    def estimate_purchase_forecast(
        self,
        *,
        db: Session,
        unit: Unit,
        current_user: User,
    ) -> AiPurchaseForecastResponse:
        """Estima a próxima lista de compras da unidade com Gemini 3.5 Flash Lite + fallback matemático."""
        now_local = _now_sao_paulo()
        since_60d = datetime.now(timezone.utc) - timedelta(days=60)
        next_14d = now_local.date() + timedelta(days=14)

        products = list(
            db.execute(
                sa.select(Product)
                .where(Product.unit_id == unit.id, Product.is_active.is_(True))
                .order_by(Product.stock_quantity.asc(), Product.name.asc())
                .limit(120)
            )
            .scalars()
            .all()
        )

        # Consumo real nos últimos 60 dias por produto
        usage_rows = db.execute(
            sa.select(
                StockMovement.product_id,
                sa.func.coalesce(sa.func.sum(sa.func.abs(StockMovement.quantity_delta)), 0),
            )
            .where(
                StockMovement.unit_id == unit.id,
                StockMovement.movement_type == StockMovementType.WORK_ORDER_OUT.value,
                StockMovement.created_at >= since_60d,
            )
            .group_by(StockMovement.product_id)
        ).all()
        usage_60d: dict[str, int] = {str(pid): int(qty or 0) for pid, qty in usage_rows}

        open_orders = list(
            db.execute(
                sa.select(WorkOrder.description)
                .where(
                    WorkOrder.unit_id == unit.id,
                    WorkOrder.status.in_(
                        [
                            WorkOrderStatus.OPEN.value,
                            WorkOrderStatus.IN_PROGRESS.value,
                            WorkOrderStatus.WAITING_PARTS.value,
                        ]
                    ),
                )
                .limit(20)
            )
            .scalars()
            .all()
        )
        upcoming_schedules = list(
            db.execute(
                sa.select(Schedule.service_description)
                .where(
                    Schedule.unit_id == unit.id,
                    Schedule.scheduled_date >= now_local.date(),
                    Schedule.scheduled_date <= next_14d,
                    Schedule.status.in_(
                        [ScheduleStatus.SCHEDULED.value, ScheduleStatus.CONFIRMED.value]
                    ),
                )
                .limit(20)
            )
            .scalars()
            .all()
        )

        if not products and not open_orders and not upcoming_schedules:
            return AiPurchaseForecastResponse(
                summary=(
                    f"Ainda não há produtos no estoque nem movimentações na unidade {unit.name}. "
                    "Assim que você cadastrar itens e registrar os primeiros atendimentos, a IA estimará sua lista de compras automaticamente."
                ),
                items=[],
                total_estimated_cost=0.0,
                provider="local_nlp",
                generated_at=now_local.isoformat(),
            )

        # Baseline determinístico
        baseline_items: list[AiPurchaseForecastItem] = []
        products_brief: list[dict[str, Any]] = []
        for p in products:
            pid = str(p.id)
            used = usage_60d.get(pid, 0)
            monthly_rate = round(used / 2.0, 1)
            unit_cost = float(p.cost_price or Decimal("0.00"))
            products_brief.append(
                {
                    "product_id": pid,
                    "name": p.name,
                    "category": p.category,
                    "stock": p.stock_quantity,
                    "min_stock": p.min_stock_quantity,
                    "used_last_60d": used,
                    "cost_price": unit_cost,
                }
            )
            target_stock = max(p.min_stock_quantity * 2, int(round(monthly_rate * 1.5)), p.min_stock_quantity + 2)
            needs_buy = p.stock_quantity <= p.min_stock_quantity or (used > 0 and p.stock_quantity < monthly_rate)
            if needs_buy:
                suggested_qty = max(1, target_stock - p.stock_quantity)
                urgency: Any = (
                    "HIGH"
                    if p.stock_quantity == 0 or (p.min_stock_quantity > 0 and p.stock_quantity <= p.min_stock_quantity // 2)
                    else ("MEDIUM" if p.stock_quantity <= p.min_stock_quantity else "LOW")
                )
                reason = (
                    "Estoque zerado — reposição imediata recomendada."
                    if p.stock_quantity == 0
                    else (
                        f"Abaixo/no limite do estoque mínimo ({p.stock_quantity}/{p.min_stock_quantity})."
                        if p.stock_quantity <= p.min_stock_quantity
                        else f"Giro recente de {used} un em 60 dias."
                    )
                )
                baseline_items.append(
                    AiPurchaseForecastItem(
                        product_id=pid,
                        product_name=p.name,
                        category=p.category,
                        current_stock=p.stock_quantity,
                        min_stock=p.min_stock_quantity,
                        suggested_qty=suggested_qty,
                        estimated_unit_cost=round(unit_cost, 2),
                        estimated_total_cost=round(unit_cost * suggested_qty, 2),
                        urgency=urgency,
                        reason=reason,
                    )
                )

        # Tenta enriquecer com Gemini (cadeia automática de modelos) quando configurado
        settings = get_settings()
        if settings.gemini_api_key.strip() and (products_brief or open_orders or upcoming_schedules):
            model = settings.gemini_model.strip() or "gemini-3.5-flash-lite"
            prompt = (
                f"Você é especialista em compras de oficina ({unit.name}, slug={unit.slug}).\n"
                "Com base no estoque atual, consumo dos últimos 60 dias, OS abertas e agendamentos futuros, "
                "estime a próxima lista de compras ideal (máximo 12 itens mais prioritários).\n"
                "IMPORTANTE: se a unidade for 'mecanica_motos', NÃO sugira pneus automotivos.\n"
                "Retorne EXCLUSIVAMENTE JSON válido:\n"
                '{"summary":"resumo curto em PT-BR","items":[{"product_id":"uuid ou null","product_name":"nome","category":"PART|TIRE|FLUID|ACCESSORY|OTHER","current_stock":0,"min_stock":0,"suggested_qty":2,"estimated_unit_cost":50.0,"urgency":"HIGH|MEDIUM|LOW","reason":"motivo curto em PT-BR"}]}\n\n'
                f"ESTOQUE ({len(products_brief)}): {json.dumps(products_brief[:60], ensure_ascii=False)}\n"
                f"OS ABERTAS: {json.dumps(open_orders, ensure_ascii=False)}\n"
                f"AGENDAMENTOS 14D: {json.dumps(upcoming_schedules, ensure_ascii=False)}"
            )
            try:
                raw_text = self._post_gemini_generate_content(
                    api_key=settings.gemini_api_key.strip(),
                    configured_model=model,
                    payload={
                        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                        "generationConfig": {
                            "responseMimeType": "application/json",
                            "temperature": 0.15,
                        },
                    },
                    timeout=25,
                )
                if raw_text:
                    parsed = json.loads(_strip_json_fences(raw_text))
                    raw_items = parsed.get("items") if isinstance(parsed, dict) else None
                    if isinstance(raw_items, list):
                        ai_items: list[AiPurchaseForecastItem] = []
                        for row in raw_items[:15]:
                            if not isinstance(row, dict):
                                continue
                            name = str(row.get("product_name") or "").strip()
                            if not name:
                                continue
                            qty = max(1, int(row.get("suggested_qty") or 1))
                            unit_cost = max(0.0, float(row.get("estimated_unit_cost") or 0.0))
                            urg = str(row.get("urgency") or "MEDIUM").upper()
                            if urg not in {"HIGH", "MEDIUM", "LOW"}:
                                urg = "MEDIUM"
                            ai_items.append(
                                AiPurchaseForecastItem(
                                    product_id=str(row["product_id"]) if row.get("product_id") else None,
                                    product_name=name,
                                    category=str(row.get("category") or "PART").upper(),
                                    current_stock=max(0, int(row.get("current_stock") or 0)),
                                    min_stock=max(0, int(row.get("min_stock") or 0)),
                                    suggested_qty=qty,
                                    estimated_unit_cost=round(unit_cost, 2),
                                    estimated_total_cost=round(unit_cost * qty, 2),
                                    urgency=urg,  # type: ignore[arg-type]
                                    reason=str(row.get("reason") or "Reposição sugerida pela IA.")[:200],
                                )
                            )
                        total_cost = round(sum(i.estimated_total_cost for i in ai_items), 2)
                        summary = str(parsed.get("summary") or "").strip() or (
                            f"A IA estimou {len(ai_items)} item(ns) para a próxima compra da unidade {unit.name}."
                            if ai_items
                            else f"Estoque da unidade {unit.name} está equilibrado no momento — nenhuma compra urgente identificada."
                        )
                        return AiPurchaseForecastResponse(
                            summary=summary,
                            items=ai_items,
                            total_estimated_cost=total_cost,
                            provider="gemini",
                            generated_at=now_local.isoformat(),
                        )
            except Exception:
                logger.exception("Falha ao estimar lista de compras via Gemini; usando cálculo local.")

        total_cost = round(sum(i.estimated_total_cost for i in baseline_items), 2)
        summary = (
            f"Identificados {len(baseline_items)} item(ns) recomendados para reposição na unidade {unit.name}."
            if baseline_items
            else f"Estoque da unidade {unit.name} está acima do mínimo — nenhuma reposição urgente no momento."
        )
        return AiPurchaseForecastResponse(
            summary=summary,
            items=baseline_items,
            total_estimated_cost=total_cost,
            provider="local_nlp",
            generated_at=now_local.isoformat(),
        )


ai_assistant_service = AiAssistantService()
