# VEXONA Infrastructure, WAF, DDoS & Incident Response Runbook

## 1. Edge / WAF / DDoS
- Terminate TLS 1.3 at Cloudflare / Cloud Armor / AWS WAF (`min TLS 1.2`, prefer `TLS 1.3`, HSTS preload `max-age=63072000`).
- Enable OWASP Core Rule Set (CRS), bot management, and L3/L4/L7 DDoS rate limiting:
  - `/api/v1/auth/login`, `/api/v1/auth/mfa/verify`: `5 req/min/IP` + progressive tarpit.
  - `/api/v1/media/upload`: `10 req/min/user`, max body `7 MB`.
  - Global API: `120 req/min/IP`.
- Block administrative paths (`/api/v1/admin/*`) from public internet; restrict to Zero-Trust VPN / IAP + hardware Passkey MFA.

## 2. Network Segmentation
- **Public DMZ**: Edge LB / WAF only.
- **Private App Subnet**: Stateless API containers & WebRTC SFU/TURN signaling (no public DB ports).
- **Isolated Data Subnet**: PostgreSQL (TLS required, private IP only), Redis rate-limit store, private object storage (S3/GCS with `public_access_prevention: enforced`), ClamAV malware-scan worker.

## 3. Secrets & Key Rotation
- Store `JWT_SIGNING_SECRET`, `MEDIA_SIGNING_SECRET`, `VOICE_SIGNING_SECRET`, `DATA_ENCRYPTION_KEY_HEX` in Cloud Secret Manager / AWS KMS / HashiCorp Vault.
- Rotate signing keys every `90 days` with `kid` dual-verify grace period; rotate DB credentials every `30 days`.
- Never commit `.env`, `.keystore`, `.jks`, or private keys to Git.

## 4. Incident Response & Recovery (Playbook)
1. **Detect**: SIEM alerts on `REFRESH_TOKEN_REUSE`, `LOGIN_BRUTE_FORCE_BLOCK`, `ADMIN_ACCESS_DENIED`, `IDOR_*_DENIED`, or broken audit hash chain.
2. **Contain**: Rotate affected signing keys, revoke compromised `family_id` / `user_sessions`, block offending ASNs/IPs at WAF, isolate affected node.
3. **Investigate**: Preserve append-only audit logs (WORM bucket) — verify SHA-256 chain integrity before analysis.
4. **Recover & Notify**: Restore from encrypted point-in-time DB backup (RPO ≤ 15 min, RTO ≤ 1 hr); execute KVKK/GDPR 72-hour breach notification if personal data is impacted.
5. **Post-Mortem**: Add regression tests in `backend/test/security.test.js` for the root cause.
