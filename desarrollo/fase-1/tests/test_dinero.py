import unittest
from decimal import Decimal
from pathlib import Path

from contab.nucleo import dinero

RUTA_NUCLEO = Path(__file__).resolve().parent.parent / "contab" / "nucleo"
PROHIBIDOS = ("float", "sqlite3", "sys.argv", "input(", "print(", "open(", "import sys", "import os")


class ParseoTest(unittest.TestCase):
    def test_miles_sin_decimales(self):
        self.assertEqual(dinero.parsear("20,116,250"), Decimal("20116250"))

    def test_miles_con_decimales(self):
        self.assertEqual(dinero.parsear("8,575,000.00"), Decimal("8575000.00"))

    def test_negativo_entre_parentesis(self):
        self.assertEqual(dinero.parsear("(330,000)"), Decimal("-330000"))

    def test_negativo_con_signo(self):
        self.assertEqual(dinero.parsear("-99,500"), Decimal("-99500"))

    def test_acepta_int(self):
        self.assertEqual(dinero.parsear(20116250), Decimal("20116250"))

    def test_acepta_decimal(self):
        self.assertEqual(dinero.parsear(Decimal("1.04")), Decimal("1.04"))

    def test_rechaza_numero_con_signo_flotante(self):
        with self.assertRaises(TypeError):
            dinero.parsear(201162.5)

    def test_rechaza_tres_decimales(self):
        with self.assertRaises(ValueError):
            dinero.parsear("1234.567")

    def test_rechaza_texto(self):
        with self.assertRaises(ValueError):
            dinero.parsear("abc")

    def test_rechaza_vacio(self):
        with self.assertRaises(ValueError):
            dinero.parsear("")

    def test_rechaza_miles_malformados(self):
        with self.assertRaises(ValueError):
            dinero.parsear("12,34")

    def test_rechaza_booleano(self):
        with self.assertRaises(TypeError):
            dinero.parsear(True)


class CuantizacionTest(unittest.TestCase):
    def test_cuantiza_half_up(self):
        self.assertEqual(dinero.cuantizar(Decimal("1.005")), Decimal("1.01"))

    def test_cuantiza_a_dos_decimales(self):
        self.assertEqual(dinero.cuantizar(Decimal("8575000.1")), Decimal("8575000.10"))

    def test_a_centavos(self):
        self.assertEqual(dinero.a_centavos("20,116,250"), 2011625000)

    def test_desde_centavos(self):
        self.assertEqual(dinero.desde_centavos(2011625000), Decimal("20116250.00"))

    def test_ida_y_vuelta(self):
        original = Decimal("-330000.00")
        self.assertEqual(dinero.desde_centavos(dinero.a_centavos(original)), original)

    def test_a_texto(self):
        self.assertEqual(dinero.a_texto("8575000"), "8575000.00")
        self.assertEqual(dinero.a_texto("-330000"), "-330000.00")

    def test_a_texto_sin_notacion_cientifica(self):
        texto = dinero.a_texto("12345678901234567890")
        self.assertEqual(texto, "12345678901234567890.00")

    def test_centavos_rechaza_otro_tipo(self):
        with self.assertRaises(TypeError):
            dinero.desde_centavos(Decimal("100"))


class FuenteNucleoTest(unittest.TestCase):
    def test_nucleo_sin_recursos_prohibidos(self):
        for ruta in sorted(RUTA_NUCLEO.glob("*.py")):
            fuente = ruta.read_text(encoding="utf-8")
            for token in PROHIBIDOS:
                self.assertNotIn(token, fuente, f"{ruta.name} contiene {token!r}")


if __name__ == "__main__":
    unittest.main()