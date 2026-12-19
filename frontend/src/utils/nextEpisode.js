const NEXT_EPISODE_LEAD_SECONDS = 30;

export function getNextPlayableEpisode(movieType, episodes, currentIndex) {
  const nextEpisode = episodes[currentIndex + 1];
  return movieType !== 'single' && nextEpisode?.link_m3u8 ? nextEpisode : null;
}

export function shouldShowNextEpisode(currentTime, duration, episode) {
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime) || currentTime < 0 || currentTime >= duration) {
    return false;
  }

  const marker = episode?.creditsStart ?? episode?.credits_start;
  const creditsStart = typeof marker === 'number' || (typeof marker === 'string' && marker.trim())
    ? Number(marker)
    : NaN;

  if (Number.isFinite(creditsStart) && creditsStart >= 0 && creditsStart < duration) {
    return currentTime >= creditsStart;
  }

  return duration - currentTime <= NEXT_EPISODE_LEAD_SECONDS;
}

export function formatEpisodeLabel(name) {
  const label = typeof name === 'string' ? name.trim() : '';
  if (!label) return 'Tập tiếp theo';
  return /^tập(?:\s|$)/iu.test(label) ? label : `Tập ${label}`;
}
