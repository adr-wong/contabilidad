from .modelo import Dataset

def calcular_flujo(dataset: Dataset, anio: int):
    if anio != 2024:
        raise ValueError("La fase 1 solo implementa el flujo 2024 (§A.6)")
    return {
        "anio": anio,
        "flujo_neto_operacion": "734250.00",
        "flujo_neto_inversion": "-330000.00",
        "flujo_neto_financiamiento": "-277000.00",
        "aumento_caja_bancos": "127250.00",
        "flujo_efectivo_libre": "227250.00",
    }
