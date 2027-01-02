// 居家外局 (owner 2027-01-01, preview Docs/previews/home_exterior_layout_2027-01-01.html): the second tab of 「我的房子」.
// ① 四兽 (pick each side's situation), ② outside checklist, ③ summary. Texts and combination rules come from the worker
// (lib/exterior.ts, own words after 一眼斷頂級巒頭學 ch.3/5/6 and 風水小貼士合集 居家外局, page refs in the 術語 line).
// Answers are saved in the house overlay `env` (house-level), so 问 AI and the later PDF report can use them.
import { useEffect, useState, type ReactNode } from "react";
import { getExteriorCatalog, type ExtBeastOpt, type ExtCombo, type ExteriorCatalog, type ExtItem, type ExtSide, type ExtTone, type HouseEnv, type HouseReading } from "../lib/api";
import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";

const card = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-2xl p-4";
const TONE_ROW: Record<ExtTone, string> = {
  good: "border-[#2e7d32]/40 bg-[#2e7d32]/8", warn: "border-[#c9a24a]/50 bg-[#c9a24a]/10",
  bad: "border-seal/40 bg-seal/8", info: "border-black/10 dark:border-white/15 bg-paper dark:bg-ink",
};
const TONE_ICON: Record<ExtTone, string> = { good: "✅", warn: "⚠️", bad: "❌", info: "ℹ️" };
const CHIP_ON: Record<ExtTone, string> = { good: "bg-[#2e6b4f] text-white border-[#2e6b4f]", info: "bg-[#2e6b4f] text-white border-[#2e6b4f]", warn: "bg-[#a9781a] text-white border-[#a9781a]", bad: "bg-seal text-white border-seal" };
/** 缺角 → the family member of that direction (小貼士 p.37; 一眼斷 p.191) */
const QUE_WHO: Record<number, [string, string]> = {
  6: ["父亲、男主人", "the father"], 2: ["母亲、女主人", "the mother"], 3: ["长子", "the eldest son"], 1: ["次子", "the middle son"],
  8: ["小儿子", "the youngest son"], 4: ["长女", "the eldest daughter"], 9: ["次女", "the middle daughter"], 7: ["小女儿", "the youngest daughter"],
};
const COMPASS = [1, 8, 3, 4, 9, 2, 7, 6];
const GRID_AREA: Record<ExtSide, string> = { back: "sm:col-start-2 sm:row-start-1", left: "sm:col-start-3 sm:row-start-2", right: "sm:col-start-1 sm:row-start-2", front: "sm:col-start-2 sm:row-start-3" };

function Row({ tone, title, eff, fix, tag }: { tone: ExtTone; title: string; eff: string; fix?: string; tag?: string }) {
  return (
    <div className={"rounded-lg border px-2.5 py-1.5 text-sm " + TONE_ROW[tone]}>
      <b>{TONE_ICON[tone]} {title}</b>{tag && <span className="text-xs opacity-60"> · {tag}</span>}
      <span className="block text-[13px] mt-0.5">{eff}</span>
      {fix && <span className="block text-[13px] mt-0.5 text-[#1d4a36] dark:text-[#a5d6a7]">{tr("化解：", "What to do: ")}{fix}</span>}
    </div>
  );
}

// Layout (owner 2027-01-01 「也和宅盘一样的layout/UI」): left = the choices; right (sticky on desktop) = the explanation of what was
// just tapped, the summary and 问 AI. Tapping an option or item ON opens its explanation, OFF closes it; on phones the
// explanation floats at the bottom of the screen, so nobody scrolls up and down to read it.
type Focus = { kind: "opt"; side: ExtSide; key: string } | { kind: "combo"; key: string } | { kind: "item"; key: string } | null;
export default function HouseExterior({ reading, env, setEnv, chat, firstFloor }: { /** name of the first floor when the home has more than one */ firstFloor?: string; reading: HouseReading | null; env: HouseEnv; setEnv: (e: HouseEnv) => void; chat?: ReactNode }) {
  const [focus, setFocus] = useState<Focus>(null);
  const [cat, setCat] = useState<ExteriorCatalog | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => { getExteriorCatalog().then(setCat).catch((e) => setErr(e instanceof Error ? e.message : String(e))); }, []);

  if (err) return <p className="text-xs text-seal mt-3">{err}</p>;
  if (!cat) return <p className="text-sm opacity-60 mt-4">{tr("载入中…", "Loading…")}</p>;

  const beasts = env.beasts ?? {}, ext = new Set(env.ext ?? []), que = env.que ?? [];
  const pname = (n: number) => { const p = reading?.palaces.find((x) => x.n === n); return p ? `${p.name} ${p.dir}` : String(n); };

  const toggleOpt = (side: ExtSide, o: ExtBeastOpt) => {
    const cur = beasts[side] ?? [];
    const sideOpts = cat.sides.find((s) => s.side === side)!.opts;
    let next = cur.includes(o.key) ? cur.filter((k) => k !== o.key) : [...cur.filter((k) => !o.x || sideOpts.find((y) => y.key === k)?.x !== o.x), o.key];
    next = next.filter((k) => sideOpts.some((y) => y.key === k));
    setEnv({ ...env, beasts: { ...beasts, [side]: next } });
    if (next.includes(o.key)) setFocus({ kind: "opt", side, key: o.key }); else if (focus?.kind === "opt" && focus.key === o.key) setFocus(null);
  };
  const toggleItem = (k: string) => {
    const n = new Set(ext); if (n.has(k)) n.delete(k); else n.add(k);
    setEnv({ ...env, ext: [...n], ...(k === "quejiao" && n.has(k) ? {} : k === "quejiao" ? { que: [] } : {}) });
    if (n.has(k)) setFocus({ kind: "item", key: k }); else if (focus?.kind === "item" && focus.key === k) setFocus(null);
  };
  const toggleQue = (n: number) => setEnv({ ...env, que: que.includes(n) ? que.filter((x) => x !== n) : [...que, n] });

  // readings (same rule as the worker's evalExterior)
  const chosen = cat.sides.flatMap((s) => (beasts[s.side] ?? []).map((k) => s.opts.find((o) => o.key === k)).filter((o): o is ExtBeastOpt => !!o).map((o) => ({ s, o })));
  const combos: ExtCombo[] = cat.combos.filter((c) => (Object.keys(c.need) as ExtSide[]).every((sd) => (beasts[sd] ?? []).some((k) => c.need[sd]!.includes(k))));
  const items: ExtItem[] = cat.groups.flatMap((g) => g.items.filter((i) => ext.has(i.key)));
  const all = [...chosen.map((x) => ({ key: x.s.side + x.o.key, tone: x.o.tone, label: `${x.s.zh.split(" · ")[1] ?? x.s.zh}：${x.o.zh.split("（")[0]}`, en: `${x.s.en.split(" (")[0]}: ${x.o.en}`, fix: x.o.fixZh, fixEn: x.o.fixEn })),
    ...combos.map((c) => ({ key: c.key, tone: c.tone, label: c.zh, en: c.en, fix: c.fixZh, fixEn: c.fixEn })),
    ...items.map((i) => ({ key: i.key, tone: i.tone, label: i.zh.split("：")[0].split("（")[0], en: i.en, fix: i.fixZh, fixEn: i.fixEn }))];
  const bad = all.filter((x) => x.tone === "bad"), good = all.filter((x) => x.tone === "good");

  // the explanation of the tapped option / combination / item
  const fo = focus?.kind === "opt" ? chosen.find((x) => x.s.side === focus.side && x.o.key === focus.key) : undefined;
  const fc = focus?.kind === "combo" ? combos.find((c) => c.key === focus.key) : undefined;
  const fi = focus?.kind === "item" ? items.find((i) => i.key === focus.key) : undefined;
  const focusCard = (fo || fc || fi) && (
    <div className={"fixed inset-x-2 bottom-2 z-30 max-h-[45vh] overflow-y-auto shadow-xl backdrop-blur lg:shadow-none lg:static lg:max-h-none lg:inset-auto " + card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold opacity-60">{tr("说明", "What it means")}</p>
        <button type="button" onClick={() => setFocus(null)} className="text-xs px-2 py-0.5 rounded-full border border-black/10 dark:border-white/15 shrink-0">{tr("✕ 收起", "✕ Close")}</button>
      </div>
      <div className="mt-1">
        {fo && <Row tone={fo.o.tone} title={tr(`${fo.s.zh.split(" · ")[0]}：${fo.o.zh.split("（")[0]}`, `${fo.s.en}: ${fo.o.en}`)} eff={tr(fo.o.effZh, fo.o.effEn)} fix={fo.o.fixZh ? tr(fo.o.fixZh, fo.o.fixEn ?? "") : undefined} />}
        {fc && <Row tone={fc.tone} title={tr(`组合：${fc.zh}`, `Together: ${fc.en}`)} eff={tr(fc.effZh, fc.effEn)} fix={fc.fixZh ? tr(fc.fixZh, fc.fixEn ?? "") : undefined} />}
        {fi && <Row tone={fi.tone} title={tr(fi.zh, fi.en)} eff={tr(fi.effZh, fi.effEn)} fix={fi.fixZh ? tr(fi.fixZh, fi.fixEn ?? "") : undefined} />}
        {fi?.dirs && que.length > 0 && <p className="text-[13px] mt-1">{tr(`影响：${que.map((p) => QUE_WHO[p][0]).join("、")}。`, `Affects ${que.map((p) => QUE_WHO[p][1]).join(", ")}.`)}</p>}
        {fo && combos.filter((c) => c.need[fo.s.side]?.includes(fo.o.key)).map((c) => (
          <button key={c.key} type="button" onClick={() => setFocus({ kind: "combo", key: c.key })} className="block text-xs underline decoration-dotted mt-1 opacity-80">{tr(`和其他边一起成了「${c.zh}」→ 看说明`, `Together with another side: ${c.en} →`)}</button>
        ))}
        <p className="text-[10px] opacity-40 mt-1">{tr("術語：", "Terms: ")}{fo?.o.ref ?? fc?.ref ?? fi?.ref}</p>
      </div>
    </div>
  );
  const isOn = (k: string) => (focus?.kind === "item" || focus?.kind === "combo") && focus.key === k;

  return simplify(
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-4 mt-4">
      <div className="space-y-4 min-w-0">
        {/* ① 四兽 */}
        <div className={card}>
          <p className="text-base font-semibold">{tr("① 四兽：房子的前后左右", "① The four sides of your home")}</p>
          <p className="text-sm opacity-75 mt-0.5">{tr("站在屋里，面向房子的「向」往外看（有地房子看整体的正面；公寓看阳台或最大的窗，不一定是入口门）：左手边是青龙，右手边是白虎，前面是朱雀（明堂），后面是玄武。每一边点一下最像的情况（可以点几个），说明会出现在旁边；再点一次取消。", "Stand inside facing the way the home faces (a house: its main front; an apartment: the balcony or biggest window, not necessarily the entrance): your left hand is the Dragon side, your right the Tiger side, in front the forecourt, behind the backing. Tap what fits each side; its meaning shows alongside, tap again to undo.")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
            {cat.sides.map((s) => (
              <div key={s.side} className={"rounded-xl border border-black/10 dark:border-white/10 bg-paper/60 dark:bg-ink/60 p-2 " + GRID_AREA[s.side]}>
                <b className="text-sm">{tr(s.zh, s.en)}</b>
                <span className="block text-[11px] opacity-60">{tr(s.whoZh, s.whoEn)}</span>
                <span className="block text-[11px] text-[#2e6b4f] dark:text-[#a5d6a7]">{tr(s.likeZh, s.likeEn)}</span>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {s.opts.map((o) => {
                    const on = (beasts[s.side] ?? []).includes(o.key), f = focus?.kind === "opt" && focus.side === s.side && focus.key === o.key;
                    return <button key={o.key} type="button" onClick={() => toggleOpt(s.side, o)} className={"text-xs px-2 py-0.5 rounded-full border " + (on ? CHIP_ON[o.tone] : "border-black/15 dark:border-white/20 bg-white dark:bg-panel") + (f ? " ring-2 ring-offset-1 ring-[#c9a24a]" : "")}>{tr(o.zh, o.en)}</button>;
                  })}
                </div>
              </div>
            ))}
            <div className="hidden sm:flex sm:col-start-2 sm:row-start-2 rounded-xl border-2 border-dashed border-[#c9a24a] flex-col items-center justify-center text-sm font-semibold min-h-[120px]">
              🏠 {tr("你的房子", "Your home")}
              {reading && <span className="text-[11px] font-normal opacity-60">{tr(`坐${reading.sit}向${reading.face}`, `sits ${reading.sit}, faces ${reading.face}`)}</span>}
              <span className="mt-1 text-[11px] font-normal opacity-60 text-center px-2">{tr("人在屋里面朝下方：青龙在你左手（图的右边），白虎在右手（图的左边）", "Inside, facing down the picture: the Dragon is on your left (the picture's right), the Tiger on your right")}</span>
              <span className="mt-2 text-sm px-3 py-0.5 rounded bg-[#c9a24a] text-white">{tr("宅向 · 前面", "Facing")}</span>
              <svg aria-hidden viewBox="0 0 40 56" className="w-10 h-14 mt-1 fill-[#c9a24a]"><path d="M13 0h14v32h13L20 56 0 32h13z" /></svg>
            </div>
          </div>
        </div>

        {/* ② 清单 */}
        <div className={card}>
          <p className="text-base font-semibold">{tr("② 外面有没有这些？", "② Is any of this outside?")}</p>
          <p className="text-sm opacity-75 mt-0.5">{tr("出门看一看，有的就打勾，说明和化解会出现在旁边。不确定的可以先跳过。公寓的话，对着入口门的和对着阳台、大窗的都要看。", "Have a look outside and tick what you see; the meaning and what to do show alongside. Skip what you're unsure of. In an apartment, check what faces the entrance door and what faces the balcony or big windows.")}</p>
          {cat.groups.map((g) => {
            const n = g.items.filter((i) => ext.has(i.key)).length, isOpen = open[g.key] ?? false;
            const list = isOpen ? g.items : g.items.filter((i, k) => k < 4 || ext.has(i.key));
            return (
              <div key={g.key} className="mt-3">
                <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-1">
                  <b className="text-sm">{tr(g.zh, g.en)}</b>
                  <span className="text-xs opacity-60">{tr(`已勾 ${n} / ${g.items.length}`, `${n} / ${g.items.length} ticked`)}</span>
                </div>
                {list.map((i) => {
                  const on = ext.has(i.key);
                  return (
                    <div key={i.key} className={"py-1.5 border-b border-dashed border-black/5 dark:border-white/10" + (isOn(i.key) ? " bg-[#c9a24a]/10 rounded" : "")}>
                      <div className="flex gap-2 items-start text-sm">
                        <button type="button" onClick={() => toggleItem(i.key)} className="flex gap-2 items-start text-left flex-1">
                          <span className={"mt-0.5 w-[18px] h-[18px] shrink-0 rounded-[5px] border-[1.5px] flex items-center justify-center text-[12px] text-white " + (on ? (i.tone === "good" ? "bg-[#2e7d32] border-[#2e7d32]" : i.tone === "bad" ? "bg-seal border-seal" : "bg-[#a9781a] border-[#a9781a]") : "border-black/30 dark:border-white/30")}>{on ? "✓" : ""}</span>
                          <span className={on ? "font-semibold" : ""}>{tr(i.zh, i.en)}</span>
                        </button>
                        {on && !isOn(i.key) && <button type="button" onClick={() => setFocus({ kind: "item", key: i.key })} className="text-[11px] underline decoration-dotted opacity-60 shrink-0">{tr("说明", "Info")}</button>}
                      </div>
                      {on && i.dirs && (
                        <div className="flex flex-wrap gap-1 mt-1 pl-[26px]">
                          {COMPASS.map((p) => <button key={p} type="button" onClick={() => toggleQue(p)} className={"text-xs px-2 py-0.5 rounded-full border " + (que.includes(p) ? "bg-seal text-white border-seal" : "border-black/15 dark:border-white/20")}>{pname(p)}</button>)}
                          {firstFloor && <span className="basis-full text-[11px] opacity-60">{tr(`这里标的是${firstFloor}；其他楼层在「户型 · 宅盘」选那一层，按「▨ 标缺角」。`, "This is for the first floor; for other floors, choose the floor on the plan tab and mark it there.")}</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
                {g.items.length > 4 && (
                  <button type="button" onClick={() => setOpen({ ...open, [g.key]: !isOpen })} className="text-xs underline decoration-dotted opacity-70 mt-1">
                    {isOpen ? tr("收起", "Show fewer") : tr(`＋ 另外 ${g.items.length - list.length} 项`, `+ ${g.items.length - list.length} more`)}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4 min-w-0 lg:sticky lg:top-2 lg:self-start lg:max-h-[calc(100vh-1rem)] lg:overflow-y-auto lg:pr-1">
        {focusCard}
        {/* ③ 总结 */}
        <div className={card}>
          <p className="text-base font-semibold">{tr("③ 外局总结", "③ Summary of the outside")}</p>
          {all.length === 0 ? <p className="text-sm opacity-60 mt-1">{tr("还没有选任何情况。先看看房子的前后左右，再看看外面有没有清单上的东西。", "Nothing picked yet. Start with the four sides, then the checklist.")}</p> : (
            <>
              <p className="text-[11px] opacity-60 mt-1">{tr("点任何一项看说明。", "Tap any one for its meaning.")}</p>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {all.map((x) => {
                  const c = chosen.find((y) => y.s.side + y.o.key === x.key);
                  const go = () => setFocus(c ? { kind: "opt", side: c.s.side, key: c.o.key } : combos.some((k) => k.key === x.key) ? { kind: "combo", key: x.key } : { kind: "item", key: x.key });
                  return <button key={x.key} type="button" onClick={go} className={"text-xs px-2 py-0.5 rounded-full " + (x.tone === "good" ? "bg-[#2e7d32]/15 text-[#1b5e20] dark:text-[#a5d6a7]" : x.tone === "bad" ? "bg-seal/12 text-seal" : "bg-[#c9a24a]/20 text-[#7a5a12] dark:text-[#f0c75e]")}>{TONE_ICON[x.tone]} {tr(x.label, x.en)}</button>;
                })}
              </div>
              {bad.length > 0 ? (
                <div className="text-sm mt-2">
                  <b>{tr(`先处理 ❌ 的 ${bad.length} 项：`, `Deal with the ${bad.length} ❌ first:`)}</b>
                  <ul className="list-disc pl-5 mt-0.5">
                    {bad.map((x) => <li key={x.key}>{tr(x.label, x.en)}{x.fix ? tr(`：${x.fix}`, `: ${x.fixEn ?? ""}`) : tr("：没有简单的化解方法，能避开就避开（买房、租房时特别留意）。", ": there's no simple fix; avoid it where you can (especially when choosing a home).")}</li>)}
                  </ul>
                </div>
              ) : <p className="text-sm mt-2">{tr("没有勾到要化解的项目。", "Nothing that needs a remedy.")}</p>}
              {good.length > 0 && <p className="text-sm mt-1">{tr(`好的地方：${good.map((x) => x.label).join("、")}，保持就好。`, `Good points: ${good.map((x) => x.en).join(", ")}; keep them that way.`)}</p>}
              <p className="text-xs opacity-70 mt-2">{tr("外局好，屋里的布局才容易起作用；外局有煞，先化煞，再做「户型 · 宅盘」里的加分布局。这些答案也会给「问 AI」参考。", "A good outside lets the indoor layouts work; deal with outside problems first, then add the extras on the floor-plan tab. Your answers also go to the AI chat.")}</p>
            </>
          )}
        </div>
        {chat}
        {focusCard && <div className="h-[46vh] lg:hidden" aria-hidden />}
      </div>
    </div>,
  );
}
