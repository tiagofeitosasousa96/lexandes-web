CREATE TABLE IF NOT EXISTS demo_sessions (
 owner TEXT PRIMARY KEY NOT NULL CHECK(length(owner)=64),
 expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS demo_sessions_expiry ON demo_sessions(expires_at);
