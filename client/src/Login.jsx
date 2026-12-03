import React, { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from '@firebase/auth';
import { Brand } from './Brand.jsx';

export default function Login({ auth, setupError, retry }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const action = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await action(auth, form.get('email').trim(), form.get('password'));
    } catch (err) {
      const messages = {
        'auth/invalid-credential': 'Check your email and password and try again.',
        'auth/email-already-in-use': 'This email is already registered. Sign in to continue.',
        'auth/too-many-requests': 'Too many attempts. Try again in a few minutes.',
        'auth/operation-not-allowed': 'Email and password sign-in needs to be enabled in Firebase.',
        'auth/network-request-failed': 'Check your internet connection and try again.',
        'auth/weak-password': 'Choose a stronger password.',
        'auth/password-does-not-meet-requirements': 'Choose a stronger password for this account.'
      };
      setError(messages[err.code] || 'Unable to sign in. Check your details and try again.');
    } finally { setBusy(false); }
  }
  return <main className="entry"><section className="cover">
    <Brand />
    <div className="cover-title"><h1>Make Every <em>Peso Count.</em></h1>
    <p>Take control of your allowance, keep track of your spending, and work toward your savings goals. Every peso has a purpose.</p></div>
    <div className="ledger-art" aria-hidden="true"><i>₱</i><i>₱</i><i>₱</i></div>
  </section><section className="entry-form"><div>
    <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
    <p className="muted">{register ? 'Start tracking your student allowance.' : 'Sign in to your student budget.'}</p>
    {setupError ? <div role="alert" className="notice">{setupError} <button className="text-button" onClick={retry}>Retry connection</button></div> :
      !auth ? <p role="status">Connecting…</p> : <form onSubmit={submit}>
        <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 6 : 1} required /></label>
        {error && <p role="alert" className="notice">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
        <button className="text-button" type="button" onClick={() => { setRegister(!register); setError(''); }}>
          {register ? 'Already registered? Sign in' : 'New here? Create an account'}
        </button>
      </form>}
  </div></section></main>;
}
