from .dinero import a_texto, cuantizar


def calcular_cierre(retenidas_inicial, utilidad_neta, dividendos_decretados):
    inicial = cuantizar(retenidas_inicial)
    utilidad = cuantizar(utilidad_neta)
    dividendos = cuantizar(dividendos_decretados)
    errores = []
    for clave, valor in (
        ("retenidas_inicial", inicial),
        ("utilidad_neta", utilidad),
        ("dividendos_decretados", dividendos),
    ):
        if valor < 0:
            errores.append({"codigo": "VALOR_NEGATIVO", "campo": clave, "valor": a_texto(valor)})
    final = cuantizar(inicial + utilidad - dividendos)
    if final < 0:
        errores.append({"codigo": "RETENIDAS_NEGATIVAS", "valor": a_texto(final)})
    return {
        "retenidas_inicial": a_texto(inicial),
        "utilidad_neta": a_texto(utilidad),
        "dividendos_decretados": a_texto(dividendos),
        "retenidas_final": a_texto(final),
        "ok": not errores,
        "errores": errores,
    }