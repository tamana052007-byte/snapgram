import { ArrowLeft, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo.jsx';

const sections = [
  ['information', 'Information in Snapgram'],
  ['use', 'How information is used'],
  ['visibility', 'Who can see your content'],
  ['choices', 'Your choices and retention'],
  ['services', 'Third-party services'],
  ['security', 'Security'],
  ['children', 'Children’s privacy'],
  ['changes', 'Changes and contact']
];

export default function PrivacyPolicy() {
  return <div className="policy-page">
    <nav className="policy-nav" aria-label="Privacy policy navigation">
      <BrandLogo />
      <Link to="/" className="policy-back"><ArrowLeft size={15} /> Back to Snapgram</Link>
    </nav>
    <header className="policy-hero">
      <span className="policy-hero-icon"><ShieldCheck size={22} /></span>
      <p className="eyebrow">A CLEARER, KINDER CORNER OF THE INTERNET</p>
      <h1>Your privacy <em>matters.</em></h1>
      <p>This policy explains the information used by Snapgram and the choices available to you while using the app.</p>
      <span className="policy-updated">LAST UPDATED · NOVEMBER 28, 2026</span>
    </header>

    <div className="policy-layout">
      <aside className="policy-toc">
        <b>ON THIS PAGE</b>
        {sections.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}
      </aside>
      <article className="policy-content">
        <section id="information">
          <h2>Information in Snapgram</h2>
          <p>When you use Snapgram, the app processes information needed to run your account and the features you choose to use. This can include:</p>
          <ul>
            <li>Account details such as your name, username, email address, and password hash.</li>
            <li>Profile details you add, including your bio and profile photo URL.</li>
            <li>Content and activity you create: posts, stories, captions, tags, comments, likes, reposts, saved posts, reel preferences, follows, Close Friends selections, and accounts you block.</li>
            <li>Story archive copies and profile highlights you create, plus optional uploaded audio attached to posts, stories, and reels.</li>
            <li>Saved sound-library entries, including their titles and audio URLs. Your personal saved sounds are only listed for your account.</li>
            <li>Direct messages you send, plus timestamps and whether a message has been read.</li>
            <li>Reports you submit and the reason or optional details you provide.</li>
            <li>Authentication data, including hashed refresh-token and password-reset values used to protect sign-in and reset flows.</li>
          </ul>
        </section>

        <section id="use">
          <h2>How information is used</h2>
          <p>Snapgram uses this information to authenticate you, show your profile and feed, deliver messages, apply story-audience choices and blocks, support likes, comments, reposts, reel preferences, and operate account recovery and moderation features. Chat-theme prompts and image color analysis run locally in your browser and are not sent to an AI service.</p>
          <p>You can paste a public media URL or upload supported media from your device. Uploaded files are stored in the Snapgram server’s local <code>backend/uploads/</code> directory, and posts, stories, or your saved sound library can reference the resulting URL.</p>
        </section>

        <section id="visibility">
          <h2>Who can see your content</h2>
          <p>Profiles, posts, highlights, and interactions may be visible to signed-in people using Snapgram. A direct message is available to its sender and recipient through the app. Stories shared with Close Friends are restricted to the audience selected by the story’s author; those stories remain private in the author’s archive and cannot be added to public highlights.</p>
          <p>Sounds saved to your personal library are private to your account. If you attach a sound to a post or story, the sound follows the visibility of that content.</p>
          <p>Only add content or send messages that you are comfortable sharing with the intended audience. Site administrators may access information and submitted reports when needed to operate or moderate the service.</p>
        </section>

        <section id="choices">
          <h2>Your choices and retention</h2>
          <p>You can update your name, bio, and profile photo, choose your Close Friends list, remove archived stories or highlights, and use the app’s available post and story controls. Live stories are configured to expire after 24 hours; their private archive copies are retained until you remove them or your account is removed. Automatic database cleanup of live stories can take additional time after expiry.</p>
          <p>You can remove a saved sound from your personal library at any time. Removing its library entry does not remove audio already attached to a post or story.</p>
          <p>Posts, comments, messages, reports, account details, and uploaded files are stored by the service. In this version, uploaded files are not automatically removed when a post is deleted or a story expires; the site operator manages their retention and removal. This version does not provide self-service account deletion. For account or data requests, contact the site operator using the contact channel published for the Snapgram deployment.</p>
        </section>

        <section id="services">
          <h2>Third-party services</h2>
          <p>When you provide a media URL, the media is hosted by that URL’s provider, which may receive your browser’s request when the content is displayed. The app also loads fonts and demo media from third-party hosts. Those providers have their own privacy practices and terms.</p>
          <p>The Snapgram project code does not include an advertising or analytics integration. The operator’s hosting, database, and email providers may process information as part of running a deployment.</p>
        </section>

        <section id="security">
          <h2>Security</h2>
          <p>Passwords are stored as bcrypt hashes, and refresh-token and password-reset values are stored as hashes. No internet service can guarantee perfect security, so please use a unique password and keep your sign-in details private.</p>
        </section>

        <section id="children">
          <h2>Children’s privacy</h2>
          <p>Snapgram is not designed for children under 13, and the app does not ask users to provide their age. If you believe a child has provided account information, contact the site operator through the deployment’s published contact channel.</p>
        </section>

        <section id="changes">
          <h2>Changes and contact</h2>
          <p>This policy may be updated as Snapgram changes. The date at the top indicates when this page was last revised. For privacy questions or requests, contact the operator of the Snapgram site you are using.</p>
          <p className="policy-project-note">Snapgram is a project application. The operator should review and adapt this policy to the services, laws, and contact details applicable to any public deployment.</p>
        </section>
        <Link className="policy-home-link" to="/">Back to Snapgram <ArrowUpRight size={14} /></Link>
      </article>
    </div>
    <footer className="policy-footer"><span>© {new Date().getFullYear()} SNAPGRAM</span><span>A PLACE FOR YOUR PERSPECTIVE</span></footer>
  </div>;
}
