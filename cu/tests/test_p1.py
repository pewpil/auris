"""Tests for the pointer's ``P1`` schema and the legacy dispatcher."""

from __future__ import annotations

import unittest

from pointer_link.receiver import P1Row, PointerRow, parse_any, parse_p1

VALID = (
    "P1,7,1234567890123,42,1,"
    "0.7071,-0.7071,0.0012,-0.0003,"
    "-12.34,45.67,123.45,"
    "-1.25,0.50,-0.75,"
    "0.02,-0.01,1.00,"
    "36.50,1830,0,25,0x0F,1"
)


class P1ParsingTests(unittest.TestCase):
    """The deployed schema must decode exactly, including its sentinels."""

    def test_valid_row(self) -> None:
        row = parse_p1(VALID)
        self.assertIsInstance(row, P1Row)
        self.assertEqual(row.seq, 7)
        self.assertEqual(row.t_us, 1234567890123)
        self.assertEqual(row.boot, 42)
        self.assertEqual(row.btn, 1)
        self.assertAlmostEqual(row.qw, 0.7071)
        self.assertAlmostEqual(row.qy, 0.0012)
        self.assertAlmostEqual(row.roll_deg, -12.34)
        self.assertAlmostEqual(row.yaw_deg, 123.45)
        self.assertAlmostEqual(row.gy_dps, 0.50)
        self.assertAlmostEqual(row.az_g, 1.00)
        self.assertAlmostEqual(row.temp_c, 36.50)
        self.assertEqual(row.range_mm, 1830)
        self.assertEqual(row.range_status, 0)
        self.assertEqual(row.range_age_ms, 25)
        self.assertEqual(row.flags, 0x0F)
        self.assertEqual(row.reset, 1)

    def test_no_range_sentinels(self) -> None:
        line = VALID.replace("1830,0,25", "-1,255,-1")
        row = parse_p1(line)
        self.assertIsNone(row.range_mm)
        self.assertIsNone(row.range_status)
        self.assertIsNone(row.range_age_ms)
        self.assertIsNone(row.range_m)
        self.assertIsNone(row.usable_range_m)

    def test_near_field_wrap_is_not_a_distance(self) -> None:
        line = VALID.replace("1830,0,25", "30,7,20")
        row = parse_p1(line)
        self.assertEqual(row.range_mm, 30)
        self.assertEqual(row.range_m, 0.030)
        self.assertIsNone(
            row.usable_range_m,
            "status 7 is near-field wrap, not a usable distance",
        )

    def test_stale_range_age_is_rejected(self) -> None:
        fresh = parse_p1(VALID.replace("1830,0,25", "1830,0,100"))
        self.assertEqual(fresh.usable_range_m, 1.83)

        stale = parse_p1(VALID.replace("1830,0,25", "1830,0,500"))
        self.assertIsNone(
            stale.usable_range_m,
            "a range older than MAX_RANGE_AGE_MS must not drive the sound",
        )

    def test_stale_tof_is_not_usable(self) -> None:
        line = VALID.replace("0x0F", "0x0B")
        row = parse_p1(line)
        self.assertFalse(row.tof_fresh)
        self.assertIsNone(row.usable_range_m)

    def test_flag_bits(self) -> None:
        row = parse_p1(VALID)
        self.assertTrue(row.calibrated)
        self.assertTrue(row.imu_fresh)
        self.assertTrue(row.tof_fresh)
        self.assertTrue(row.link_up)

        none = parse_p1(VALID.replace("0x0F", "0x00"))
        self.assertFalse(none.calibrated)
        self.assertFalse(none.imu_fresh)
        self.assertFalse(none.tof_fresh)
        self.assertFalse(none.link_up)

    def test_quaternion_property(self) -> None:
        row = parse_p1(VALID)
        self.assertEqual(row.quaternion, (0.7071, -0.7071, 0.0012, -0.0003))

    def test_wrong_field_count(self) -> None:
        with self.assertRaises(ValueError):
            parse_p1(VALID.replace(",1", "", 1))

    def test_not_p1(self) -> None:
        with self.assertRaises(ValueError):
            parse_p1(VALID.replace("P1,", "P2,", 1))

    def test_non_numeric(self) -> None:
        broken = VALID.replace("0.7071", "nope", 1)
        with self.assertRaises(ValueError):
            parse_p1(broken)

    def test_parse_any_dispatches_p1(self) -> None:
        row = parse_any("  " + VALID)
        self.assertIsInstance(row, P1Row)

    def test_parse_any_dispatches_legacy(self) -> None:
        legacy = (
            "1234 1 0.00 0.00 1.00 0.0 0.0 0.0 30.0 ok "
            "1500 0 1.0 2.0 ok"
        )
        row = parse_any(legacy)
        self.assertIsInstance(row, PointerRow)
        self.assertEqual(row.t_ms, 1234)
        self.assertTrue(row.imu_ok)
        self.assertEqual(row.range_mm, 1500)

    def test_parse_any_rejects_bad_line(self) -> None:
        with self.assertRaises(ValueError):
            parse_any("this is not a row")

    def test_p1_normalises_for_diagnostic_cli(self) -> None:
        from pointer_link.cli import _as_pointer_row

        row = _as_pointer_row(parse_p1(VALID))
        self.assertEqual(row.t_ms, 1234567890)
        self.assertTrue(row.imu_ok)
        self.assertTrue(row.tof_ok)
        self.assertEqual(row.range_mm, 1830)
        self.assertEqual(row.status, 0)
        self.assertAlmostEqual(row.az_g, 1.00)


if __name__ == "__main__":
    unittest.main()
