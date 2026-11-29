import { Link } from 'react-router-dom';

export default function BrandLogo({ light = false, compact = false }) {
  return (
    <Link to="/" className={`brand snapgram-brand ${light ? 'brand-light' : ''} ${compact ? 'brand-compact' : ''}`} aria-label="Snapgram home">
      <span className="snapgram-symbol" aria-hidden="true">
        <svg viewBox="0 0 44 44" fill="none">
          <rect x="3" y="3" width="38" height="38" rx="13" fill="currentColor" />
          <path d="M12.5 17.5h4.2l2.1-3h6.4l2.1 3h4.2a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5h-19a2.5 2.5 0 0 1-2.5-2.5v-9a2.5 2.5 0 0 1 2.5-2.5Z" stroke="white" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="22" cy="24.5" r="7" stroke="white" strokeWidth="1.5" />
          <path d="m22 20.6 3.5 2-3.5 2-3.5-2 3.5-2Z" fill="#E8C994" />
          <path d="M22 24.6v3.8m3.5-5.8 2.7-1.5m-6.2-.5v-2.5" stroke="white" strokeWidth="1.35" strokeLinecap="round" />
          <circle cx="32.5" cy="10.8" r="2" fill="#E8C994" />
        </svg>
      </span>
      {!compact && <span className="snapgram-wordmark">snapgram<span>.</span></span>}
    </Link>
  );
}
