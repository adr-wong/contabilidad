from .modelo import Dataset

CLASIFICACIONES = (
    "circulante",
    "fijo",
    "otros_activos",
    "pasivo_circulante",
    "largo_plazo",
    "capital",
    "ingreso",
    "costo",
    "gasto",
)

TIPOS = ("A", "P", "C", "I", "K", "G")
NATURALEZAS = ("D", "A")
CUENTAS_ESPERADAS_2025 = 50


def validar_catalogo(cuentas):
    errores = []
    vistos = set()
    for cuenta in cuentas:
        if not cuenta.nombre or not isinstance(cuenta.nombre, str):
            errores.append({"codigo": "CUENTA_SIN_NOMBRE", "detalle": repr(cuenta.nombre)})
            continue
        if cuenta.nombre in vistos:
            errores.append({"codigo": "CUENTA_DUPLICADA", "cuenta": cuenta.nombre})
        vistos.add(cuenta.nombre)
        if cuenta.tipo not in TIPOS:
            errores.append({"codigo": "TIPO_INVALIDO", "cuenta": cuenta.nombre, "valor": cuenta.tipo})
        if cuenta.clasificacion not in CLASIFICACIONES:
            errores.append({"codigo": "CLASIFICACION_INVALIDA", "cuenta": cuenta.nombre, "valor": cuenta.clasificacion})
        if cuenta.naturaleza not in NATURALEZAS:
            errores.append({"codigo": "NATURALEZA_INVALIDA", "cuenta": cuenta.nombre, "valor": cuenta.naturaleza})
    return {"ok": not errores, "errores": errores}


def cobertura_2025(dataset: Dataset):
    nombres = sorted({s.cuenta for s in dataset.saldos if s.anio == 2025})
    por_nombre = {c.nombre: c for c in dataset.cuentas}
    faltantes = [n for n in nombres if n not in por_nombre]
    sin_clasificar = [
        n
        for n in nombres
        if n in por_nombre and por_nombre[n].clasificacion not in CLASIFICACIONES
    ]
    catalogo_ok = validar_catalogo(dataset.cuentas)
    ok = (
        len(nombres) == CUENTAS_ESPERADAS_2025
        and not faltantes
        and not sin_clasificar
        and catalogo_ok["ok"]
    )
    return {
        "esperadas": CUENTAS_ESPERADAS_2025,
        "en_balanza": len(nombres),
        "clasificadas": len(nombres) - len(faltantes) - len(sin_clasificar),
        "faltantes": faltantes,
        "sin_clasificar": sin_clasificar,
        "catalogo": catalogo_ok,
        "ok": ok,
    }