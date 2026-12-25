-- ==========================================================================
-- AAYREK Interiors — Supabase Postgres Schema
-- Run once (idempotent) or auto-applied by server.py on startup.
--
-- Security:
--   - RLS is ENABLED on every table with NO anon/authenticated policies.
--   - Only the backend server (postgres role via DATABASE_URL) accesses data.
--   - Never expose DATABASE_URL in frontend JS or commit .env to Git.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS admins (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    admin_id BIGINT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_admin_id ON sessions(admin_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS leads (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quote_id TEXT UNIQUE NOT NULL,
    source TEXT NOT NULL DEFAULT 'calculator',
    stage TEXT NOT NULL DEFAULT 'HOME_ONLY',
    status TEXT NOT NULL DEFAULT 'New',
    priority TEXT NOT NULL DEFAULT 'Medium',
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT 'Hyderabad',
    whatsapp_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
    bhk_label TEXT NOT NULL DEFAULT '',
    size_sqft INTEGER NOT NULL DEFAULT 0,
    rooms_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    package_name TEXT NOT NULL DEFAULT '',
    package_price_mark TEXT NOT NULL DEFAULT '',
    home_rooms_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    kitchen_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    wardrobe_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    home_estimate_range TEXT NOT NULL DEFAULT '',
    estimate_range TEXT NOT NULL DEFAULT '',
    estimated_value NUMERIC(14, 2) NOT NULL DEFAULT 0,
    wardrobe_count INTEGER NOT NULL DEFAULT 0,
    wardrobe_height TEXT NOT NULL DEFAULT '',
    wardrobe_type TEXT NOT NULL DEFAULT '',
    finish_label TEXT NOT NULL DEFAULT '',
    core_label TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    specs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    submitted_at TEXT NOT NULL DEFAULT '',
    admin_notes TEXT NOT NULL DEFAULT '',
    follow_up_date TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage);

CREATE TABLE IF NOT EXISTS lead_activities (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lead_id BIGINT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lead_activities_lead ON lead_activities(lead_id, created_at DESC);

CREATE TABLE IF NOT EXISTS hero_slides (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title TEXT NOT NULL,
    meta TEXT NOT NULL DEFAULT '',
    alt_text TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hero_slides_active_order ON hero_slides(is_active, sort_order ASC, id DESC);

-- Home page photos uploaded in the admin panel (hosts clear their own disk on every deploy)
CREATE TABLE IF NOT EXISTS hero_images (
    name TEXT PRIMARY KEY,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Complete backup / database store of all site images under assets/images/
CREATE TABLE IF NOT EXISTS site_images (
    path TEXT PRIMARY KEY,
    category TEXT NOT NULL DEFAULT 'general',
    content_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    data BYTEA NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_images_category ON site_images(category);

-- Editable pricing rules & rates managed from the Admin Pricing console
CREATE TABLE IF NOT EXISTS pricing_config (
    id TEXT PRIMARY KEY,
    config_json JSONB NOT NULL,
    updated_by TEXT NOT NULL DEFAULT 'system',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security on all public tables (deny public PostgREST access)
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE hero_slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE hero_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_config ENABLE ROW LEVEL SECURITY;
