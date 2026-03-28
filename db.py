from __future__ import annotations

import psycopg

from config import POSTGRES_CONFIG


def get_conn() -> psycopg.Connection:
    return psycopg.connect(
        host=POSTGRES_CONFIG.host,
        port=POSTGRES_CONFIG.port,
        dbname=POSTGRES_CONFIG.dbname,
        user=POSTGRES_CONFIG.user,
        password=POSTGRES_CONFIG.password,
    )
