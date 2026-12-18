#!/bin/sh
# Starts Trail Drive. Options: [port] [--lan] [--no-browser]
cd "$(dirname "$0")" || exit 1
for py in python3 python; do
  if "$py" -c 'import sys; sys.exit(sys.version_info < (3, 7))' >/dev/null 2>&1; then
    exec "$py" serve.py "$@"
  fi
done
echo "Trail Drive needs Python 3.7 or newer. Install python3 with your package manager, or from https://www.python.org/downloads/" >&2
exit 1
