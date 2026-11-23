from decimal import Decimal

from . import clasificacion
from .dinero import a_texto
from .modelo import Dataset

GRUPOS_ACTIVOS = ("circulante", "fijo", "otros_activos")
GRUPOS_PASIVOS = ("pasivo_circulante", "largo_plazo")


def _neto(saldo, cuenta):
    if cuenta.naturaleza == "D":
        val = saldo.debe - saldo.haber
    else:
        val = saldo.haber - saldo.debe
    if cuenta.contra:
        val = -val
    return val


def _saldos_anio(dataset: Dataset, anio):
    return [s for s in dataset.saldos if s.anio == anio]


def _por_nombre(dataset: Dataset):
    return {c.nombre: c for c in dataset.cuentas}


def totales_balanza(dataset: Dataset, anio):
    saldos = _saldos_anio(dataset, anio)
    debe = sum((s.debe for s in saldos), Decimal(0))
    haber = sum((s.haber for s in saldos), Decimal(0))
    return debe, haber


def secciones_balance(dataset: Dataset, anio):
    cuentas = _por_nombre(dataset)
    grupos = {c: Decimal(0) for c in clasificacion.CLASIFICACIONES}
    for saldo in _saldos_anio(dataset, anio):
        cuenta = cuentas.get(saldo.cuenta)
        if cuenta is None:
            continue
        grupos[cuenta.clasificacion] = grupos[cuenta.clasificacion] + _neto(saldo, cuenta)
    activos = sum((grupos[c] for c in GRUPOS_ACTIVOS), Decimal(0))
    pasivos = sum((grupos[c] for c in GRUPOS_PASIVOS), Decimal(0))
    capital = grupos["capital"]
    return {
        "activos": activos,
        "pasivos": pasivos,
        "capital": capital,
        "por_clasificacion": grupos,
    }


def _anio_cuadre(dataset: Dataset):
    anios = sorted({s.anio for s in dataset.saldos})
    if dataset.anio_base in anios:
        return dataset.anio_base, anios
    if anios:
        return anios[-1], anios
    return dataset.anio_base, anios


def validar_dataset(dataset: Dataset):
    errores = []
    anio_principal, anios = _anio_cuadre(dataset)
    for anio in anios:
        debe, haber = totales_balanza(dataset, anio)
        if debe != haber:
            errores.append(
                {
                    "codigo": "DEBE_HABER",
                    "anio": anio,
                    "esperado": a_texto(debe),
                    "obtenido": a_texto(haber),
                }
            )
        if anio != dataset.anio_base:
            secciones = secciones_balance(dataset, anio)
            activos = secciones["activos"]
            pasivos = secciones["pasivos"]
            capital = secciones["capital"]
            if activos != pasivos + capital:
                errores.append(
                    {
                        "codigo": "A_PC",
                        "anio": anio,
                        "esperado": a_texto(pasivos + capital),
                        "obtenido": a_texto(activos),
                    }
                )
    cobertura = clasificacion.cobertura_2025(dataset)
    if not cobertura["ok"]:
        errores.append(
            {
                "codigo": "COBERTURA_2025",
                "esperado": cobertura["esperadas"],
                "obtenido": cobertura["en_balanza"],
                "faltantes": cobertura["faltantes"],
                "sin_clasificar": cobertura["sin_clasificar"],
            }
        )
    debe, haber = totales_balanza(dataset, anio_principal)
    secciones = secciones_balance(dataset, anio_principal)
    cuadre = {
        "anio": anio_principal,
        "debe": a_texto(debe),
        "haber": a_texto(haber),
        "activos": a_texto(secciones["activos"]),
        "pasivos": a_texto(secciones["pasivos"]),
        "capital": a_texto(secciones["capital"]),
        "ok": not errores,
        "errores": errores,
    }
    return {"cuadre": cuadre, "cobertura": cobertura, "errores": errores, "ok": not errores}
