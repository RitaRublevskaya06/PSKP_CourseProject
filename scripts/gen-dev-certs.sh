#!/usr/bin/env sh
set -e
cd "$(dirname "$0")/../nginx/certs"
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout key.pem -out cert.pem \
  -subj "/CN=localhost"
echo "Wrote cert.pem and key.pem in $(pwd)"
