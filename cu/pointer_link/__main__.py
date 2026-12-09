"""Entry point for ``python -m pointer_link``.

Delegates to :func:`pointer_link.cli.main` and propagates its exit status, so the
receiver runs on the compute unit without an install step.
"""

import sys

from .cli import main

if __name__ == "__main__":
    sys.exit(main())
