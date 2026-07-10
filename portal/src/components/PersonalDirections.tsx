import { useState } from "react";
import { getPersonalDirections, type Pillar, type PersonalDirectionsResponse, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";

const COMPASS_AREAS: Record<string, string> = {
  NW: "nw", N: "n", NE: "ne", W: "w", E: "e", SW: "sw", S: "s", SE: "se",
};
const DIRECTION_LABELS: Record<string, string> = {
  N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北",
};

function PillarColumn({ label, pillar }: { label: string; pillar: Pillar }) {
  return (
    <div className="border border-black/10 rounded-lg overflow-hidden">
      <div className="bg-ink text-paper text-xs text-center py-1.5">
        {label} · {pillar.stemTenGod}
      </div>
      <div className="text-center py-2 text-lg font-medium">{pillar.stem}{pillar.branch}</div>
      <div className="border-t border-black/10 divide-y divide-black/5">
        {pillar.hiddenStems.map((hs, i) => (
          <div key={i} className="flex justify-between px-2 py-1 text-xs">
            <span className="opacity-70">{hs.stem}</span>
            <span className="opacity-50">{hs.tenGod}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PersonalDirections() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [result, setResult] = useState<PersonalDirectionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!date) {
      setError("请输入出生日期");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const birthDatetime = `${date}T${time}:00`;
      const r = await getPersonalDirections(birthDatetime, gender === "male");
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
  }

  return (
    <div className="max-w-3xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">個人吉方</h2>
      <p className="text-xs opacity-60 mb-6">输入出生日期、时间与性别，计算八字四柱、贵人驿马桃花文昌方位与八宅24山吉凶方。</p>

      <div className="bg-white border border-black/10 rounded-lg p-5 space-y-3">
        <MemberPicker onSelect={handleMemberSelect} />
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生时间</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs opacity-60 mb-1">性别</label>
          <div className="flex gap-2">
            <button
              onClick={() => setGender("male")}
              className={
                "flex-1 rounded-lg py-2 text-sm border " +
                (gender === "male" ? "bg-seal text-white border-seal" : "border-black/10")
              }
            >
              男
            </button>
            <button
              onClick={() => setGender("female")}
              className={
                "flex-1 rounded-lg py-2 text-sm border " +
                (gender === "female" ? "bg-seal text-white border-seal" : "border-black/10")
              }
            >
              女
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "计算中…" : "计算"}
        </button>
      </div>

      {result && (
        <div className="mt-6 space-y-5">
          {/* 個人資料 */}
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">個人資料</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div><span className="opacity-60">農曆：</span>{result.baziChart.lunarDateStr}</div>
              <div><span className="opacity-60">生肖：</span>{result.baziChart.zodiac}</div>
              <div><span className="opacity-60">貴人：</span>{result.personalDirections.guiRen.join("、")}</div>
              <div><span className="opacity-60">驛馬：</span>{result.personalDirections.yiMa}</div>
              <div><span className="opacity-60">桃花：</span>{result.personalDirections.taoHua}</div>
              <div><span className="opacity-60">文昌：</span>{result.personalDirections.wenChang}</div>
            </div>
          </div>

          {/* 八字圖表 */}
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">八字圖表</p>
            <div className="grid grid-cols-4 gap-2">
              <PillarColumn label="時" pillar={result.baziChart.hour} />
              <PillarColumn label="日" pillar={result.baziChart.day} />
              <PillarColumn label="月" pillar={result.baziChart.month} />
              <PillarColumn label="年" pillar={result.baziChart.year} />
            </div>
          </div>

          {/* 命卦 */}
          <div className="bg-white border border-black/10 rounded-lg p-5 flex items-center gap-5">
            <div className="text-3xl font-semibold text-seal">{result.personalDirections.gua}</div>
            <div>
              <p className="text-sm font-medium">{result.personalDirections.guaStarName}星命</p>
              <p className="text-xs opacity-60">{result.personalDirections.guaTrigram}卦</p>
            </div>
          </div>

          {/* 個人吉凶方配24山 */}
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">個人吉凶方配24山</p>
            <div
              className="grid gap-2 max-w-md mx-auto"
              style={{
                gridTemplateAreas: '"nw n ne" "w center e" "sw s se"',
                gridTemplateColumns: "1fr 1fr 1fr",
              }}
            >
              {Object.entries(result.personalDirections.directions).map(([dir, label]) => {
                const meta = result.directionMeta[label];
                const mountains = result.twentyFourMountains[dir];
                return (
                  <div
                    key={dir}
                    style={{ gridArea: COMPASS_AREAS[dir] }}
                    className={
                      "rounded-lg p-2.5 text-center border " +
                      (meta?.isGood ? "border-jade/40 bg-jade/5" : "border-seal/30 bg-seal/5")
                    }
                  >
                    <p className="text-[11px] font-medium opacity-70">{DIRECTION_LABELS[dir]}</p>
                    <p className="text-[11px] opacity-50">{mountains?.join(" ")}</p>
                    <p className={"text-sm font-medium mt-0.5 " + (meta?.isGood ? "text-jade" : "text-seal")}>
                      {label}
                    </p>
                    <p className="text-[11px] opacity-60">{meta?.star} · {meta?.severity}</p>
                  </div>
                );
              })}
              <div
                style={{ gridArea: "center" }}
                className="rounded-lg p-2.5 text-center border border-gold/40 bg-gold/5 grid place-items-center"
              >
                <p className="text-xs font-medium text-gold">
                  {result.personalDirections.guaStarName}
                  <br />
                  {result.personalDirections.guaTrigram}
                </p>
              </div>
            </div>
          </div>

          {/* 流年九星飛星圖 */}
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">
              {result.annualFlyingStars.year}年 流年九星飛星圖（中宮：{result.annualFlyingStars.centerName}
              {result.annualFlyingStars.center}）
            </p>
            <div
              className="grid gap-2 max-w-md mx-auto"
              style={{
                gridTemplateAreas: '"nw n ne" "w center e" "sw s se"',
                gridTemplateColumns: "1fr 1fr 1fr",
              }}
            >
              {Object.entries(result.annualFlyingStars.palaces).map(([dir, star]) => (
                <div
                  key={dir}
                  style={{ gridArea: COMPASS_AREAS[dir] }}
                  className="rounded-lg p-2.5 text-center border border-black/10"
                >
                  <p className="text-[11px] font-medium opacity-70">{DIRECTION_LABELS[dir]}</p>
                  <p className="text-lg font-semibold text-gold">{star.number}</p>
                  <p className="text-[11px] opacity-60">{star.name}</p>
                </div>
              ))}
              <div
                style={{ gridArea: "center" }}
                className="rounded-lg p-2.5 text-center border border-gold/40 bg-gold/5 grid place-items-center"
              >
                <p className="text-lg font-semibold text-gold">{result.annualFlyingStars.center}</p>
                <p className="text-[11px] opacity-60">{result.annualFlyingStars.centerName}</p>
              </div>
            </div>
          </div>

          {/* 四吉方/四凶方 explanation */}
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">方位吉凶解說</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-jade mb-2">四吉方</p>
                <div className="space-y-2">
                  {Object.entries(result.directionMeta)
                    .filter(([, m]) => m.isGood)
                    .map(([label, m]) => (
                      <div key={label} className="text-xs">
                        <span className="font-medium text-jade">{label}方</span>
                        <span className="opacity-50"> · {m.star}，{m.severity}</span>
                        <p className="opacity-70 mt-0.5">{m.explanation}</p>
                      </div>
                    ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-seal mb-2">四凶方</p>
                <div className="space-y-2">
                  {Object.entries(result.directionMeta)
                    .filter(([, m]) => !m.isGood)
                    .map(([label, m]) => (
                      <div key={label} className="text-xs">
                        <span className="font-medium text-seal">{label}方</span>
                        <span className="opacity-50"> · {m.star}，{m.severity}</span>
                        <p className="opacity-70 mt-0.5">{m.explanation}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>

          {/* 九星吉凶 reference */}
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">九星吉凶（參考）</p>
            <div className="grid sm:grid-cols-3 gap-2">
              {Object.entries(result.nineStars).map(([name, m]) => (
                <div
                  key={name}
                  className={
                    "rounded-lg p-2.5 border text-xs " +
                    (m.isGood ? "border-jade/30 bg-jade/5" : "border-seal/30 bg-seal/5")
                  }
                >
                  <span className={"font-medium " + (m.isGood ? "text-jade" : "text-seal")}>{name}</span>
                  <span className="opacity-50"> · 五行屬{m.element}</span>
                  <p className="opacity-70 mt-0.5">{m.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
