const POSTER_BASE = "https://image.tmdb.org/t/p/w500";

const SERVERS = [
  {
    id: "server1",
    name: "Server 1 (Premium)",
    getUrl: ({ type, id, title, season, episode }) =>
      type === "tv"
        ? `https://embed.vidrift.net/embed/tv/${id}/${season}/${episode}`
        : `https://embed.vidrift.net/embed/movie/${id}?title=${encodeURIComponent(title)}&brand=Stream&brandColor=2b60ff&download=1`,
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
        : `https://player.vidgold.net/embed/movie/${id}?primarycolor=3f74d6&secondarycolor=0e1116&iconcolor=eef3fb&iconsize=1.3&font=Verdana`,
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

const homeLink = document.getElementById("home-link");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const resultsGrid = document.getElementById("results-grid");
const statusMessage = document.getElementById("status-message");

const playerSection = document.getElementById("player-section");
const videoPlayer = document.getElementById("video-player");
const mediaTitle = document.getElementById("media-title");
const mediaTypeBadge = document.getElementById("media-type-badge");
const mediaIdEl = document.getElementById("media-id");
const mediaRelease = document.getElementById("media-release");
const mediaRating = document.getElementById("media-rating");
const mediaOverview = document.getElementById("media-overview");
const playerNotice = document.getElementById("player-notice");

const tvControls = document.getElementById("tv-controls");
const seasonSelect = document.getElementById("season-select");
const episodeSelect = document.getElementById("episode-select");
const serverButtonsContainer = document.getElementById("server-buttons");

let currentMedia = null;
let currentServerId = SERVERS[0].id;
let currentSeason = 1;
let currentEpisode = 1;

// Build server switcher buttons + Trailer button
function renderServerButtons() {
  serverButtonsContainer.innerHTML = "";

  SERVERS.forEach((server) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `server-btn${server.id === currentServerId ? " active" : ""}`;
    btn.textContent = server.name;
    btn.addEventListener("click", () => {
      currentServerId = server.id;
      updateActiveServerButton();
      loadCurrentPlayer();
    });
    btn.dataset.serverId = server.id;
    serverButtonsContainer.appendChild(btn);
  });

  const trailerBtn = document.createElement("button");
  trailerBtn.type = "button";
  trailerBtn.className = `server-btn${currentServerId === "trailer" ? " active" : ""}`;
  trailerBtn.textContent = "Trailer";
  trailerBtn.dataset.serverId = "trailer";
  trailerBtn.addEventListener("click", () => {
    currentServerId = "trailer";
    updateActiveServerButton();
    loadCurrentPlayer();
  });
  serverButtonsContainer.appendChild(trailerBtn);
}

function updateActiveServerButton() {
  document.querySelectorAll(".server-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.serverId === currentServerId);
  });
}

async function loadTrending() {
  statusMessage.textContent = "Loading trending movies & TV shows...";
  resultsGrid.innerHTML = "";

  try {
    const res = await fetch("/api/tmdb?action=trending");
    if (!res.ok) throw new Error("Failed to load trending.");
    const data = await res.json();
    const items = (data.results || []).filter(
      (item) => item.media_type === "movie" || item.media_type === "tv"
    );

    statusMessage.textContent = "Trending this week — click any title to stream.";
    renderResults(items);
  } catch (err) {
    statusMessage.textContent = "Could not load trending titles. Try searching above.";
    console.error(err);
  }
}

searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;

  statusMessage.textContent = `Searching for "${query}"...`;
  resultsGrid.innerHTML = "";

  try {
    const res = await fetch(`/api/tmdb?action=search&query=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error("Search failed.");
    const data = await res.json();
    const items = (data.results || []).filter(
      (item) => item.media_type === "movie" || item.media_type === "tv"
    );

    if (items.length === 0) {
      statusMessage.textContent = "No movies or TV shows found. Try another title.";
      return;
    }

    statusMessage.textContent = `Found ${items.length} results for "${query}".`;
    renderResults(items);
  } catch (err) {
    statusMessage.textContent = "Error searching TMDB.";
    console.error(err);
  }
});

homeLink.addEventListener("click", () => {
  searchInput.value = "";
  playerSection.classList.add("hidden");
  videoPlayer.src = "";
  loadTrending();
});

function renderResults(items) {
  resultsGrid.innerHTML = "";

  items.forEach((item) => {
    const type = item.media_type === "tv" ? "tv" : "movie";
    const titleText = type === "tv" ? item.name : item.title;
    const dateText = type === "tv" ? item.first_air_date : item.release_date;
    const year = dateText ? dateText.slice(0, 4) : "N/A";

    const card = document.createElement("article");
    card.className = "movie-card";
    card.addEventListener("click", () => selectMedia(item.id, type));

    const badge = document.createElement("span");
    badge.className = "card-badge";
    badge.textContent = type === "tv" ? "TV" : "Movie";

    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = titleText;
    img.src = item.poster_path
      ? `${POSTER_BASE}${item.poster_path}`
      : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='450' fill='%231e293b'%3E%3Crect width='100%25' height='100%25'/%3E%3C/svg%3E";

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = titleText;

    const meta = document.createElement("div");
    meta.className = "card-meta";
    meta.textContent = `${year} • ID: ${item.id}`;

    body.appendChild(title);
    body.appendChild(meta);
    card.appendChild(badge);
    card.appendChild(img);
    card.appendChild(body);
    resultsGrid.appendChild(card);
  });
}

async function selectMedia(tmdbId, type) {
  playerNotice.textContent = "Loading details...";
  playerSection.classList.remove("hidden");
  playerSection.scrollIntoView({ behavior: "smooth" });

  try {
    const res = await fetch(
      `/api/tmdb?action=details&type=${encodeURIComponent(type)}&id=${encodeURIComponent(tmdbId)}`
    );
    if (!res.ok) throw new Error("Failed to fetch details.");
    const data = await res.json();

    const titleText = type === "tv" ? data.name : data.title;
    const releaseText = type === "tv" ? data.first_air_date : data.release_date;

    currentMedia = {
      id: data.id,
      type,
      title: titleText,
      seasons: data.seasons || [],
      videos: data.videos?.results || [],
    };

    mediaTitle.textContent = titleText;
    mediaTypeBadge.textContent = type === "tv" ? "TV Show" : "Movie";
    mediaIdEl.textContent = data.id;
    mediaRelease.textContent = releaseText || "N/A";
    mediaRating.textContent = data.vote_average ? `${data.vote_average.toFixed(1)} / 10` : "N/A";
    mediaOverview.textContent = data.overview || "No description available.";

    if (type === "tv") {
      setupTvControls(currentMedia.seasons);
      tvControls.classList.remove("hidden");
    } else {
      tvControls.classList.add("hidden");
    }

    if (currentServerId === "trailer") {
      currentServerId = SERVERS[0].id;
    }
    updateActiveServerButton();
    loadCurrentPlayer();
  } catch (err) {
    playerNotice.textContent = "Could not load details for this title.";
    console.error(err);
  }
}

function setupTvControls(seasons) {
  const validSeasons = seasons.filter((s) => s.season_number > 0 && s.episode_count > 0);
  const seasonList = validSeasons.length > 0 ? validSeasons : [{ season_number: 1, episode_count: 10 }];

  seasonSelect.innerHTML = "";
  seasonList.forEach((s) => {
    const opt = document.createElement("option");
    opt.value = s.season_number;
    opt.textContent = `Season ${s.season_number} (${s.episode_count} eps)`;
    seasonSelect.appendChild(opt);
  });

  currentSeason = Number(seasonList[0].season_number);
  populateEpisodes(seasonList[0].episode_count);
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
  const selectedSeasonObj = (currentMedia?.seasons || []).find(
    (s) => s.season_number === currentSeason
  );
  populateEpisodes(selectedSeasonObj ? selectedSeasonObj.episode_count : 1);
  loadCurrentPlayer();
});

episodeSelect.addEventListener("change", () => {
  currentEpisode = Number(episodeSelect.value);
  loadCurrentPlayer();
});

function loadCurrentPlayer() {
  if (!currentMedia) return;

  if (currentServerId === "trailer") {
    const trailer =
      currentMedia.videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
      currentMedia.videos.find((v) => v.site === "YouTube");

    if (trailer) {
      videoPlayer.src = `https://www.youtube.com/embed/${encodeURIComponent(trailer.key)}`;
      playerNotice.textContent = "Playing official YouTube trailer.";
    } else {
      videoPlayer.src = "";
      playerNotice.textContent = "No official YouTube trailer found on TMDB.";
    }
    return;
  }

  const server = SERVERS.find((s) => s.id === currentServerId) || SERVERS[0];
  const embedUrl = server.getUrl({
    type: currentMedia.type,
    id: currentMedia.id,
    title: currentMedia.title,
    season: currentSeason,
    episode: currentEpisode,
  });

  videoPlayer.src = embedUrl;
  const epLabel = currentMedia.type === "tv" ? ` (S${currentSeason}E${currentEpisode})` : "";
  playerNotice.textContent = `Active: ${server.name}${epLabel} — if playback fails or buffers, switch to another server above.`;
}

renderServerButtons();
loadTrending();
