// 风水鉴定 tab — first tools built from the 2026-07-28 风水 corpus review
// (Docs/previews/fengshui_review_2026-07-28.html). Scope deliberately limited to what that
// review tagged "calculable" with a real, confirmed source and no missing lookup table —
// 玄空飛星排盤 (向盤/山盤), 城門訣, and 天龍八局 all need tables that review flagged as
// missing or OCR-garbled, so they are NOT built here; see Docs/documentation.html handover
// for the up-to-date blocker list rather than guessing at them.

// 正零神水法 (True/Empty Spirit Water) — for a given 元運 period N (1-9), the palace
// carrying number N itself is 正神 (wants a mountain/high ground behind it, not water);
// the palace whose number sums to 10 with N is 零神 (wants water/an opening in front of it).
// Confirmed period-by-period against two independent sources: a handout section header and
// a separate transcript walkthrough of the same worked rule (八運→正神8/零神2；九運→正神9/
// 零神1). Source: 人生贏家理氣風水班_2023 liqi133888.pdf page 187 · 人生贏家理氣風水班/
// Day4-3.mkv ts=00:00:05 · backup/Day4.mp4 ts=02:40:23–02:50:03.
export interface ZhengLingShen {
  period: number;
  zhengShen: number;
  lingShen: number;
}

export function calculateZhengLingShen(period: number): ZhengLingShen {
  if (!Number.isInteger(period) || period < 1 || period > 9) {
    throw new Error("period must be an integer from 1 to 9");
  }
  return { period, zhengShen: period, lingShen: 10 - period };
}

// 三元納氣 (Current-vs-Past-Era Qi) — LOW CONFIDENCE, shown with an explicit UI warning
// rather than presented as fully course-grounded. Only confirmed via a real graded student
// homework's output (99. 分析盘/02. 风水盘/顶级理气作业SG-Dave Lim-204D Punggol
// 20240421.pptx, slides 27-28), not yet located in the teacher's own raw handout text.
// Rule as observed: 年份尾數 1234 = 失運氣 → 見水為凶；年份尾數 6789 = 當運氣 → 見水為吉.
// Years ending in 0 or 5 are not covered by the observed rule — surfaced as "無法判定"
// rather than guessed at.
export interface ThreeEraQi {
  year: number;
  lastDigit: number;
  era: "失運氣" | "當運氣" | "無法判定";
  adviceIfWater: string;
}

export function calculateThreeEraQi(year: number): ThreeEraQi {
  const d = ((year % 10) + 10) % 10;
  if ([1, 2, 3, 4].includes(d)) {
    return { year, lastDigit: d, era: "失運氣", adviceIfWater: "此年若見水（明堂/河流/路口等開闊處），依此規則屬凶，不宜。" };
  }
  if ([6, 7, 8, 9].includes(d)) {
    return { year, lastDigit: d, era: "當運氣", adviceIfWater: "此年若見水（明堂/河流/路口等開闊處），依此規則屬吉，有利納氣。" };
  }
  return { year, lastDigit: d, era: "無法判定", adviceIfWater: "尾數0或5不在目前已確認的規則範圍內，暫不判斷。" };
}

// 風水小貼士合集 (~形煞 checklist) — real, clean handout content (not OCR-ambiguous),
// extracted verbatim-in-substance from 02_风水小贴士合集-居家外局FA (1).pdf. Only 大门篇/
// 明堂篇(含围墙)/马路篇 are fully included, plus 2 of 7 宅相篇 items — 植物篇/五煞篇 and the
// remaining 5 宅相篇 items were not extracted yet in this pass; listed honestly as a
// follow-up rather than padded with guesses. This is reference/content-library material —
// detecting whether a specific item applies to a real property needs a photo or floor plan,
// which this tool does not attempt.
export interface FengshuiTip {
  chapter: string;
  title: string;
  description: string;
}

export const FENGSHUI_TIPS: FengshuiTip[] = [
  // 第一章 大門篇 — page 6-8
  { chapter: "大門篇", title: "雜物堆積，氣場狼藉", description: "大門前雜物堆積，家宅氣場隨之混亂，猶如開口閉口都對著垃圾。大門宜保持明亮整潔，氣場才能變好，心情也隨之愉悅。" },
  { chapter: "大門篇", title: "鞋高過頂，穢氣壓頂", description: "鞋子經常沾染外面的穢氣（公廁、車站、馬路等）。將鞋子放置得比人高，猶如穢氣壓在頭上，也可能讓細菌掉入口鼻，影響健康與運氣。" },
  { chapter: "大門篇", title: "子母大門，關係失衡", description: "大門左右大小不對稱（「子母門」），左邊（龍邊）較大不利女主人，右邊（虎邊）較大不利男主人，也易生夫妻口角。建議只開大門，小門常關。" },
  { chapter: "大門篇", title: "開門見廁，好運全撤", description: "一開大門就見到廁所，旺氣一入宅便被抽水馬桶泄走沖散，好能量白費，觀感上也不佳。" },
  { chapter: "大門篇", title: "廁所壓門，精神折騰", description: "樓上廁所剛好位於大門上方，形成「淋頭水煞」——馬桶U型管積水散發的濕氣，會讓經過大門的家人精神不振。大門需開在吉方才能吸納好風水能量。" },
  // 第二章 明堂篇 — page 10-14
  { chapter: "明堂篇", title: "堂前落淚，財困人累", description: "明堂（房子正前方空間）被用作曬衣處，衣物滴水如落淚，形成「堂前落淚煞」，壓著重物將影響家人財運。建議使用正式曬衣架，改在其他地方晾曬。" },
  { chapter: "明堂篇", title: "逼堂煞，志難伸", description: "正對的房子過於高大逼人，使自家明堂氣勢被壓下，形成「逼堂煞」，家宅難安，事業也易碰阻礙。經常在明堂近門處停車，同樣屬自作煞。" },
  { chapter: "明堂篇", title: "堂前昏暗，陰氣來犯", description: "在明堂加設寬大遮陽棚等，把陽光拒於門外，使明堂陰暗潮濕，影響招財聚氣，開燈也無法解決氣場不流通的問題。" },
  { chapter: "明堂篇", title: "堂前開陽，喜氣洋洋", description: "明堂採光充足即為「開陽」，白天不開燈也不覺昏暗；但需留意勿「過陽」。開陽有利納氣，氣場安穩陰陽調和，才符合吉祥家宅格局。" },
  { chapter: "明堂篇", title: "圍牆尖刺／萬箭穿心煞", description: "圍牆加裝尖刺或玻璃碎片，形成「萬箭穿心煞」（尖刺）或「尖角煞」（碎片），反而更易招致打劫、綁架或牢獄之災。改用電眼、防盜鈴更為理想。" },
  { chapter: "明堂篇", title: "圍牆過高／入囚煞", description: "圍牆建得過高會形成「入囚煞」，每次回家彷彿被囚禁，心理鬱悶，運氣與財氣都難以進入屋內。圍牆高度只需比成人稍高一至兩尺即可。" },
  { chapter: "明堂篇", title: "圍牆龜裂", description: "圍牆若無敲打卻自行龜裂或油漆脫落，代表家宅正受煞氣影響，保護屏障即將被破壞，需盡快修整以免招致厄運。" },
  { chapter: "明堂篇", title: "植物依附圍牆", description: "圍牆被攀藤植物覆蓋，會加重家宅濕氣，逐漸形成「陰煞」，同時「奪宅氣」，令家人多病多痛、口舌不斷。" },
  // 第三章 馬路篇 — page 16-21
  { chapter: "馬路篇", title: "車流匆匆，脾氣爆衝", description: "家宅過於靠近車流量頻密的馬路，猶如「無情水」直來直往，氣場過急混亂，居民易受煞氣干擾，脾氣暴躁，健康也易出問題。也易有「聲煞」。" },
  { chapter: "馬路篇", title: "列車轟隆，氣場渾濁", description: "家宅過於靠近火車或地鐵軌道，鳴笛聲形成「聲煞」使人不得安寧，高速行駛時的急促氣流也易使氣場渾濁、穢氣聚集。" },
  { chapter: "馬路篇", title: "鐮刀煞，精神差", description: "排屋或公寓前出現比平地高的彎曲馬路或高架橋，太靠近則形成拦腰而斬的「鐮刀煞」（腰斬煞），使氣場受阻，居者健康與精神欠佳。可多種樹木以水木之法緩衝。" },
  { chapter: "馬路篇", title: "反弓煞，血光災", description: "家門直對呈弓形彎曲的道路，稱為「反弓煞」，若反弓點正對大門，更可能引發血光之災。可在面向反弓處擺放大型水性植物阻擋煞氣。" },
  { chapter: "馬路篇", title: "開腳水，慾望高", description: "位於長路分岔中心的房子形成「開腳水」，形態如打開雙腿。男性住此易事業受阻，女性則較重慾。可在分流之處種植大樹防煞。" },
  { chapter: "馬路篇", title: "玉帶環腰，有情圍繞", description: "與反弓煞相反的吉格——住宅前有車流量不大的馬路圍繞回旋，欲走還留，形成「有情水」，緩和氣場，有助事業運勢發展。" },
  { chapter: "馬路篇", title: "路沖三要素：車流量、長短、坡度", description: "房子正對丁字路口（路沖）的凶險程度，需綜合三個因素判斷：馬路車流量越大傷害越大；馬路越長越寬冲擊越大；由上往下傾斜的「射箭水」主意外橫禍，直對下坡「牽牛水」則主難聚財、易破財。" },
  // 第四章 宅相篇 — page 24（僅2/7項，其餘5項與第五、六章尚未收錄）
  { chapter: "宅相篇", title: "挨餓屋", description: "房子形態扁瘦又缺乏坚实根基，属「过度招风」宅相，风煞不断冲击下家人情绪易生是非口角，也易「宅瘦人穷」，越住越穷。" },
  { chapter: "宅相篇", title: "屋宅中空", description: "刻意仿古将房子中心设计成天井（并非正确的四合院格局），使房子失去「太極中心」，无法聚气，导致家人感情疏离、是非不断。" },
];
