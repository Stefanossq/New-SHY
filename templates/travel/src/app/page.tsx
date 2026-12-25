import Link from "next/link";
import { AboutSection, Scene } from "@/components/Traco";

export default function Home() {
  return (
    <>
      <Scene href="/dashboard"><Link href="/my-trips" className="btn ghost">Meus roteiros</Link></Scene>
      <AboutSection />
    </>
  );
}
