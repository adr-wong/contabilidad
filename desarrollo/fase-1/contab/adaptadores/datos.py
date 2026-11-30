import json
from pathlib import Path

from ..nucleo import dinero
from ..nucleo.modelo import Cuenta, Dataset, LineaResultado, Saldo

ARCHIVOS = (
    "catalogo-cuentas.json",
    "balanza-2025.json",
    "estados-2024.json",
    "complementarios-2025.json",
)

NOMBRE_DATASET = "caso-altamira"
FUENTE_PDF = "Parcial N° 3 – Caso Industrias Plásticas Altamira v1.pdf"
ANIO_BASE = 2025


class ErrorDatos(Exception):
    pass


def _leer(ruta: Path):
    if not ruta.is_file():
        raise ErrorDatos(f"Archivo de datos no encontrado: {ruta}")
    try:
        return json.loads(ruta.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ErrorDatos(f"JSON inválido en {ruta}: {exc}") from exc


def _lista_bloque(doc, clave, ruta: Path):
    if not isinstance(doc, dict) or not isinstance(doc.get(clave), list):
        raise ErrorDatos(f"{ruta.name}: se esperaba el bloque '{clave}' como lista")
    return doc[clave]


def _dinero(valor, contexto):
    try:
        return dinero.parsear(valor)
    except (TypeError, ValueError) as exc:
        raise ErrorDatos(f"{contexto}: {exc}") from exc


def _cargar_catalogo(doc, ruta: Path):
    cuentas = []
    for i, fila in enumerate(_lista_bloque(doc, "cuentas", ruta), start=1):
        if not isinstance(fila, dict):
            raise ErrorDatos(f"{ruta.name}: cuenta #{i} debe ser un objeto")
        faltantes = [c for c in ("nombre", "tipo", "clasificacion", "naturaleza") if c not in fila]
        if faltantes:
            raise ErrorDatos(f"{ruta.name}: cuenta #{i} sin campos {faltantes}")
        cuentas.append(
            Cuenta(
                nombre=fila["nombre"],
                tipo=fila["tipo"],
                clasificacion=fila["clasificacion"],
                naturaleza=fila["naturaleza"],
                contra=bool(fila.get("contra", False)),
                rubro=fila.get("rubro"),
            )
        )
    return cuentas


def _cargar_balanza(doc, ruta: Path):
    saldos = []
    for i, fila in enumerate(_lista_bloque(doc, "filas", ruta), start=1):
        if not isinstance(fila, dict):
            raise ErrorDatos(f"{ruta.name}: fila #{i} debe ser un objeto")
        faltantes = [c for c in ("cuenta", "debe", "haber") if c not in fila]
        if faltantes:
            raise ErrorDatos(f"{ruta.name}: fila #{i} sin campos {faltantes}")
        contexto = f"{ruta.name} fila #{i} ({fila['cuenta']})"
        saldos.append(
            Saldo(
                anio=ANIO_BASE,
                cuenta=fila["cuenta"],
                debe=_dinero(fila["debe"], contexto),
                haber=_dinero(fila["haber"], contexto),
            )
        )
    return saldos


def _cargar_estados(doc, ruta: Path, cuentas):
    por_nombre = {c.nombre: c for c in cuentas}
    lineas = []
    for i, fila in enumerate(_lista_bloque(doc, "resultados", ruta), start=1):
        if not isinstance(fila, dict) or "cuenta" not in fila or "valor" not in fila:
            raise ErrorDatos(f"{ruta.name}: línea de resultados #{i} inválida")
        contexto = f"{ruta.name} resultados #{i} ({fila['cuenta']})"
        lineas.append(
            LineaResultado(
                anio=2024,
                clave=fila["cuenta"],
                valor=_dinero(fila["valor"], contexto),
            )
        )
    saldos = []
    for bloque, anio in (("balance_2024", 2024), ("balance_2023", 2023)):
        for i, fila in enumerate(_lista_bloque(doc, bloque, ruta), start=1):
            if not isinstance(fila, dict) or "cuenta" not in fila or "valor" not in fila:
                raise ErrorDatos(f"{ruta.name}: cuenta de {bloque} #{i} inválida")
            contexto = f"{ruta.name} {bloque} #{i} ({fila['cuenta']})"
            valor = _dinero(fila["valor"], contexto)
            cuenta_nombre = fila["cuenta"]
            if cuenta_nombre == "Utilidades retenidas":
                cuenta_nombre = "Utilidades retenidas (saldo al 1 de enero de 2025, antes del cierre)"
            cuenta = por_nombre.get(cuenta_nombre)
            if cuenta is None:
                raise ErrorDatos(f"{contexto}: la cuenta no existe en el catálogo")
            signo = 1 if valor >= 0 else -1
            en_debe = (cuenta.naturaleza == "D") == (signo > 0)
            monto = abs(valor)
            debe, haber = (monto, dinero.parsear("0")) if en_debe else (dinero.parsear("0"), monto)
            saldos.append(Saldo(anio=anio, cuenta=fila["cuenta"], debe=debe, haber=haber))
    return lineas, saldos


def cargar_dataset(directorio) -> Dataset:
    dir_raiz = Path(directorio)
    docs = {nombre: _leer(dir_raiz / nombre) for nombre in ARCHIVOS}
    cuentas = _cargar_catalogo(docs["catalogo-cuentas.json"], dir_raiz / "catalogo-cuentas.json")
    saldos = _cargar_balanza(docs["balanza-2025.json"], dir_raiz / "balanza-2025.json")
    lineas, saldos_estados = _cargar_estados(docs["estados-2024.json"], dir_raiz / "estados-2024.json", cuentas)
    complementarios = docs["complementarios-2025.json"]
    if not isinstance(complementarios, dict):
        raise ErrorDatos("complementarios-2025.json: se esperaba un objeto JSON")
    return Dataset(
        nombre=NOMBRE_DATASET,
        fuente_pdf=FUENTE_PDF,
        anio_base=ANIO_BASE,
        cuentas=tuple(cuentas),
        saldos=tuple(saldos_estados + saldos),
        lineas_resultados=tuple(lineas),
        complementarios=complementarios,
    )


def resumen(dataset: Dataset):
    return {
        "nombre": dataset.nombre,
        "anio_base": dataset.anio_base,
        "cuentas": len(dataset.cuentas),
        "saldos": len(dataset.saldos),
        "lineas_resultados": len(dataset.lineas_resultados),
        "anios": sorted({s.anio for s in dataset.saldos}),
    }