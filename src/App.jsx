
import { useEffect, useState } from "react";
import Admin from "./Admin";

function getEmbedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase();

    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      const id = url.searchParams.get("v");

      if (id) return `https://www.youtube-nocookie.com/embed/${id}`;

      if (url.pathname.startsWith("/embed/") || url.pathname.startsWith("/shorts/")) {
        const idFromPath = url.pathname.split("/")[2];
        if (idFromPath) {
          return `https://www.youtube-nocookie.com/embed/${idFromPath}`;
        }
      }
    }

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
    }

    if (host === "drive.google.com") {
      const match = url.pathname.match(/\/file\/d\/([^/]+)/);
      if (match) {
        return `https://drive.google.com/file/d/${match[1]}/preview`;
      }
    }

    return "";
  } catch {
    return "";
  }
}

function Player({ item, onClose }) {
  const embed = getEmbedUrl(item.video_url);

  return (
    <div className="nova-player-overlay" onClick={onClose}>
      <div className="nova-player-box" onClick={e => e.stopPropagation()}>
        <button className="nova-player-close" onClick={onClose}>✕</button>
        <h2>{item.title}</h2>

        {embed ? (
          <iframe
            src={embed}
            title={item.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <p>Este enlace no se puede reproducir automáticamente. Revisa el enlace desde el panel.</p>
        )}

        <p className="nova-player-description">{item.description}</p>
      </div>
    </div>
  );
}

function ContentCard({ item, type, onPlay }) {
  return (
    <article className="nova-card">
      <button
        className="nova-card-image"
        onClick={() => onPlay(item)}
        aria-label={`Ver ${item.title}`}
      >
        {item.poster_url ? (
          <img src={item.poster_url} alt={item.title} loading="lazy" />
        ) : (
          <div className="nova-no-poster">NOVA+</div>
        )}
        <span className="nova-card-play">▶</span>
      </button>

      <div className="nova-card-info">
        <span>{type}</span>
        <h3>{item.title}</h3>
        <p>
          {[item.release_year, item.genre].filter(Boolean).join(" · ") ||
            "NOVA+ Original"}
        </p>
      </div>
    </article>
  );
}

function Catalog() {
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [section, setSection] = useState("home");

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      try {
        const response = await fetch("/api/catalog");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "No se pudo cargar el catálogo.");
        }

        if (active) {
          setMovies(data.movies || []);
          setSeries(data.series || []);
          setError("");
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCatalog();

    return () => {
      active = false;
    };
  }, []);

  const query = search.trim().toLowerCase();

  const filteredMovies = movies.filter(item =>
    item.title?.toLowerCase().includes(query)
  );

  const filteredSeries = series.filter(item =>
    item.title?.toLowerCase().includes(query)
  );

  const featured = movies[0] || series[0] || null;

  function playEpisode(episode) {
    setSelected(episode);
  }

  return (
    <div className="nova-app">
      <header className="nova-header">
        <a href="/" className="nova-logo">NOVA<span>+</span></a>

        <nav>
          <button
            className={section === "home" ? "selected" : ""}
            onClick={() => setSection("home")}
          >
            Inicio
          </button>
          <button
            className={section === "movies" ? "selected" : ""}
            onClick={() => setSection("movies")}
          >
            Películas
          </button>
          <button
            className={section === "series" ? "selected" : ""}
            onClick={() => setSection("series")}
          >
            Series
          </button>
        </nav>

        <div className="nova-header-actions">
          <input
            type="search"
            placeholder="Buscar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <a href="/admin" className="nova-admin-link">Admin</a>
        </div>
      </header>

      {section === "home" && featured && !query && (
        <section className="nova-hero">
          {featured.poster_url && (
            <img
              className="nova-hero-bg"
              src={featured.poster_url}
              alt=""
            />
          )}

          <div className="nova-hero-content">
            <span className="nova-tag">BIENVENIDO A NOVA+</span>
            <h1>{featured.title}</h1>
            <p>{featured.description || "Descubre el entretenimiento en NOVA+."}</p>
            <button
              onClick={() => setSelected(featured)}
              disabled={!featured.video_url}
            >
              ▶ Reproducir
            </button>
          </div>
        </section>
      )}

      <main className="nova-content">
        {loading && <p className="nova-state">Cargando catálogo...</p>}

        {error && (
          <div className="nova-error">
            {error}
            <button onClick={() => window.location.reload()}>Reintentar</button>
          </div>
        )}

        {!loading && !error && (
          <>
            {(section === "home" || section === "movies") && (
              <section className="nova-section">
                <h2>Películas</h2>
                <div className="nova-grid">
                  {filteredMovies.map(item => (
                    <ContentCard
                      key={item.id}
                      item={item}
                      type="Película"
                      onPlay={setSelected}
                    />
                  ))}
                </div>
                {filteredMovies.length === 0 && (
                  <p className="nova-state">Todavía no hay películas publicadas.</p>
                )}
              </section>
            )}

            {(section === "home" || section === "series") && (
              <section className="nova-section">
                <h2>Series</h2>

                <div className="nova-grid">
                  {filteredSeries.map(item => (
                    <ContentCard
                      key={item.id}
                      item={item}
                      type="Serie"
                      onPlay={item => setSelected(item)}
                    />
                  ))}
                </div>

                {filteredSeries.map(item => (
                  <div className="nova-series-detail" key={`detail-${item.id}`}>
                    <h3>{item.title}</h3>

                    {(item.seasons || []).map(season => (
                      <div key={season.id} className="nova-season">
                        <h4>{season.title || `Temporada ${season.season_number}`}</h4>

                        <div className="nova-episode-list">
                          {(season.episodes || []).map(episode => (
                            <button
                              key={episode.id}
                              onClick={() => playEpisode(episode)}
                            >
                              <span>▶</span>
                              <div>
                                <strong>
                                  {episode.episode_number}. {episode.title}
                                </strong>
                                <small>{episode.description}</small>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

                {filteredSeries.length === 0 && (
                  <p className="nova-state">Todavía no hay series publicadas.</p>
                )}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="nova-footer">
        <a href="/" className="nova-logo">NOVA<span>+</span></a>
        <p>Entretenimiento en un solo lugar.</p>
        <span>© {new Date().getFullYear()} NOVA+</span>
      </footer>

      {selected && (
        <Player item={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

export default function App() {
  if (window.location.pathname.startsWith("/admin")) {
    return <Admin />;
  }

  return <Catalog />;
}
