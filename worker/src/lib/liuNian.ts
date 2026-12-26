// The 流年 in force now (owner 2026-12-26: 查询年份 and the yearly tools default to the current year). A 流年 starts
// at 立春, not on 1 January, as the 虛歲 ages and the 大運 start years already do: from 1 January to 立春 the
// previous 干支 year is still running. 立春 instants are Beijing time (UTC+8), like every 節氣 from lunar-javascript.
import { Solar } from "lunar-javascript";

export function currentLiuNianYear(now: Date = new Date()): number {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const lichun = Solar.fromYmdHms(y, 6, 1, 12, 0, 0).getLunar().getJieQiTable()["立春"];
  const nowSolar = Solar.fromYmdHms(y, bj.getUTCMonth() + 1, bj.getUTCDate(), bj.getUTCHours(), bj.getUTCMinutes(), 0);
  return nowSolar.toYmdHms() < lichun.toYmdHms() ? y - 1 : y;
}
