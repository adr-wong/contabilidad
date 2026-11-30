import sqlite3
from pathlib import Path

from ..nucleo import dinero
from ..nucleo.modelo import Dataset
from .datos import ErrorDatos

RUTA_ESQUEMA = Path(__file__).resolve().parent.parent.parent / "persistencia" / "esquema.sql"


def conectar(ruta):
    conexion = sqlite3.connect(str(ruta))
    conexion.execute("PRAGMA foreign_keys = ON")
    return conexion


def crear_esquema(conexion: sqlite3.Connection):
    if not RUTA_ESQUEMA.is_file():
        raise ErrorDatos(f"Esquema no encontrado: {RUTA_ESQUEMA}")
    conexion.executescript(RUTA_ESQUEMA.read_text(encoding="utf-8"))


def guardar_dataset(conexion: sqlite3.Connection, dataset: Dataset):
    with conexion:
        cursor = conexion.execute(
            "INSERT INTO dataset (nombre, fuente_pdf, anio_base) VALUES (?, ?, ?)",
            (dataset.nombre, dataset.fuente_pdf, dataset.anio_base),
        )
        dataset_id = cursor.lastrowid
        identificadores = {}
        for cuenta in dataset.cuentas:
            cursor = conexion.execute(
                "INSERT INTO catalogo_cuentas "
                "(dataset_id, nombre, tipo, clasificacion, naturaleza, contra, rubro) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    dataset_id,
                    cuenta.nombre,
                    cuenta.tipo,
                    cuenta.clasificacion,
                    cuenta.naturaleza,
                    1 if cuenta.contra else 0,
                    cuenta.rubro,
                ),
            )
            identificadores[cuenta.nombre] = cursor.lastrowid
        for saldo in dataset.saldos:
            cuenta_id = identificadores.get(saldo.cuenta)
            if cuenta_id is None:
                raise ErrorDatos(f"Saldos de cuenta fuera del catálogo: {saldo.cuenta}")
            conexion.execute(
                "INSERT INTO saldos (dataset_id, anio, cuenta_id, debe, haber) VALUES (?, ?, ?, ?, ?)",
                (
                    dataset_id,
                    saldo.anio,
                    cuenta_id,
                    dinero.a_centavos(saldo.debe),
                    dinero.a_centavos(saldo.haber),
                ),
            )
        for linea in dataset.lineas_resultados:
            conexion.execute(
                "INSERT INTO resultado_estado (dataset_id, anio, clave, valor) VALUES (?, ?, ?, ?)",
                (dataset_id, linea.anio, linea.clave, dinero.a_centavos(linea.valor)),
            )
    return dataset_id