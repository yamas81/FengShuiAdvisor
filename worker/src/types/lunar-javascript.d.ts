declare module "lunar-javascript" {
  interface EightChar {
    getYear(): string;
    getMonth(): string;
    getDay(): string;
    getTime(): string;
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
  }
  interface Solar {
    getLunar(): Lunar;
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getHour(): number;
    getMinute(): number;
    getSecond(): number;
  }
  export const Solar: {
    fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar;
  };
}
