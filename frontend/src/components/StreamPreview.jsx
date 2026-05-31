/**
 * Ссылки VDO.Ninja (просмотр ?scene&room=) — это веб-страница, не видеофайл: показываем в iframe.
 * Прямые .mp4 / HLS — через <video>.
 */
export function shouldEmbedStreamUrl(url) {
  const raw = String(url || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return false;
  try {
    const { hostname } = new URL(raw);
    const h = hostname.replace(/^www\./, '').toLowerCase();
    return h === 'vdo.ninja' || h.endsWith('.vdo.ninja');
  } catch {
    return false;
  }
}

export function StreamPreview({ streamUrl }) {
  const url = String(streamUrl || '').trim();
  if (!url) return null;
  if (shouldEmbedStreamUrl(url)) {
    return (
      <iframe
        title="Онлайн-трансляция"
        src={url}
        className="video video-embed"
        allow="camera; microphone; fullscreen; display-capture; autoplay"
        allowFullScreen
      />
    );
  }
  return (
    <video className="video" controls autoPlay muted src={url}>
      Ваш браузер не поддерживает воспроизведение этого видео.
    </video>
  );
}
