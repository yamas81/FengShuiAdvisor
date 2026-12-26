declare module "lunar-javascript" {
  interface EightChar {
    getYear(): string;
    getMonth(): string;
    getDay(): string;
    getTime(): string;
    getMingGong(): string; // 命宮
    getTaiYuan(): string; // 胎元
    getTaiXi(): string; // 胎息
    getYun(gender: number, sect?: number): Yun; // 1 = male, 0 = female
  }
  interface Yun {
    getStartSolar(): Solar; // exact 起運 date
  }
  interface JieQi {
    getSolar(): Solar;
    getName(): string;
  }
  interface Lunar {
    getEightChar(): EightChar;
    getSolar(): Solar;
    getYearInGanZhi(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getNextJie(): JieQi;
    getPrevJie(): JieQi;
    getPrevQi(): JieQi; // the latest 中氣 at or before this moment
    getMonth(): number; // lunar month number (negative = leap month)
    getDay(): number; // lunar day-of-month number
    getJieQiTable(): Record<string, Solar>; // e.g. ["立春"] = the 立春 instant of this lunar year
    // 每日通勝 (dailyCalendar.ts)
    getYearInGanZhiExact(): string;
    getMonthInGanZhiExact(): string;
    getDayInGanZhiExact(): string;
    getDayYi(): string[]; // 通書 宜
    getDayJi(): string[]; // 通書 忌
    getJieQi(): string; // 節氣 falling on this day, or ""
    getXiu(): string; // 二十八宿
    getDayPositionXiDesc(): string;
    getDayPositionCaiDesc(): string;
    getDayPositionYangGuiDesc(): string;
    getDayTianShen(): string; // 值神 (青龍/明堂/…)
    getDayTianShenType(): string; // 黃道 / 黑道
    getTimes(): LunarTime[]; // 13 時辰: 早子 … 亥, 晚子
  }
  interface LunarTime {
    getZhi(): string;
    getGan(): string;
    getGanZhi(): string;
    getTianShen(): string;
    getTianShenType(): string; // 黃道 / 黑道
    getMinHm(): string;
    getMaxHm(): string;
  }
  interface Solar {
    getLunar(): Lunar;
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getHour(): number;
    getMinute(): number;
    getSecond(): number;
    toYmdHms(): string;
    getWeek(): number; // 0 = Sunday
  }
  export const Lunar: { fromYmd(year: number, month: number, day: number): Lunar };
  export const LunarUtil: { NAYIN: Record<string, string> };
  // 流年總覽 (yearOverview.ts): the almanac's 「幾龍治水・幾牛耕田・幾日得金」 for a lunar year
  export const LunarYear: {
    fromYear(year: number): { getZhiShui(): string; getGengTian(): string; getDeJin(): string };
  };
  export const Solar: {
    fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar;
    fromYmd(year: number, month: number, day: number): Solar;
  };
}
