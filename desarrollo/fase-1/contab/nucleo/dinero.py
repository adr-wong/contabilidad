import re
from decimal import Decimal, ROUND_HALF_UP

_DOS_DECIMALES = Decimal("0.01")
_PATRON = re.compile(r"^(?:(\d{1,3}(?:,\d{3})+)|(\d+))(?:\.(\d{1,2}))?$")


def _admitido(valor):
    if isinstance(valor, bool) or not isinstance(valor, (str, int, Decimal)):
        tipo = type(valor).__name__
        raise TypeError(f"Importe no admitido de tipo {tipo}: use str, int o Decimal")
    return valor


def parsear(texto):
    valor = _admitido(texto)
    if isinstance(valor, Decimal):
        return valor
    if isinstance(valor, int):
        return Decimal(valor)
    cadena = valor.strip().replace(" ", "")
    negativo = False
    if cadena.startswith("(") and cadena.endswith(")"):
        negativo = True
        cadena = cadena[1:-1]
    if cadena.startswith("-"):
        negativo = True
        cadena = cadena[1:]
    elif cadena.startswith("+"):
        cadena = cadena[1:]
    coincidencia = _PATRON.match(cadena)
    if not coincidencia:
        raise ValueError(f"Importe no reconocido: {texto!r}")
    entero = (coincidencia.group(1) or coincidencia.group(2)).replace(",", "")
    decimal = coincidencia.group(3) or ""
    resultado = Decimal(f"{entero}.{decimal}" if decimal else entero)
    return -resultado if negativo else resultado


def cuantizar(valor):
    return parsear(valor).quantize(_DOS_DECIMALES, rounding=ROUND_HALF_UP)


def a_centavos(valor):
    return int(cuantizar(valor) * 100)


def desde_centavos(centavos):
    if isinstance(centavos, bool) or not isinstance(centavos, int):
        tipo = type(centavos).__name__
        raise TypeError(f"Los centavos deben ser int, se recibió {tipo}")
    return (Decimal(centavos) / 100).quantize(_DOS_DECIMALES)


def a_texto(valor):
    return f"{cuantizar(valor):.2f}"