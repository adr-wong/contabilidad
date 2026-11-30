import argparse
import json
import sys
from pathlib import Path

from ..nucleo import api
from . import datos, sqlite_repo

RAIZ = Path(__file__).resolve().parent.parent.parent
DIR_DATOS_DEFECTO = str(RAIZ / "datos")
RUTA_GOLDEN_DEFECTO = str(RAIZ / "tests" / "golden" / "a6-esperado.json")
CLAVES_A6 = ("anio_2024", "anio_2025", "otras_verificaciones")


def _emitir(objeto):
    print(json.dumps(objeto, ensure_ascii=False, indent=2, sort_keys=True))


def _error(mensaje):
    print(json.dumps({"ok": False, "error": mensaje}, ensure_ascii=False, sort_keys=True), file=sys.stderr)


def _leer_json(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        raise FileNotFoundError(f"Archivo no encontrado: {ruta}")
    return json.loads(archivo.read_text(encoding="utf-8"))


def _aplanar(objeto, prefijo=""):
    hojas = {}
    if isinstance(objeto, dict):
        for clave, valor in objeto.items():
            if clave == "meta":
                continue
            ruta = f"{prefijo}.{clave}" if prefijo else clave
            hojas.update(_aplanar(valor, ruta))
    else:
        hojas[prefijo] = objeto
    return hojas


def extraer_filas_a6(salida):
    if not isinstance(salida, dict):
        raise ValueError("la salida §A.6 debe ser un objeto JSON")
    base = salida.get("a6", salida)
    if not isinstance(base, dict):
        raise ValueError("el bloque 'a6' de la salida debe ser un objeto JSON")
    claves = [c for c in CLAVES_A6 if c in base]
    if not claves:
        raise ValueError(
            "la salida no contiene las filas §A.6 "
            "(se esperan las claves anio_2024 / anio_2025 / otras_verificaciones)"
        )
    return {clave: base[clave] for clave in claves}


def comparar_con_golden(obtenido, esperado):
    filas_obtenidas = _aplanar(obtenido)
    filas_esperadas = _aplanar(esperado)
    faltantes = sorted(k for k in filas_esperadas if k not in filas_obtenidas)
    diferentes = [
        {"clave": k, "esperado": filas_esperadas[k], "obtenido": filas_obtenidas[k]}
        for k in sorted(filas_esperadas)
        if k in filas_obtenidas and str(filas_esperadas[k]) != str(filas_obtenidas[k])
    ]
    sobrantes = sorted(k for k in filas_obtenidas if k not in filas_esperadas)
    return {
        "ok": not faltantes and not diferentes,
        "filas_esperadas": len(filas_esperadas),
        "coinciden": len(filas_esperadas) - len(faltantes) - len(diferentes),
        "faltantes": faltantes,
        "diferentes": diferentes,
        "sobrantes": sobrantes,
    }


def cmd_cargar(args):
    dataset = datos.cargar_dataset(args.datos)
    salida = {"ok": True, "datos": args.datos, "resumen": datos.resumen(dataset), "errores": []}
    if args.db:
        conexion = sqlite_repo.conectar(args.db)
        try:
            sqlite_repo.crear_esquema(conexion)
            dataset_id = sqlite_repo.guardar_dataset(conexion, dataset)
            salida["db"] = args.db
            salida["dataset_id"] = dataset_id
        finally:
            conexion.close()
    _emitir(salida)
    return 0


def cmd_validar(args):
    dataset = datos.cargar_dataset(args.datos)
    informe = api.validar_dataset(dataset)
    _emitir(informe)
    return 0 if informe["ok"] else 1


def cmd_calcular(args):
    dataset = datos.cargar_dataset(args.datos)
    try:
        salida = api.calcular_todo(dataset)
    except NotImplementedError as exc:
        _error(str(exc))
        return 1
    _emitir(salida)
    return 0


def cmd_prueba_a6(args):
    try:
        esperado = _leer_json(args.golden)
    except (OSError, json.JSONDecodeError) as exc:
        _error(f"golden no legible: {exc}")
        return 1
    if args.resultados:
        try:
            salida = _leer_json(args.resultados)
        except (OSError, json.JSONDecodeError) as exc:
            _error(f"resultados no legibles: {exc}")
            return 1
    else:
        try:
            dataset = datos.cargar_dataset(args.datos)
            salida = api.calcular_todo(dataset)
        except (datos.ErrorDatos, NotImplementedError) as exc:
            _error(str(exc))
            return 1
    try:
        filas = extraer_filas_a6(salida)
    except ValueError as exc:
        _error(str(exc))
        return 1
    informe = comparar_con_golden(filas, esperado)
    _emitir(informe)
    return 0 if informe["ok"] else 1


def construir_parser():
    parser = argparse.ArgumentParser(
        prog="contab.cli",
        description="CLI del sistema contable Caso Industrias Plásticas Altamira (fase 1)",
    )
    subcomandos = parser.add_subparsers(dest="comando", required=True)

    cargar = subcomandos.add_parser("cargar", help="Carga y valida los JSON de datos/")
    cargar.add_argument("--datos", default=DIR_DATOS_DEFECTO, help="Directorio con los JSON de entrada")
    cargar.add_argument("--db", default=None, help="Ruta de la base SQLite (opcional)")
    cargar.set_defaults(func=cmd_cargar)

    validar = subcomandos.add_parser("validar", help="Valida cuadre T-04 y cobertura F-14")
    validar.add_argument("--datos", default=DIR_DATOS_DEFECTO, help="Directorio con los JSON de entrada")
    validar.set_defaults(func=cmd_validar)

    calcular = subcomandos.add_parser("calcular", help="Genera estados por cálculo (F-05/F-06)")
    calcular.add_argument("--datos", default=DIR_DATOS_DEFECTO, help="Directorio con los JSON de entrada")
    calcular.set_defaults(func=cmd_calcular)

    prueba = subcomandos.add_parser("prueba-a6", help="Compara la salida contra el golden §A.6 (exit 0/1)")
    prueba.add_argument("--datos", default=DIR_DATOS_DEFECTO, help="Directorio con los JSON de entrada")
    prueba.add_argument("--golden", default=RUTA_GOLDEN_DEFECTO, help="Ruta del fixture a6-esperado.json")
    prueba.add_argument("--resultados", default=None, help="JSON ya calculado a comparar (opcional)")
    prueba.set_defaults(func=cmd_prueba_a6)
    return parser


def main(argv=None):
    parser = construir_parser()
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except datos.ErrorDatos as exc:
        _error(str(exc))
        return 1
    except FileNotFoundError as exc:
        _error(str(exc))
        return 1


if __name__ == "__main__":
    sys.exit(main())