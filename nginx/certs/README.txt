TLS files for the reverse-proxy (Docker mounts this folder read-only).

Before first "docker compose up", create a self-signed pair (dev / course project):

  openssl req -x509 -nodes -days 365 -newkey rsa:2048 ^
    -keyout key.pem -out cert.pem ^
    -subj "/CN=localhost"

Run from this folder (nginx/certs). The browser will warn about the certificate; accept for local testing.

For a public domain, replace these with Let's Encrypt (certbot) or your provider's PEM files, same names: cert.pem and key.pem.
