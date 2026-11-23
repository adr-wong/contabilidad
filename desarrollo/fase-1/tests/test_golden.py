import json
import unittest
from pathlib import Path

from contab.nucleo import dinero

RUTA_GOLDEN = Path(__file__).resolve().parent / "golden" / "a6-esperado.json"

CLAVES_2024 = {
    "aumento_caja_bancos",
    "costo_ventas",
    "flujo_efectivo_libre",
    "flujo_neto_financiamiento",
    "flujo_neto_inversion",
    "flujo_neto_operacion",
    "isr",
    "total_activos",
    "upa",
    "utilidad_antes_impuestos",
    "utilidad_bruta",
    "utilidad_neta",
    "uaii",
    "utilidades_retenidas",
    "ventas_netas",
}

CLAVES_2025 = {
    "costo_ventas",
    "isr",
    "total_activos",
    "total_capital_contable",
    "total_pasivos",
    "uaii",
    "upa",
    "utilidad_antes_impuestos",
    "utilidad_neta",
    "utilidades_retenidas_tras_cierre",
    "ventas_netas",
}

CLAVES_OTRAS = {
    "activos_2024",
    "activos_2025",
    "balanza_2025_debe_haber",
    "cierre_retenidas_2025",
    "ventas_brutas_2025",
}


class EstructuraGoldenTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.datos = json.loads(RUTA_GOLDEN.read_text(encoding="utf-8"))

    def test_fuente_es_requisitos(self):
        self.assertIn("requisitos", self.datos["meta"]["fuente"])

    def test_claves_2024(self):
        self.assertEqual(set(self.datos["anio_2024"]), CLAVES_2024)

    def test_claves_2025(self):
        self.assertEqual(set(self.datos["anio_2025"]), CLAVES_2025)

    def test_claves_otras_verificaciones(self):
        self.assertEqual(set(self.datos["otras_verificaciones"]), CLAVES_OTRAS)

    def test_valores_son_texto_nunca_numero_flotante(self):
        for bloque in ("anio_2024", "anio_2025", "otras_verificaciones"):
            for clave, valor in self.datos[bloque].items():
                with self.subTest(bloque=bloque, clave=clave):
                    self.assertIsInstance(valor, str)
                    self.assertNotIsInstance(valor, float)

    def test_importes_parseables_y_redondeables(self):
        for bloque in ("anio_2024", "anio_2025", "otras_verificaciones"):
            for clave, valor in self.datos[bloque].items():
                with self.subTest(bloque=bloque, clave=clave):
                    self.assertEqual(dinero.a_texto(dinero.parsear(valor)), valor)

    def test_valores_destacados_2024(self):
        self.assertEqual(self.datos["anio_2024"]["utilidad_neta"], "458250.00")
        self.assertEqual(self.datos["anio_2024"]["isr"], "152750.00")
        self.assertEqual(self.datos["anio_2024"]["upa"], "2.29")

    def test_valores_destacados_2025(self):
        self.assertEqual(self.datos["anio_2025"]["utilidad_neta"], "208500.00")
        self.assertEqual(self.datos["anio_2025"]["utilidades_retenidas_tras_cierre"], "2101750.00")
        self.assertEqual(self.datos["anio_2025"]["total_capital_contable"], "3501750.00")

    def test_valores_destacados_gate(self):
        otras = self.datos["otras_verificaciones"]
        self.assertEqual(otras["balanza_2025_debe_haber"], "20116250.00")
        self.assertEqual(otras["ventas_brutas_2025"], "9540000.00")
        self.assertEqual(otras["cierre_retenidas_2025"], "2101750.00")

    def test_flujos_2024_negativos(self):
        self.assertTrue(self.datos["anio_2024"]["flujo_neto_inversion"].startswith("-"))
        self.assertTrue(self.datos["anio_2024"]["flujo_neto_financiamiento"].startswith("-"))

    def test_conciliacion_retenidas_2024_publicada(self):
        nota = self.datos["meta"]["notas"]["anio_2024.utilidades_retenidas"]
        self.assertIn("1,701,000", nota)
        self.assertIn("458,250", nota)
        self.assertIn("183,000", nota)


if __name__ == "__main__":
    unittest.main()