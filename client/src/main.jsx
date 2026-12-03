import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

function App() {
  const [status, setStatus] = useState('Checking connection…');
  useEffect(() => {
    fetch('/api/health')
      .then(async response => {
        if (!response.ok || (await response.json()).status !== 'ok') throw Error();
        setStatus('Connected to the API');
      })
      .catch(() => setStatus('Unable to connect to the API'));
  }, []);

  return <main>
    <header><span className="mark" aria-hidden="true">₱</span>StudyanTipid</header>
    <section>
      <h1>Study hard.<br />Spend smart.<br /><em>Stay tipid.</em></h1>
      <p>A student allowance and expense tracker.</p>
      <output aria-live="polite">{status}</output>
    </section>
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
