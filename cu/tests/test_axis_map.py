"""Tests for the head IMU's axis map and register conversion."""

from __future__ import annotations

import unittest

import numpy as np

from audition.head import Mpu6050, parse_axis_map


class AxisMapTests(unittest.TestCase):
    """A mounting must be a proper rotation, never a reflection."""

    def test_identity(self) -> None:
        np.testing.assert_allclose(parse_axis_map("x,y,z"), np.eye(3))

    def test_signed_permutation(self) -> None:
        matrix = parse_axis_map("-y,x,z")
        np.testing.assert_allclose(
            matrix, [[0.0, -1.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0]]
        )
        self.assertAlmostEqual(float(np.linalg.det(matrix)), 1.0)

    def test_reflection_rejected(self) -> None:
        with self.assertRaises(ValueError):
            parse_axis_map("y,x,z")

    def test_repeated_axis_rejected(self) -> None:
        with self.assertRaises(ValueError):
            parse_axis_map("x,x,z")

    def test_short_map_rejected(self) -> None:
        with self.assertRaises(ValueError):
            parse_axis_map("x,y")

    def test_unknown_axis_rejected(self) -> None:
        with self.assertRaises(ValueError):
            parse_axis_map("x,y,w")


class _FakeBus:
    """A minimal stand-in for ``smbus2.SMBus`` with a fixed 14-byte burst."""

    def __init__(self, identity: int = 0x68) -> None:
        self.identity = identity
        self.writes: list[tuple[int, int]] = []
        self.closed = False

    def read_byte_data(self, address: int, register: int) -> int:
        return self.identity

    def write_byte_data(self, address: int, register: int, value: int) -> None:
        self.writes.append((register, value))

    def read_i2c_block_data(self, address: int, register: int, length: int) -> list[int]:
        # ax=0, ay=0, az=16384 (1 g), temp=0, gx=131 (1 dps), gy=0, gz=0.
        return [0x00, 0x00, 0x00, 0x00, 0x40, 0x00, 0x00, 0x00,
                0x00, 0x83, 0x00, 0x00, 0x00, 0x00]

    def close(self) -> None:
        self.closed = True


class Mpu6050ConversionTests(unittest.TestCase):
    """The register conversion and mounting map must agree with the datasheet."""

    def test_identity_conversion(self) -> None:
        bus = _FakeBus()
        mpu = Mpu6050(bus=bus)
        mpu.open()
        accel, gyro, temperature = mpu.read_raw()
        np.testing.assert_allclose(accel, [0.0, 0.0, 1.0], atol=1e-9)
        np.testing.assert_allclose(gyro, [1.0, 0.0, 0.0], atol=1e-9)
        self.assertAlmostEqual(temperature, 36.53, places=6)

    def test_mounting_map(self) -> None:
        bus = _FakeBus()
        mpu = Mpu6050(bus=bus, axis_map=parse_axis_map("-y,x,z"))
        mpu.open()
        accel, gyro, _ = mpu.read()
        np.testing.assert_allclose(accel, [0.0, 0.0, 1.0], atol=1e-9)
        np.testing.assert_allclose(gyro, [0.0, 1.0, 0.0], atol=1e-9)

    def test_configure_writes_five_registers(self) -> None:
        bus = _FakeBus()
        mpu = Mpu6050(bus=bus)
        mpu.open()
        mpu.configure()
        self.assertEqual(len(bus.writes), 5)
        registers = [register for register, _ in bus.writes]
        self.assertEqual(registers, [0x6B, 0x19, 0x1A, 0x1B, 0x1C])

    def test_wrong_identity(self) -> None:
        with self.assertRaises(RuntimeError):
            Mpu6050(bus=_FakeBus(identity=0x69)).open()


if __name__ == "__main__":
    unittest.main()
