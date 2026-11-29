import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import BrandLogo from '../components/BrandLogo.jsx';
import Notice from '../components/ui/Notice.jsx';
import { api } from '../api.js';

const rememberedEmail = () => {
  try { return window.localStorage.getItem('snapgram-remembered-email') || ''; }
  catch { return ''; }
};

export default function AuthPage({ mode }) {
  const registering = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState(() => ({ username: '', name: '', email: rememberedEmail(), password: '', confirmPassword: '' }));
  const [remember, setRemember] = useState(Boolean(rememberedEmail()));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [usernameAvailability, setUsernameAvailability] = useState('');
  const [checkingUsername, setCheckingUsername] = useState(false);

  const change = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  const checkUsername = async () => {
    if (!registering || !/^[a-zA-Z0-9._]{3,30}$/.test(values.username.trim())) {
      setUsernameAvailability('');
      return null;
    }
    setCheckingUsername(true);
    try {
      const { available } = await api(`/auth/username-available?username=${encodeURIComponent(values.username)}`);
      setUsernameAvailability(available ? 'available' : 'taken');
      return available;
    } catch (requestError) {
      setUsernameAvailability('error');
      setError(requestError.message);
      return null;
    } finally {
      setCheckingUsername(false);
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (registering && values.password !== values.confirmPassword) {
      setError('Those passwords don’t match yet. Please try again.');
      return;
    }
    setBusy(true);
    try {
      if (registering) {
        const usernameAvailable = await checkUsername();
        if (usernameAvailable !== true) {
          if (usernameAvailable === false) setError('That username is already taken. Please choose another one.');
          return;
        }
      }
      if (registering) {
        await register({ name: values.name, username: values.username, email: values.email, password: values.password });
      } else {
        await login({ email: values.email, password: values.password });
        try {
          if (remember) window.localStorage.setItem('snapgram-remembered-email', values.email);
          else window.localStorage.removeItem('snapgram-remembered-email');
        } catch { /* Browser storage can be disabled; signing in still works. */ }
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return <main className={`auth-page ${registering ? 'auth-register' : 'auth-login'}`}>
    <Link to="/" className="auth-home-link"><ArrowLeft size={15} /> Back to Snapgram</Link>
    <section className="auth-card">
      <BrandLogo light />
      <span className="auth-card-spark"><Sparkles size={17} /></span>
      <div className="auth-heading">
        <p className="auth-eyebrow">{registering ? 'YOUR PEOPLE ARE HERE' : 'A LITTLE SPACE, JUST FOR YOU'}</p>
        <h1>{registering ? 'Make yourself at home.' : 'Welcome back.'}</h1>
        <p>{registering ? 'Create your space and start collecting the moments that matter.' : 'Pick up right where your people left off.'}</p>
      </div>

      <form className="auth-form" onSubmit={submit}>
        {registering && <>
          <label>Full name<input name="name" autoComplete="name" value={values.name} onChange={change} placeholder="How should we call you?" required maxLength={60} /></label>
          <label>Username<input name="username" autoComplete="username" value={values.username} onChange={(event) => { setUsernameAvailability(''); change(event); }} onBlur={checkUsername} placeholder="e.g. maya.frames" required minLength={3} maxLength={30} pattern="[a-zA-Z0-9._]+" aria-describedby="username-status" />
            <small id="username-status" className={`auth-field-status ${usernameAvailability}`}>{checkingUsername ? 'Checking availability…' : usernameAvailability === 'available' ? 'Username is available.' : usernameAvailability === 'taken' ? 'That username is already taken.' : usernameAvailability === 'error' ? 'Could not check availability.' : 'Use 3–30 letters, numbers, periods, or underscores.'}</small>
          </label>
        </>}
        <label>{registering ? 'Email address' : 'Email address or username'}<input name="email" type={registering ? 'email' : 'text'} autoComplete={registering ? 'email' : 'username'} value={values.email} onChange={change} placeholder={registering ? 'you@example.com' : 'you@example.com or maya.frames'} required /></label>
        <label>Password
          <span className="auth-password-wrap"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} value={values.password} onChange={change} placeholder={registering ? 'At least 8 characters' : 'Enter your password'} minLength={registering ? 8 : undefined} required /><button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
        </label>
        {registering && <label>Confirm password<input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={values.confirmPassword} onChange={change} placeholder="Enter your password again" minLength={8} required /></label>}

        {!registering && <div className="auth-options"><label className="remember-option"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>Remember my login</span></label><Link className="forgot-link" to="/forgot-password">Forgot password?</Link></div>}
        <Notice>{error}</Notice>
        <button className="button auth-submit" disabled={busy}>{busy ? 'Just a moment...' : registering ? 'Create account' : 'Log in'} {busy ? <span className="spinner spinner-light" /> : <ArrowRight size={17} />}</button>
      </form>

      <p className="auth-switch">{registering ? 'Already have an account?' : 'New to Snapgram?'} <Link to={registering ? '/login' : '/register'}>{registering ? 'Log in' : 'Create your space'}</Link></p>
      <p className="auth-card-foot"><KeyRound size={12} /> Your password is protected with secure hashing.</p>
    </section>
    <div className="auth-bottom-note"><span>SNAPGRAM</span><i /> A PLACE FOR YOUR PERSPECTIVE</div>
  </main>;
}
