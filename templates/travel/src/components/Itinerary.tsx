export interface Plan {
  title: string;
  summary: string;
  dailyPlan: { day: number; theme: string; activities: string[] }[];
}

/** Lê o roteiro guardado como texto; devolve null se estiver corrompido. */
export const readPlan = (json: string): Plan | null => {
  try {
    const plan = JSON.parse(json);
    return Array.isArray(plan?.dailyPlan) ? plan : null;
  } catch {
    return null;
  }
};

export default function Itinerary({ plan }: { plan: Plan }) {
  return (
    <ol className="list">
      {plan.dailyPlan.map((d) => (
        <li key={d.day} className="panel stack" style={{ gap: 10 }}>
          <div className="row"><span className="badge">Dia {d.day}</span><h3>{d.theme}</h3></div>
          <ul style={{ paddingLeft: 22 }}>{d.activities.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </li>
      ))}
    </ol>
  );
}
