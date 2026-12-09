"""Sources for the pointer's sample stream: a USB serial line, or UDP.

The project's link between the pointer and the compute unit is a **direct, wired,
two-node connection**. Per the concept, the pointer and the compute unit are the
only devices involved, and nothing about that link may depend on a third-party
network — no access point, no router, no DHCP. The pointer's firmware does
already print every sample to its USB serial port, and an ESP32 plugged into one
of the compute unit's USB ports *is* that direct link: two nodes, one cable, no
network stack in the path.

:class:`SerialSource` implements that path. It is the default.

:class:`UdpSource` is retained because the bring-up sketches still broadcast over
Wi-Fi, and comparing the two is useful while the firmware is being moved onto the
wired link. It is **not** a valid implementation of the project's link: a UDP
broadcast requires an access point, which is a third party, so anything relying on
it inherits that dependency. Its docstring records the reason rather than leaving
the next reader to infer it.

Both sources yield ``(line, origin)`` pairs, where ``line`` is one newline-free
text record and ``origin`` describes where it came from for logging.
"""

from __future__ import annotations

import errno
import os
import select
import socket
import sys
import termios

from .receiver import LINK_PORT
from .receiver import listener as udp_listener

__all__ = ["PacketSource", "SerialSource", "UdpSource", "open_source"]

#: Baud rate the compute unit's ESP-NOW bridge configures with ``Serial.begin``.
#: 460800 is required to carry a ~132-byte ``P1`` row at 100 Hz; 115200 is
#: oversubscribed by that stream. The pointer's own USB debug table is 115200,
#: but the compute unit reads the bridge, not the pointer.
DEFAULT_BAUD = 460800


class PacketSource:
    """Base class for a source of pointer text records.

    Subclasses provide :meth:`readline` and :meth:`describe`. The interface is
    deliberately line-shaped rather than packet-shaped: the serial path is a byte
    stream that must be split on newlines, and modelling UDP the same way keeps
    the two callers identical.
    """

    def readline(self, timeout: float) -> tuple[str, str] | None:
        """Return the next complete record, or ``None`` if none arrived in time.

        Args:
            timeout: Maximum seconds to wait for data.

        Returns:
            ``(line, origin)`` with the trailing newline removed, or ``None`` on
            timeout.

        Raises:
            OSError: If the underlying device fails.
            NotImplementedError: Always, unless overridden.
        """
        raise NotImplementedError

    def describe(self) -> str:
        """Describe the source for the startup banner.

        Returns:
            A short human-readable description.

        Raises:
            NotImplementedError: Always, unless overridden.
        """
        raise NotImplementedError

    def close(self) -> None:
        """Release the underlying device.

        Returns:
            None. The default does nothing.
        """
        return


class SerialSource(PacketSource):
    """Read records from the compute unit's ESP-NOW bridge over USB serial.

    The pointer reaches the bridge over a direct ESP-NOW radio link; the bridge
    forwards each payload verbatim onto this USB port. Only Auris hardware is in
    the path, so the connection survives with no router, no access point, and no
    addressing.

    The port is configured raw 8N1 at the bridge's baud rate. It is also the same
    port used to flash the bridge, so the compute unit can reflash it without
    unplugging it.

    Args:
        device: Serial device path, typically ``/dev/ttyUSB0`` for the CP2102
            bridge on a NodeMCU-32S.
        baud: Line rate. Must match the bridge's ``Serial.begin`` value; 460800
            is what carries ``P1`` at 100 Hz.
        encoding: Text codec for the byte stream.

    Raises:
        FileNotFoundError: If the device does not exist.
        PermissionError: If the user lacks access; membership of ``dialout`` is
            what grants it on Raspberry Pi OS.
        OSError: If the port cannot be configured.
    """

    def __init__(self, device: str, baud: int = DEFAULT_BAUD,
                 encoding: str = "utf-8") -> None:
        self.device = device
        self.baud = int(baud)
        self.encoding = encoding
        self._buffer = b""

        self._fd = os.open(device, os.O_RDONLY | os.O_NOCTTY | os.O_NONBLOCK)
        try:
            self._configure()
        except termios.error:
            os.close(self._fd)
            raise

    def _configure(self) -> None:
        """Put the port into raw 8N1 mode at the configured baud rate.

        Returns:
            None. Any bytes already queued are discarded, so a stale partial row
            from before the open is not later reported as a malformed record.

        Raises:
            termios.error: If the termios calls are rejected, which means the
                device is not a terminal-like port.
        """
        speed = getattr(termios, f"B{self.baud}", None)
        if speed is None:
            raise termios.error(
                f"unsupported baud rate {self.baud}; termios has no B{self.baud}"
            )

        attrs = termios.tcgetattr(self._fd)
        # No input or output post-processing, no echo, no canonical mode: the
        # stream is binary-ish text and must reach us byte for byte.
        attrs[0] = 0
        attrs[1] = 0
        attrs[2] = termios.CS8 | termios.CREAD | termios.CLOCAL
        attrs[3] = 0
        attrs[4] = speed
        attrs[5] = speed
        termios.tcsetattr(self._fd, termios.TCSANOW, attrs)
        # Discard bytes the bridge wrote before this process opened the port.
        # Otherwise the first reads return a truncated tail of an old H1 row,
        # which looks like malformed data and inflates the skipped counter.
        termios.tcflush(self._fd, termios.TCIFLUSH)

    def readline(self, timeout: float) -> tuple[str, str] | None:
        """Read until a newline or the timeout expires.

        Partial data is buffered across calls, so a record split by the kernel
        across two reads is reassembled rather than truncated.

        Args:
            timeout: Maximum seconds to wait for more bytes.

        Returns:
            ``(line, device)``, or ``None`` when no complete line arrived.

        Raises:
            OSError: If the device disappears, which surfaces as ENODEV on read.
        """
        deadline = timeout
        while True:
            newline = self._buffer.find(b"\n")
            if newline >= 0:
                raw, self._buffer = self._buffer[:newline], self._buffer[newline + 1:]
                return raw.decode(self.encoding, errors="replace").rstrip("\r"), self.device

            ready, _, _ = select.select([self._fd], [], [], deadline)
            if not ready:
                return None

            try:
                chunk = os.read(self._fd, 4096)
            except BlockingIOError:
                continue
            except OSError as exc:
                if exc.errno in (errno.ENODEV, errno.EIO):
                    raise OSError(
                        f"{self.device} disconnected (errno {exc.errno})"
                    ) from exc
                raise
            if not chunk:
                return None
            self._buffer += chunk
            deadline = 0.0

    def describe(self) -> str:
        """Describe the link for the startup banner.

        Returns:
            A string naming the device and baud rate.
        """
        return f"serial {self.device} at {self.baud} baud"

    def close(self) -> None:
        """Close the serial descriptor.

        Returns:
            None. Safe to call more than once.
        """
        if self._fd >= 0:
            try:
                os.close(self._fd)
            except OSError:
                pass
            self._fd = -1


class UdpSource(PacketSource):
    """Read records from the pointer's Wi-Fi UDP broadcast.

    **This is not the project's link.** A broadcast datagram reaches the compute
    unit only by way of an access point, which is a third device in the path, and
    it fails outright when the access point applies client isolation. It is kept
    for comparison against the serial path while the firmware is being moved onto
    the wired link, and for replaying captures taken before that move.

    Args:
        port: UDP port to bind.
        host: Interface to bind.
        timeout: Socket read timeout in seconds.

    Raises:
        OSError: If the port cannot be bound.
    """

    def __init__(self, port: int = LINK_PORT, host: str = "0.0.0.0",
                 timeout: float = 0.2) -> None:
        self._socket = udp_listener(port=port, host=host, timeout=timeout)
        self._host = host
        self.port = port

    def readline(self, timeout: float) -> tuple[str, str] | None:
        """Receive one datagram.

        Args:
            timeout: Ignored in favour of the socket's own timeout, kept for
                interface parity with the serial source.

        Returns:
            ``(payload, "host:port")``, or ``None`` on timeout.
        """
        try:
            payload, source = self._socket.recvfrom(4096)
        except socket.timeout:
            return None
        return payload.decode("utf-8", errors="replace").rstrip("\r\n"), \
            f"{source[0]}:{source[1]}"

    def describe(self) -> str:
        """Describe the source for the startup banner.

        Returns:
            A string naming the bound port, with a warning that it is not the
            project's link.
        """
        return f"udp {self._host}:{self.port} (Wi-Fi broadcast - NOT the wired link)"

    def close(self) -> None:
        """Close the UDP socket.

        Returns:
            None.
        """
        self._socket.close()


def open_source(transport: str, *, serial_port: str, baud: int = DEFAULT_BAUD,
                port: int = LINK_PORT, host: str = "0.0.0.0") -> PacketSource:
    """Construct the requested packet source.

    Args:
        transport: ``"serial"`` for the wired link, or ``"udp"`` for the Wi-Fi
            broadcast retained for comparison.
        serial_port: Device path used when ``transport`` is ``"serial"``.
        baud: Line rate for the serial transport.
        port: UDP port for the ``"udp"`` transport.
        host: Bind address for the ``"udp"`` transport.

    Returns:
        A ready-to-read :class:`PacketSource`.

    Raises:
        ValueError: If ``transport`` is not recognised.
        OSError: If the underlying device cannot be opened.
    """
    if transport == "serial":
        return SerialSource(serial_port, baud)
    if transport == "udp":
        return UdpSource(port=port, host=host)
    raise ValueError(f"unknown transport {transport!r}; choose serial or udp")


def find_serial_ports() -> list[str]:
    """List serial devices that look like a USB-UART bridge.

    Returns:
        Sorted device paths such as ``/dev/ttyUSB0``. An empty list means no
        bridge is attached, which for this project means the pointer is not
        plugged into the compute unit.
    """
    ports: list[str] = []
    try:
        entries = os.listdir("/dev")
    except OSError:
        return ports
    for name in entries:
        if name.startswith("ttyUSB") or name.startswith("ttyACM"):
            ports.append(os.path.join("/dev", name))
    return sorted(ports)


def describe_missing_port(serial_port: str) -> str:
    """Explain why a serial port could not be opened, naming what is present.

    Args:
        serial_port: The device path that was attempted.

    Returns:
        A message suitable for stderr, listing any bridges that do exist.
    """
    found = find_serial_ports()
    if found:
        return (
            f"{serial_port} not found. Present: {', '.join(found)}. "
            f"Pass --serial-port with the right one."
        )
    return (
        f"{serial_port} not found and no /dev/ttyUSB* or /dev/ttyACM* exists. "
        f"Check that the pointer's USB cable is plugged into the compute unit, "
        f"that it is a data cable rather than a charge-only one, and that the "
        f"user is in the 'dialout' group."
    )


def warn_udp_is_not_the_link() -> None:
    """Print why the UDP transport does not satisfy the project's link.

    Returns:
        None. Called by the CLIs when the operator selects the UDP transport, so
        the distinction is stated at the point of use rather than only in the
        documentation.
    """
    print(
        "warning: the UDP transport routes through an access point, which is a "
        "third device in the path. The project's link is the wired USB serial "
        "connection between the pointer and this board.",
        file=sys.stderr,
    )
