-- VEXONA Production PostgreSQL Security Schema
-- Requires PostgreSQL 15+ with pgcrypto extension and TLS 1.3 enforced on server.
-- Always connect as least-privilege role `vexona_app` (never superuser).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Roles (least privilege)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vexona_app') THEN
    CREATE ROLE vexona_app NOINHERIT LOGIN;
  END IF;
END $$;

-- 2. Users (sensitive email encrypted at rest by app KMS envelope; password is Argon2id hash)
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_hash      CHAR(64) NOT NULL UNIQUE,
  email_enc       TEXT NOT NULL,
  display_name    VARCHAR(40) NOT NULL,
  role            VARCHAR(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user','moderator','admin')),
  password_hash   TEXT NOT NULL,
  mfa_enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  totp_secret_enc TEXT,
  token_version   INTEGER NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

-- 3. Sessions (refresh tokens stored SHA-256 hashed only; supports reuse detection by family_id)
CREATE TABLE IF NOT EXISTS user_sessions (
  sid             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id       UUID NOT NULL,
  refresh_hash    CHAR(64) NOT NULL UNIQUE,
  ip_hash         CHAR(16) NOT NULL,
  ua_hash         CHAR(16) NOT NULL,
  mfa_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  revoked         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id) WHERE revoked = FALSE;
CREATE INDEX IF NOT EXISTS idx_sessions_family ON user_sessions(family_id);

-- 4. E2EE Conversations & Ciphertext-Only Messages (Signal Protocol X3DH / Double Ratchet)
CREATE TABLE IF NOT EXISTS conversations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS encrypted_messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  protocol        VARCHAR(32) NOT NULL CHECK (protocol = 'signal-x3dh-dr-v1'),
  sender_key_id   VARCHAR(128) NOT NULL,
  ciphertext      BYTEA NOT NULL, -- Opaque E2EE ciphertext; server cannot decrypt
  sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Private Media Metadata (objects stored in private S3/GCS bucket; never public)
CREATE TABLE IF NOT EXISTS private_media (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  storage_key     TEXT NOT NULL UNIQUE,
  mime_type       VARCHAR(32) NOT NULL CHECK (mime_type IN ('image/png','image/jpeg','image/gif','image/webp')),
  size_bytes      INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  scan_status     VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending','clean','quarantined')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Append-Only Hash-Chained Security Audit Log (no UPDATE/DELETE allowed for vexona_app)
CREATE TABLE IF NOT EXISTS security_audit_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ts              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_type      VARCHAR(64) NOT NULL,
  severity        VARCHAR(16) NOT NULL CHECK (severity IN ('INFO','WARN','HIGH','CRITICAL')),
  actor_id        UUID,
  target_id       VARCHAR(64),
  ip_hash         CHAR(16),
  meta            JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash       CHAR(64) NOT NULL,
  entry_hash      CHAR(64) NOT NULL
);

-- Row-Level Security (defense-in-depth against IDOR/BOLA)
ALTER TABLE encrypted_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY msg_participant_only ON encrypted_messages
  USING (EXISTS (
    SELECT 1 FROM conversation_participants cp
    WHERE cp.conversation_id = encrypted_messages.conversation_id
      AND cp.user_id = current_setting('app.current_user_id', true)::uuid
  ));

-- 7. Account Protection Tables (verification, password reset, recovery codes, passkeys, notifications)
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS verification_tokens (
  token_hash      CHAR(64) PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel         VARCHAR(10) NOT NULL CHECK (channel IN ('email','phone')),
  used            BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash      CHAR(64) PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  used            BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recovery_codes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash       CHAR(64) NOT NULL,
  used_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS passkey_credentials (
  credential_id   TEXT PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key      TEXT NOT NULL,
  sign_count      BIGINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS security_notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type      VARCHAR(48) NOT NULL,
  summary         TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. E2EE Multi-Device Public Key Server (NEVER store private keys) & Encrypted Attachments
CREATE TABLE IF NOT EXISTS e2ee_devices (
  device_id        VARCHAR(64) PRIMARY KEY,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label            VARCHAR(48) NOT NULL,
  identity_key_pub TEXT NOT NULL,
  signed_prekey_id INTEGER NOT NULL,
  signed_prekey_pub TEXT NOT NULL,
  signed_prekey_sig TEXT NOT NULL,
  revoked          BOOLEAN NOT NULL DEFAULT FALSE,
  registered_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS e2ee_one_time_prekeys (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id        VARCHAR(64) NOT NULL REFERENCES e2ee_devices(device_id) ON DELETE CASCADE,
  key_id           INTEGER NOT NULL,
  public_key       TEXT NOT NULL,
  consumed_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_otpk_avail ON e2ee_one_time_prekeys(device_id) WHERE consumed_at IS NULL;

CREATE TABLE IF NOT EXISTS encrypted_attachments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  uploader_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  storage_key      TEXT NOT NULL UNIQUE,
  ciphertext_sha256 CHAR(64) NOT NULL,
  size_bytes       INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Payments, Immutable Double-Entry Ledger & Admin Dual-Control (Maker-Checker)
CREATE TABLE IF NOT EXISTS ledger_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ts              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  debit_account   VARCHAR(96) NOT NULL,
  credit_account  VARCHAR(96) NOT NULL,
  amount          INTEGER NOT NULL CHECK (amount > 0),
  kind            VARCHAR(32) NOT NULL,
  ref_id          VARCHAR(128) NOT NULL,
  meta            JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash       CHAR(64) NOT NULL,
  entry_hash      CHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  cache_key       VARCHAR(256) PRIMARY KEY,
  request_hash    CHAR(64) NOT NULL,
  response_json   JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id        VARCHAR(128) PRIMARY KEY,
  provider        VARCHAR(32) NOT NULL,
  processed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_orbs     INTEGER NOT NULL CHECK (amount_orbs > 0),
  escrow_entry_id UUID NOT NULL REFERENCES ledger_entries(id),
  status          VARCHAR(32) NOT NULL CHECK (status IN ('pending_dual_approval','approved','rejected')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_approvals (
  id              UUID PRIMARY KEY,
  approval_type   VARCHAR(48) NOT NULL,
  target_user_id  UUID NOT NULL,
  amount_orbs     INTEGER NOT NULL,
  approvers       UUID[] NOT NULL DEFAULT '{}',
  status          VARCHAR(16) NOT NULL CHECK (status IN ('pending','approved','rejected'))
);

CREATE TABLE IF NOT EXISTS play_purchases (
  purchase_token_hash CHAR(64) PRIMARY KEY,
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  product_id          VARCHAR(64) NOT NULL,
  order_id            VARCHAR(128) NOT NULL UNIQUE,
  ledger_entry_id     UUID NOT NULL REFERENCES ledger_entries(id),
  status              VARCHAR(16) NOT NULL CHECK (status IN ('purchased','refunded','revoked')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Global Language, ISO 4217 Currency, FX Rates, Regional Pricing & International Payments
CREATE TABLE IF NOT EXISTS global_languages (
  code            VARCHAR(16) PRIMARY KEY,
  bcp47           VARCHAR(20) NOT NULL,
  name            VARCHAR(64) NOT NULL,
  native_name     VARCHAR(64) NOT NULL,
  dir             VARCHAR(3) NOT NULL DEFAULT 'ltr' CHECK (dir IN ('ltr','rtl')),
  plural_rule     VARCHAR(16) NOT NULL DEFAULT 'one_other',
  enabled         BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS global_currencies (
  code            CHAR(3) PRIMARY KEY,
  name            VARCHAR(64) NOT NULL,
  symbol          VARCHAR(12) NOT NULL,
  minor_units     SMALLINT NOT NULL DEFAULT 2 CHECK (minor_units BETWEEN 0 AND 4),
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  deprecated      BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS fx_rates (
  currency_code   CHAR(3) PRIMARY KEY REFERENCES global_currencies(code),
  rate_per_usd    NUMERIC(18, 6) NOT NULL CHECK (rate_per_usd > 0),
  provider        VARCHAR(48) NOT NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS regional_coin_prices (
  package_id      VARCHAR(32) NOT NULL,
  country_code    CHAR(2) NOT NULL,
  currency_code   CHAR(3) NOT NULL REFERENCES global_currencies(code),
  price_minor     BIGINT NOT NULL CHECK (price_minor > 0),
  coins           INTEGER NOT NULL CHECK (coins > 0),
  bonus_coins     INTEGER NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (package_id, country_code)
);

CREATE TABLE IF NOT EXISTS user_global_preferences (
  user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  lang_code       VARCHAR(16) NOT NULL DEFAULT 'tr',
  currency_code   CHAR(3) NOT NULL DEFAULT 'TRY',
  country_code    CHAR(2) NOT NULL DEFAULT 'TR',
  timezone        VARCHAR(64) NOT NULL DEFAULT 'Europe/Istanbul',
  clock_24h       BOOLEAN NOT NULL DEFAULT TRUE,
  native_lang     VARCHAR(16) NOT NULL DEFAULT 'tr',
  spoken_langs    JSONB NOT NULL DEFAULT '["tr"]'::jsonb,
  learning_langs  JSONB NOT NULL DEFAULT '[]'::jsonb,
  auto_translate  BOOLEAN NOT NULL DEFAULT FALSE,
  public_region   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_orders (
  order_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  quote_id        VARCHAR(64) NOT NULL UNIQUE,
  package_id      VARCHAR(32) NOT NULL,
  provider        VARCHAR(32) NOT NULL,
  country_code    CHAR(2) NOT NULL,
  currency_code   CHAR(3) NOT NULL REFERENCES global_currencies(code),
  subtotal_minor  BIGINT NOT NULL CHECK (subtotal_minor > 0),
  tax_minor       BIGINT NOT NULL DEFAULT 0,
  total_minor     BIGINT NOT NULL CHECK (total_minor > 0),
  coins_credited  INTEGER NOT NULL CHECK (coins_credited > 0),
  status          VARCHAR(16) NOT NULL CHECK (status IN ('pending','paid','failed','refunded')),
  ledger_entry_id UUID REFERENCES ledger_entries(id),
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. LOBI GIFT WORLD (Virtual Gifts, Transactions, Virtual Couples & Proposals)
CREATE TABLE IF NOT EXISTS gift_categories (
  id              VARCHAR(32) PRIMARY KEY,
  name            VARCHAR(64) NOT NULL,
  icon            VARCHAR(16) NOT NULL,
  accent_hex      CHAR(7) NOT NULL DEFAULT '#a78bfa'
);

CREATE TABLE IF NOT EXISTS gifts (
  id              VARCHAR(48) PRIMARY KEY,
  category_id     VARCHAR(32) NOT NULL REFERENCES gift_categories(id),
  name            VARCHAR(64) NOT NULL,
  icon            VARCHAR(16) NOT NULL,
  cost_coins      INTEGER NOT NULL CHECK (cost_coins BETWEEN 1 AND 100000),
  anim_tier       SMALLINT NOT NULL CHECK (anim_tier BETWEEN 1 AND 6),
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  is_limited      BOOLEAN NOT NULL DEFAULT FALSE,
  is_ring         BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at       TIMESTAMPTZ,
  ends_at         TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gift_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_entry_id UUID NOT NULL REFERENCES ledger_entries(id),
  sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recipient_id    UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  gift_id         VARCHAR(48) NOT NULL REFERENCES gifts(id),
  quantity        INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  unit_cost       INTEGER NOT NULL CHECK (unit_cost BETWEEN 1 AND 100000),
  total_cost      INTEGER NOT NULL CHECK (total_cost > 0),
  context         VARCHAR(24) NOT NULL,
  room_id         VARCHAR(64),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS couple_proposals (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ring_id         VARCHAR(48) REFERENCES gifts(id),
  stage           VARCHAR(16) NOT NULL CHECK (stage IN ('dating','engaged','married')),
  message         VARCHAR(160) NOT NULL DEFAULT '',
  status          VARCHAR(16) NOT NULL CHECK (status IN ('pending','accepted','rejected')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS couple_relationships (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ring_id         VARCHAR(48) REFERENCES gifts(id),
  stage           VARCHAR(16) NOT NULL CHECK (stage IN ('dating','engaged','married')),
  status          VARCHAR(16) NOT NULL CHECK (status IN ('active','ended')),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at        TIMESTAMPTZ
);

-- 12. LOBIYOGO – GLOBAL SOCIAL LEAGUE
CREATE TABLE IF NOT EXISTS geo_regions (
  code            VARCHAR(32) PRIMARY KEY,
  parent_code     VARCHAR(32),
  level           VARCHAR(16) NOT NULL CHECK (level IN ('country','city','district')),
  name            VARCHAR(80) NOT NULL
);

CREATE TABLE IF NOT EXISTS user_league_scores (
  user_id                 UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  country_code            CHAR(2) NOT NULL DEFAULT 'TR',
  city_name               VARCHAR(64) NOT NULL DEFAULT '',
  district_name           VARCHAR(64) NOT NULL DEFAULT '',
  visible_in_rankings     BOOLEAN NOT NULL DEFAULT TRUE,
  quality_interaction     INTEGER NOT NULL DEFAULT 0,
  distinct_mutual         INTEGER NOT NULL DEFAULT 0,
  consistent_activity     INTEGER NOT NULL DEFAULT 0,
  community_contribution  INTEGER NOT NULL DEFAULT 0,
  organic_feedback        INTEGER NOT NULL DEFAULT 0,
  event_participation     INTEGER NOT NULL DEFAULT 0,
  supporter_spend_coins   BIGINT NOT NULL DEFAULT 0, -- Separate; NEVER inflates general popularity
  growth_delta            INTEGER NOT NULL DEFAULT 0,
  bot_risk_score          NUMERIC(4, 3) NOT NULL DEFAULT 0,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_league_geo ON user_league_scores(country_code, city_name, district_name);

CREATE TABLE IF NOT EXISTS league_snapshots (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category        VARCHAR(16) NOT NULL CHECK (category IN ('popularity','activity','rising')),
  geo_level       VARCHAR(16) NOT NULL CHECK (geo_level IN ('district','city','country','global')),
  geo_key         VARCHAR(128) NOT NULL,
  period_key      VARCHAR(32) NOT NULL,
  winners_json    JSONB NOT NULL,
  archived_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_badges (
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id        VARCHAR(48) NOT NULL,
  awarded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS social_clubs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            VARCHAR(48) NOT NULL,
  description     VARCHAR(180) NOT NULL DEFAULT '',
  club_level      INTEGER NOT NULL DEFAULT 1,
  club_score      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_events (
  id              VARCHAR(48) PRIMARY KEY,
  title           VARCHAR(96) NOT NULL,
  category        VARCHAR(16) NOT NULL CHECK (category IN ('popularity','activity','rising')),
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ NOT NULL,
  reward_label    VARCHAR(96) NOT NULL
);

CREATE TABLE IF NOT EXISTS anti_spam_flags (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason          VARCHAR(128) NOT NULL,
  risk_score      NUMERIC(4, 3) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

/* 13. CATEGORY-ISOLATED CHAT ROOMS & MATCHMAKING SYSTEM */
CREATE TABLE IF NOT EXISTS room_categories (
  category_id     VARCHAR(32) PRIMARY KEY,
  display_name    VARCHAR(64) NOT NULL,
  code_prefix     VARCHAR(4)  NOT NULL UNIQUE,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE
);

INSERT INTO room_categories (category_id, display_name, code_prefix) VALUES
  ('battle_royale', 'Battle Royale', 'BR'),
  ('moba_arena', 'MOBA Arena', 'MO'),
  ('goose_deduction', 'İhanet', 'IH'),
  ('chess', 'Satranç', 'SA'),
  ('brawl_5v5', '5vs5 Arena', 'AR'),
  ('okey', 'Okey', 'OK')
ON CONFLICT (category_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS chat_rooms (
  room_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_room_code  VARCHAR(24) NOT NULL UNIQUE,
  category_id       VARCHAR(32) NOT NULL REFERENCES room_categories(category_id),
  owner_user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_name         VARCHAR(64) NOT NULL,
  description       VARCHAR(200) NOT NULL DEFAULT '',
  room_status       VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (room_status IN ('active','empty','closed','deleted')),
  participant_count INTEGER NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  max_users         INTEGER NOT NULL DEFAULT 10 CHECK (max_users BETWEEN 2 AND 10),
  auto_match        BOOLEAN NOT NULL DEFAULT TRUE,
  is_private        BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash     TEXT,
  rules             VARCHAR(240) NOT NULL DEFAULT '',
  ever_used         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  empty_since       TIMESTAMPTZ,
  closed_at         TIMESTAMPTZ
);

-- Fast category-isolated paginated listings & matchmaking
CREATE INDEX IF NOT EXISTS idx_chat_rooms_category_status
  ON chat_rooms (category_id, room_status, last_activity_at DESC);

-- Fast per-owner 4-room quota enforcement across all categories
CREATE INDEX IF NOT EXISTS idx_chat_rooms_owner_active
  ON chat_rooms (owner_user_id)
  WHERE room_status IN ('active', 'empty');

-- Fast 24h auto-close cleanup scan
CREATE INDEX IF NOT EXISTS idx_chat_rooms_empty_cleanup
  ON chat_rooms (empty_since)
  WHERE room_status = 'empty' AND empty_since IS NOT NULL;

CREATE TABLE IF NOT EXISTS room_participants (
  room_id     UUID NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS room_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id     UUID NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
  event_type  VARCHAR(32) NOT NULL,
  actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  meta_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

/* 14. ROOM OWNER MODERATION, DESIGN STORE & GOLD ECONOMY */
CREATE TABLE IF NOT EXISTS room_backgrounds (
  background_id   VARCHAR(48) PRIMARY KEY,
  display_name    VARCHAR(64) NOT NULL,
  collection_key  VARCHAR(24) NOT NULL CHECK (collection_key IN ('nature','luxury','fantasy','romantic')),
  tier            VARCHAR(24) NOT NULL CHECK (tier IN ('standard','special','premium','vip','collection')),
  price_gold      INTEGER NOT NULL CHECK (price_gold >= 0),
  description     VARCHAR(240) NOT NULL DEFAULT '',
  image_path      VARCHAR(180) NOT NULL,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS user_background_inventory (
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  background_id   VARCHAR(48) NOT NULL REFERENCES room_backgrounds(background_id),
  purchased_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, background_id)
);

CREATE TABLE IF NOT EXISTS room_moderation_states (
  room_id           UUID NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
  target_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  voice_muted       BOOLEAN NOT NULL DEFAULT FALSE,
  text_muted        BOOLEAN NOT NULL DEFAULT FALSE,
  mini_chat_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, target_user_id)
);

CREATE TABLE IF NOT EXISTS room_locked_seats (
  room_id     UUID NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
  seat_index  INTEGER NOT NULL CHECK (seat_index >= 0 AND seat_index < 12),
  locked_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  locked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, seat_index)
);

CREATE TABLE IF NOT EXISTS gold_accounts (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance     INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gold_transactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tx_type       VARCHAR(48) NOT NULL,
  amount        INTEGER NOT NULL,
  prev_balance  INTEGER NOT NULL CHECK (prev_balance >= 0),
  new_balance   INTEGER NOT NULL CHECK (new_balance >= 0),
  ref_id        VARCHAR(128),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gold_tx_user_time ON gold_transactions (user_id, created_at DESC);

/* 15. REPORT, MODERATION, ASSIGNMENT & ADMIN MANAGEMENT SYSTEM */
CREATE TABLE IF NOT EXISTS reports (
  report_id             VARCHAR(24) PRIMARY KEY,
  reporter_user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_user_id      UUID REFERENCES users(id) ON DELETE SET NULL,
  report_type           VARCHAR(24) NOT NULL CHECK (report_type IN ('user_report','app_issue','suggestion')),
  report_category       VARCHAR(48),
  report_reasons        JSONB NOT NULL DEFAULT '[]'::jsonb,
  title                 VARCHAR(120) NOT NULL DEFAULT '',
  description           TEXT NOT NULL DEFAULT '',
  evidence_files        JSONB NOT NULL DEFAULT '[]'::jsonb,
  priority_level        VARCHAR(16) NOT NULL DEFAULT 'normal' CHECK (priority_level IN ('low','normal','high','critical')),
  status                VARCHAR(24) NOT NULL DEFAULT 'received',
  assigned_moderator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assignment_status     VARCHAR(24) NOT NULL DEFAULT 'unassigned',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at           TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reports_priority_status ON reports (priority_level, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_assigned_mod ON reports (assigned_moderator_id, assignment_status);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports (reporter_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_assignments (
  assignment_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id             VARCHAR(24) NOT NULL REFERENCES reports(report_id) ON DELETE CASCADE,
  previous_moderator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  moderator_user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by_user_id   TEXT NOT NULL,
  assignment_status     VARCHAR(24) NOT NULL DEFAULT 'assigned',
  assigned_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at           TIMESTAMPTZ,
  started_at            TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  reassignment_reason   VARCHAR(240)
);

CREATE TABLE IF NOT EXISTS moderation_notes (
  note_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id         VARCHAR(24) NOT NULL REFERENCES reports(report_id) ON DELETE CASCADE,
  moderator_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_content      TEXT NOT NULL,
  visibility        VARCHAR(16) NOT NULL DEFAULT 'internal' CHECK (visibility IN ('internal','admin_only')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_actions (
  action_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id             VARCHAR(24) REFERENCES reports(report_id) ON DELETE SET NULL,
  target_user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  performed_by_user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type           VARCHAR(24) NOT NULL CHECK (action_type IN ('none','warning','temp_text_mute','temp_voice_mute','temp_ban','perm_ban','unban')),
  reason                TEXT NOT NULL,
  duration              VARCHAR(16),
  started_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at            TIMESTAMPTZ,
  status                VARCHAR(16) NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS moderation_roles (
  user_id           UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  role              VARCHAR(24) NOT NULL CHECK (role IN ('user','support','moderator','admin')),
  permissions       JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  is_online         BOOLEAN NOT NULL DEFAULT TRUE,
  max_active_tasks  INTEGER NOT NULL DEFAULT 10,
  assigned_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_audit_logs (
  log_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id     TEXT NOT NULL,
  action_type       VARCHAR(48) NOT NULL,
  target_id         TEXT,
  related_report_id VARCHAR(24),
  previous_value    JSONB,
  new_value         JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        VARCHAR(48) NOT NULL,
  title       VARCHAR(240) NOT NULL,
  report_id   VARCHAR(24),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

/* 16. ADVANCED USER PROFILE, UNIQUE ID, AVATAR STUDIO, INVENTORY & LEVEL REWARDS */
CREATE TABLE IF NOT EXISTS avatar_products (
  product_id      VARCHAR(48) PRIMARY KEY,
  product_name    VARCHAR(64) NOT NULL,
  category_id     VARCHAR(24) NOT NULL,
  image_url       VARCHAR(240),
  thumbnail_url   VARCHAR(240),
  access_type     VARCHAR(12) NOT NULL CHECK (access_type IN ('free','gold','level')),
  price           INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  required_level  INTEGER NOT NULL DEFAULT 1 CHECK (required_level >= 1),
  rarity          VARCHAR(16) NOT NULL DEFAULT 'standard' CHECK (rarity IN ('standard','rare','special','epic','legendary','vip')),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_avatars (
  user_id             UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  unique_public_id    VARCHAR(16) NOT NULL UNIQUE,
  active_profile_type VARCHAR(10) NOT NULL DEFAULT 'avatar' CHECK (active_profile_type IN ('avatar','photo')),
  profile_photo_url   TEXT,
  face_id             VARCHAR(48),
  eyes_id             VARCHAR(48),
  eyebrows_id         VARCHAR(48),
  nose_id             VARCHAR(48),
  mouth_id            VARCHAR(48),
  hair_id             VARCHAR(48),
  facial_hair_id      VARCHAR(48),
  hat_id              VARCHAR(48),
  top_id              VARCHAR(48),
  pants_id            VARCHAR(48),
  shoes_id            VARCHAR(48),
  accessory_id        VARCHAR(48),
  frame_id            VARCHAR(48),
  background_id       VARCHAR(48),
  level               INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp                  INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_avatar_inventory (
  inventory_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id        VARCHAR(48) NOT NULL REFERENCES avatar_products(product_id),
  acquisition_type  VARCHAR(24) NOT NULL CHECK (acquisition_type IN ('free','gold_purchase','level_reward','admin_grant')),
  acquired_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS avatar_combinations (
  combination_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  combination_name      VARCHAR(40) NOT NULL,
  avatar_configuration  JSONB NOT NULL,
  preview_image_url     VARCHAR(240),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profile_photos (
  photo_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  image_url   TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS level_rewards (
  reward_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      VARCHAR(48) NOT NULL REFERENCES avatar_products(product_id),
  required_level  INTEGER NOT NULL CHECK (required_level >= 1),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS user_xp_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source      VARCHAR(48) NOT NULL,
  amount      INTEGER NOT NULL CHECK (amount > 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

/* 17. FOLLOWER-ONLY SOCIAL FEED, STORIES, STATUSES & ADVANCED PRIVACY */
CREATE TABLE IF NOT EXISTS follows (
  follower_user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status            VARCHAR(16) NOT NULL DEFAULT 'active',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_user_id, following_user_id)
);

CREATE TABLE IF NOT EXISTS follow_requests (
  request_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status            VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (requester_user_id, target_user_id)
);

CREATE TABLE IF NOT EXISTS social_posts (
  post_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content       TEXT NOT NULL DEFAULT '',
  media_files   JSONB NOT NULL DEFAULT '[]'::jsonb,
  post_type     VARCHAR(16) NOT NULL DEFAULT 'text',
  visibility    VARCHAR(20) NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public','followers','mutual','close_friends','custom','only_me')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_social_posts_user_time ON social_posts (user_id, created_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS social_stories (
  story_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_url   TEXT,
  content     VARCHAR(500) NOT NULL DEFAULT '',
  visibility  VARCHAR(20) NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public','followers','mutual','close_friends','custom','only_me')),
  highlighted BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_statuses (
  status_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status_text VARCHAR(180) NOT NULL DEFAULT '',
  media_url   TEXT,
  visibility  VARCHAR(20) NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public','followers','mutual','close_friends','custom','only_me')),
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS close_friends (
  user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  close_friend_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, close_friend_user_id)
);

CREATE TABLE IF NOT EXISTS custom_visibility_lists (
  content_id       UUID NOT NULL,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  allowed_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (content_id, user_id)
);

CREATE TABLE IF NOT EXISTS muted_users (
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muted_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mute_posts    BOOLEAN NOT NULL DEFAULT FALSE,
  mute_stories  BOOLEAN NOT NULL DEFAULT FALSE,
  mute_statuses BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, muted_user_id)
);

CREATE TABLE IF NOT EXISTS blocked_users (
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, blocked_user_id)
);

CREATE TABLE IF NOT EXISTS post_interactions (
  interaction_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id          UUID NOT NULL REFERENCES social_posts(post_id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interaction_type VARCHAR(16) NOT NULL CHECK (interaction_type IN ('like','comment')),
  text             TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

/* 18. UNIFIED SINGLE CURRENCY: LOBBY GOLD & SAFE 1:1 MIGRATION */
CREATE TABLE IF NOT EXISTS lobby_gold_accounts (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance     BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lobby_gold_transactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tx_type       VARCHAR(48) NOT NULL,
  amount        BIGINT NOT NULL,
  prev_balance  BIGINT NOT NULL CHECK (prev_balance >= 0),
  new_balance   BIGINT NOT NULL CHECK (new_balance >= 0),
  ref_id        VARCHAR(128),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lobby_gold_tx_user_time ON lobby_gold_transactions (user_id, created_at DESC);

-- Safe, idempotent 1:1 migration from legacy gold_accounts into unified lobby_gold_accounts
INSERT INTO lobby_gold_accounts (user_id, balance, updated_at)
SELECT user_id, balance::BIGINT, NOW()
FROM gold_accounts
ON CONFLICT (user_id) DO NOTHING;

/* 19. SOCIAL USER DISCOVER, COMPATIBILITY, CHAT INVITES & MEET FRIEND */
CREATE TABLE IF NOT EXISTS social_games (
  game_id     VARCHAR(32) PRIMARY KEY,
  name        VARCHAR(64) NOT NULL,
  icon        VARCHAR(16) NOT NULL,
  category_id VARCHAR(32) NOT NULL REFERENCES room_categories(category_id),
  color_hex   VARCHAR(16) NOT NULL
);

CREATE TABLE IF NOT EXISTS user_game_preferences (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id     VARCHAR(32) NOT NULL REFERENCES social_games(game_id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, game_id)
);

CREATE INDEX IF NOT EXISTS idx_user_game_prefs_game ON user_game_preferences (game_id, user_id);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_id VARCHAR(32) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, interest_id)
);

CREATE TABLE IF NOT EXISTS social_chat_invites (
  invite_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_type   VARCHAR(24) NOT NULL CHECK (invite_type IN ('discover_invite','meet_friend')),
  from_user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id       VARCHAR(32) NOT NULL REFERENCES social_games(game_id),
  room_id       UUID NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
  message       TEXT NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','expired')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at    TIMESTAMPTZ NOT NULL,
  responded_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_social_invites_to_status ON social_chat_invites (to_user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_invites_from_time ON social_chat_invites (from_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS social_compatibility_cache (
  viewer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score_percent  SMALLINT CHECK (score_percent BETWEEN 0 AND 100),
  common_games   JSONB NOT NULL DEFAULT '[]'::jsonb,
  common_rooms   JSONB NOT NULL DEFAULT '[]'::jsonb,
  mutual_count   INT NOT NULL DEFAULT 0,
  reason_text    VARCHAR(200) NOT NULL DEFAULT '',
  computed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (viewer_user_id, target_user_id)
);

/* 20. SOCIAL FEED ECOSYSTEM: HASHTAGS, LIKES, REPLIES, MEET REQUESTS & STATUS VIEWERS */
CREATE TABLE IF NOT EXISTS social_hashtags (
  tag         VARCHAR(32) PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_hashtag_interests (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tag         VARCHAR(32) NOT NULL REFERENCES social_hashtags(tag) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tag)
);

CREATE TABLE IF NOT EXISTS post_hashtags (
  post_id     UUID NOT NULL REFERENCES social_posts(post_id) ON DELETE CASCADE,
  tag         VARCHAR(32) NOT NULL REFERENCES social_hashtags(tag) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag)
);

CREATE INDEX IF NOT EXISTS idx_post_hashtags_tag ON post_hashtags (tag, post_id);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id     UUID NOT NULL REFERENCES social_posts(post_id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS post_comments (
  comment_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id           UUID NOT NULL REFERENCES social_posts(post_id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_comment_id UUID REFERENCES post_comments(comment_id) ON DELETE CASCADE,
  body              VARCHAR(500) NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_post_comments_post_time ON post_comments (post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS meet_requests (
  request_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id       UUID REFERENCES social_posts(post_id) ON DELETE SET NULL,
  message       VARCHAR(240) NOT NULL DEFAULT '',
  status        VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_meet_requests_to_status ON meet_requests (to_user_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS status_viewers (
  status_id   UUID NOT NULL REFERENCES user_statuses(status_id) ON DELETE CASCADE,
  viewer_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (status_id, viewer_id)
);

-- 21. Game Account Listing Marketplace (NO sale price field, Loby Gold publication fee only)
CREATE TABLE IF NOT EXISTS marketplace_packages (
  package_id      VARCHAR(32) PRIMARY KEY,
  label           VARCHAR(64) NOT NULL,
  duration_hours  INTEGER NOT NULL CHECK (duration_hours >= 1 AND duration_hours <= 720),
  fee_gold        INTEGER NOT NULL CHECK (fee_gold >= 0),
  badge           VARCHAR(32) NOT NULL DEFAULT '',
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_game_policies (
  game_id      VARCHAR(40) PRIMARY KEY,
  name         VARCHAR(64) NOT NULL,
  icon         VARCHAR(16) NOT NULL DEFAULT '🎮',
  allowed      BOOLEAN NOT NULL DEFAULT TRUE,
  policy_note  VARCHAR(240) NOT NULL DEFAULT '',
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_listings (
  listing_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title                  VARCHAR(80) NOT NULL,
  game_id                VARCHAR(40) NOT NULL REFERENCES marketplace_game_policies(game_id),
  game_name              VARCHAR(64) NOT NULL,
  description            VARCHAR(5000) NOT NULL,
  cover_index            SMALLINT NOT NULL DEFAULT 0,
  package_id             VARCHAR(32) NOT NULL REFERENCES marketplace_packages(package_id),
  duration_hours         INTEGER NOT NULL,
  fee_gold_paid          INTEGER NOT NULL,
  status                 VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','unpublished','hidden','removed')),
  featured               BOOLEAN NOT NULL DEFAULT FALSE,
  views_count            INTEGER NOT NULL DEFAULT 0,
  report_count           INTEGER NOT NULL DEFAULT 0,
  terms_accepted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expiring_soon_notified BOOLEAN NOT NULL DEFAULT FALSE,
  expired_notified       BOOLEAN NOT NULL DEFAULT FALSE,
  published_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at             TIMESTAMPTZ NOT NULL,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mkt_listings_status_exp ON marketplace_listings (status, expires_at);
CREATE INDEX IF NOT EXISTS idx_mkt_listings_game_status ON marketplace_listings (game_id, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_mkt_listings_seller ON marketplace_listings (seller_id, status, published_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_listing_photos (
  photo_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id   UUID NOT NULL REFERENCES marketplace_listings(listing_id) ON DELETE CASCADE,
  sort_order   SMALLINT NOT NULL CHECK (sort_order >= 0 AND sort_order < 10),
  photo_sha256 CHAR(64) NOT NULL,
  photo_ref    TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (listing_id, photo_sha256)
);

CREATE TABLE IF NOT EXISTS marketplace_listing_hashtags (
  listing_id  UUID NOT NULL REFERENCES marketplace_listings(listing_id) ON DELETE CASCADE,
  hashtag     VARCHAR(32) NOT NULL,
  PRIMARY KEY (listing_id, hashtag)
);

CREATE INDEX IF NOT EXISTS idx_mkt_hashtags_tag ON marketplace_listing_hashtags (hashtag);

CREATE TABLE IF NOT EXISTS marketplace_listing_reports (
  report_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id   UUID NOT NULL REFERENCES marketplace_listings(listing_id) ON DELETE CASCADE,
  reporter_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason       VARCHAR(64) NOT NULL,
  details      VARCHAR(600) NOT NULL DEFAULT '',
  status       VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','dismissed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_tx_log (
  tx_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  listing_id      UUID REFERENCES marketplace_listings(listing_id) ON DELETE SET NULL,
  tx_type         VARCHAR(32) NOT NULL,
  amount_gold     INTEGER NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_moderation_logs (
  log_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  listing_id  UUID NOT NULL REFERENCES marketplace_listings(listing_id) ON DELETE CASCADE,
  action      VARCHAR(16) NOT NULL CHECK (action IN ('hide','remove','restore','warn')),
  note        VARCHAR(400) NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_drafts (
  draft_id             VARCHAR(64) PRIMARY KEY,
  user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version              INTEGER NOT NULL DEFAULT 1,
  title                VARCHAR(80) NOT NULL DEFAULT '',
  game_id              VARCHAR(40) NOT NULL DEFAULT 'pubg_mobile',
  custom_game_name     VARCHAR(50) NOT NULL DEFAULT '',
  hashtags_text        VARCHAR(500) NOT NULL DEFAULT '',
  description          VARCHAR(5000) NOT NULL DEFAULT '',
  cover_index          SMALLINT NOT NULL DEFAULT 0,
  package_id           VARCHAR(32) NOT NULL DEFAULT 'pkg_48h',
  terms_accepted       BOOLEAN NOT NULL DEFAULT FALSE,
  step                 SMALLINT NOT NULL DEFAULT 1,
  published_listing_id UUID REFERENCES marketplace_listings(listing_id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mkt_drafts_user_updated ON marketplace_drafts (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_draft_photos (
  photo_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id     VARCHAR(64) NOT NULL REFERENCES marketplace_drafts(draft_id) ON DELETE CASCADE,
  sort_order   SMALLINT NOT NULL CHECK (sort_order >= 0 AND sort_order < 10),
  photo_sha256 CHAR(64) NOT NULL,
  photo_ref    TEXT NOT NULL,
  upload_state VARCHAR(16) NOT NULL DEFAULT 'uploaded' CHECK (upload_state IN ('uploaded','pending','failed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (draft_id, photo_sha256)
);

-- Least-privilege grants
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON users, user_sessions, conversations, conversation_participants, private_media, verification_tokens, password_reset_tokens, recovery_codes, passkey_credentials, security_notifications, e2ee_devices, e2ee_one_time_prekeys, encrypted_attachments, idempotency_keys, webhook_events, withdrawal_requests, admin_approvals, play_purchases, global_languages, global_currencies, fx_rates, regional_coin_prices, user_global_preferences, payment_orders, gift_categories, gifts, couple_proposals, couple_relationships, geo_regions, user_league_scores, user_badges, social_clubs, social_events, anti_spam_flags, room_categories, chat_rooms, room_participants, room_backgrounds, user_background_inventory, room_moderation_states, room_locked_seats, gold_accounts, reports, report_assignments, moderation_notes, moderation_actions, moderation_roles, moderation_notifications, avatar_products, user_avatars, user_avatar_inventory, avatar_combinations, user_profile_photos, level_rewards, follows, follow_requests, social_posts, social_stories, user_statuses, close_friends, custom_visibility_lists, muted_users, blocked_users, post_interactions, lobby_gold_accounts, social_games, user_game_preferences, user_interests, social_chat_invites, social_compatibility_cache, social_hashtags, user_hashtag_interests, post_hashtags, post_likes, post_comments, meet_requests, status_viewers, marketplace_packages, marketplace_game_policies, marketplace_listings, marketplace_listing_photos, marketplace_listing_hashtags, marketplace_listing_reports, marketplace_drafts, marketplace_draft_photos TO vexona_app;
GRANT SELECT, INSERT ON encrypted_messages, ledger_entries, security_audit_log, gift_transactions, league_snapshots, room_events, gold_transactions, moderation_audit_logs, user_xp_events, lobby_gold_transactions, marketplace_tx_log, marketplace_moderation_logs TO vexona_app; -- Append-only (no UPDATE/DELETE)

-- ─── Permanent Feed Photo Credits (50 TL = 5 credits, never expire) & 30-day Photo TTL ───
CREATE TABLE IF NOT EXISTS user_photo_credit_wallets (
  user_id         VARCHAR(64) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance         INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  total_purchased INTEGER NOT NULL DEFAULT 0 CHECK (total_purchased >= 0),
  total_used      INTEGER NOT NULL DEFAULT 0 CHECK (total_used >= 0),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS photo_credit_ledger (
  id              VARCHAR(64) PRIMARY KEY,
  user_id         VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_type      VARCHAR(16) NOT NULL CHECK (entry_type IN ('purchase','spend','rollback')),
  delta           INTEGER NOT NULL,
  balance_after   INTEGER NOT NULL CHECK (balance_after >= 0),
  ref_id          VARCHAR(64),
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  amount_minor    INTEGER NOT NULL DEFAULT 0,
  currency        VARCHAR(8) NOT NULL DEFAULT 'TRY',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_photo_credit_ledger_user ON photo_credit_ledger (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS feed_posts (
  id              VARCHAR(64) PRIMARY KEY,
  user_id         VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text_content    TEXT NOT NULL DEFAULT '',
  hashtags        JSONB NOT NULL DEFAULT '[]'::jsonb,
  visibility      VARCHAR(24) NOT NULL DEFAULT 'followers',
  idempotency_key VARCHAR(128) UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS feed_post_photos (
  id            VARCHAR(64) PRIMARY KEY,
  post_id       VARCHAR(64) NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  user_id       VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sort_order    SMALLINT NOT NULL CHECK (sort_order >= 0 AND sort_order < 5),
  photo_ref     TEXT NOT NULL,
  published_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  deleted_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_feed_post_photos_expiry ON feed_post_photos (expires_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_feed_post_photos_user ON feed_post_photos (user_id, published_at DESC) WHERE deleted_at IS NULL;
