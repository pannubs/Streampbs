const TMDB_API_KEY = "87aa3987ab1ceda87599ea8c3bc28925";

export async function onRequestGet(context) {
  const { request, env } = context;
  const apiKey = env.TMDB_API_KEY || TMDB_API_KEY;

  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const baseUrl = "https://api.themoviedb.org/3";
  let tmdbUrl = "";

  if (action === "trending") {
    tmdbUrl = `${baseUrl}/trending/all/week?api_key=${encodeURIComponent(apiKey)}&language=en-US`;
  } else if (action === "search") {
    const query = (url.searchParams.get("query") || "").trim();
    if (!query) {
      return new Response(JSON.stringify({ results: [] }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    tmdbUrl = `${baseUrl}/search/multi?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`;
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
