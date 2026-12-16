CREATE TABLE IF NOT EXISTS demo_rate_limits (
 scope TEXT NOT NULL,
 window_start INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 hits INTEGER NOT NULL CHECK(hits>0),
 PRIMARY KEY(scope,window_start)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS demo_rate_limits_expiry ON demo_rate_limits(expires_at);
