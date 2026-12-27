import { useEffect, useState } from "react";
import { listMembers, type FamilyMember } from "../lib/api";
import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";

export function splitBirthDatetime(birthDatetime: string): { date: string; time: string } {
  const [date, timePart] = birthDatetime.split("T");
  const time = (timePart ?? "12:00:00").slice(0, 5);
  return { date, time };
}

export default function MemberPicker({ onSelect }: { onSelect: (member: FamilyMember | null) => void }) {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    listMembers()
      .then(setMembers)
      .catch(() => setMembers([]));
  }, []);

  if (members.length === 0) return null;

  return simplify(
    <div>
      <label className="block text-xs opacity-60 mb-1">{tr("选择家庭成员（可选）", "Choose someone you saved (optional)")}</label>
      <select
        value={selectedId}
        onChange={(e) => {
          setSelectedId(e.target.value);
          const member = members.find((m) => String(m.id) === e.target.value) ?? null;
          onSelect(member);
        }}
        className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
      >
        <option value="">{tr("手动输入", "Enter details by hand")}</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </div>
  );
}
