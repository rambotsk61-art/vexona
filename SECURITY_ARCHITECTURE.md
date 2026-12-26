# VEXONA Enterprise Security Architecture & Audit Report

Aligned with **OWASP ASVS 5.0.0**, **OWASP MASVS / MASTG**, **OWASP API Security Top 10**, and **NIST SP 800-63B**.

> **Honesty Statement:** No application is completely unhackable. VEXONA now includes **real, tested client-side hardening**, a **hardened Android WebView wrapper**, and a **runnable zero-dependency security backend reference service** (`backend/`) with automated security tests (`8/8 passing`) and SAST/secret scanning (`scripts/security-scan.sh`). Production infrastructure dependencies not running in this local environment are transparently listed under **Unresolved Risks & Limitations**.

---

## 1. Implemented & Verified Controls

| Domain | Implemented File(s) | Status | Verification |
|---|---|---|---|
| **1. Authentication & MFA** | [crypto.js](backend/src/security/crypto.js), [server.js](backend/src/server.js) | `Argon2id` adapter (`m=64 MiB, t=3, p=1`) + native OpenSSL `scrypt` fallback (`N=32768, r=8, p=1`), 12+ char policy, generic enumeration-safe errors, RFC 6238 **TOTP MFA** with replay prevention, short-lived `HS256` JWT (`15m`, rejects `alg:none`), rotating opaque refresh tokens (SHA-256 hashed) with **reuse family revocation**, brute-force `429`, suspicious login detection | `node --test` tests 1, 3, 4, 7, 8 **PASS** |
| **2. Database & At-Rest Security** | [crypto.js](backend/src/security/crypto.js), [schema.sql](backend/sql/schema.sql) | **AES-256-GCM** envelope encryption (`encryptAtRest`/`decryptAtRest` with AAD + tamper check), PostgreSQL least-privilege `vexona_app` role, **Row-Level Security (RLS)** on `encrypted_messages`, append-only `security_audit_log` (no `UPDATE`/`DELETE`), zero frontend DB secrets | `node --test` test 2 **PASS** |
| **3. Private E2EE Messaging** | [server.js](backend/src/server.js), [schema.sql](backend/sql/schema.sql) | Server accepts **ciphertext-only** envelopes (`protocol: signal-x3dh-dr-v1`), rejects plaintext submissions (`400`), enforces strict participant-only access (`403` even for non-participant admins), never logs message contents | `node --test` test 7 **PASS** |
| **4. Photos & Videos (Private Media)** | [media.js](backend/src/security/media.js), [server.js](backend/src/server.js) | Private storage (no permanent public URLs), magic-byte validation (`PNG`/`JPEG`/`GIF`/`WebP`), MIME/extension allowlist, path-traversal & double-extension blocking, active content sniff, pluggable malware scanner hook (`scanBuffer`), **5-min HMAC-signed URLs** bound to `userId`+`mediaId`+`exp` | `node --test` tests 5, 7 **PASS** |
| **5. Voice & Video (WebRTC)** | [server.js](backend/src/server.js), [MainActivity.java](android/src/com/vexona/app/MainActivity.java) | Room-locked authorization, short-lived (`2m`) DTLS-SRTP scoped signaling token, no static TURN credentials exposed; Android WebView restricts permission grants strictly to local `RESOURCE_AUDIO_CAPTURE` | `node --test` test 7 **PASS** |
| **6. API Security** | [guards.js](backend/src/security/guards.js), [server.js](backend/src/server.js) | Global & per-endpoint sliding-window rate limits, prototype-pollution-safe JSON parser, body size caps, strict CORS allowlist (no wildcard `*`), `HSTS`, `nosniff`, `X-Frame-Options: DENY`, `CSP`, `Permissions-Policy`, IDOR/BOLA guards on sessions/messages/media/voice | `node --test` tests 7, 8 **PASS** |
| **7. Client & Android Hardening** | [security.js](js/security.js), [app.js](js/app.js), [MainActivity.java](android/src/com/vexona/app/MainActivity.java), [AndroidManifest.xml](android/AndroidManifest.xml) | Replaced `Math.random()` salts/IDs with CSPRNG (`crypto.getRandomValues()`), constant-time `timingSafeEqual` for room/admin checks, strict `sanitizeExternalUrl`, `verifyAuditChain()`, `deleteAccountData()`, Android `allowBackup=false`, `usesCleartextTraffic=false`, disabled WebView file/content/universal URL access & debugging, `WindowInsets` safe-area fix | `scripts/security-scan.sh` **PASS** |
| **8. Infrastructure & Incident Response** | [security-headers-waf.md](backend/infra/security-headers-waf.md) | Documented WAF CRS rules, DDoS rate limits, DMZ/App/Data network segmentation, KMS/Vault secret rotation cadence, and KVKK/GDPR 72h incident response playbook | Review complete |
| **9. Privacy & Monitoring** | [audit.js](backend/src/security/audit.js), [server.js](backend/src/server.js) | Recursive secret/PII redaction (`password`, `token`, `cookie`, `messageBody`, `ciphertext`, etc.), SHA-256 hash-chained append-only audit log with tamper detection (`verifyChain()`), `DELETE /api/v1/account` right-to-erasure endpoint | `node --test` tests 6, 7 **PASS** |
| **10. Automated Security Testing** | [security.test.js](backend/test/security.test.js), [security-scan.sh](scripts/security-scan.sh) | `8/8` automated security tests + JS syntax check + SAST dangerous-sink scan + secret scan + `.gitignore` verification | Both exit `0` |

---

## 2. Unresolved Risks & Production Requirements

The following **cannot** be completed inside a local/offline MVP repository and **must** be deployed before launching to real users:

1. **Production Argon2id binary**: Install the native `argon2` package in the production backend image so `hashPassword()` uses Argon2id instead of the `scrypt` fallback.
2. **Real Signal Protocol Client (`libsignal`)**: The backend enforces ciphertext-only E2EE envelopes, but real X3DH + Double Ratchet key generation, pre-key bundles, safety numbers, and encrypted attachment key wrapping must be integrated in the client apps using a vetted library (`@signalapp/libsignal-client`).
3. **Live Database & KMS**: Connect `backend/` to managed PostgreSQL 15+ (TLS 1.3 enforced, running `backend/sql/schema.sql`), Redis for distributed rate limiting, and Cloud Secret Manager / KMS / Vault for envelope keys and automated rotation.
4. **Live Private Object Storage & Malware Engine**: Wire `media.js` to private S3/GCS (`public_access_prevention: enforced`) with ClamAV/ICAP scanning workers and image re-encoding.
5. **Live WebRTC SFU/TURN Server**: Deploy LiveKit / Mediasoup / Coturn with DTLS-SRTP and ephemeral TURN REST credentials issued from the signaling server.
6. **External WAF / DDoS & SIEM**: Place behind Cloudflare / Cloud Armor / AWS WAF, ship append-only audit logs to WORM/SIEM storage with real-time paging alerts.
7. **Frontend Migration to Backend API**: The current `index.html` SPA still runs on demo `localStorage` state so existing MVP features continue working offline; migrating auth, Orb ledger transactions, messages, and admin RBAC to call `backend/src/server.js` over HTTPS is required for real enforcement.
8. **External Penetration Testing & Release Signing**: Commission an authorized third-party pentest (OWASP ASVS/MASVS/API Top 10) and sign production Android builds with a private hardware-backed release keystore (never `debug.keystore`).

---

## 3. E2EE Backups & Multi-Device Synchronization Limitations

- **Backups:** Because private keys never leave authorized user devices and the server only stores ciphertext, **plaintext server-side message recovery is impossible**. Encrypted cloud backups require a user-held high-entropy recovery passphrase or key wrapped locally (Argon2id + AES-256-GCM). Losing both all authorized devices and the recovery key permanently loses access to backed-up message history.
- **Multi-Device Sync:** The key server (`/api/v1/e2ee/devices/*`) supports per-device **public** key bundles, atomic one-time pre-key consumption, and multi-device message **fan-out** (`envelopes[]`). However, **historical message sync** to a newly linked device is NOT performed by the server; in production it requires direct device-to-device encrypted transfer (after verifying safety numbers / QR code) or restoring an encrypted backup.
- **Metadata Visibility:** Even under E2EE, the server necessarily observes transport metadata (sender/recipient IDs, conversation ID, timestamps, attachment sizes, and device count). Minimizing metadata retention is mandatory.
- **Protocol Library:** `js/e2ee.js` demonstrates standard Web Crypto primitives (`ECDH P-256 + HKDF-SHA256 + AES-256-GCM`) with `extractable: false` device keys. Production forward secrecy & post-compromise security (X3DH + Double Ratchet) **must** use **`@signalapp/libsignal-client`** rather than a custom ratchet implementation.
