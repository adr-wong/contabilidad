from dataclasses import dataclass, field
from decimal import Decimal
from typing import Optional


@dataclass(frozen=True)
class Cuenta:
    nombre: str
    tipo: str
    clasificacion: str
    naturaleza: str
    contra: bool = False
    rubro: Optional[str] = None


@dataclass(frozen=True)
class Saldo:
    anio: int
    cuenta: str
    debe: Decimal
    haber: Decimal


@dataclass(frozen=True)
class LineaResultado:
    anio: int
    clave: str
    valor: Decimal


@dataclass(frozen=True)
class Dataset:
    nombre: str
    fuente_pdf: str
    anio_base: int
    cuentas: tuple = ()
    saldos: tuple = ()
    lineas_resultados: tuple = ()
    complementarios: dict = field(default_factory=dict)