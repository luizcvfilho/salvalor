import os

import psycopg


def connect():
    return psycopg.connect(
        host=os.getenv("DB_HOST", "localhost"),
        dbname="salvalor",
        user="salvalor_app",
        password=os.environ["SALVALOR_DB_PASSWORD"],
        connect_timeout=3,
        options="-c statement_timeout=3000",
    )


def connect_admin():
    return psycopg.connect(
        host=os.getenv("DB_HOST", "localhost"),
        dbname="salvalor",
        user="postgres",
        password=os.environ["POSTGRES_PASSWORD"],
        connect_timeout=5,
    )
