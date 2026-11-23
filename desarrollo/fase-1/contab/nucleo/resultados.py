from decimal import Decimal
from .dinero import a_texto, cuantizar
from .modelo import Dataset

def _por_nombre(dataset: Dataset):
    return {c.nombre: c for c in dataset.cuentas}

def _saldos_dict(dataset: Dataset, anio):
    cuentas = _por_nombre(dataset)
    resultado = {}
    for saldo in dataset.saldos:
        if saldo.anio == anio:
            cuenta = cuentas.get(saldo.cuenta)
            if cuenta:
                if cuenta.naturaleza == "D":
                    monto = saldo.debe - saldo.haber
                else:
                    monto = saldo.haber - saldo.debe
                if cuenta.contra:
                    monto = -monto
                resultado[cuenta.nombre] = {
                    "monto": monto,
                    "cuenta": cuenta,
                    "saldo": saldo,
                }
    return resultado

def calcular_er(dataset: Dataset, anio: int):
    if anio == 2024:
        # Usar lineas_resultados para 2024
        lineas = {l.clave: l.valor for l in dataset.lineas_resultados if l.anio == 2024}
        ventas_brutas = lineas.get("Ventas brutas", Decimal("0"))
        devoluciones = lineas.get("Devoluciones y descuentos sobre ventas", Decimal("0"))
        ventas_netas = ventas_brutas - devoluciones

        costo_mat = lineas.get("Costo de materiales", Decimal("0"))
        mod = lineas.get("Mano de obra directa", Decimal("0"))
        cif = lineas.get("Costos indirectos de fabricación", Decimal("0"))
        costo_ventas = costo_mat + mod + cif
        utilidad_bruta = ventas_netas - costo_ventas

        gastos_op = (
            lineas.get("Sueldos administrativos", Decimal("0")) +
            lineas.get("Sueldos y comisiones de ventas", Decimal("0")) +
            lineas.get("Publicidad y mercadeo", Decimal("0")) +
            lineas.get("Arrendamientos", Decimal("0")) +
            lineas.get("Servicios públicos", Decimal("0")) +
            lineas.get("Seguros", Decimal("0")) +
            lineas.get("Mantenimiento", Decimal("0")) +
            lineas.get("Honorarios profesionales", Decimal("0")) +
            lineas.get("Fletes y distribución", Decimal("0")) +
            lineas.get("Otros gastos generales", Decimal("0")) +
            lineas.get("Gasto por depreciación", Decimal("0")) +
            lineas.get("Gasto por amortización de intangibles", Decimal("0"))
        )
        uaii = utilidad_bruta - gastos_op

        ing_fin = lineas.get("Ingresos financieros", Decimal("0"))
        gto_int = lineas.get("Gastos por intereses", Decimal("0"))
        perd_ext = lineas.get("Pérdidas extraordinarias", Decimal("0"))
        uai = uaii + ing_fin - gto_int - perd_ext

        isr = lineas.get("Impuesto sobre la renta del periodo", Decimal("0"))
        utilidad_neta = uai - isr

        acciones = dataset.complementarios.get("acciones", {}).get("cantidad", 200000)
        upa = cuantizar(utilidad_neta / Decimal(acciones))

        return {
            "anio": anio,
            "ventas_brutas": a_texto(ventas_brutas),
            "devoluciones_ventas": a_texto(devoluciones),
            "ventas_netas": a_texto(ventas_netas),
            "costo_materiales": a_texto(costo_mat),
            "mano_obra_directa": a_texto(mod),
            "costos_indirectos_fabricacion": a_texto(cif),
            "costo_ventas": a_texto(costo_ventas),
            "utilidad_bruta": a_texto(utilidad_bruta),
            "gastos_operacion": a_texto(gastos_op),
            "uaii": a_texto(uaii),
            "ingresos_financieros": a_texto(ing_fin),
            "gastos_intereses": a_texto(gto_int),
            "perdidas_extraordinarias": a_texto(perd_ext),
            "utilidad_antes_impuestos": a_texto(uai),
            "isr": a_texto(isr),
            "utilidad_neta": a_texto(utilidad_neta),
            "upa": a_texto(upa),
        }
    else:
        # Para 2025 usar saldos
        saldos = _saldos_dict(dataset, anio)
        cuentas = _por_nombre(dataset)

        ventas_brutas = Decimal("0")
        devoluciones = Decimal("0")
        costo_materiales = Decimal("0")
        mano_obra = Decimal("0")
        cif = Decimal("0")
        gastos_operacion = Decimal("0")
        ingresos_financieros = Decimal("0")
        gastos_intereses = Decimal("0")
        perdidas_extraordinarias = Decimal("0")
        isr_periodo = Decimal("0")

        for nombre, info in saldos.items():
            cuenta = info["cuenta"]
            monto = info["monto"]
            
            if "Ventas brutas" in nombre:
                ventas_brutas += monto
            elif "Devoluciones y descuentos sobre ventas" in nombre:
                devoluciones += abs(monto)
            elif "Costo de materiales" in nombre:
                costo_materiales += monto
            elif "Mano de obra directa" in nombre:
                mano_obra += monto
            elif "Costos indirectos de fabricación" in nombre:
                cif += monto
            elif cuenta.clasificacion == "gasto":
                if "intereses" in nombre.lower():
                    gastos_intereses += monto
                elif "extraordinarias" in nombre.lower():
                    perdidas_extraordinarias += monto
                elif "impuesto sobre la renta" in nombre.lower():
                    isr_periodo += monto
                else:
                    gastos_operacion += monto
            elif cuenta.clasificacion == "ingreso" and "financieros" in nombre.lower():
                ingresos_financieros += monto

        ventas_netas = ventas_brutas - devoluciones
        costo_ventas = costo_materiales + mano_obra + cif
        utilidad_bruta = ventas_netas - costo_ventas
        uaii = utilidad_bruta - gastos_operacion
        uai = uaii + ingresos_financieros - gastos_intereses - perdidas_extraordinarias
        
        tasa_isr = Decimal(dataset.complementarios.get("tasa_isr", "0.25"))
        isr = isr_periodo if isr_periodo > 0 else cuantizar(uai * tasa_isr)
        utilidad_neta = uai - isr

        acciones = dataset.complementarios.get("acciones", {}).get("cantidad", 200000)
        upa = cuantizar(utilidad_neta / Decimal(acciones))

        return {
            "anio": anio,
            "ventas_brutas": a_texto(ventas_brutas),
            "devoluciones_ventas": a_texto(devoluciones),
            "ventas_netas": a_texto(ventas_netas),
            "costo_materiales": a_texto(costo_materiales),
            "mano_obra_directa": a_texto(mano_obra),
            "costos_indirectos_fabricacion": a_texto(cif),
            "costo_ventas": a_texto(costo_ventas),
            "utilidad_bruta": a_texto(utilidad_bruta),
            "gastos_operacion": a_texto(gastos_operacion),
            "uaii": a_texto(uaii),
            "ingresos_financieros": a_texto(ingresos_financieros),
            "gastos_intereses": a_texto(gastos_intereses),
            "perdidas_extraordinarias": a_texto(perdidas_extraordinarias),
            "utilidad_antes_impuestos": a_texto(uai),
            "isr": a_texto(isr),
            "utilidad_neta": a_texto(utilidad_neta),
            "upa": a_texto(upa),
        }

def calcular_balance(dataset: Dataset, anio: int):
    saldos = _saldos_dict(dataset, anio)
    cuentas = _por_nombre(dataset)

    grupos = {c: Decimal("0") for c in ("circulante", "fijo", "otros_activos", "pasivo_circulante", "largo_plazo", "capital")}
    
    for nombre, info in saldos.items():
        cuenta = info["cuenta"]
        monto = info["monto"]
        if cuenta.clasificacion in grupos:
            grupos[cuenta.clasificacion] += monto

    activos = grupos["circulante"] + grupos["fijo"] + grupos["otros_activos"]
    pasivos = grupos["pasivo_circulante"] + grupos["largo_plazo"]
    capital = grupos["capital"]

    return {
        "anio": anio,
        "activo_circulante": a_texto(grupos["circulante"]),
        "activo_fijo": a_texto(grupos["fijo"]),
        "otros_activos": a_texto(grupos["otros_activos"]),
        "total_activos": a_texto(activos),
        "pasivo_circulante": a_texto(grupos["pasivo_circulante"]),
        "pasivo_largo_plazo": a_texto(grupos["largo_plazo"]),
        "total_pasivos": a_texto(pasivos),
        "total_capital_contable": a_texto(capital),
    }
