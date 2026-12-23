import { SITE } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap row between">
        <span>{SITE.name}</span>
        <span className="small">{SITE.tagline}</span>
      </div>
    </footer>
  );
}
