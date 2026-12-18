
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const emptyMovie = {
  title: "",
  description: "",
  poster_url: "",
  video_url: "",
  genre: "",
  release_year: "",
  duration_minutes: "",
  status: "published"
};

const emptySeries = {
  title: "",
  description: "",
  poster_url: "",
  genre: "",
  release_year: "",
  status: "published"
};

const emptyEpisode = {
  title: "",
  description: "",
  season_id: "",
  episode_number: "",
  video_url: "",
  duration_minutes: "",
  status: "published"
};

export default function Admin() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState("movies");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [seasons, setSeasons] = useState([]);
  const [episodes, setEpisodes] = useState([]);

  const [movie, setMovie] = useState(emptyMovie);
  const [newSeries, setNewSeries] = useState(emptySeries);
  const [episode, setEpisode] = useState(emptyEpisode);

  const [seasonSeries, setSeasonSeries] = useState("");
  const [seasonNumber, setSeasonNumber] = useState("2");
  const [seasonTitle, setSeasonTitle] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
        setLoading(false);
      }
    );

    supabase.auth.getSession().then(({ data: result }) => {
      setSession(result.session);
      setLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  async function api(endpoint, options = {}) {
    if (!session?.access_token) {
      throw new Error("Inicia sesión nuevamente.");
    }

    const response = await fetch(endpoint, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
        ...(options.headers || {})
      }
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(result.error || "Ocurrió un error.");
    }

    return result;
  }

  async function loadLibrary() {
    try {
      const result = await api("/api/admin/library");

      setMovies(result.movies || []);
      setSeries(result.series || []);
      setSeasons(result.seasons || []);
      setEpisodes(result.episodes || []);
    } catch (error) {
      setMessage(error.message);
    }
  }

  useEffect(() => {
    if (session) loadLibrary();
  }, [session]);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      setMessage("Inicio de sesión correcto.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setSession(null);
    setMovies([]);
    setSeries([]);
    setSeasons([]);
    setEpisodes([]);
  }

  async function submitMovie(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      await api("/api/admin/movies", {
        method: "POST",
        body: JSON.stringify(movie)
      });

      setMovie(emptyMovie);
      setMessage("Película registrada correctamente.");
      await loadLibrary();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitSeries(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      await api("/api/admin/series", {
        method: "POST",
        body: JSON.stringify(newSeries)
      });

      setNewSeries(emptySeries);
      setMessage("Serie creada con su primera temporada.");
      await loadLibrary();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitSeason(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      await api("/api/admin/seasons", {
        method: "POST",
        body: JSON.stringify({
          series_id: seasonSeries,
          season_number: seasonNumber,
          title: seasonTitle
        })
      });

      setMessage("Temporada creada.");
      setSeasonTitle("");
      await loadLibrary();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitEpisode(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      await api("/api/admin/episodes", {
        method: "POST",
        body: JSON.stringify(episode)
      });

      setEpisode(emptyEpisode);
      setMessage("Capítulo registrado correctamente.");
      await loadLibrary();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(endpoint, label) {
    if (!window.confirm(`¿Seguro que deseas eliminar ${label}?`)) return;

    setBusy(true);
    setMessage("");

    try {
      const result = await api(endpoint, { method: "DELETE" });
      setMessage(result.message || "Contenido eliminado.");
      await loadLibrary();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="admin-loading">Cargando NOVA+...</main>;
  }

  if (!session) {
    return (
      <main className="admin-login">
        <form className="admin-login-card" onSubmit={login}>
          <div className="admin-logo">NOVA<span>+</span></div>
          <p>ADMINISTRACIÓN</p>
          <h1>Bienvenido</h1>
          <p className="admin-muted">Inicia sesión para administrar tu plataforma.</p>

          <label>Correo electrónico</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            placeholder="Tu correo de Supabase"
          />

          <label>Contraseña</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            placeholder="Tu contraseña"
          />

          <button disabled={busy}>
            {busy ? "Ingresando..." : "Entrar al panel"}
          </button>

          {message && <div className="admin-message">{message}</div>}
          <a href="/">Volver a NOVA+</a>
        </form>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <a href="/" className="admin-logo">NOVA<span>+</span></a>
        <div>
          <span>Panel administrativo</span>
          <button className="admin-logout" onClick={logout}>Cerrar sesión</button>
        </div>
      </header>

      <section className="admin-welcome">
        <div>
          <p>CONTROL CENTRAL</p>
          <h1>Administración NOVA+</h1>
          <span>Gestiona tu catálogo de películas y series.</span>
        </div>
      </section>

      <section className="admin-stats">
        <div><strong>{movies.length}</strong><span>Películas</span></div>
        <div><strong>{series.length}</strong><span>Series</span></div>
        <div><strong>{seasons.length}</strong><span>Temporadas</span></div>
        <div><strong>{episodes.length}</strong><span>Capítulos</span></div>
      </section>

      <nav className="admin-tabs">
        {[
          ["movies", "Películas"],
          ["series", "Series"],
          ["seasons", "Temporadas"],
          ["episodes", "Capítulos"]
        ].map(([value, label]) => (
          <button
            key={value}
            className={tab === value ? "active" : ""}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </nav>

      {message && <div className="admin-message">{message}</div>}

      {tab === "movies" && (
        <section className="admin-section">
          <h2>Agregar película</h2>

          <form className="admin-form" onSubmit={submitMovie}>
            <label>Título</label>
            <input
              value={movie.title}
              onChange={e => setMovie({...movie, title:e.target.value})}
              required
            />

            <label>Descripción</label>
            <textarea
              value={movie.description}
              onChange={e => setMovie({...movie, description:e.target.value})}
            />

            <label>URL de la portada</label>
            <input
              type="url"
              value={movie.poster_url}
              onChange={e => setMovie({...movie, poster_url:e.target.value})}
              placeholder="https://..."
            />

            <label>Enlace del vídeo (YouTube o Drive)</label>
            <input
              type="url"
              value={movie.video_url}
              onChange={e => setMovie({...movie, video_url:e.target.value})}
              required
              placeholder="https://..."
            />

            <label>Género</label>
            <input
              value={movie.genre}
              onChange={e => setMovie({...movie, genre:e.target.value})}
            />

            <div className="admin-form-grid">
              <div>
                <label>Año</label>
                <input
                  type="number"
                  value={movie.release_year}
                  onChange={e => setMovie({...movie, release_year:e.target.value})}
                />
              </div>
              <div>
                <label>Duración en minutos</label>
                <input
                  type="number"
                  value={movie.duration_minutes}
                  onChange={e => setMovie({...movie, duration_minutes:e.target.value})}
                />
              </div>
            </div>

            <label>Estado</label>
            <select
              value={movie.status}
              onChange={e => setMovie({...movie, status:e.target.value})}
            >
              <option value="published">Publicada</option>
              <option value="draft">Borrador</option>
            </select>

            <button disabled={busy}>
              {busy ? "Guardando..." : "Registrar película"}
            </button>
          </form>

          <h2>Películas registradas</h2>

          <div className="admin-list">
            {movies.map(item => (
              <div className="admin-item" key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.status === "published" ? "Publicada" : "Borrador"}</span>
                </div>
                <button
                  className="admin-delete"
                  disabled={busy}
                  onClick={() => removeItem(`/api/admin/movies/${item.id}`, item.title)}
                >
                  Eliminar
                </button>
              </div>
            ))}
            {movies.length === 0 && <p>Aún no hay películas.</p>}
          </div>
        </section>
      )}

      {tab === "series" && (
        <section className="admin-section">
          <h2>Crear serie</h2>

          <form className="admin-form" onSubmit={submitSeries}>
            <label>Título</label>
            <input
              value={newSeries.title}
              onChange={e => setNewSeries({...newSeries, title:e.target.value})}
              required
            />

            <label>Descripción</label>
            <textarea
              value={newSeries.description}
              onChange={e => setNewSeries({...newSeries, description:e.target.value})}
            />

            <label>URL de portada</label>
            <input
              type="url"
              value={newSeries.poster_url}
              onChange={e => setNewSeries({...newSeries, poster_url:e.target.value})}
            />

            <label>Género</label>
            <input
              value={newSeries.genre}
              onChange={e => setNewSeries({...newSeries, genre:e.target.value})}
            />

            <label>Año</label>
            <input
              type="number"
              value={newSeries.release_year}
              onChange={e => setNewSeries({...newSeries, release_year:e.target.value})}
            />

            <label>Estado</label>
            <select
              value={newSeries.status}
              onChange={e => setNewSeries({...newSeries, status:e.target.value})}
            >
              <option value="published">Publicada</option>
              <option value="draft">Borrador</option>
            </select>

            <button disabled={busy}>
              {busy ? "Creando..." : "Crear serie"}
            </button>
          </form>

          <h2>Series registradas</h2>

          <div className="admin-list">
            {series.map(item => (
              <div className="admin-item" key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.status === "published" ? "Publicada" : "Borrador"}</span>
                </div>
                <button
                  className="admin-delete"
                  disabled={busy}
                  onClick={() => removeItem(`/api/admin/series/${item.id}`, item.title)}
                >
                  Eliminar serie
                </button>
              </div>
            ))}
            {series.length === 0 && <p>Aún no hay series.</p>}
          </div>
        </section>
      )}

      {tab === "seasons" && (
        <section className="admin-section">
          <h2>Agregar temporada</h2>

          <form className="admin-form" onSubmit={submitSeason}>
            <label>Serie</label>
            <select
              value={seasonSeries}
              onChange={e => setSeasonSeries(e.target.value)}
              required
            >
              <option value="">Seleccionar serie</option>
              {series.map(item => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </select>

            <label>Número de temporada</label>
            <input
              type="number"
              min="2"
              value={seasonNumber}
              onChange={e => setSeasonNumber(e.target.value)}
              required
            />

            <label>Nombre de temporada</label>
            <input
              value={seasonTitle}
              onChange={e => setSeasonTitle(e.target.value)}
              placeholder="Ejemplo: Temporada 2"
            />

            <button disabled={busy}>Crear temporada</button>
          </form>

          <h2>Temporadas registradas</h2>
          <div className="admin-list">
            {seasons.map(item => (
              <div className="admin-item" key={item.id}>
                <div>
                  <strong>{item.title || `Temporada ${item.season_number}`}</strong>
                  <span>
                    {series.find(s => String(s.id) === String(item.series_id))?.title || "Serie"}
                  </span>
                </div>
              </div>
            ))}
            {seasons.length === 0 && <p>Aún no hay temporadas.</p>}
          </div>
        </section>
      )}

      {tab === "episodes" && (
        <section className="admin-section">
          <h2>Agregar capítulo</h2>

          <form className="admin-form" onSubmit={submitEpisode}>
            <label>Temporada</label>
            <select
              value={episode.season_id}
              onChange={e => setEpisode({...episode, season_id:e.target.value})}
              required
            >
              <option value="">Seleccionar temporada</option>
              {seasons.map(item => {
                const parent = series.find(
                  s => String(s.id) === String(item.series_id)
                );

                return (
                  <option key={item.id} value={item.id}>
                    {parent?.title || "Serie"} - {item.title || `Temporada ${item.season_number}`}
                  </option>
                );
              })}
            </select>

            <label>Título del capítulo</label>
            <input
              value={episode.title}
              onChange={e => setEpisode({...episode, title:e.target.value})}
              required
            />

            <label>Número de capítulo</label>
            <input
              type="number"
              min="1"
              value={episode.episode_number}
              onChange={e => setEpisode({...episode, episode_number:e.target.value})}
              required
            />

            <label>Descripción</label>
            <textarea
              value={episode.description}
              onChange={e => setEpisode({...episode, description:e.target.value})}
            />

            <label>Enlace del vídeo</label>
            <input
              type="url"
              value={episode.video_url}
              onChange={e => setEpisode({...episode, video_url:e.target.value})}
              placeholder="YouTube o Google Drive"
              required
            />

            <label>Duración en minutos</label>
            <input
              type="number"
              value={episode.duration_minutes}
              onChange={e => setEpisode({...episode, duration_minutes:e.target.value})}
            />

            <label>Estado</label>
            <select
              value={episode.status}
              onChange={e => setEpisode({...episode, status:e.target.value})}
            >
              <option value="published">Publicado</option>
              <option value="draft">Borrador</option>
            </select>

            <button disabled={busy}>
              {busy ? "Guardando..." : "Registrar capítulo"}
            </button>
          </form>

          <h2>Capítulos registrados</h2>

          <div className="admin-list">
            {episodes.map(item => (
              <div className="admin-item" key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <span>Capítulo {item.episode_number}</span>
                </div>
                <button
                  className="admin-delete"
                  disabled={busy}
                  onClick={() => removeItem(`/api/admin/episodes/${item.id}`, item.title)}
                >
                  Eliminar
                </button>
              </div>
            ))}
            {episodes.length === 0 && <p>Aún no hay capítulos.</p>}
          </div>
        </section>
      )}

      <footer className="admin-footer">
        NOVA+ · Panel de administración
      </footer>
    </main>
  );
}
