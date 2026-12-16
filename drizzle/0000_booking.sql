CREATE TABLE bookings (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  date TEXT NOT NULL,
  slot TEXT NOT NULL CHECK(slot IN ('09:00','10:00','11:30','14:00','15:30','17:00')),
  service TEXT NOT NULL CHECK(service IN ('Civil','Familia','Laboral','Empresarial','Inmobiliario','General')),
  mode TEXT NOT NULL CHECK(mode IN ('Videollamada','Presencial')),
  created_at INTEGER NOT NULL,
  UNIQUE(owner,date,slot)
);
--> statement-breakpoint
CREATE INDEX bookings_owner_date ON bookings(owner,date);
