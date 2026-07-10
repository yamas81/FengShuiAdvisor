declare module "lunar-javascript" {
  interface EightChar {
    getYear(): string;
    getDay(): string;
  }
  interface Lunar {
    getEightChar(): EightChar;
  }
  interface Solar {
    getLunar(): Lunar;
  }
  export const Solar: {
    fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar;
  };
}
