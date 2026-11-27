const TMDB_API_KEY = "87aa3987ab1ceda87599ea8c3bc28925";

export async function onRequestGet(context) {
  const { request, env } = context;
  const apiKey = env.TMDB_API_KEY || TMDB_API_KEY;

  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const baseUrl = "https://api.themoviedb.org/3";
  let tmdbUrl = "";

  if (action === "now_playing") {
    tmdbUrl = `${baseUrl}/movie/now_playing?api_key=${encodeURIComponent(apiKey)}&language=en-US&page=${page}`;
  } else if (action === "popular") {
    tmdbUrl = `${baseUrl}/movie/popular?api_key=${encodeURIComponent(apiKey)}&language=en-US&page=${page}`;
  } else if (action === "tv_popular") {
    tmdbUrl = `${baseUrl}/tv/popular?api_key=${encodeURIComponent(apiKey)}&language=en-US&page=${page}`;
  } else if (action === "search") {
    const query = (url.searchParams.get("query") || "").trim();
    if (!query) {
      return new Response(JSON.stringify({ results: [] }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    tmdbUrl = `${baseUrl}/search/multi?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=${page}`;
  } else if (action === "details") {
    const id = url.searchParams.get("id") || "";
    const type = url.searchParams.get("type") || "movie";

    if (!/^\d+$/.test(id) || (type !== "movie" && type !== "tv")) {
      return new Response(JSON.stringify({ error: "Invalid TMDB ID or media type." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    tmdbUrl = `${baseUrl}/${type}/${id}?api_key=${encodeURIComponent(apiKey)}&append_to_response=videos&language=en-US`;
  } else {
    return new Response(JSON.stringify({ error: "Invalid action parameter." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const response = await fetch(tmdbUrl);
  const data = await response.text();

  return new Response(data, {
    status: response.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}
