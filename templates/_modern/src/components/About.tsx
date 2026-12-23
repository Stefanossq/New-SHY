import { SITE } from "@/lib/site";

export default function About() {
  if (!SITE.copy.aboutText) return null;
  return (
    <section className="about">
      <div className="wrap">
        <h2>{SITE.copy.aboutTitle}</h2>
        <p>{SITE.copy.aboutText}</p>
      </div>
    </section>
  );
}
