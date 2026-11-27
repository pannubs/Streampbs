const TMDB_API_KEY = "87aa3987ab1ceda87599ea8c3bc28925";
const TMDB_DIRECT_BASE = "https://api.themoviedb.org/3";
const POSTER_BASE = "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";

const GENRE_MAP = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
  99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
  27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Sci-Fi",
  10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
  10759: "Action & Adventure", 10765: "Sci-Fi & Fantasy", 10768: "War & Politics",
};

const SERVERS = [
  {
    id: "server1",
    name: "Server 1 (Premium)",
    getUrl: ({ type, id, title, season, episode }) =>
      type === "tv"
        ? `https://embed.vidrift.net/embed/tv/${id}/${season}/${episode}`
        : `https://embed.vidrift.net/embed/movie/${id}?title=${encodeURIComponent(title)}&brand=Stream&brandColor=e11d48&download=1`,
  },
  {
    id: "server2",
    name: "Server 2",
    getUrl: ({ type, id, season, episode }) =>
      type === "tv"
        ? `https://player.vidmario.net/embed/tv/${id}/${season}/${episode}`
        : `https://player.vidmario.net/embed/movie/${id}`,
  },
  {
    id: "server3",
    name: "Server 3 (Gold)",
    getUrl: ({ type, id, season, episode }) =>
      type === "tv"
        ? `https://player.vidgold.net/embed/tv/${id}/${season}/${episode}`
        : `https://player.vidgold.net/embed/movie/${id}?primarycolor=e11d48&secondarycolor=0b0b0f&iconcolor=eef3fb&iconsize=1.3&font=Verdana`,
  },
  {
    id: "server4",
    name: "Server 4",
    getUrl: ({ type, id, season, episode }) =>
      type === "tv"
        ? `https://vidqueen.st/embed/tv/${id}/${season}/${episode}`
        : `https://vidqueen.st/embed/movie/${id}`,
  },
  {
    id: "server5",
    name: "Server 5 (Premium)",
    getUrl: ({ type, id, season, episode }) =>
      type === "tv"
        ? `https://vidbolt.xyz/tv/${id}/${season}/${episode}`
        : `https://vidbolt.xyz/movie/${id}`,
  },
];

// DOM elements
const topBar = document.getElementById("top-bar");
const bottomNav = document.getElementById("bottom-nav");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search");

const homeView = document.getElementById("home-view");
const nowShowingRow = document.getElementById("now-showing-row");
const popularList = document.getElementById("popular-list");
const seeAllNowBtn = document.getElementById("see-all-now");
const seeAllPopularBtn = document.getElementById("see-all-popular");

const gridView = document.getElementById("grid-view");
const gridTitle = document.getElementById("grid-title");
const gridBackBtn = document.getElementById("grid-back-btn");
const gridStatus = document.getElementById("grid-status");
const gridContainer = document.getElementById("grid-container");

const detailView = document.getElementById("detail-view");
const detailBackdrop = document.getElementById("detail-backdrop");
const detailBackBtn = document.getElementById("detail-back");
const detailBookmarkBtn = document.getElementById("detail-bookmark");
const detailTitle = document.getElementById("detail-title");
const detailGenres = document.getElementById("detail-genres");
const detailRating = document.getElementById("detail-rating");
const detailDurationLabel = document.getElementById("detail-duration-label");
const detailDuration = document.getElementById("detail-duration");
const detailOverview = document.getElementById("detail-overview");
const detailTmdbId = document.getElementById("detail-tmdb-id");
const btnTrailer = document.getElementById("btn-trailer");
const watchNowBtn = document.getElementById("watch-now-btn");

const playerPanel = document.getElementById("player-panel");
const videoPlayer = document.getElementById("video-player");
const tvControls = document.getElementById("tv-controls");
const seasonSelect = document.getElementById("season-select");
const episodeSelect = document.getElementById("episode-select");
const serverButtonsContainer = document.getElementById("server-buttons");
const playerNotice = document.getElementById("player-notice");

let activeTab = "home";
let previousView = "home";
let cachedNowShowing = [];
let cachedPopular = [];
let currentMedia = null;
let currentServerId = SERVERS[0].id;
let currentSeason = 1;
let currentEpisode = 1;

const PLACEHOLDER_POSTER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='450' fill='%2315151c'%3E%3Crect width='100%25' height='100%25'/%3E%3C/svg%3E";

// Uses Cloudflare Pages Function first, falls back to direct TMDB if static-only
async function tmdbFetch(action, params = {}) {
  const qs = new URLSearchParams({ action, ...params }).toString();
  try {
    const res = await fetch(`/api/tmdb?${qs}`);
    if (res.ok) return await res.json();
  } catch (_) {
    // Fall through to direct TMDB request
  }

  let directUrl = "";
  const page = params.page || 1;
  if (action === "now_playing") {
    directUrl = `${TMDB_DIRECT_BASE}/movie/now_playing?api_key=${TMDB_API_KEY}&language=en-US&page=${page}`;
  } else if (action === "popular") {
    directUrl = `${TMDB_DIRECT_BASE}/movie/popular?api_key=${TMDB_API_KEY}&language=en-US&page=${page}`;
  } else if (action === "tv_popular") {
    directUrl = `${TMDB_DIRECT_BASE}/tv/popular?api_key=${TMDB_API_KEY}&language=en-US&page=${page}`;
  } else if (action === "search") {
    directUrl = `${TMDB_DIRECT_BASE}/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(params.query || "")}&include_adult=false&language=en-US&page=${page}`;
  } else if (action === "details") {
    directUrl = `${TMDB_DIRECT_BASE}/${params.type || "movie"}/${params.id}?api_key=${TMDB_API_KEY}&append_to_response=videos&language=en-US`;
  }

  const fallbackRes = await fetch(directUrl);
  if (!fallbackRes.ok) throw new Error("TMDB request failed.");
  return await fallbackRes.json();
}

// Watchlist helpers (localStorage)
function getWatchlist() {
  try {
    return JSON.parse(localStorage.getItem("streampbs_watchlist") || "[]");
  } catch {
    return [];
  }
}

function saveWatchlist(list) {
  localStorage.setItem("streampbs_watchlist", JSON.stringify(list));
}

function isInWatchlist(id, type) {
  return getWatchlist().some((item) => item.id === id && item.type === type);
}

function toggleWatchlist(media) {
  const list = getWatchlist();
  const idx = list.findIndex((item) => item.id === media.id && item.type === media.type);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift({
      id: media.id,
      type: media.type,
      title: media.title,
      poster_path: media.poster_path,
      vote_average: media.vote_average,
      release_date: media.release_date,
    });
  }
  saveWatchlist(list);
  detailBookmarkBtn.classList.toggle("saved", isInWatchlist(media.id, media.type));
}

// Formatting helpers
function formatRating(val) {
  return val ? `${Number(val).toFixed(1)}/10 TMDB` : "N/A";
}

function formatRuntime(minutes) {
  if (!minutes) return "N/A";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function starSvg() {
  return `<svg class="star-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>`;
}

// View switching
function setActiveNav(tab) {
  activeTab = tab;
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
}

function showHome() {
  closePlayerAudio();
  previousView = "home";
  setActiveNav("home");
  topBar.classList.remove("hidden");
  bottomNav.classList.remove("hidden");
  homeView.classList.remove("hidden");
  gridView.classList.add("hidden");
  detailView.classList.add("hidden");
  window.scrollTo(0, 0);
}

function showGrid(title, items, { showBack = false, emptyMsg = "Nothing to display." } = {}) {
  closePlayerAudio();
  previousView = "grid";
  topBar.classList.remove("hidden");
  bottomNav.classList.remove("hidden");
  homeView.classList.add("hidden");
  detailView.classList.add("hidden");
  gridView.classList.remove("hidden");

  gridTitle.textContent = title;
  gridBackBtn.classList.toggle("hidden", !showBack);
  gridContainer.innerHTML = "";

  if (!items || items.length === 0) {
    gridStatus.textContent = emptyMsg;
    return;
  }

  gridStatus.textContent = "";
  items.forEach((item) => {
    const type = item.media_type === "tv" || item.type === "tv" ? "tv" : "movie";
    const name = item.title || item.name || "Untitled";

    const card = document.createElement("article");
    card.className = "grid-card";
    card.addEventListener("click", () => openDetails(item.id, type));

    const posterWrap = document.createElement("div");
    posterWrap.className = "poster-wrap";

    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = name;
    img.src = item.poster_path ? `${POSTER_BASE}${item.poster_path}` : PLACEHOLDER_POSTER;

    const tag = document.createElement("span");
    tag.className = "type-tag";
    tag.textContent = type === "tv" ? "TV" : "Movie";

    posterWrap.appendChild(img);
    posterWrap.appendChild(tag);

    const h3 = document.createElement("div");
    h3.className = "card-title";
    h3.textContent = name;

    const rating = document.createElement("div");
    rating.className = "rating-line";
    rating.innerHTML = `${starSvg()}<span>${formatRating(item.vote_average)}</span>`;

    card.appendChild(posterWrap);
    card.appendChild(h3);
    card.appendChild(rating);
    gridContainer.appendChild(card);
  });

  window.scrollTo(0, 0);
}

// Render Home Screen
async function initHome() {
  try {
    const [nowData, popData] = await Promise.all([
      tmdbFetch("now_playing"),
      tmdbFetch("popular"),
    ]);

    cachedNowShowing = (nowData.results || []).map((m) => ({ ...m, media_type: "movie" }));
    cachedPopular = (popData.results || []).map((m) => ({ ...m, media_type: "movie" }));

    renderNowShowing(cachedNowShowing.slice(0, 12));
    renderPopular(cachedPopular.slice(0, 10));
  } catch (err) {
    nowShowingRow.innerHTML = `<p class="status-text">Could not load movies. Check your connection.</p>`;
    console.error(err);
  }
}

function renderNowShowing(movies) {
  nowShowingRow.innerHTML = "";
  movies.forEach((movie) => {
    const card = document.createElement("article");
    card.className = "carousel-card";
    card.addEventListener("click", () => openDetails(movie.id, "movie"));

    const posterWrap = document.createElement("div");
    posterWrap.className = "poster-wrap";

    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = movie.title;
    img.src = movie.poster_path ? `${POSTER_BASE}${movie.poster_path}` : PLACEHOLDER_POSTER;
    posterWrap.appendChild(img);

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = movie.title;

    const rating = document.createElement("div");
    rating.className = "rating-line";
    rating.innerHTML = `${starSvg()}<span>${formatRating(movie.vote_average)}</span>`;

    card.appendChild(posterWrap);
    card.appendChild(title);
    card.appendChild(rating);
    nowShowingRow.appendChild(card);
  });
}

function renderPopular(movies) {
  popularList.innerHTML = "";
  movies.forEach((movie) => {
    const item = document.createElement("article");
    item.className = "popular-item";
    item.addEventListener("click", () => openDetails(movie.id, "movie"));

    const img = document.createElement("img");
    img.className = "popular-thumb";
    img.loading = "lazy";
    img.alt = movie.title;
    img.src = movie.poster_path ? `${POSTER_BASE}${movie.poster_path}` : PLACEHOLDER_POSTER;

    const info = document.createElement("div");
    info.className = "popular-info";

    const h3 = document.createElement("h3");
    h3.textContent = movie.title;

    const rating = document.createElement("div");
    rating.className = "rating-line";
    rating.innerHTML = `${starSvg()}<span>${formatRating(movie.vote_average)}</span>`;

    const genresDiv = document.createElement("div");
    genresDiv.className = "genre-pills";
    (movie.genre_ids || []).slice(0, 3).forEach((gid) => {
      if (GENRE_MAP[gid]) {
        const pill = document.createElement("span");
        pill.className = "genre-pill";
        pill.textContent = GENRE_MAP[gid];
        genresDiv.appendChild(pill);
      }
    });

    const sub = document.createElement("div");
    sub.className = "meta-sub";
    const year = movie.release_date ? movie.release_date.slice(0, 4) : "Movie";
    sub.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M12 7v5l3 2" stroke-linecap="round"></path>
      </svg>
      <span>${year} • ID: ${movie.id}</span>
    `;

    info.appendChild(h3);
    info.appendChild(rating);
    info.appendChild(genresDiv);
    info.appendChild(sub);

    item.appendChild(img);
    item.appendChild(info);
    popularList.appendChild(item);
  });
}

// Search
async function runSearch(query) {
  const clean = query.trim();
  if (!clean) {
    showHome();
    return;
  }

  setActiveNav("search");
  topBar.classList.remove("hidden");
  bottomNav.classList.remove("hidden");
  homeView.classList.add("hidden");
  detailView.classList.add("hidden");
  gridView.classList.remove("hidden");

  gridTitle.textContent = `Results for "${clean}"`;
  gridBackBtn.classList.add("hidden");
  gridStatus.textContent = "Searching TMDB...";
  gridContainer.innerHTML = "";

  try {
    const data = await tmdbFetch("search", { query: clean });
    const items = (data.results || []).filter(
      (i) => i.media_type === "movie" || i.media_type === "tv"
    );
    showGrid(`Results for "${clean}"`, items, {
      emptyMsg: "No movies or TV shows found. Try another title.",
    });
  } catch (err) {
    gridStatus.textContent = "Search failed. Please try again.";
    console.error(err);
  }
}

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  runSearch(searchInput.value);
});

searchInput.addEventListener("input", () => {
  clearSearchBtn.classList.toggle("hidden", !searchInput.value);
});

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  clearSearchBtn.classList.add("hidden");
  showHome();
});

// Details & Player Screen
async function openDetails(tmdbId, type) {
  topBar.classList.add("hidden");
  bottomNav.classList.add("hidden");
  homeView.classList.add("hidden");
  gridView.classList.add("hidden");
  detailView.classList.remove("hidden");
  playerPanel.classList.add("hidden");
  videoPlayer.src = "";
  window.scrollTo(0, 0);

  detailTitle.textContent = "Loading...";
  detailGenres.textContent = "";
  detailOverview.textContent = "";
  detailRating.textContent = "--";
  detailDuration.textContent = "--";
  detailBackdrop.src = PLACEHOLDER_POSTER;

  try {
    const data = await tmdbFetch("details", { id: tmdbId, type });
    const title = type === "tv" ? data.name : data.title;
    const release = type === "tv" ? data.first_air_date : data.release_date;

    currentMedia = {
      id: data.id,
      type,
      title,
      poster_path: data.poster_path,
      vote_average: data.vote_average,
      release_date: release,
      seasons: data.seasons || [],
      videos: data.videos?.results || [],
    };

    const heroPath = data.backdrop_path || data.poster_path;
    detailBackdrop.src = heroPath ? `${BACKDROP_BASE}${heroPath}` : PLACEHOLDER_POSTER;
    detailTitle.textContent = title;
    detailTmdbId.textContent = data.id;

    const genreNames = (data.genres || []).slice(0, 3).map((g) => g.name);
    detailGenres.innerHTML = genreNames.length
      ? genreNames.map((g) => `<span>${g}</span>`).join(`<span class="dot">&bull;</span>`)
      : `<span>${type === "tv" ? "TV Series" : "Movie"}</span>`;

    detailRating.textContent = data.vote_average ? `${data.vote_average.toFixed(1)}/10` : "N/A";
    if (type === "tv") {
      detailDurationLabel.textContent = "Seasons";
      const sCount = data.number_of_seasons || 1;
      detailDuration.textContent = `${sCount} ${sCount === 1 ? "Season" : "Seasons"}`;
      setupTvControls(currentMedia.seasons);
      tvControls.classList.remove("hidden");
    } else {
      detailDurationLabel.textContent = "Duration";
      detailDuration.textContent = formatRuntime(data.runtime);
      tvControls.classList.add("hidden");
    }

    detailOverview.textContent = data.overview || "No overview available for this title.";
    detailBookmarkBtn.classList.toggle("saved", isInWatchlist(data.id, type));
    watchNowBtn.textContent = "Watch Now";
  } catch (err) {
    detailTitle.textContent = "Failed to load details";
    detailOverview.textContent = "Please go back and try again.";
    console.error(err);
  }
}

function closePlayerAudio() {
  videoPlayer.src = "";
}

detailBackBtn.addEventListener("click", () => {
  closePlayerAudio();
  detailView.classList.add("hidden");
  topBar.classList.remove("hidden");
  bottomNav.classList.remove("hidden");
  if (previousView === "grid") {
    gridView.classList.remove("hidden");
  } else {
    homeView.classList.remove("hidden");
  }
});

detailBookmarkBtn.addEventListener("click", () => {
  if (currentMedia) toggleWatchlist(currentMedia);
});

// Server switcher + Player logic
function renderServerButtons() {
  serverButtonsContainer.innerHTML = "";
  SERVERS.forEach((server) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "server-btn";
    btn.dataset.serverId = server.id;
    btn.textContent = server.name;
    btn.addEventListener("click", () => {
      currentServerId = server.id;
      loadCurrentPlayer();
    });
    serverButtonsContainer.appendChild(btn);
  });
}

function updateActiveServerBtn() {
  document.querySelectorAll(".server-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.serverId === currentServerId);
  });
}

function setupTvControls(seasons) {
  const valid = seasons.filter((s) => s.season_number > 0 && s.episode_count > 0);
  const list = valid.length ? valid : [{ season_number: 1, episode_count: 10 }];

  seasonSelect.innerHTML = "";
  list.forEach((s) => {
    const opt = document.createElement("option");
    opt.value = s.season_number;
    opt.textContent = `Season ${s.season_number}`;
    seasonSelect.appendChild(opt);
  });

  currentSeason = Number(list[0].season_number);
  populateEpisodes(list[0].episode_count);
}

function populateEpisodes(count) {
  episodeSelect.innerHTML = "";
  const total = Math.max(1, count || 1);
  for (let i = 1; i <= total; i++) {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = `Episode ${i}`;
    episodeSelect.appendChild(opt);
  }
  currentEpisode = 1;
}

seasonSelect.addEventListener("change", () => {
  currentSeason = Number(seasonSelect.value);
  const sObj = (currentMedia?.seasons || []).find((s) => s.season_number === currentSeason);
  populateEpisodes(sObj ? sObj.episode_count : 1);
  if (!playerPanel.classList.contains("hidden")) loadCurrentPlayer();
});

episodeSelect.addEventListener("change", () => {
  currentEpisode = Number(episodeSelect.value);
  if (!playerPanel.classList.contains("hidden")) loadCurrentPlayer();
});

function loadCurrentPlayer() {
  if (!currentMedia) return;
  playerPanel.classList.remove("hidden");

  if (currentServerId === "trailer") {
    updateActiveServerBtn();
    const trailer =
      currentMedia.videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
      currentMedia.videos.find((v) => v.site === "YouTube");

    if (trailer) {
      videoPlayer.src = `https://www.youtube.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1`;
      playerNotice.textContent = "Playing official YouTube trailer.";
    } else {
      videoPlayer.src = "";
      playerNotice.textContent = "No official YouTube trailer found on TMDB.";
    }
    playerPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const server = SERVERS.find((s) => s.id === currentServerId) || SERVERS[0];
  currentServerId = server.id;
  updateActiveServerBtn();

  videoPlayer.src = server.getUrl({
    type: currentMedia.type,
    id: currentMedia.id,
    title: currentMedia.title,
    season: currentSeason,
    episode: currentEpisode,
  });

  const ep = currentMedia.type === "tv" ? ` • S${currentSeason}E${currentEpisode}` : "";
  playerNotice.textContent = `Playing on ${server.name}${ep}. If it buffers, switch servers above.`;
  playerPanel.scrollIntoView({ behavior: "smooth", block: "center" });
}

watchNowBtn.addEventListener("click", () => {
  currentServerId = SERVERS[0].id;
  loadCurrentPlayer();
});

btnTrailer.addEventListener("click", () => {
  currentServerId = "trailer";
  loadCurrentPlayer();
});

// See All & Bottom Navigation
seeAllNowBtn.addEventListener("click", () => {
  showGrid("Now Showing", cachedNowShowing, { showBack: true });
});

seeAllPopularBtn.addEventListener("click", () => {
  showGrid("Popular Movies", cachedPopular, { showBack: true });
});

gridBackBtn.addEventListener("click", showHome);

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const tab = btn.dataset.tab;
    setActiveNav(tab);

    if (tab === "home") {
      showHome();
    } else if (tab === "search") {
      showGrid("Search Movies & TV", [], {
        emptyMsg: "Type a movie or TV show title in the search bar above.",
      });
      searchInput.focus();
    } else if (tab === "watchlist") {
      showGrid("My Watchlist", getWatchlist(), {
        emptyMsg: "Your watchlist is empty. Tap the bookmark icon on any movie or TV show to save it.",
      });
    } else if (tab === "tv") {
      showGrid("Popular TV Shows", [], { emptyMsg: "Loading TV shows..." });
      try {
        const data = await tmdbFetch("tv_popular");
        const shows = (data.results || []).map((s) => ({ ...s, media_type: "tv" }));
        showGrid("Popular TV Shows", shows);
      } catch {
        gridStatus.textContent = "Could not load TV shows.";
      }
    }
  });
});

renderServerButtons();
initHome();
