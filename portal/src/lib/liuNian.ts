// The 流年 in force now (owner 2026-12-26: 查询年份 defaults to the current year). A 流年 starts at 立春, not on
// 1 January (same convention as the worker's lib/liuNian.ts, the 虛歲 ages and the 大運 start years). The portal has
// no lunar-javascript, so the 立春 instants (Beijing time) are listed here, generated from lunar-javascript.
const LICHUN: Record<number, string> = {
  2020: "2020-02-04 17:03", 2021: "2021-02-03 22:58", 2022: "2022-02-04 04:50", 2023: "2023-02-04 10:42", 2024: "2024-02-04 16:27",
  2025: "2025-02-03 22:10", 2026: "2026-02-04 04:02", 2027: "2027-02-04 09:46", 2028: "2028-02-04 15:31", 2029: "2029-02-03 21:20",
  2030: "2030-02-04 03:08", 2031: "2031-02-04 08:58", 2032: "2032-02-04 14:48", 2033: "2033-02-03 20:41", 2034: "2034-02-04 02:41",
  2035: "2035-02-04 08:31", 2036: "2036-02-04 14:19", 2037: "2037-02-03 20:11", 2038: "2038-02-04 02:03", 2039: "2039-02-04 07:52",
  2040: "2040-02-04 13:39", 2041: "2041-02-03 19:25", 2042: "2042-02-04 01:12", 2043: "2043-02-04 06:58", 2044: "2044-02-04 12:44",
  2045: "2045-02-03 18:36", 2046: "2046-02-04 00:31", 2047: "2047-02-04 06:18", 2048: "2048-02-04 12:04", 2049: "2049-02-03 17:53",
  2050: "2050-02-03 23:43",
};

export function currentLiuNianYear(now: Date = new Date()): number {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${y}-${p(bj.getUTCMonth() + 1)}-${p(bj.getUTCDate())} ${p(bj.getUTCHours())}:${p(bj.getUTCMinutes())}`;
  const lichun = LICHUN[y] ?? `${y}-02-04 12:00`;
  return stamp < lichun ? y - 1 : y;
}
