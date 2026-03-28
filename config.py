from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class PostgresConfig:
    host: str
    port: int
    dbname: str
    user: str
    password: str


POSTGRES_CONFIG = PostgresConfig(
    host=os.getenv("POSTGRES_HOST", "localhost"),
    port=int(os.getenv("POSTGRES_PORT", "5432")),
    dbname=os.getenv("POSTGRES_DB", "modulplaner"),
    user=os.getenv("POSTGRES_USER", "modulplaner"),
    password=os.getenv("POSTGRES_PASSWORD", "modulplaner"),
)
