
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const app = express();
const PORT = process.env.PORT || 10000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json({ limit: "1mb" }));

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

const db = SUPABASE_URL && SUPABASE_SECRET_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null;

function requireDatabase(req, res, next) {
  if (!db) {
    return res.status(503).json({
      error: "La base de datos no está configurada en el servidor."
    });
  }
  next();
}

function cleanText(value, max = 5000) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function validVideoUrl(value) {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return false;

    const allowedHosts = [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtu.be",
      "drive.google.com",
      "docs.google.com"
    ];

    return allowedHosts.includes(url.hostname);
  } catch {
    return false;
  }
}

function optionalNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

// Verificación real del administrador mediante Supabase.
async function requireAdmin(req, res, next) {
  try {
    if (!db) {
      return res.status(503).json({
        error: "Supabase no está configurado."
      });
    }

    const authorization = req.headers.authorization || "";
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return res.status(401).json({
        error: "Debes iniciar sesión."
      });
    }

    const { data: authData, error: authError } =
      await db.auth.getUser(token);

    if (authError || !authData?.user) {
      return res.status(401).json({
        error: "Sesión no válida."
      });
    }

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profileError || profile?.role !== "admin") {
      return res.status(403).json({
        error: "No tienes permisos de administrador."
      });
    }

    req.user = authData.user;
    next();
  } catch (error) {
    console.error("Error de autorización:", error);
    res.status(500).json({
      error: "No se pudo verificar tu acceso."
    });
  }
}

// Estado del servidor.
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    project: "NOVA+",
    database: db ? "configured" : "not_configured"
  });
});

// Catálogo público.
app.get("/api/catalog", requireDatabase, async (req, res) => {
  try {
    const [moviesResult, seriesResult] = await Promise.all([
      db.from("movies")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false }),

      db.from("series")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false })
    ]);

    if (moviesResult.error) throw moviesResult.error;
    if (seriesResult.error) throw seriesResult.error;

    const series = seriesResult.data || [];
    const seriesIds = series.map(item => item.id);

    let seasons = [];
    let episodes = [];

    if (seriesIds.length > 0) {
      const seasonsResult = await db
        .from("seasons")
        .select("*")
        .in("series_id", seriesIds)
        .order("season_number", { ascending: true });

      if (seasonsResult.error) throw seasonsResult.error;

      seasons = seasonsResult.data || [];

      const seasonIds = seasons.map(item => item.id);

      if (seasonIds.length > 0) {
        const episodesResult = await db
          .from("episodes")
          .select("*")
          .in("season_id", seasonIds)
          .eq("status", "published")
          .order("episode_number", { ascending: true });

        if (episodesResult.error) throw episodesResult.error;

        episodes = episodesResult.data || [];
      }
    }

    const completeSeries = series.map(item => {
      const itemSeasons = seasons
        .filter(season => String(season.series_id) === String(item.id))
        .map(season => ({
          ...season,
          episodes: episodes.filter(
            episode => String(episode.season_id) === String(season.id)
          )
        }));

      return {
        ...item,
        seasons: itemSeasons
      };
    });

    res.json({
      movies: moviesResult.data || [],
      series: completeSeries
    });
  } catch (error) {
    console.error("Error del catálogo:", error);
    res.status(500).json({
      error: "No se pudo cargar el catálogo."
    });
  }
});

// Todas las entradas del panel administrativo.
app.get(
  "/api/admin/library",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const [movies, series, seasons, episodes] = await Promise.all([
        db.from("movies").select("*").order("created_at", { ascending: false }),
        db.from("series").select("*").order("created_at", { ascending: false }),
        db.from("seasons").select("*").order("created_at", { ascending: false }),
        db.from("episodes").select("*").order("created_at", { ascending: false })
      ]);

      for (const result of [movies, series, seasons, episodes]) {
        if (result.error) throw result.error;
      }

      res.json({
        movies: movies.data || [],
        series: series.data || [],
        seasons: seasons.data || [],
        episodes: episodes.data || []
      });
    } catch (error) {
      console.error("Error de biblioteca:", error);
      res.status(500).json({
        error: "No se pudo cargar la biblioteca."
      });
    }
  }
);

// Crear película.
app.post(
  "/api/admin/movies",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const title = cleanText(req.body.title, 200);
      const description = cleanText(req.body.description, 5000);
      const video_url = cleanText(req.body.video_url, 2000);

      if (!title || !video_url || !validVideoUrl(video_url)) {
        return res.status(400).json({
          error: "Escribe un título y un enlace válido de YouTube o Google Drive."
        });
      }

      const status = req.body.status === "draft" ? "draft" : "published";

      const { data, error } = await db
        .from("movies")
        .insert({
          title,
          description,
          video_url,
          poster_url: cleanText(req.body.poster_url, 2000),
          genre: cleanText(req.body.genre, 100),
          release_year: optionalNumber(req.body.release_year),
          duration_minutes: optionalNumber(req.body.duration_minutes),
          status
        })
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        message: "Película registrada correctamente.",
        movie: data
      });
    } catch (error) {
      console.error("Error creando película:", error);
      res.status(500).json({
        error: "No se pudo registrar la película. Revisa las columnas de Supabase."
      });
    }
  }
);

// Eliminar solamente el registro de una película.
app.delete(
  "/api/admin/movies/:id",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const { error } = await db
        .from("movies")
        .delete()
        .eq("id", req.params.id);

      if (error) throw error;

      res.json({ message: "Película eliminada del catálogo." });
    } catch (error) {
      console.error("Error eliminando película:", error);
      res.status(500).json({
        error: "No se pudo eliminar la película."
      });
    }
  }
);

// Crear serie y su primera temporada.
app.post(
  "/api/admin/series",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const title = cleanText(req.body.title, 200);

      if (!title) {
        return res.status(400).json({
          error: "El título de la serie es obligatorio."
        });
      }

      const { data: newSeries, error: seriesError } = await db
        .from("series")
        .insert({
          title,
          description: cleanText(req.body.description, 5000),
          poster_url: cleanText(req.body.poster_url, 2000),
          genre: cleanText(req.body.genre, 100),
          release_year: optionalNumber(req.body.release_year),
          status: req.body.status === "draft" ? "draft" : "published"
        })
        .select()
        .single();

      if (seriesError) throw seriesError;

      const { data: firstSeason, error: seasonError } = await db
        .from("seasons")
        .insert({
          series_id: newSeries.id,
          season_number: 1,
          title: "Temporada 1"
        })
        .select()
        .single();

      if (seasonError) {
        await db.from("series").delete().eq("id", newSeries.id);
        throw seasonError;
      }

      res.status(201).json({
        message: "Serie creada correctamente.",
        series: newSeries,
        season: firstSeason
      });
    } catch (error) {
      console.error("Error creando serie:", error);
      res.status(500).json({
        error: "No se pudo crear la serie. Revisa las columnas de Supabase."
      });
    }
  }
);

// Crear una temporada adicional.
app.post(
  "/api/admin/seasons",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const series_id = req.body.series_id;
      const season_number = optionalNumber(req.body.season_number);

      if (!series_id || !season_number || season_number < 1) {
        return res.status(400).json({
          error: "Selecciona una serie y escribe el número de temporada."
        });
      }

      const { data, error } = await db
        .from("seasons")
        .insert({
          series_id,
          season_number,
          title: cleanText(req.body.title, 200) || `Temporada ${season_number}`
        })
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        message: "Temporada creada.",
        season: data
      });
    } catch (error) {
      console.error("Error creando temporada:", error);
      res.status(500).json({
        error: "No se pudo crear la temporada."
      });
    }
  }
);

// Crear capítulo.
app.post(
  "/api/admin/episodes",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const title = cleanText(req.body.title, 200);
      const season_id = req.body.season_id;
      const video_url = cleanText(req.body.video_url, 2000);
      const episode_number = optionalNumber(req.body.episode_number);

      if (!title || !season_id || !video_url ||
          !validVideoUrl(video_url) ||
          episode_number === null || episode_number < 1) {
        return res.status(400).json({
          error: "Completa el título, temporada, número y enlace válido del capítulo."
        });
      }

      const { data, error } = await db
        .from("episodes")
        .insert({
          season_id,
          title,
          episode_number,
          description: cleanText(req.body.description, 5000),
          video_url,
          duration_minutes: optionalNumber(req.body.duration_minutes),
          status: req.body.status === "draft" ? "draft" : "published"
        })
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        message: "Capítulo registrado correctamente.",
        episode: data
      });
    } catch (error) {
      console.error("Error creando capítulo:", error);
      res.status(500).json({
        error: "No se pudo registrar el capítulo. Revisa las columnas de Supabase."
      });
    }
  }
);

// Eliminar un capítulo.
app.delete(
  "/api/admin/episodes/:id",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const { error } = await db
        .from("episodes")
        .delete()
        .eq("id", req.params.id);

      if (error) throw error;

      res.json({ message: "Capítulo eliminado." });
    } catch (error) {
      console.error("Error eliminando capítulo:", error);
      res.status(500).json({
        error: "No se pudo eliminar el capítulo."
      });
    }
  }
);

// Eliminar una serie, sus temporadas y sus capítulos.
app.delete(
  "/api/admin/series/:id",
  requireDatabase,
  requireAdmin,
  async (req, res) => {
    try {
      const seriesId = req.params.id;

      const { data: seasons, error: seasonsError } = await db
        .from("seasons")
        .select("id")
        .eq("series_id", seriesId);

      if (seasonsError) throw seasonsError;

      const seasonIds = (seasons || []).map(item => item.id);

      if (seasonIds.length > 0) {
        const { error: episodesError } = await db
          .from("episodes")
          .delete()
          .in("season_id", seasonIds);

        if (episodesError) throw episodesError;

        const { error: deleteSeasonsError } = await db
          .from("seasons")
          .delete()
          .eq("series_id", seriesId);

        if (deleteSeasonsError) throw deleteSeasonsError;
      }

      const { error: deleteSeriesError } = await db
        .from("series")
        .delete()
        .eq("id", seriesId);

      if (deleteSeriesError) throw deleteSeriesError;

      res.json({
        message: "Serie, temporadas y capítulos eliminados del catálogo."
      });
    } catch (error) {
      console.error("Error eliminando serie:", error);
      res.status(500).json({
        error: "No se pudo eliminar la serie completa."
      });
    }
  }
);

// Archivos de la aplicación.
const distPath = path.join(__dirname, "dist");

app.use(express.static(distPath));

app.get("*", (req, res) => {
  res.sendFile(path.join(distPath, "index.html"), error => {
    if (error) {
      res.status(404).send("NOVA+ todavía no está compilada.");
    }
  });
});

app.listen(PORT, () => {
  console.log(`NOVA+ funcionando en el puerto ${PORT}`);
});
