import type { Election } from "../services/contract";

export default function ElectionSelect({ elections, value, onChange }: { elections: Election[]; value: number; onChange: (id: number) => void }) {
  return (
    <label className="block w-full sm:max-w-sm"><span className="label">Election</span>
      <select className="input" value={value || ""} onChange={(e) => onChange(Number(e.target.value))}>
        <option value="" disabled>Select an election</option>
        {elections.map((e) => <option key={e.id} value={e.id}>#{e.id} {e.title} ({e.status})</option>)}
      </select>
    </label>
  );
}
