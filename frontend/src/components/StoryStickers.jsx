export default function StoryStickers({ stickers = [], interactive = false, onMove, onRemove }) {
  if (!stickers.length) return null;

  return <div className={`story-sticker-layer ${interactive ? 'interactive' : ''}`} aria-label="Story stickers">
    {stickers.map((sticker, index) => {
      const key = sticker.id || `${sticker.text}-${index}`;
      const position = { left: `${sticker.x}%`, top: `${sticker.y}%` };
      return <div className="story-sticker-wrap" key={key} style={position}>
        {interactive
          ? <button
            type="button"
            className="story-sticker"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                onMove?.(sticker.id, event.clientX, event.clientY);
              }
            }}
          >{sticker.text}</button>
          : <span className="story-sticker">{sticker.text}</span>}
        {interactive && <button type="button" className="story-sticker-remove" onClick={() => onRemove?.(sticker.id)} aria-label={`Remove ${sticker.text} sticker`}>×</button>}
      </div>;
    })}
  </div>;
}
