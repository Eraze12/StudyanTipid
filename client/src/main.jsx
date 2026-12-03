import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged } from '@firebase/auth';
import { loadAuth } from './session.js';
import Login from './Login.jsx';
import Workspace from './Workspace.jsx';
import './index.css';

function App() {
  const [auth, setAuth] = useState(null);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true, unsubscribe;
    loadAuth().then(instance => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(instance, account => { setUser(account); setAuth(instance); });
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; unsubscribe?.(); };
  }, [attempt]);
  if (user) return <Workspace key={user.uid} user={user} auth={auth} />;
  return <Login auth={auth} setupError={error} retry={() => { setError(''); setAttempt(attempt + 1); }} />;
}
createRoot(document.getElementById('root')).render(<App />);
