declare module "lunar-javascript" {
  interface EightChar {
    getYear(): string;
    getMonth(): string;
    getDay(): string;
    getTime(): string;
    getMingGong(): string; // 命宮
    getTaiYuan(): string; // 胎元
    getTaiXi(): string; // 胎息
  }
  interface JieQi {
    getSolar(): Solar;
  }
  interface Lunar {
    getEightChar(): EightChar;
    getYearInGanZhi(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getNextJie(): JieQi;
    getPrevJie(): JieQi;
    getMonth(): number; // lunar month number (negative = leap month)
    getDay(): number; // lunar day-of-month number
    getJieQiTable(): Record<string, Solar>; // e.g. ["立春"] = the 立春 instant of this lunar year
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
  }
  export const LunarUtil: { NAYIN: Record<string, string> };
  export const Solar: {
    fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar;
    fromYmd(year: number, month: number, day: number): Solar;
  };
}
