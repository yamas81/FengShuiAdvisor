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
import { tr } from "../lib/i18n";
import { BirthOrderPicker, birthOrderTag } from "./BirthOrderPicker";

export default function FamilyMembers() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [birthOrder, setBirthOrder] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [limit, setLimit] = useState<number | null>(null); // null = no cap (admin)

  function refresh() {
    listMembersWithLimit()
      .then((r) => {
        setMembers(r.members);
        setLimit(r.limit);
      })
      .catch((e) => setError(e instanceof Error ? e.message : tr("加载失败", "Couldn't load your list. Please refresh.")));
  }

  useEffect(refresh, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDate("");
    setTime("12:00");
    setGender("male");
    setBirthOrder(1);
  }

  function startEdit(m: FamilyMember) {
    const { date: d, time: t } = splitBirthDatetime(m.birthDatetime);
    setEditingId(m.id);
    setName(m.name);
    setDate(d);
    setTime(t);
    setGender(m.isMale ? "male" : "female");
    setBirthOrder(m.birthOrder ?? 1);
    setError(null);
  }

  async function submit() {
    if (!name || !date) {
      setError(tr("请输入姓名与出生日期", "Please enter a name and a date of birth."));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const birthDatetime = `${date}T${time}:00`;
      if (editingId !== null) {
        await updateMember(editingId, name, birthDatetime, gender === "male", birthOrder);
      } else {
        await createMember(name, birthDatetime, gender === "male", birthOrder);
      }
      resetForm();
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : editingId !== null ? tr("保存失败", "Couldn't save. Please try again.") : tr("新增失败", "Couldn't add this person. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: number, name: string) {
    if (!window.confirm(tr(`确定要删除「${name}」吗？此操作无法撤销。`, `Delete ${name}? This can't be undone.`))) return;
    try {
      await deleteMember(id);
      if (editingId === id) resetForm();
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("删除失败", "Couldn't delete. Please try again."));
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
      setError(e instanceof Error ? e.message : tr("排序失败", "Couldn't change the order. Please try again."));
      refresh();
    }
  }

  // Owner 2026-12-28: admin-set cap on saved members (default 1). Editing existing ones is always allowed.
  const atLimit = limit !== null && members.length >= limit;

  return simplify(
    <div className="max-w-2xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">{tr("家庭成员", "My People")}</h2>
      <p className="text-xs opacity-60 mb-6">{tr("保存家人的出生资料，之后在個人吉方、流年大運中可直接选择，无需重复输入。", "Save the birth details of the people you look up often. Every tool can then pick them from a list, so you only type them once.")}</p>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
        {editingId !== null && <p className="text-xs text-seal">{tr("正在编辑：", "Editing: ")}{name}</p>}
        <input
          type="text"
          placeholder={tr("姓名 / 称呼", "Name or nickname")}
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
            {tr("男", "Male")}
          </button>
          <button
            onClick={() => setGender("female")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "female" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
            }
          >
            {tr("女", "Female")}
          </button>
        </div>

        <BirthOrderPicker value={birthOrder} onChange={setBirthOrder} />

        {error && <p className="text-xs text-red-600">{error}</p>}
        {limit !== null && (
          <p className={"text-xs " + (atLimit ? "text-seal" : "opacity-60")}>
            {tr(`已保存 ${members.length} / ${limit} 位`, `${members.length} of ${limit} saved`)}{atLimit ? tr("，已达上限。如需增加，请联系管理员。", " — that's your limit. Ask the admin if you need more.") : ""}
          </p>
        )}

        <div className="flex gap-2">
          <button
            onClick={submit}
            disabled={loading || (atLimit && editingId === null)}
            className="flex-1 bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
          >
            {loading ? tr("保存中…", "Saving…") : editingId !== null ? tr("保存修改", "Save changes") : tr("新增成员", "Add person")}
          </button>
          {editingId !== null && (
            <button
              onClick={resetForm}
              className="px-4 rounded-lg py-2.5 text-sm border border-black/10 dark:border-white/10 opacity-70 hover:opacity-100"
            >
              {tr("取消", "Cancel")}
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
                    {m.isSelf && <span className="ml-1.5 text-[10px] font-semibold text-gold border border-gold/60 rounded px-1 py-px align-middle">{tr("我", "Me")}</span>}
                  </p>
                  <p className="text-xs opacity-60">
                    {d} {t} · {m.isMale ? tr("男", "Male") : tr("女", "Female")}{(m.birthOrder ?? 1) > 1 ? ` · ${birthOrderTag(m.birthOrder)}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setSelfMember(m.id, !m.isSelf).then(refresh).catch((e) => setError(e instanceof Error ? e.message : tr("设定失败", "Couldn't update. Please try again.")))}
                  className={"text-xs " + (m.isSelf ? "text-gold" : "opacity-60 hover:opacity-100")}
                  title={tr("问答会默认为这个人回答", "Ask will answer for this person unless you choose someone else")}
                >
                  {m.isSelf ? tr("★ 这是我", "★ This is me") : tr("☆ 这是我", "☆ This is me")}
                </button>
                <button onClick={() => startEdit(m)} className="text-xs opacity-60 hover:opacity-100">
                  {tr("编辑", "Edit")}
                </button>
                <button onClick={() => remove(m.id, m.name)} className="text-xs text-red-600 opacity-70 hover:opacity-100">
                  {tr("删除", "Delete")}
                </button>
              </div>
            </div>
          );
        })}
        {members.length === 0 && <p className="text-xs opacity-50 text-center py-4">{tr("尚未新增任何家庭成员", "No one saved yet.")}</p>}
      </div>
    </div>
  );
}
