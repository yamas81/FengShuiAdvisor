-- 风水: multi-storey houses (owner 2027-01-01; course homework: 「楼上一张，楼下一张」). The house row is the first floor
-- (level_name, default 「1楼」); each extra floor has its own floor plan (R2 plans/<user>/<house>/<level>) and 九宫 overlay,
-- and shares the house's 宅盤 (same facing).
ALTER TABLE houses ADD COLUMN level_name TEXT;
CREATE TABLE IF NOT EXISTS house_levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  house_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  plan_key TEXT,
  plan_type TEXT,
  overlay TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_house_levels_house ON house_levels(house_id);
