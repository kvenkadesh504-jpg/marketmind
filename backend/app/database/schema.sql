-- SQLite schema for MarketMind AI Day 1 workflow persistence

CREATE TABLE IF NOT EXISTS workflow_runs (
    run_id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    business_name TEXT NOT NULL,
    campaign_goal TEXT NOT NULL,
    total_budget REAL NOT NULL,
    campaign_duration_days INTEGER NOT NULL,
    approval_status TEXT NOT NULL,
    workflow_status TEXT NOT NULL,
    data_status TEXT NOT NULL,
    state_json TEXT NOT NULL,
    final_report_json TEXT NOT NULL,
    errors_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_outputs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id TEXT NOT NULL,
    agent_order INTEGER NOT NULL,
    agent_id TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    status TEXT NOT NULL,
    output_json TEXT NOT NULL,
    executed_at TEXT NOT NULL,
    FOREIGN KEY (run_id) REFERENCES workflow_runs(run_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_agent_outputs_run_id ON agent_outputs (run_id);

CREATE TABLE IF NOT EXISTS campaign_briefs (
    campaign_id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    business_name TEXT NOT NULL,
    industry TEXT NOT NULL,
    location TEXT NOT NULL,
    location_metadata_json TEXT,
    product_or_offer TEXT NOT NULL,
    target_audience TEXT NOT NULL,
    campaign_goal TEXT NOT NULL,
    total_budget REAL NOT NULL,
    campaign_duration_days INTEGER NOT NULL,
    target_conversions INTEGER NOT NULL,
    brand_tone TEXT NOT NULL,
    primary_conversion TEXT NOT NULL,
    secondary_conversion TEXT NOT NULL,
    approved_claims_json TEXT NOT NULL,
    prohibited_claims_json TEXT NOT NULL,
    custom_brand_notes TEXT NOT NULL,
    analysis_json TEXT,
    analysis_source TEXT,
    analysis_error TEXT
);
