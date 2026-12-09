"""Tests for fusing the bridge's serial head samples."""

from __future__ import annotations

import unittest

import numpy as np

from audition.head import SerialHead, parse_axis_map
from pointer_link.receiver import H1Row


def row(seq: int, boot: int = 1, ax: float = 0.0, ay: float = 0.0,
        az: float = 1.0, gx: float = 0.0, gy: float = 0.0, gz: float = 0.0,
        flags: int = 0x03) -> H1Row:
    """Build one H1 row with the given sensor values.

    Args:
        seq: Sequence number.
        boot: Bridge boot id.
        ax, ay, az: Acceleration in g.
        gx, gy, gz: Angular rate in deg/s.
        flags: Bridge flag byte.

    Returns:
        A synthetic :class:`H1Row`.
    """
    return H1Row(
        seq=seq, t_us=seq * 10000, boot=boot,
        ax_g=ax, ay_g=ay, az_g=az,
        gx_dps=gx, gy_dps=gy, gz_dps=gz,
        temp_c=30.0, flags=flags,
    )


class SerialHeadTests(unittest.TestCase):
    """The same Mahony convention as the I2C path, fed from H1 rows."""

    def test_yaw_integrates_from_gyro(self) -> None:
        head = SerialHead()
        for i in range(100):
            sample = head.feed(row(i, gz=90.0), timestamp=i * 0.01)
        self.assertTrue(sample.valid)
        self.assertAlmostEqual(sample.euler_deg[2], 90.0, delta=3.0)

    def test_latest_is_the_last_sample(self) -> None:
        head = SerialHead()
        head.feed(row(1, gz=10.0), timestamp=0.0)
        last = head.feed(row(2, gz=10.0), timestamp=0.01)
        self.assertIs(head.latest(), last)
        self.assertEqual(head.samples, 2)

    def test_boot_change_resets_yaw(self) -> None:
        head = SerialHead()
        for i in range(50):
            head.feed(row(i, boot=1, gz=90.0), timestamp=i * 0.01)
        before = head.latest()
        self.assertGreater(abs(before.euler_deg[2]), 30.0)

        after = head.feed(row(51, boot=2, gz=0.0), timestamp=0.5)
        self.assertAlmostEqual(after.euler_deg[2], 0.0, delta=1.0)

    def test_axis_map_applies_to_gyro(self) -> None:
        head = SerialHead(axis_map=parse_axis_map("-y,x,z"))
        sample = head.feed(row(1, gx=1.0), timestamp=0.0)
        np.testing.assert_allclose(sample.gyro_dps, [0.0, 1.0, 0.0], atol=1e-9)

    def test_uncalibrated_rows_are_counted_but_used(self) -> None:
        head = SerialHead()
        sample = head.feed(row(1, flags=0x02), timestamp=0.0)
        self.assertTrue(sample.valid)
        self.assertEqual(head.uncalibrated, 1)

    def test_reflection_map_rejected(self) -> None:
        reflection = np.array([[0.0, 1.0, 0.0],
                               [1.0, 0.0, 0.0],
                               [0.0, 0.0, 1.0]])
        with self.assertRaises(ValueError):
            SerialHead(axis_map=reflection)


if __name__ == "__main__":
    unittest.main()
