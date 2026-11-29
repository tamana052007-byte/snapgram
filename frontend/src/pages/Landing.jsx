import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Camera, Clock3, Heart, MessageCircle, ShieldCheck, Sparkles, UserRoundPlus, Users } from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';

const moments = [
  'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=800&q=85',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=700&q=85'
];

const features = [
  { icon: Camera, title: 'Share your world', text: 'Post the photographs and little moments that feel like you.' },
  { icon: Users, title: 'Find your people', text: 'Follow friends, meet creators, and make room for new perspectives.' },
  { icon: Heart, title: 'Show a little love', text: 'Like a moment, leave a thoughtful comment, keep a favorite close.' },
  { icon: UserRoundPlus, title: 'Follow what inspires', text: 'Build a feed around the people and things you genuinely enjoy.' },
  { icon: Clock3, title: 'Stories that stay awhile', text: 'Share everyday snapshots that are here today, gone tomorrow.' },
  { icon: ShieldCheck, title: 'A circle of your own', text: 'Share private stories with the people you choose as Close Friends.' }
];

export default function Landing() {
  return <main className="landing">
    <header className="landing-nav">
      <BrandLogo />
      <nav className="landing-links" aria-label="Main navigation">
        <a href="#home">Home</a><Link to="/explore">Explore</Link><a href="#about">About</a>
      </nav>
      <div className="landing-actions"><Link className="landing-login" to="/login">Log in</Link><Link className="button button-dark" to="/register">Sign up <ArrowUpRight size={15} /></Link></div>
    </header>

    <section className="landing-hero" id="home">
      <div className="landing-hero-copy">
        <span className="hero-kicker"><i /> A PLACE FOR YOUR PERSPECTIVE</span>
        <h1>Share Your World.<br /><em>Capture Every Moment.</em></h1>
        <p>Connect with people, share your memories, discover inspiration, and make every moment count.</p>
        <div className="landing-hero-actions"><Link className="button button-dark" to="/register">Get started <ArrowRight size={17} /></Link><Link className="button button-glass" to="/explore">Explore Snapgram <ArrowUpRight size={16} /></Link></div>
        <div className="landing-community"><span className="community-avatars"><i>J</i><i>M</i><i>A</i><i>+</i></span><span><b>A little more connected.</b><small>Your next favorite moment is out there.</small></span></div>
      </div>

      <div className="landing-visual" aria-label="A collage of moments shared on Snapgram">
        <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
        <div className="visual-photo visual-photo-main"><img src={moments[0]} alt="Mountain lake at golden hour" /><span className="photo-location">DOLOMITES, ITALY <i>·</i> 4:32 PM</span></div>
        <div className="visual-photo visual-photo-small"><img src={moments[1]} alt="Wildflowers in warm afternoon light" /></div>
        <div className="social-float social-profile"><span className="float-avatar"><img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80" alt="" /></span><span><b>maya.frames</b><small>shared a moment</small></span><span className="float-status" /></div>
        <div className="social-float social-like"><span><Heart size={15} fill="currentColor" /></span><b>1.2k</b><small>loved this</small></div>
        <div className="social-float social-comment"><span><MessageCircle size={16} /></span><span><b>“this feels like a deep breath”</b><small>just now · 12 replies</small></span></div>
        <div className="visual-note"><Sparkles size={14} /><span>little things,<br /><b>beautifully kept.</b></span></div>
      </div>
      <a className="scroll-cue" href="#about"><span>SCROLL TO WANDER</span><ArrowDown size={14} /></a>
    </section>

    <section className="landing-about" id="about">
      <div className="about-image"><img src={moments[2]} alt="Sunlit coast beneath an open sky" /><span className="image-caption">A VIEW WORTH SHARING <i>— 08:14 AM</i></span></div>
      <div className="about-copy"><p className="eyebrow">A SOCIAL SPACE, WITH SOUL</p><h2>More than a feed.<br /><em>A feeling.</em></h2><p>Snapgram is a place to share what you see and stay close to the people who matter. No pressure to make it perfect—just a little space for real life, as it happens.</p><Link className="inline-link" to="/register">Make a space of your own <ArrowUpRight size={15} /></Link></div>
    </section>

    <section className="landing-features" id="features">
      <header className="section-intro"><p className="eyebrow">MADE FOR THE WAY YOU CONNECT</p><h2>All the good things.<br /><em>None of the noise.</em></h2><p>Share freely, find your people, and keep the moments that matter in one thoughtful place.</p></header>
      <div className="feature-grid">{features.map(({ icon: Icon, title, text }, index) => <article className="feature-card" key={title}><span className="feature-number">0{index + 1}</span><span className="feature-icon"><Icon size={20} strokeWidth={1.7} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
    </section>

    <section className="landing-how" id="how-it-works">
      <div className="how-copy"><p className="eyebrow">A FEW SIMPLE STEPS</p><h2>Make room for<br /><em>more moments.</em></h2><p>It’s easy to settle in. Start with a photo, then let your corner of Snapgram grow around the people and places you love.</p><Link className="button button-cream" to="/register">Start your story <ArrowRight size={16} /></Link></div>
      <div className="how-steps"><article><span>01</span><div><h3>Make it yours</h3><p>Create your profile and introduce yourself in your own way.</p></div></article><article><span>02</span><div><h3>Find your people</h3><p>Follow friends and creators who make your world a little bigger.</p></div></article><article><span>03</span><div><h3>Share the moment</h3><p>Post a photo, leave a kind comment, or share a story with your circle.</p></div></article></div>
    </section>

    <section className="landing-cta"><div><p className="eyebrow">YOUR LITTLE CORNER IS WAITING</p><h2>Life is better <em>shared.</em></h2><p>Join Snapgram and keep the moments worth coming back to.</p></div><Link className="button button-dark" to="/register">Get started <ArrowUpRight size={16} /></Link></section>

    <footer className="landing-footer">
      <div className="footer-main"><div><BrandLogo /><p>A softer corner of the internet.<br />Made for the moments that make you, you.</p></div><div className="footer-column"><b>EXPLORE</b><a href="#home">Home</a><Link to="/explore">Explore</Link><a href="#about">About Snapgram</a></div><div className="footer-column"><b>YOUR SPACE</b><Link to="/login">Log in</Link><Link to="/register">Create an account</Link><Link to="/privacy">Privacy policy</Link></div><div className="footer-column"><b>FIND US ELSEWHERE</b><a href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram <ArrowUpRight size={12} /></a><a href="https://www.threads.net/" target="_blank" rel="noreferrer">Threads <ArrowUpRight size={12} /></a><a href="https://www.pinterest.com/" target="_blank" rel="noreferrer">Pinterest <ArrowUpRight size={12} /></a></div></div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} SNAPGRAM. MADE FOR SHARING.</span><span>TAKE IT SLOW. SHARE WHAT MATTERS.</span></div>
    </footer>
  </main>;
}
