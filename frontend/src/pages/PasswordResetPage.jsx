import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Sparkles } from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';
import Notice from '../components/ui/Notice.jsx';
import { api } from '../api.js';

export default function PasswordResetPage({ reset = false }) {
  const { token } = useParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [developmentResetUrl, setDevelopmentResetUrl] = useState('');
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setDevelopmentResetUrl('');
    if (reset && password !== confirmPassword) {
      setError('Those passwords don’t match yet. Please try again.');
      return;
    }

    setBusy(true);
    try {
      const result = reset
        ? await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })
        : await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      setMessage(result.developmentResetUrl ? 'A local development reset link is ready below.' : result.message);
      setDevelopmentResetUrl(result.developmentResetUrl || '');
      if (reset) setComplete(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <main className="auth-page auth-reset">
    <Link to="/login" className="auth-home-link"><ArrowLeft size={15} /> Back to log in</Link>
    <section className="auth-card">
      <BrandLogo light />
      <span className="auth-card-spark"><Sparkles size={17} /></span>
      <div className="auth-heading">
        <p className="auth-eyebrow">YOUR ACCOUNT, YOURS AGAIN</p>
        <h1>{reset ? 'Choose a new password.' : 'Let’s get you back in.'}</h1>
        <p>{reset ? 'Make it one only you know, and keep your Snapgram moments close.' : 'Enter the email address linked to your account and we’ll send you a reset link.'}</p>
      </div>

      {complete ? <div className="auth-reset-complete">
        <Notice type="success">{message}</Notice>
        <Link className="button auth-submit auth-reset-return" to="/login">Return to log in <ArrowRight size={17} /></Link>
      </div> : <form className="auth-form" onSubmit={submit}>
        {reset ? <>
          <label>New password<span className="auth-password-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} required /><button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          <label>Confirm new password<span className="auth-password-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" minLength={8} required /><button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
        </> : <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>}
        <Notice>{error}</Notice>
        {!reset && <Notice type="success">{message}</Notice>}
        {!reset && developmentResetUrl && <div className="auth-dev-reset-link"><span>Development mode: email delivery is off.</span><a href={developmentResetUrl}>Open your reset link</a></div>}
        <button className="button auth-submit" disabled={busy}>{busy ? 'Just a moment...' : reset ? 'Update password' : 'Send reset link'} {busy ? <span className="spinner spinner-light" /> : <ArrowRight size={17} />}</button>
      </form>}

      {!complete && <p className="auth-switch">Remembered it? <Link to="/login">Back to log in</Link></p>}
      <p className="auth-card-foot"><KeyRound size={12} /> Reset links expire after 15 minutes and can only be used once.</p>
    </section>
    <div className="auth-bottom-note"><span>SNAPGRAM</span><i /> A PLACE FOR YOUR PERSPECTIVE</div>
  </main>;
}
