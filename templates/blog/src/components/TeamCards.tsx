interface Character {
  jikanId: number;
  name: string;
  imageUrl: string;
}

export default function TeamCards({ characters }: { characters: Character[] }) {
  return (
    <div className="grid portrait" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 260px))" }}>
      {characters.map((c, i) => (
        <article key={`${c.jikanId}-${i}`} className="card">
          <div className="card-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="shot"><img src={c.imageUrl} alt="" /></span>
            <div className="body">
              <h3>{c.name}</h3>
              <a href={`https://myanimelist.net/character/${c.jikanId}`} target="_blank" rel="noopener noreferrer"><u>Ver perfil</u></a>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
