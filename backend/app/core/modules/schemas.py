from pydantic import BaseModel


class UnitModuleResponse(BaseModel):
    module_code: str
    name: str
    description: str
    phase: int
    is_enabled: bool
    depends_on: list[str]
    active_dependents: list[str]
    owner_only: bool


class UnitModuleUpdateRequest(BaseModel):
    is_enabled: bool
