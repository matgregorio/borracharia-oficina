def escape_like(value: str) -> str:
    """Escapa caracteres curinga do operador LIKE/ILIKE (\\, % e _)."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
