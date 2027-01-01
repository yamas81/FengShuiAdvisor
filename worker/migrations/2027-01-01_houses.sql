-- 风水第1期 (owner 2027-01-01): a member's houses. The floor plan image lives in R2 (binding FLOORPLANS) under plan_key;
-- overlay = JSON {x, y, scale, rotate, gridW, gridH} for lining the nine palaces up with the plan in the portal.
CREATE TABLE IF NOT EXISTS houses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  face_deg REAL NOT NULL,
  move_in_year INTEGER,
  period INTEGER,
  ti_override INTEGER,            -- NULL = by the 4.5° rule, 0 = 下卦, 1 = 替卦
  resident_ids TEXT,              -- JSON array of family_members.id
  plan_key TEXT,
  plan_type TEXT,
  overlay TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_houses_user ON houses(user_id);
