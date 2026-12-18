
import { useMemo, useState } from "react";

const movies = [
  {
    id: 1,
    title: "Universos por descubrir",
    category: "Aventura",
    year: "2026",
    type: "Película"
  },
  {
    id: 2,
    title: "Historias sin fronteras",
    category: "Drama",
    year: "2026",
    type: "Serie"
  },
  {
    id: 3,
    title: "Más allá de las estrellas",
    category: "Ciencia ficción",
    year: "2026",
    type: "Película"
  }
];

export default function App() {
  const [section, setSection] = useState("Inicio");
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState([]);

  const titles = useMemo(() => {
    return movies.filter((movie) => {
      const matchesSearch =
        movie.title.toLowerCase().includes(search.toLowerCase()) ||
        movie.category.toLowerCase().includes(search.toLowerCase());

      const matchesSection =
        section === "Inicio" ||
        section === "Mi lista" ||
        movie.type === section.slice(0, -1);

      const matchesSaved =
        section !== "Mi lista" || saved.includes(movie.id);

      return matchesSearch && matchesSection && matchesSaved;
    });
  }, [section, search, saved]);

  function toggleSaved(id) {
    setSaved((old) =>
      old.includes(id)
        ? old.filter((item) => item !== id)
        : [...old, id]
    );
  }

  return (
    <div className="app">

      <header className="topbar">
        <button
          className="logo"
          onClick={() => setSection("Inicio")}
        >
          NOVA<span>+</span>
        </button>

        <nav>
          {["Inicio", "Películas", "Series", "Mi lista"].map((item) => (
            <button
              key={item}
              className={section === item ? "nav active" : "nav"}
              onClick={() => setSection(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <input
          className="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar películas y series..."
          aria-label="Buscar"
        />
      </header>

      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">
            EL ENTRETENIMIENTO EVOLUCIONA
          </p>

          <h1>
            Tu próxima historia
            <br />
            <span>comienza aquí.</span>
          </h1>

          <p className="intro">
            Explora nuevos mundos, descubre historias
            increíbles y encuentra algo que te encante ver.
          </p>

          <button
            className="primary"
            onClick={() => setSection("Películas")}
          >
            Explorar catálogo →
          </button>

          <div className="hero-caption">
            NOVA+ · UN UNIVERSO DE HISTORIAS
          </div>
        </div>

        <div className="hero-art">
          <div className="planet">
            N<span>+</span>
          </div>
          <div className="ring ring-a"></div>
          <div className="ring ring-b"></div>
        </div>
      </section>

      <main className="catalog">
        <div className="section-head">
          <div>
            <p className="eyebrow">DESCUBRE ALGO NUEVO</p>
            <h2>
              {section === "Inicio"
                ? "Destacados de NOVA+"
                : section}
            </h2>
          </div>

          <span className="status">
            CATÁLOGO EN CONSTRUCCIÓN
          </span>
        </div>

        {titles.length > 0 ? (
          <div className="cards">
            {titles.map((movie, index) => (
              <article className="movie-card" key={movie.id}>
                <div className={`poster poster-${index}`}>
                  <span>NOVA<span>+</span></span>
                  <small>{movie.category.toUpperCase()}</small>
                </div>

                <div className="card-info">
                  <div>
                    <h3>{movie.title}</h3>
                    <p>{movie.type} · {movie.year}</p>
                  </div>

                  <button
                    className="save"
                    onClick={() => toggleSaved(movie.id)}
                    aria-label="Guardar en mi lista"
                  >
                    {saved.includes(movie.id) ? "♥" : "＋"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">
            No hay títulos disponibles en esta sección todavía.
          </p>
        )}

        <div className="notice">
          <strong>Estamos preparando NOVA+.</strong>
          <span>
            Muy pronto conectaremos las cuentas, el catálogo
            real y la reproducción de vídeo.
          </span>
        </div>
      </main>

      <footer>
        <strong>NOVA<span>+</span></strong>
        <span>Creado por Rubén Darío Parra Padilla.</span>
        <span>© 2026 NOVA+.</span>
      </footer>

    </div>
  );
}
