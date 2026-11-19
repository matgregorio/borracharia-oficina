from dataclasses import dataclass


@dataclass(frozen=True)
class ModuleDefinition:
    module_code: str
    name: str
    description: str
    phase: int
    depends_on: tuple[str, ...]
    owner_only: bool
    default_enabled: bool


MODULE_CATALOG: tuple[ModuleDefinition, ...] = (
    ModuleDefinition(
        module_code="inventory",
        name="Estoque",
        description="Produtos, pneus, fornecedores, compras e movimentações de estoque.",
        phase=2,
        depends_on=(),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="work_orders",
        name="Ordens de Serviço",
        description="Abertura, acompanhamento e conclusão de ordens de serviço.",
        phase=3,
        depends_on=("inventory",),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="quotes",
        name="Orçamentos",
        description="Orçamentos de serviços e produtos com conversão em ordem de serviço.",
        phase=3,
        depends_on=("inventory", "work_orders"),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="whatsapp",
        name="WhatsApp",
        description="Links rápidos wa.me com mensagens pré-preenchidas por etapa.",
        phase=3,
        depends_on=("work_orders",),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="cash_register",
        name="Caixa Diário",
        description="Entradas, saídas, despesas e fechamento diário por unidade.",
        phase=4,
        depends_on=(),
        owner_only=True,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="receivables",
        name="Fiado",
        description="Contas a receber, pagamentos parciais, limite por cliente e atrasos.",
        phase=4,
        depends_on=("work_orders", "cash_register"),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="receipts",
        name="Recibos",
        description="Geração de recibos em PDF para ordens de serviço e pagamentos.",
        phase=4,
        depends_on=("work_orders",),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="reports",
        name="Relatórios",
        description="Faturamento, custos, lucros, mais vendidos, fiado e estoque baixo.",
        phase=4,
        depends_on=("inventory", "work_orders", "cash_register", "receivables"),
        owner_only=True,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="scheduling",
        name="Agendamento",
        description="Agenda simples por unidade vinculada a cliente e veículo.",
        phase=5,
        depends_on=(),
        owner_only=False,
        default_enabled=True,
    ),
    ModuleDefinition(
        module_code="fiscal",
        name="Nota Fiscal",
        description="Emissão manual de NFS-e, NFC-e e NF-e (desabilitado por padrão).",
        phase=6,
        depends_on=("inventory", "work_orders"),
        owner_only=False,
        default_enabled=False,
    ),
)

MODULES_BY_CODE: dict[str, ModuleDefinition] = {
    module.module_code: module for module in MODULE_CATALOG
}
