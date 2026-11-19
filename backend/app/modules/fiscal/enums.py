from enum import Enum


class FiscalDocumentType(str, Enum):
    NFSE = "NFSE"
    NFCE = "NFCE"
    NFE = "NFE"


class FiscalEnvironment(str, Enum):
    HOMOLOGATION = "HOMOLOGATION"
    PRODUCTION = "PRODUCTION"


class FiscalDocumentStatus(str, Enum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    AUTHORIZED = "AUTHORIZED"
    REJECTED = "REJECTED"
    CANCELED = "CANCELED"
    ERROR = "ERROR"


class FiscalTaxRegime(str, Enum):
    SIMPLES_NACIONAL = "SIMPLES_NACIONAL"
    SIMPLES_EXCESSO = "SIMPLES_EXCESSO"
    LUCRO_PRESUMIDO = "LUCRO_PRESUMIDO"
    LUCRO_REAL = "LUCRO_REAL"
    MEI = "MEI"


class FiscalAttemptOperation(str, Enum):
    EMIT = "EMIT"
    RETRY = "RETRY"
    STATUS_CHECK = "STATUS_CHECK"
    CANCEL = "CANCEL"


class FiscalAttemptStatus(str, Enum):
    SUCCESS = "SUCCESS"
    PROCESSING = "PROCESSING"
    REJECTED = "REJECTED"
    ERROR = "ERROR"
