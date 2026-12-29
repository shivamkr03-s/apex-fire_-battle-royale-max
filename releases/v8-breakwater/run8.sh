#!/bin/bash
set -eu
export APEX_DATA=$(mktemp -d)
node server/start.mjs > /tmp/server8log 2>&1 & daemon=$!
trap 'kill "$daemon"' EXIT
sleep 0.5
python -u browser_qa.py online "$@"
