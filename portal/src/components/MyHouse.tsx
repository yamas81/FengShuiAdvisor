// 风水第1期 「我的房子」 (owner 2027-01-01; layout preview Docs/previews/fengshui_house_layout_2027-01-01.html, owner OK).
// Upload a floor plan (R2, private), set the facing degrees + 入伙 year + residents, line the nine palaces up with the plan,
// and read every palace in plain words. All numbers come from the worker (lib/xuankongChart.ts, lib/houseReading.ts).
// The nine-palace grid follows the house (九宮格 on the house outline): the facing palace sits on the door side.
import { useEffect, useRef, useState } from "react";
import {
  createHouse, createHouseLevel, deleteHouse, deleteHouseLevel, getHouseChart, housePlanUrl, listHouses, listMembers, updateHouse, updateHouseLevel, uploadHousePlan,
  type FamilyMember, type House, type HouseLevel as HouseLevelT, type HouseOverlay, type HouseReading,
} from "../lib/api";
import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";
import { currentLiuNianYear } from "../lib/liuNian";
import YearPicker from "./YearPicker";

const MT = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];
const TRI_OF: Record<string, number> = { 壬: 1, 子: 1, 癸: 1, 丑: 8, 艮: 8, 寅: 8, 甲: 3, 卯: 3, 乙: 3, 辰: 4, 巽: 4, 巳: 4, 丙: 9, 午: 9, 丁: 9, 未: 2, 坤: 2, 申: 2, 庚: 7, 酉: 7, 辛: 7, 戌: 6, 乾: 6, 亥: 6 };
const mountainOf = (d: number) => MT[Math.floor((((d % 360) + 360 + 7.5) % 360) / 15)];
/** compass order (clockwise from north) and the screen cells clockwise from top-left */
const COMPASS = [1, 8, 3, 4, 9, 2, 7, 6];
const CELLS: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
const SIDE_CELL = [5, 7, 1, 3]; // facing side: bottom, left, top, right
const SIDE_LABEL: [string, string][] = [["下", "bottom"], ["左", "left"], ["上", "top"], ["右", "right"]];
const DEFAULT_OVERLAY: HouseOverlay = { x: 10, y: 10, w: 80, h: 80, side: 0 };
const STAR_EL: Record<number, string> = { 1: "water", 2: "earth", 3: "wood", 4: "wood", 5: "earth", 6: "metal", 7: "metal", 8: "earth", 9: "fire" };
const EL_CLS: Record<string, string> = {
  wood: "text-[#2e7d32] dark:text-[#81c784]", fire: "text-[#c62828] dark:text-[#ef9a9a]", earth: "text-[#8d6e3f] dark:text-[#d7b77f]",
  metal: "text-[#a87a05] dark:text-[#f0c75e]", water: "text-[#1565c0] dark:text-[#90caf9]",
};
const STRONG = (s: string) => (s === "旺" ? "text-[#2e7d32] dark:text-[#81c784]" : s === "生" ? "text-[#558b2f] dark:text-[#aed581]" : s === "五黃" ? "text-seal" : "");
const PATTERN_PLAIN: Record<string, [string, string]> = {
  旺山旺向: ["最好的格局：旺的山星在屋后（坐）、旺的向星在门前（向），人丁和钱财都好。", "The best layout: the strong people star sits at the back and the strong money star at the front."],
  上山下水: ["旺星的位置颠倒了：钱财和人丁都比较容易不顺，要靠屋外的山和水来补救。", "The strong stars are the wrong way round: money and people luck need help from the outside landscape."],
  雙星到向: ["两颗旺星都在门前：利钱财；门前宜开阔见水，也宜有高楼或山来补人丁。", "Both strong stars at the front: good for money; open space in front helps, and something tall there supports people luck."],
  雙星到坐: ["两颗旺星都在屋后：利人丁健康；屋后宜有靠山，也宜见水来补钱财。", "Both strong stars at the back: good for health and family; solid backing behind helps, and water there supports money."],
  山星伏吟: ["五黄入中宫：中宫保持安静整洁；屋外山水位置对、没有形煞时影响不大。", "The 5 star is in the centre: keep the centre calm and tidy; with a good setting outside it does little harm."],
  山星反吟: ["五黄入中宫：中宫保持安静整洁；屋外山水位置对、没有形煞时影响不大。", "The 5 star is in the centre: keep the centre calm and tidy; with a good setting outside it does little harm."],
  向星伏吟: ["五黄入中宫：中宫保持安静整洁；屋外山水位置对、没有形煞时影响不大。", "The 5 star is in the centre: keep the centre calm and tidy; with a good setting outside it does little harm."],
  向星反吟: ["五黄入中宫：中宫保持安静整洁；屋外山水位置对、没有形煞时影响不大。", "The 5 star is in the centre: keep the centre calm and tidy; with a good setting outside it does little harm."],
  山星入囚: ["当运的山星困在中宫：人丁健康方面要多留意。", "The period's people star is stuck in the centre: watch health and family matters."],
  向星入囚: ["当运的向星困在中宫：钱财方面会受影响。", "The period's money star is stuck in the centre: money is affected."],
};
const card = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-2xl p-4";
const input = "w-full bg-paper text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#2e6b4f]";

type Layers = { stars: boolean; year: boolean; sha: boolean; people: boolean; ring: boolean; lines: boolean; fix: boolean };

function PlanStage({ reading, planUrl, fade, overlay, setOverlay, adjusting, layers, selected, onSelect }: {
  reading: HouseReading; planUrl: string | null; fade: number; overlay: HouseOverlay; setOverlay: (o: HouseOverlay) => void;
  adjusting: boolean; layers: Layers; selected: number | null; onSelect: (n: number) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "resize"; sx: number; sy: number; o: HouseOverlay } | null>(null);
  const kFace = COMPASS.indexOf(TRI_OF[reading.face]);
  const place: Record<number, [number, number]> = { 5: [1, 1] };
  COMPASS.forEach((p, k) => (place[p] = CELLS[(SIDE_CELL[overlay.side] + k - kFace + 16) % 8]));
  const byN = Object.fromEntries(reading.palaces.map((p) => [p.n, p]));

  function down(e: React.PointerEvent, mode: "move" | "resize") {
    if (!adjusting) return;
    e.preventDefault(); e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, o: overlay };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current, box = boxRef.current?.getBoundingClientRect();
    if (!d || !box) return;
    const dx = ((e.clientX - d.sx) / box.width) * 100, dy = ((e.clientY - d.sy) / box.height) * 100;
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    if (d.mode === "move") setOverlay({ ...d.o, x: clamp(d.o.x + dx, -20, 100 - d.o.w + 20), y: clamp(d.o.y + dy, -20, 100 - d.o.h + 20) });
    else setOverlay({ ...d.o, w: clamp(d.o.w + dx, 15, 140), h: clamp(d.o.h + dy, 15, 140) });
  }
  const up = () => (drag.current = null);

  // 24 山 ring and lines, centred on the grid's centre (the house's 太極): the facing bearing points at the door side
  const sideAngle = [180, 270, 0, 90][overlay.side];
  const cx = overlay.x + overlay.w / 2, cy = overlay.y + overlay.h / 2;
  const rad = (deg: number) => ((deg - reading.faceDeg + sideAngle) * Math.PI) / 180;
  const ray = (deg: number, r: number): [number, number] => [cx + r * Math.sin(rad(deg)), cy - r * Math.cos(rad(deg))];
  // owner 2027-01-01: 「show 24山的虚线」: 24 dashed borders between mountains (every 15°, at ±7.5° of each mountain's
  // centre), heavier on the 8 trigram borders (22.5° + 45°k), plus the measured 坐向 line in gold
  const lines = layers.lines && (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {MT.map((_, i) => {
        const deg = i * 15 + 7.5, [x0, y0] = ray(deg, 7), [x, y] = ray(deg, 150), gua = (i + 2) % 3 === 0;
        return <line key={i} x1={x0} y1={y0} x2={x} y2={y} vectorEffect="non-scaling-stroke"
          className={gua ? "stroke-[#6b4f0c] dark:stroke-[#e0c070]" : "stroke-black/60 dark:stroke-white/60"} strokeWidth={gua ? 1.6 : 1.1} strokeDasharray={gua ? "6 4" : "3 4"} />;
      })}
      {[0, 180].map((d) => { const [x0, y0] = ray(reading.faceDeg + d, 7), [x1, y1] = ray(reading.faceDeg + d, 150);
        return <line key={d} x1={x0} y1={y0} x2={x1} y2={y1} vectorEffect="non-scaling-stroke" className="stroke-[#a9781a] dark:stroke-[#c9a24a]" strokeWidth={2.2} />; })}
    </svg>
  );
  const ring = layers.ring && MT.map((m, i) => {
    const [lx, ly] = ray(i * 15, 47);
    const isF = m === reading.face, isS = m === reading.sit;
    return (
      <span key={m} className={"absolute -translate-x-1/2 -translate-y-1/2 text-[11px] [paint-order:stroke] [-webkit-text-stroke:3px_rgba(255,255,255,.85)] dark:[-webkit-text-stroke:3px_rgba(0,0,0,.8)] " + (isF ? "font-bold text-[#8a6d1f] dark:text-[#f0c75e]" : isS ? "font-bold text-[#2e6b4f] dark:text-[#a5d6a7]" : "font-semibold text-ink/80 dark:text-paper/90")}
        style={{ left: `${lx}%`, top: `${ly}%` }}>{m}</span>
    );
  });

  return simplify(
    <div ref={boxRef} className="relative w-full aspect-square rounded-xl overflow-hidden bg-paper dark:bg-ink select-none touch-none"
      onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {!planUrl && <div className="absolute inset-x-0 bottom-1 text-[11px] opacity-50 text-center px-6">{tr("还没有户型图：先用下面的九宫看看，上传后再对齐。", "No floor plan yet: here is the nine-palace grid on its own; upload a plan to line it up.")}</div>}
      {lines}
      {ring}
      <div className={"absolute " + (adjusting ? "cursor-move ring-2 ring-[#c9a24a]" : "")} style={{ left: `${overlay.x}%`, top: `${overlay.y}%`, width: `${overlay.w}%`, height: `${overlay.h}%` }}
        onPointerDown={(e) => down(e, "move")}>
        {/* owner 2027-01-01: 「the floor plan should be within the 9宫格」: the plan fills the grid box, so moving or resizing the
            grid moves the plan with it; the house's outer walls sit on the grid's edges */}
        {planUrl && <img src={planUrl} alt={tr("户型图", "Floor plan")} className="absolute inset-0 w-full h-full object-fill pointer-events-none dark:invert dark:hue-rotate-180" style={{ opacity: adjusting ? Math.max(fade, 0.7) : fade }} draggable={false} />}
        <div className="relative grid grid-cols-3 grid-rows-3 w-full h-full">
          {Object.entries(place).map(([n, [cx, cy]]) => {
            const p = byN[Number(n)];
            const tint = p.tone === "good" ? "bg-[#2e7d32]/12" : p.tone === "bad" ? "bg-[#c62828]/12" : "bg-white/5";
            return (
              <button key={n} type="button" onClick={() => !adjusting && onSelect(p.n)} style={{ gridColumn: cx + 1, gridRow: cy + 1 }}
                className={"relative border-[1.5px] border-dashed border-[#7a5c12] dark:border-[#e0c070] " + tint + (selected === p.n ? " outline outline-[3px] outline-[#c9a24a] z-10" : "")}>
                <span className="absolute left-1 top-0.5 text-[10px] sm:text-[11px] font-semibold text-ink bg-white/95 shadow-sm dark:text-paper dark:bg-black/80 dark:shadow-none rounded px-1">{p.name}{p.dir === "中" ? "" : " " + p.dir}</span>
                {layers.sha && p.yearMarks.length > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex flex-col items-end gap-0.5">{p.yearMarks.map((m) => <span key={m} className="text-[9px] sm:text-[10px] px-1 rounded-full bg-seal text-white">{m}</span>)}</span>
                )}
                {(layers.stars || (layers.fix && p.remedies.length > 0)) && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    {layers.stars && (<>
                    <span className="flex gap-1.5 sm:gap-3 text-xl sm:text-3xl font-extrabold leading-none [paint-order:stroke] [-webkit-text-stroke:3px_rgba(255,255,255,.85)] dark:[-webkit-text-stroke:3px_rgba(0,0,0,.7)]">
                      <span className={STRONG(p.mountainStrength) || EL_CLS[STAR_EL[p.mountain]]}>{p.mountain}</span>
                      <span className={STRONG(p.waterStrength) || EL_CLS[STAR_EL[p.water]]}>{p.water}</span>
                    </span>
                    <span className="text-[10px] sm:text-xs text-ink/80 mt-0.5 bg-white/90 dark:text-paper dark:bg-black/75 rounded px-1">{p.run}</span>
                    </>)}
                    {layers.fix && p.remedies.length > 0 && (
                      <span className="flex flex-wrap justify-center gap-0.5 mt-0.5 max-w-full px-0.5">
                        {p.remedies.map((r, i) => (
                          <span key={i} className={"text-[9px] sm:text-[10px] leading-tight px-1 rounded font-semibold whitespace-nowrap text-white " + (r.action === "催" ? "bg-[#2e7d32]" : "bg-[#b3261e]")}>
                            {tr(`${r.action}${r.star} 用${r.element}`, `${r.action === "催" ? "boost" : "calm"} ${r.star}: ${r.element}`)}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                )}
                {layers.year && <span className="absolute right-1 bottom-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#6b2d5c] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center">{p.year}</span>}
                {layers.people && p.goodFor.length > 0 && <span className="absolute left-1 bottom-1 text-[9px] sm:text-[10px] text-[#00695c] dark:text-[#80cbc4] font-semibold bg-white/95 dark:bg-black/80 rounded px-1">★ {p.goodFor.join("、")}</span>}
              </button>
            );
          })}
        </div>
        {adjusting && <span onPointerDown={(e) => down(e, "resize")} className="absolute -right-2 -bottom-2 w-5 h-5 rounded-full bg-[#c9a24a] border-2 border-white cursor-nwse-resize" />}
      </div>
    </div>,
  );
}

export default function MyHouse() {
  const [houses, setHouses] = useState<House[]>([]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [id, setId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", faceDeg: "", moveInYear: "", residentIds: [] as number[] });
  const [reading, setReading] = useState<HouseReading | null>(null);
  const [planUrl, setPlanUrl] = useState<string | null>(null);
  // owner 2027-01-01: 「make the floor plan faded, so we could see other info clearer」 (kept per browser)
  const [fade, setFade] = useState(() => Number(localStorage.getItem("zgc_plan_fade") ?? 0.4));
  useEffect(() => { localStorage.setItem("zgc_plan_fade", String(fade)); }, [fade]);
  const [overlay, setOverlay] = useState<HouseOverlay>(DEFAULT_OVERLAY);
  const [adjusting, setAdjusting] = useState(false);
  const [layers, setLayers] = useState<Layers>({ stars: true, year: false, sha: true, people: false, ring: true, lines: false, fix: false });
  const [selected, setSelected] = useState<number | null>(null);
  const [year, setYear] = useState(currentLiuNianYear());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const house = houses.find((h) => h.id === id) ?? null;
  // floors (owner 2027-01-01: 「多层楼的房子 … add new level」): 0 = the house row (first floor), otherwise a house_levels id
  const [levelId, setLevelId] = useState(0);
  const level = house && levelId ? house.levels?.find((l) => l.id === levelId) ?? null : null;
  const cur = level ?? (house ? { hasPlan: house.hasPlan, overlay: house.overlay } : null);
  /** updateHouse answers without the floors: keep them */
  const putHouse = (h: House) => setHouses((hs) => hs.map((x) => (x.id === h.id ? { ...h, levels: x.levels } : x)));
  const putLevel = (hid: number, l: HouseLevelT) => setHouses((hs) => hs.map((x) => (x.id === hid ? { ...x, levels: x.levels.map((y) => (y.id === l.id ? l : y)) } : x)));

  useEffect(() => {
    listMembers().then(setMembers).catch(() => setMembers([]));
    listHouses().then((hs) => { setHouses(hs); if (hs.length) setId(hs[0].id); else setEditing(true); }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => { setLevelId(0); }, [house?.id]);
  useEffect(() => {
    if (!house || !cur) { setReading(null); setPlanUrl(null); return; }
    setOverlay(cur.overlay ?? DEFAULT_OVERLAY);
    // swap the object URL only when the new one is ready (revoking in the cleanup broke the image on a re-run)
    let live = true;
    if (cur.hasPlan) housePlanUrl(house.id, levelId || undefined).then((u) => {
      if (!live) { if (u) URL.revokeObjectURL(u); return; }
      setPlanUrl((old) => { if (old) URL.revokeObjectURL(old); return u; });
    });
    else setPlanUrl((old) => { if (old) URL.revokeObjectURL(old); return null; });
    return () => { live = false; };
  }, [house?.id, house?.updatedAt, levelId, cur?.hasPlan]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (house) getHouseChart({ house_id: house.id, year }).then(setReading).catch((e) => setError(e.message));
  }, [house?.id, house?.updatedAt, year]); // eslint-disable-line react-hooks/exhaustive-deps

  function startEdit(h: House | null) {
    setForm(h ? { name: h.name, faceDeg: String(h.faceDeg), moveInYear: h.moveInYear ? String(h.moveInYear) : "", residentIds: h.residentIds }
      : { name: "", faceDeg: "", moveInYear: "", residentIds: members.filter((m) => m.isSelf).map((m) => m.id) });
    setEditing(true);
    if (!h) setId(null);
  }
  async function save() {
    const deg = Number(form.faceDeg), yr = form.moveInYear ? Number(form.moveInYear) : null;
    if (!form.name.trim() || Number.isNaN(deg) || deg < 0 || deg >= 360) { setError(tr("请填房子名称和 0-359 之间的度数。", "Enter a name and a bearing between 0 and 359.")); return; }
    setBusy(true); setError(null);
    try {
      const body = { name: form.name.trim(), face_deg: deg, move_in_year: yr, resident_ids: form.residentIds };
      const h0 = house && editing ? await updateHouse(house.id, body) : await createHouse(body);
      const h = { ...h0, levels: house && editing ? house.levels : [] };
      setHouses((hs) => [...hs.filter((x) => x.id !== h.id), h].sort((a, b) => a.id - b.id));
      setId(h.id); setEditing(false);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function upload(f: File) {
    if (!house) return;
    setBusy(true); setError(null);
    try {
      await uploadHousePlan(house.id, f, levelId || undefined);
      if (levelId) putLevel(house.id, { ...(await updateHouseLevel(house.id, levelId, { overlay })), hasPlan: true });
      else putHouse({ ...(await updateHouse(house.id, { overlay })), hasPlan: true });
      setAdjusting(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function saveOverlay() {
    if (!house) return;
    if (levelId) putLevel(house.id, await updateHouseLevel(house.id, levelId, { overlay }));
    else putHouse(await updateHouse(house.id, { overlay }));
    setAdjusting(false);
  }
  async function addLevel() {
    if (!house) return;
    setBusy(true); setError(null);
    try {
      const l = await createHouseLevel(house.id);
      setHouses((hs) => hs.map((x) => (x.id === house.id ? { ...x, levels: [...(x.levels ?? []), l] } : x)));
      setLevelId(l.id);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function renameLevel() {
    if (!house) return;
    const now = level ? level.name : house.levelName ?? "1楼";
    const name = window.prompt(tr("这一层叫什么？（例如 1楼、2楼、阁楼）", "Name this floor (e.g. Ground, Level 2)"), now)?.trim();
    if (!name || name === now) return;
    if (level) putLevel(house.id, await updateHouseLevel(house.id, level.id, { name }));
    else putHouse(await updateHouse(house.id, { level_name: name }));
  }
  async function removeLevel() {
    if (!house || !level || !window.confirm(tr(`删除「${level.name}」和它的户型图？`, `Delete "${level.name}" and its floor plan?`))) return;
    await deleteHouseLevel(house.id, level.id);
    setHouses((hs) => hs.map((x) => (x.id === house.id ? { ...x, levels: x.levels.filter((y) => y.id !== level.id) } : x)));
    setLevelId(0);
  }
  async function remove() {
    if (!house || !window.confirm(tr(`删除「${house.name}」和它的户型图？`, `Delete "${house.name}" and its floor plan?`))) return;
    await deleteHouse(house.id);
    const rest = houses.filter((x) => x.id !== house.id);
    setHouses(rest); setId(rest[0]?.id ?? null); if (!rest.length) startEdit(null);
  }

  const sel = reading?.palaces.find((p) => p.n === selected) ?? null;
  const order = reading ? [...reading.palaces].sort((a, b) => ({ good: 0, bad: 1, info: 2 }[a.tone] - { good: 0, bad: 1, info: 2 }[b.tone])) : [];
  const facePreview = form.faceDeg !== "" && !Number.isNaN(Number(form.faceDeg)) ? mountainOf(Number(form.faceDeg)) : "";

  return simplify(
    <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-5">
      <div className="rounded-2xl px-5 py-4 text-white bg-gradient-to-br from-[#123c2f] via-[#2e6b4f] to-[#c9a24a] flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-widest">{tr("风水 · 我的房子", "Feng Shui · My Home")}</h2>
          <p className="text-xs opacity-85">{tr("玄空飞星宅盘 · 画在你自己的户型图上", "Flying-star chart, drawn on your own floor plan")}</p>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          {houses.length > 0 && (
            <select value={id ?? ""} onChange={(e) => { setId(Number(e.target.value)); setEditing(false); setSelected(null); }} className="bg-white/90 text-ink rounded-lg px-3 py-1.5 text-sm outline-none">
              {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          )}
          <button type="button" onClick={() => startEdit(null)} className="text-sm px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25">{tr("＋ 新增房子", "+ Add a home")}</button>
        </div>
      </div>
      {error && <p className="text-xs text-seal mt-3">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4 mt-4">
        <div className={card}>
          {reading ? (
            <>
              <div className="flex flex-wrap gap-2 items-center justify-between mb-3">
                <span className="text-xs opacity-70">{tr("流年", "Year")}</span>
                <YearPicker value={year} onPick={(y) => setYear(Number(y))} />
              </div>
              {house && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2 text-xs">
                  {[{ id: 0, name: house.levelName ?? "1楼" }, ...(house.levels ?? [])].map((l) => (
                    <button key={l.id} type="button" onClick={() => { setLevelId(l.id); setAdjusting(false); }}
                      className={"px-3 py-1 rounded-full border " + (l.id === levelId ? "bg-[#2e6b4f] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/15")}>{l.name}</button>
                  ))}
                  {(house.levels?.length ?? 0) + 1 < 4 && (
                    <button type="button" onClick={addLevel} disabled={busy} className="px-3 py-1 rounded-full border border-dashed border-[#2e6b4f]/60 text-[#2e6b4f] dark:text-[#a5d6a7]">{tr("＋ 加一层", "+ Add floor")}</button>
                  )}
                  <button type="button" onClick={renameLevel} className="opacity-60 hover:opacity-100 underline decoration-dotted">{tr("改名", "Rename")}</button>
                  {level && <button type="button" onClick={removeLevel} className="text-seal opacity-70 hover:opacity-100 underline decoration-dotted">{tr("删除这层", "Delete floor")}</button>}
                  <span className="basis-full text-[11px] opacity-50">{tr("每一层用同一个宅盘（同一个坐向），各放自己的户型图。", "Every floor uses the same chart (same facing), each with its own floor plan.")}</span>
                </div>
              )}
              <PlanStage reading={reading} planUrl={planUrl} fade={fade} overlay={overlay} setOverlay={setOverlay} adjusting={adjusting} layers={layers} selected={selected} onSelect={setSelected} />
              <div className="flex flex-wrap gap-1.5 mt-3">
                {([["stars", "宅盘飞星", "House stars"], ["year", `${year} 流年飞星`, `${year} year stars`], ["sha", "太岁 · 岁破 · 三煞 · 五黄", "Year hazards"], ["people", "家人吉方", "Family's good spots"], ["ring", "24山", "24 mountains"], ["lines", "24山虚线", "24-mountain lines"], ["fix", "化解・催旺", "Remedies"]] as [keyof Layers, string, string][]).map(([k, zh, en]) => (
                  <button key={k} type="button" onClick={() => setLayers({ ...layers, [k]: !layers[k] })}
                    className={"text-xs px-3 py-1.5 rounded-full border " + (layers[k] ? "bg-[#2e6b4f] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/15")}>{tr(zh, en)}</button>
                ))}
              </div>
              {house && (
                <div className="flex flex-wrap gap-2 items-center mt-3 text-xs">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/15">{cur?.hasPlan ? tr("换户型图", "Replace plan") : tr("📐 上传户型图", "📐 Upload floor plan")}</button>
                  {planUrl && (
                    <label className="flex items-center gap-1.5 opacity-80">{tr("户型图深浅", "Plan strength")}
                      <input type="range" min={0.15} max={1} step={0.05} value={fade} onChange={(e) => setFade(Number(e.target.value))} className="w-24 accent-[#2e6b4f]" aria-label={tr("户型图深浅", "Plan strength")} />
                    </label>
                  )}
                  {adjusting ? (
                    <>
                      <span className="opacity-70">{tr("大门在图的：", "Door side:")}</span>
                      {SIDE_LABEL.map(([zh, en], i) => (
                        <button key={i} type="button" onClick={() => setOverlay({ ...overlay, side: i as HouseOverlay["side"] })} className={"px-2.5 py-1 rounded-lg border " + (overlay.side === i ? "bg-[#c9a24a] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{tr(zh, en)}</button>
                      ))}
                      <button type="button" onClick={saveOverlay} className="px-3 py-1.5 rounded-lg bg-[#2e6b4f] text-white">{tr("完成对齐", "Done")}</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setAdjusting(true)} className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/15">{tr("调整九宫位置", "Line up the grid")}</button>
                  )}
                </div>
              )}
              <p className="text-[11px] opacity-60 mt-2">
                {adjusting ? tr("户型图已放进九宫里：拖动可移动，拖右下角的圆点调整大小（长宽可以不同），再选大门在图的哪一边。图片四周如有空白，先裁到房子外墙再上传，九宫才会贴着外墙。", "The plan now fills the grid: drag to move, drag the corner dot to resize (width and height separately), then choose the door side. If the image has margins, crop it to the outer walls before uploading.")
                  : tr("每宫大字：左＝山星（人丁、健康），右＝向星（钱财），下面小字＝运星。绿色＝当旺，红色＝要化解。点一宫看白话说明。", "Big numbers: left = people & health star, right = money star; small = period star. Green = strong now, red = needs a remedy. Tap a palace for a plain explanation.")}
              </p>
              <p className="text-[11px] opacity-50 mt-0.5">{tr(`術語：${reading.period}运 ${reading.sit}山${reading.face}向（${reading.faceDeg}°，偏中线 ${reading.offset}°，${reading.ti ? "替卦" : "下卦"}）；山星${reading.mountainFlight}飞、向星${reading.waterFlight}飞；讲义 pp.89-95, 239。`, `Terms: ${reading.period}运 ${reading.sit}山${reading.face}向（${reading.faceDeg}°，${reading.ti ? "替卦" : "下卦"}）。`)}</p>
            </>
          ) : (
            <p className="text-sm opacity-60">{tr("先在右边填房子的资料。", "Fill in your home's details on the right first.")}</p>
          )}
        </div>

        <div className="space-y-4">
          {(editing || !house) ? (
            <div className={card}>
              <p className="text-base font-semibold mb-2">{house ? tr("修改房子资料", "Edit home") : tr("新增房子", "Add a home")}</p>
              <label className="block text-xs opacity-60 mt-2 mb-1">{tr("名称", "Name")}</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={tr("例如：我的公寓", "e.g. My flat")} className={input} />
              <label className="block text-xs opacity-60 mt-3 mb-1">{tr("向的度数（站在大门口往外看，用手机指南针量）", "Facing bearing (stand at the front door looking out; use a phone compass)")}</label>
              <div className="flex gap-2 items-center">
                <input value={form.faceDeg} onChange={(e) => setForm({ ...form, faceDeg: e.target.value })} inputMode="decimal" placeholder="212" className={input} />
                <span className="text-sm whitespace-nowrap min-w-[70px]">{facePreview && tr(`${facePreview}向`, `${facePreview} facing`)}</span>
              </div>
              <label className="block text-xs opacity-60 mt-3 mb-1">{tr("入伙或大装修完成的年份（决定是几运的房子）", "Year you moved in or finished a major renovation (sets the period)")}</label>
              <input value={form.moveInYear} onChange={(e) => setForm({ ...form, moveInYear: e.target.value })} inputMode="numeric" placeholder="2015" className={input} />
              {members.length > 0 && (
                <>
                  <label className="block text-xs opacity-60 mt-3 mb-1">{tr("住在这里的人", "Who lives here")}</label>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const on = form.residentIds.includes(m.id);
                      return <button key={m.id} type="button" onClick={() => setForm({ ...form, residentIds: on ? form.residentIds.filter((x) => x !== m.id) : [...form.residentIds, m.id] })}
                        className={"text-xs px-3 py-1.5 rounded-full border " + (on ? "bg-[#2e6b4f] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{m.name}</button>;
                    })}
                  </div>
                </>
              )}
              <div className="flex gap-2 mt-4">
                <button type="button" onClick={save} disabled={busy} className="flex-1 py-2 rounded-xl text-white font-medium bg-gradient-to-r from-[#1d5a43] to-[#c9a24a] disabled:opacity-50">{busy ? tr("保存中…", "Saving…") : tr("保存并排盘", "Save and chart")}</button>
                {house && <button type="button" onClick={() => setEditing(false)} className="px-4 rounded-xl border border-black/10 dark:border-white/15 text-sm">{tr("取消", "Cancel")}</button>}
              </div>
            </div>
          ) : reading && (
            <div className={card}>
              <div className="flex justify-between items-start">
                <p className="text-base font-semibold">{house.name}</p>
                <span className="flex gap-2 text-xs"><button type="button" onClick={() => startEdit(house)} className="opacity-70 hover:opacity-100">{tr("修改", "Edit")}</button><button type="button" onClick={remove} className="text-seal opacity-70 hover:opacity-100">{tr("删除", "Delete")}</button></span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                <div className="rounded-xl bg-paper dark:bg-ink p-2"><span className="opacity-60">{tr("房子", "Home")}</span><b className="block text-base">{reading.period}{tr("运", "")} · {reading.face}{tr("向", "")}</b></div>
                <div className="rounded-xl bg-paper dark:bg-ink p-2"><span className="opacity-60">{tr("现在", "Now")}</span><b className="block text-base">{reading.nowPeriod}{tr("运", " period")}</b></div>
                <div className="rounded-xl bg-paper dark:bg-ink p-2"><span className="opacity-60">{tr("现在最旺", "Strongest now")}</span><b className="block text-sm leading-tight text-[#2e7d32] dark:text-[#81c784]">{tr("钱财", "Money")} {reading.bestMoney.join("、") || "—"}<br />{tr("人丁", "People")} {reading.bestPeople.join("、") || "—"}</b></div>
              </div>
              {reading.patterns.map((p) => PATTERN_PLAIN[p] && (
                <p key={p} className="text-sm mt-2"><b className={p === "旺山旺向" ? "text-[#2e7d32] dark:text-[#81c784]" : p === "上山下水" ? "text-seal" : ""}>{p}</b>：{tr(...PATTERN_PLAIN[p])}</p>
              ))}
              <p className="text-[11px] opacity-50 mt-2">{tr("格局按入伙那一运看；「现在最旺」按现在这一运看。", "The layout is judged for the period you moved in; \"strongest now\" uses the current period.")}</p>
            </div>
          )}

          {reading && (
            <div className={card}>
              <p className="text-base font-semibold mb-1">{sel ? `${sel.name}${sel.dir === "中" ? "" : " · " + sel.dir}` : tr("每一宫", "Each palace")}</p>
              {sel && <button type="button" onClick={() => setSelected(null)} className="text-xs opacity-60 mb-2">{tr("← 看全部", "← Show all")}</button>}
              {(sel ? [sel] : order).map((p) => (
                <button key={p.n} type="button" onClick={() => setSelected(p.n)} className="w-full text-left grid grid-cols-[64px_1fr] gap-3 py-3 border-t border-black/5 dark:border-white/10 first:border-t-0">
                  <span className={"rounded-xl text-center py-1.5 " + (p.tone === "good" ? "bg-[#2e7d32]/10" : p.tone === "bad" ? "bg-seal/10" : "bg-paper dark:bg-ink")}>
                    <b className="block text-xl font-extrabold">{p.mountain}{p.water}</b><span className="text-[10px] opacity-60">{tr("运", "P")} {p.run} · {tr("年", "Y")} {p.year}</span>
                  </span>
                  <span className="text-sm leading-relaxed">
                    <b>{p.name}{p.dir === "中" ? "" : " · " + p.dir}</b>
                    {p.tone === "good" && <span className="ml-1 text-[10px] px-1.5 rounded-full border border-current text-[#2e7d32] dark:text-[#81c784]">{tr("吉", "good")}</span>}
                    {p.tone === "bad" && <span className="ml-1 text-[10px] px-1.5 rounded-full border border-current text-seal">{tr("要化解", "needs a remedy")}</span>}
                    {p.yearMarks.map((m) => <span key={m} className="ml-1 text-[10px] px-1.5 rounded-full bg-seal text-white">{m}</span>)}
                    {p.lines.map((l, i) => <span key={i} className="block">{l}</span>)}
                    {p.goodFor.length > 0 && <span className="block text-[#00897b] dark:text-[#4db6ac] text-xs">{tr(`对 ${p.goodFor.join("、")} 是吉方（适合睡房、书桌）`, `A good direction for ${p.goodFor.join(", ")} (bedroom, desk)`)}</span>}
                    {(p.remedies.length > 0 || p.pairTips.length > 0) && (
                      <span className="block mt-1.5 rounded-lg bg-[#2e6b4f]/8 dark:bg-white/5 px-2 py-1.5 text-[13px]">
                        <span className="block text-xs font-semibold text-[#2e6b4f] dark:text-[#a5d6a7] mb-0.5">{tr("化解・催旺", "Remedies")}</span>
                        {p.remedies.map((r, i) => <span key={i} className={"block " + (r.action === "化" ? "text-seal" : "")}>{r.zh}</span>)}
                        {p.pairTips.map((t, i) => <span key={"t" + i} className="block">{t.replace(/（p\.\d+）/, "")}</span>)}
                      </span>
                    )}
                    <span className="block text-[10px] opacity-40">{tr("術語：", "Terms: ")}{p.terms}{p.remedies.length ? tr("；化解只用相生、相泄，不用相克（讲义 pp.216-217）", "") : ""}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
  );
}
