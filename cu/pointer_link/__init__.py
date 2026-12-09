"""Read the pointer's sample stream on the compute unit.

The deployed path has two hops, both involving only Auris hardware: the pointer
sends ``P1`` rows over ESP-NOW to a second ESP32 on the compute unit, and that
bridge forwards each payload verbatim over USB serial. No access point, router,
DHCP server or IP address is in the path.

The older bring-up sketches broadcast a tab-separated row over Wi-Fi UDP. That
transport exists here as :class:`~pointer_link.sources.UdpSource` for comparison
only: a broadcast reaches this board by way of an access point, which is a third
device, and it is therefore not the connection the design calls for.

Typical use::

    python -m pointer_link --baud 460800
"""

from .receiver import (
    FIELD_NAMES,
    H1_FIELDS,
    H1Row,
    LINK_PORT,
    P1_FIELDS,
    P1Row,
    PointerRow,
    listener,
    parse_any,
    parse_h1,
    parse_p1,
    parse_row,
)
from .sources import (
    DEFAULT_BAUD,
    PacketSource,
    SerialSource,
    UdpSource,
    find_serial_ports,
    open_source,
)

__all__ = [
    "DEFAULT_BAUD",
    "FIELD_NAMES",
    "H1_FIELDS",
    "H1Row",
    "LINK_PORT",
    "P1_FIELDS",
    "P1Row",
    "PacketSource",
    "PointerRow",
    "SerialSource",
    "UdpSource",
    "find_serial_ports",
    "listener",
    "open_source",
    "parse_any",
    "parse_h1",
    "parse_p1",
    "parse_row",
]

__version__ = "0.3.0"
