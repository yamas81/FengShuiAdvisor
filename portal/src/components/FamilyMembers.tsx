import { useEffect, useState } from "react";
import {
  listMembersWithLimit,
  createMember,
  updateMember,
  deleteMember,
  reorderMembers,
  setSelfMember,
  type FamilyMember,
} from "../lib/api";
import { splitBirthDatetime } from "./MemberPicker";
import { simplify } from "../lib/simplify";

export default function FamilyMembers() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [twinSecond, setTwinSecond] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [limit, setLimit] = useState<number | null>(null); // null = no cap (admin)

  function refresh() {
    listMembersWithLimit()
      .then((r) => {
        setMembers(r.members);
        setLimit(r.limit);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "加载失败"));
  }

  useEffect(refresh, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDate("");
    setTime("12:00");
    setGender("male");
    setTwinSecond(false);
  }

  function startEdit(m: FamilyMember) {
    const { date: d, time: t } = splitBirthDatetime(m.birthDatetime);
    setEditingId(m.id);
    setName(m.name);
    setDate(d);
    setTime(t);
    setGender(m.isMale ? "male" : "female");
    setTwinSecond(!!m.isTwinSecond);
    setError(null);
  }

  async function submit() {
    if (!name || !date) {
      setError("请输入姓名与出生日期");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const birthDatetime = `${date}T${time}:00`;
      if (editingId !== null) {
        await updateMember(editingId, name, birthDatetime, gender === "male", twinSecond);
      } else {
        await createMember(name, birthDatetime, gender === "male", twinSecond);
      }
      resetForm();
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : editingId !== null ? "保存失败" : "新增失败");
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: number, name: string) {
    if (!window.confirm(`确定要删除「${name}」吗？此操作无法撤销。`)) return;
    try {
      await deleteMember(id);
      if (editingId === id) resetForm();
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "删除失败");
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= members.length) return;
    const reordered = [...members];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setMembers(reordered);
    try {
      await reorderMembers(reordered.map((m) => m.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "排序失败");
      refresh();
    }
  }

  // Owner 2026-12-28: admin-set cap on saved members (default 1). Editing existing ones is always allowed.
  const atLimit = limit !== null && members.length >= limit;

  return simplify(
    <div className="max-w-2xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">家庭成员</h2>
      <p className="text-xs opacity-60 mb-6">保存家人的出生资料，之后在個人吉方、流年大運中可直接选择，无需重复输入。</p>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
        {editingId !== null && <p className="text-xs text-seal">正在编辑：{name}</p>}
        <input
          type="text"
          placeholder="姓名 / 称呼"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
        />
        <div className="flex gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="flex-1 bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="flex-1 bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setGender("male")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "male" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
            }
          >
            男
          </button>
          <button
            onClick={() => setGender("female")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "female" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
            }
          >
            女
          </button>
        </div>

        <label className="flex items-start gap-2 text-xs cursor-pointer select-none">
          <input type="checkbox" className="mt-0.5 accent-gold" checked={twinSecond} onChange={(e) => setTwinSecond(e.target.checked)} />
          <span>
            雙胞胎：第二個出生
            <span className="block opacity-60">勾選後，八字全解會把日柱改用下一個干支（年、月、時不變）。第一個出生的不用勾選。</span>
          </span>
        </label>

        {error && <p className="text-xs text-red-600">{error}</p>}
        {limit !== null && (
          <p className={"text-xs " + (atLimit ? "text-seal" : "opacity-60")}>
            已保存 {members.length} / {limit} 位{atLimit ? "，已达上限。如需增加，请联系管理员。" : ""}
          </p>
        )}

        <div className="flex gap-2">
          <button
            onClick={submit}
            disabled={loading || (atLimit && editingId === null)}
            className="flex-1 bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
          >
            {loading ? "保存中…" : editingId !== null ? "保存修改" : "新增成员"}
          </button>
          {editingId !== null && (
            <button
              onClick={resetForm}
              className="px-4 rounded-lg py-2.5 text-sm border border-black/10 dark:border-white/10 opacity-70 hover:opacity-100"
            >
              取消
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 space-y-2">
        {members.map((m, i) => {
          const { date: d, time: t } = splitBirthDatetime(m.birthDatetime);
          return (
            <div
              key={m.id}
              className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg px-4 py-3 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="flex flex-col">
                  <button
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    className="text-xs leading-none py-0.5 opacity-50 hover:opacity-100 disabled:opacity-20"
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => move(i, 1)}
                    disabled={i === members.length - 1}
                    className="text-xs leading-none py-0.5 opacity-50 hover:opacity-100 disabled:opacity-20"
                  >
                    ▼
                  </button>
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {m.name}
                    {m.isSelf && <span className="ml-1.5 text-[10px] font-semibold text-gold border border-gold/60 rounded px-1 py-px align-middle">我</span>}
                  </p>
                  <p className="text-xs opacity-60">
                    {d} {t} · {m.isMale ? "男" : "女"}{m.isTwinSecond ? " · 雙胞胎第二個" : ""}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setSelfMember(m.id, !m.isSelf).then(refresh).catch((e) => setError(e instanceof Error ? e.message : "设定失败"))}
                  className={"text-xs " + (m.isSelf ? "text-gold" : "opacity-60 hover:opacity-100")}
                  title="问答会默认为这个人回答"
                >
                  {m.isSelf ? "★ 这是我" : "☆ 这是我"}
                </button>
                <button onClick={() => startEdit(m)} className="text-xs opacity-60 hover:opacity-100">
                  编辑
                </button>
                <button onClick={() => remove(m.id, m.name)} className="text-xs text-red-600 opacity-70 hover:opacity-100">
                  删除
                </button>
              </div>
            </div>
          );
        })}
        {members.length === 0 && <p className="text-xs opacity-50 text-center py-4">尚未新增任何家庭成员</p>}
      </div>
    </div>
  );
}
