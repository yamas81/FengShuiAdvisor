-- 胎次 (owner 2026-12-28): replaces the 雙胞胎 second-born checkbox with 第一/第二/第三/第四.
-- 1 = first-born or single (normal chart); n = 日柱 moved forward n−1 干支. is_twin_second is kept in sync (birth_order >= 2) for older code.
ALTER TABLE family_members ADD COLUMN birth_order INTEGER NOT NULL DEFAULT 1;
UPDATE family_members SET birth_order = 2 WHERE is_twin_second = 1;
