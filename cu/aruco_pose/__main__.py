"""Entry point for ``python -m aruco_pose``.

Delegates to :func:`aruco_pose.cli.main` and propagates its exit status, so the
module can be run directly on the compute unit without an install step.
"""

import sys

from .cli import main

if __name__ == "__main__":
    sys.exit(main())
