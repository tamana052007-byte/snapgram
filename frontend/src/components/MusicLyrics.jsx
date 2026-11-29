export default function MusicLyrics({ lyrics, className = '', summary = 'View lyrics' }) {
  if (!lyrics?.trim()) return null;

  return <details className={`music-lyrics ${className}`}>
    <summary>{summary}</summary>
    <pre>{lyrics}</pre>
  </details>;
}
