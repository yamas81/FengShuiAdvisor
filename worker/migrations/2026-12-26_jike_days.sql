-- 2026-12-26: 通勝 吉日課 (owner: follow the teacher's 基础择日学 steps — ① the book's 吉日課 by 坐山, ② 六十甲子本命,
-- ③ the day's 通勝 details). The rows come from the owner's yearly 蔡炳圳 通書 and are loaded from data/private
-- (never in git) with pipeline/load_jike.py. Run ONCE on the remote D1 before deploying the worker that reads them:
--   npx wrangler d1 execute fengshui-advisor-db --remote --file=migrations/2026-12-26_jike_days.sql
CREATE TABLE IF NOT EXISTS jike_days (
  year INTEGER NOT NULL,      -- 流年 (by 立春) the book page belongs to
  purpose TEXT NOT NULL,      -- 安床 | 移徙 | 开市 | 挂匾 (SELECTION_PURPOSES keys)
  zuo TEXT NOT NULL,          -- 北 | 南 | 東 | 西 (坐), or 全 when the book table is not by 坐山
  date TEXT NOT NULL,         -- YYYY-MM-DD
  hours TEXT NOT NULL,        -- the book's 吉時 branches, e.g. 子卯辰申酉
  grade TEXT NOT NULL,        -- 周堂 grade printed after the hours (制 清 傳 顯 曲), '-' when none
  note TEXT NOT NULL DEFAULT ''  -- 節前 / 節後 / 明星
);
CREATE INDEX IF NOT EXISTS jike_days_lookup ON jike_days (purpose, zuo, date);
-- Months the book leaves empty for a 坐 (煞方不取 / 難覓吉日), shown as a note.
CREATE TABLE IF NOT EXISTS jike_months (
  year INTEGER NOT NULL, purpose TEXT NOT NULL, zuo TEXT NOT NULL, month TEXT NOT NULL, note TEXT NOT NULL
);
