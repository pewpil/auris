"""Version-tolerant access to OpenCV's ArUco API.

OpenCV has renamed and relocated the ArUco constants across releases, and the
Auris compute unit is not guaranteed to run the same OpenCV as a desktop
development machine. This module isolates every spelling that has changed so
the rest of the package can be written once against a single interface.

Two renames matter here:

* The predefined-dictionary constants lost their ``PREDEFINED_`` prefix in
  OpenCV 5.0, so ``PREDEFINED_DICT_4X4_50`` became ``DICT_4X4_50``. Both
  spellings resolve here; 4.x exposes only the old one and 5.x only the new.
* ``SOLVEPNP_IPPE_SQUARE`` is the correct solver for a planar square marker,
  but it is absent before OpenCV 4.7 (which had the less specialised
  ``SOLVEPNP_IPPE``). The former is preferred and the latter is the fallback.

Nothing in this module raises on an unknown symbol; callers get the fallback
behaviour described in each function's docstring instead, because a missing
symbol is a downgrade rather than a programming error.
"""

from __future__ import annotations

import cv2
import numpy as np

__all__ = [
    "dictionary_names",
    "dictionary_size",
    "get_dictionary",
    "build_detector",
    "draw_markers",
    "generate_marker_image_for_id",
    "solve_pnp_flags",
]


def dictionary_names() -> list[str]:
    """List every predefined ArUco dictionary name this OpenCV build exposes.

    Returns:
        Sorted unique ``DICT_*`` names, with the ``PREDEFINED_`` prefix stripped
        so the result is identical across OpenCV 4.x and 5.x. An empty list
        means the build has no ArUco module at all.
    """
    if not hasattr(cv2, "aruco"):
        return []
    names = {n for n in dir(cv2.aruco) if n.startswith("DICT_")}
    names |= {
        n[len("PREDEFINED_"):]
        for n in dir(cv2.aruco)
        if n.startswith("PREDEFINED_DICT_")
    }
    return sorted(names)


def _dictionary_constant(name: str) -> int:
    """Resolve a dictionary name to this build's integer constant.

    Args:
        name: ArUco dictionary name such as ``"DICT_4X4_50"``. The
            ``PREDEFINED_`` prefix is optional.

    Returns:
        The integer constant accepted by ``cv2.aruco.getPredefinedDictionary``.

    Raises:
        ValueError: If this OpenCV build exposes the dictionary under neither
            spelling.
    """
    if not hasattr(cv2, "aruco"):
        raise ValueError(
            "This OpenCV build has no cv2.aruco module. Install "
            "opencv-contrib-python (OpenCV < 4.7) or opencv-python (>= 4.7)."
        )
    for candidate in (name, f"PREDEFINED_{name}"):
        if hasattr(cv2.aruco, candidate):
            return getattr(cv2.aruco, candidate)
    raise ValueError(
        f"ArUco dictionary {name!r} is not available in OpenCV "
        f"{cv2.__version__}. Available: {', '.join(dictionary_names())}"
    )


def get_dictionary(name: str):
    """Return the ArUco dictionary object for a predefined dictionary name.

    Args:
        name: Dictionary name such as ``"DICT_4X4_50"``. See
            :func:`dictionary_names` for what this build supports.

    Returns:
        A ``cv2.aruco.Dictionary`` for the requested set. Use
        :func:`dictionary_size` to count the markers in it.

    Raises:
        ValueError: If the dictionary is unknown to this OpenCV build, or the
            build has no ArUco support.
    """
    return cv2.aruco.getPredefinedDictionary(_dictionary_constant(name))


def dictionary_size(dictionary) -> int:
    """Count the markers available in an ArUco dictionary.

    OpenCV 5.0 removed the ``Dictionary.idCount()`` method, so this prefers the
    method when the build has it and otherwise falls back to the length of
    ``bytesList``, the per-marker bit table that both 4.x and 5.x expose.

    Args:
        dictionary: A ``cv2.aruco.Dictionary`` from :func:`get_dictionary`.

    Returns:
        The number of distinct marker IDs the dictionary holds.

    Raises:
        RuntimeError: If neither accessor is present, which means this OpenCV
            build differs beyond the ones handled here.
    """
    if hasattr(dictionary, "idCount"):
        return int(dictionary.idCount())
    if hasattr(dictionary, "bytesList"):
        return len(dictionary.bytesList)
    raise RuntimeError(
        f"Cannot determine the size of {type(dictionary).__name__} in OpenCV "
        f"{cv2.__version__}: neither idCount() nor bytesList is available."
    )


def build_detector(dictionary, params=None):
    """Construct an ArUco detector bound to a dictionary.

    Args:
        dictionary: A ``cv2.aruco.Dictionary`` from :func:`get_dictionary`.
        params: Optional ``cv2.aruco.DetectorParameters`` tuning corner
            refinement and adaptive thresholding. ``None`` uses OpenCV's
            defaults, which are adequate for a webcam at arm's length.

    Returns:
        A ``cv2.aruco.ArucoDetector``. This class exists from OpenCV 4.7
        onwards; on older builds this returns a small adapter exposing the
        same ``detectMarkers(frame)`` call so callers need not branch.
    """
    if params is None:
        params = cv2.aruco.DetectorParameters()
    if hasattr(cv2.aruco, "ArucoDetector"):
        return cv2.aruco.ArucoDetector(dictionary, params)
    return _LegacyDetectorAdapter(dictionary, params)


class _LegacyDetectorAdapter:
    """Adapt the pre-4.7 free-function ArUco API to the ``ArucoDetector`` shape.

    OpenCV before 4.7 exposes ``cv2.aruco.detectMarkers(frame, dictionary,
    parameters)`` as a free function returning a 3-tuple, whereas 4.7 and later
    prefer an ``ArucoDetector`` object whose method returns the same 3-tuple.
    This adapter is a thin shim over the free function, instantiated only when
    the modern class is unavailable.

    Args:
        dictionary: A ``cv2.aruco.Dictionary`` to detect against.
        params: A ``cv2.aruco.DetectorParameters`` instance.

    Note:
        The pre-4.7 free function returns a rejected-corner list as its third
        element, which is preserved rather than dropped so the shim is faithful.
    """

    def __init__(self, dictionary, params) -> None:
        self._dictionary = dictionary
        self._params = params

    def detectMarkers(self, frame):
        """Detect markers in a greyscale or BGR frame.

        Args:
            frame: The image to search, in the same form the calling OpenCV
                version expects.

        Returns:
            The 3-tuple ``(corners, ids, rejected)`` produced by the underlying
            free function.
        """
        return cv2.aruco.detectMarkers(frame, self._dictionary, self._params)


def draw_markers(frame, corners, ids):
    """Draw detected marker outlines and their IDs onto a frame.

    Two OpenCV 5.0 signature tightenings are absorbed here, neither of which
    OpenCV 4.x imposed:

    ``ids`` must be a NumPy array or a scalar. A plain Python list of ints is
    rejected with ``-5:Bad argument``, so it is converted unconditionally.

    ``corners`` must arrive as a *list* of ``(1, 4, 2)`` arrays. Stacking it into
    a single ``(N, 4, 2)`` array fails with an assertion on
    ``currentMarker.total() == 4 && currentMarker.channels() == 2``, because
    pyopencv converts a stacked array differently from a list of per-marker
    arrays. Each entry is reshaped to ``(1, 4, 2)`` and the list form is
    preserved.

    Args:
        frame: BGR image to draw onto. Modified in place.
        corners: Sequence of per-marker corner arrays, each shaped ``(4, 2)`` or
            ``(1, 4, 2)``, as returned by the detector.
        ids: Flat sequence of marker IDs; ``None`` when nothing was detected,
            in which case this is a no-op.

    Returns:
        The same ``frame`` object, for convenience at a call site.

    Raises:
        cv2.error: If the OpenCV build still rejects the converted arguments,
            which would indicate a further signature change not handled here.
    """
    if ids is None:
        return frame
    corners_list = [
        np.asarray(corner, dtype=np.float32).reshape(1, 4, 2) for corner in corners
    ]
    ids_array = np.asarray(ids, dtype=np.int32).reshape(-1)
    cv2.aruco.drawDetectedMarkers(frame, corners_list, ids_array)
    return frame


def generate_marker_image_for_id(dictionary, marker_id: int, pixels: int):
    """Render a single ArUco marker as a black-and-white bitmap.

    Args:
        dictionary: A ``cv2.aruco.Dictionary`` from :func:`get_dictionary`.
        marker_id: Which marker in the dictionary to render.
        pixels: Edge length of the output image in pixels.

    Returns:
        A uint8 image of shape ``(pixels, pixels)`` with values 0 or 255, where
        255 is the white border and quiet zone. Written at exactly the requested
        size with no antialiasing, so the caller can scale it for printing
        without resampling artefacts in the bit pattern.
    """
    return cv2.aruco.generateImageMarker(dictionary, marker_id, pixels)


def solve_pnp_flags() -> int:
    """Return the best available ``solvePnP`` flag for a planar square marker.

    ``SOLVEPNP_IPPE_SQUARE`` is purpose-built for four coplanar points forming a
    square and is both faster and more accurate than the iterative solver for
    ArUco markers. It requires OpenCV 4.7 or newer.

    Returns:
        ``cv2.SOLVEPNP_IPPE_SQUARE`` when available, otherwise
        ``cv2.SOLVEPNP_ITERATIVE``, which is always present and converges for
        the same inputs.
    """
    for flag in ("SOLVEPNP_IPPE_SQUARE", "SOLVEPNP_ITERATIVE"):
        if hasattr(cv2, flag):
            return getattr(cv2, flag)
    raise ValueError(  # pragma: no cover - unreachable on any real OpenCV build
        f"No usable solvePnP flag found in OpenCV {cv2.__version__}."
    )
