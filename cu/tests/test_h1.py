"""Tests for the bridge's head-IMU ``H1`` schema."""

from __future__ import annotations

import unittest

from pointer_link.receiver import H1Row, parse_any, parse_h1

VALID = "H1,7,123456789,42,0.01,-0.02,1.00,1.5,-2.5,90.0,30.25,0x03"


class H1ParsingTests(unittest.TestCase):
    """The bridge's head lines must decode exactly and stay distinct from P1."""

    def test_valid_row(self) -> None:
        row = parse_h1(VALID)
        self.assertIsInstance(row, H1Row)
        self.assertEqual(row.seq, 7)
        self.assertEqual(row.t_us, 123456789)
        self.assertEqual(row.boot, 42)
        self.assertAlmostEqual(row.ax_g, 0.01)
        self.assertAlmostEqual(row.ay_g, -0.02)
        self.assertAlmostEqual(row.az_g, 1.00)
        self.assertAlmostEqual(row.gx_dps, 1.5)
        self.assertAlmostEqual(row.gy_dps, -2.5)
        self.assertAlmostEqual(row.gz_dps, 90.0)
        self.assertAlmostEqual(row.temp_c, 30.25)
        self.assertEqual(row.flags, 0x03)

    def test_flag_bits(self) -> None:
        row = parse_h1(VALID)
        self.assertTrue(row.calibrated)
        self.assertTrue(row.fresh)

        uncalibrated = parse_h1(VALID.replace("0x03", "0x02"))
        self.assertFalse(uncalibrated.calibrated)
        self.assertTrue(uncalibrated.fresh)

    def test_tuples(self) -> None:
        row = parse_h1(VALID)
        self.assertEqual(row.accel_g, (0.01, -0.02, 1.00))
        self.assertEqual(row.gyro_dps, (1.5, -2.5, 90.0))

    def test_wrong_field_count(self) -> None:
        with self.assertRaises(ValueError):
            parse_h1(VALID.rsplit(",", 1)[0])

    def test_not_h1(self) -> None:
        with self.assertRaises(ValueError):
            parse_h1(VALID.replace("H1,", "H2,", 1))

    def test_non_numeric(self) -> None:
        with self.assertRaises(ValueError):
            parse_h1(VALID.replace("0.01", "nonsense", 1))

    def test_parse_any_dispatches_h1(self) -> None:
        row = parse_any("  " + VALID)
        self.assertIsInstance(row, H1Row)


if __name__ == "__main__":
    unittest.main()
