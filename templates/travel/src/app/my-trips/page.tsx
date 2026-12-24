"use client";
import Link from "next/link";
import { RedirectToSignIn, useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Itinerary, { readPlan } from "@/components/Itinerary";
import { Empty, ScreenHead } from "@/components/Traco";

export default function MyTripsPage() {
  const { isLoaded, isSignedIn } = useUser();
  const trips = useQuery(api.trips.getMyTrips, isSignedIn ? {} : "skip");
  if (!isLoaded) return null;
  if (!isSignedIn) return <RedirectToSignIn />;

  return (
    <div className="wrap page narrow stack">
      <div className="row between"><ScreenHead>Meus roteiros</ScreenHead><Link href="/dashboard" className="btn small">Novo roteiro</Link></div>
      {trips === undefined && <p className="muted" role="status">Carregando…</p>}
      {trips?.length === 0 && <Empty action={<Link href="/dashboard" className="btn">Planejar viagem</Link>}>Nenhuma viagem salva ainda.</Empty>}
      {trips?.map((trip) => {
        const plan = readPlan(trip.itinerary);
        return (
          <article key={trip._id} className="panel stack">
            <div><h2>{trip.destination}</h2><p className="muted">{trip.title}</p></div>
            <div className="row"><span className="badge">{trip.days} {trip.days === 1 ? "dia" : "dias"}</span><span className="badge">{trip.budget}</span><span className="badge">{trip.travelers}</span></div>
            {plan && <details><summary style={{ cursor: "pointer", marginBottom: 14 }}>Ver o roteiro</summary><Itinerary plan={plan} /></details>}
          </article>
        );
      })}
    </div>
  );
}
