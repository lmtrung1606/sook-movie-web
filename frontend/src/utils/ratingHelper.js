// Shared rating helper to ensure 100% rating score synchronization across the entire application
export const getMovieRating = (movie) => {
  if (!movie) return null;

  // 1. Check cached OMDB rating from localStorage if available
  if (movie.slug) {
    try {
      const cacheRaw = localStorage.getItem('sook_omdb_cache');
      if (cacheRaw) {
        const cache = JSON.parse(cacheRaw);
        if (cache[movie.slug] && cache[movie.slug] !== 'N/A' && !isNaN(cache[movie.slug])) {
          return Number(cache[movie.slug]).toFixed(1);
        }
      }
    } catch (e) {
      // Ignore parse errors
    }
  }

  // 2. Check movie.imdb.vote_average (official IMDb rating in KKPhim metadata)
  if (movie.imdb?.vote_average && Number(movie.imdb.vote_average) > 0) {
    return Number(movie.imdb.vote_average).toFixed(1);
  }

  // 3. Check movie.tmdb.vote_average (fallback rating from TMDB metadata)
  if (movie.tmdb?.vote_average && Number(movie.tmdb.vote_average) > 0) {
    return Number(movie.tmdb.vote_average).toFixed(1);
  }

  // 4. Check generic properties
  const fallback = movie.vote_average || movie.imdbRating || movie.rating;
  if (fallback && !isNaN(fallback) && Number(fallback) > 0) {
    return Number(fallback).toFixed(1);
  }

  return null;
};

export const saveOmdbRatingToCache = (slug, rating) => {
  if (!slug || !rating || rating === 'N/A' || isNaN(rating)) return;
  try {
    const cacheRaw = localStorage.getItem('sook_omdb_cache');
    const cache = cacheRaw ? JSON.parse(cacheRaw) : {};
    cache[slug] = rating;
    localStorage.setItem('sook_omdb_cache', JSON.stringify(cache));
  } catch (e) {
    // Ignore storage errors
  }
};
