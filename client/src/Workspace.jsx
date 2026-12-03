import React, { useEffect, useState } from 'react';
import { signOut } from '@firebase/auth';
import { money, summarize, today, dateLabel } from '../../shared/finance.js';
import { api } from './session.js';
import { Brand } from './Brand.jsx';
import TransactionForm from './TransactionForm.jsx';

const pages = { '/': 'Dashboard', '/transactions': 'Transactions', '/budget': 'My Budget' };
const navSign = ['▦', '⇄', '◴'];

function History({ rows, edit, remove, busy }) {
  if (!rows.length) return <p className="empty">Add your first allowance or expense to start your history.</p>;
  return <ul className="history">{rows.map(row => <li key={row.id}>
    <span className={'direction ' + row.type} aria-hidden="true">{row.type === 'income' ? '↓' : '↑'}</span>
    <div className="row-title"><strong>{row.description || row.category}</strong><small>{row.category} · {dateLabel(row.date)}</small></div>
    <strong className={'amount ' + row.type}>{row.type === 'income' ? '+' : '−'}{money(row.amount)}</strong>
    {edit && <div className="row-actions"><button onClick={() => edit(row)} disabled={busy}>Edit</button><button onClick={() => remove(row)} disabled={busy}>Delete</button></div>}
  </li>)}</ul>;
}

function BudgetProgress({ summary, budget }) {
  return <>
    <p className="muted">Week of {dateLabel(summary.weekStart)}</p>
    <p className="budget-value">{money(summary.weekly)} <small>spent this week</small></p>
    <progress max="100" value={Math.min(summary.percent, 100)} aria-label="Weekly budget used" />
    {budget > 0 ? <div className="progress-label"><span>{summary.percent}% used</span><strong>{money(Math.abs(summary.left))} {summary.left < 0 ? 'over budget' : 'left'}</strong></div>
      : <p className="muted">Set a weekly budget to see your remaining amount.</p>}
  </>;
}

function Breakdown({ summary }) {
  return <section className="panel"><h2>Spending by category</h2><p className="muted">All recorded expenses</p>
    {summary.breakdown.length ? <ul className="breakdown">{summary.breakdown.map(item =>
      <li key={item.name}><div><strong>{item.name}</strong><span>{money(item.amount)} · {item.percent}%</span></div>
      <progress value={item.percent} max="100" aria-label={item.name} /></li>)}</ul>
      : <p className="empty">Your expense breakdown will appear here.</p>}
  </section>;
}

function BudgetForm({ budget, save, busy }) {
  return <form onSubmit={e => {
    e.preventDefault();
    save(Number(new FormData(e.currentTarget).get('weeklyBudget')));
  }}>
    <label>Weekly spending budget (₱)<input key={budget} type="number" inputMode="decimal" name="weeklyBudget" min="0" max="999999999.99" step=".01" required defaultValue={budget || ''} /></label>
    <button className="primary" disabled={busy}>Save budget</button>
  </form>;
}

export default function Workspace({ user, auth }) {
  const [path, setPath] = useState(location.pathname);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [currentDate, setDate] = useState(today);
  const page = pages[path] || 'Dashboard';
  async function refresh() {
    const [rows, settings] = await Promise.all([api(user, 'transactions'), api(user, 'settings')]);
    setData({ rows, budget: settings.weeklyBudget });
    setError('');
  }
  useEffect(() => {
    refresh().catch(err => setError(err.message));
    const navigate = () => setPath(location.pathname);
    window.addEventListener('popstate', navigate);
    const timer = setInterval(() => setDate(today()), 30000);
    return () => { window.removeEventListener('popstate', navigate); clearInterval(timer); };
  }, [user]);
  function go(event, dest) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); history.pushState(null, '', dest); setPath(dest);
    setMessage(''); window.scrollTo(0, 0);
  }
  async function mutation(action, success) {
    setBusy(true); setError(''); setMessage('');
    try {
      await action();
      setEditing(false); setMessage(success);
      try { await refresh(); } catch { setData(null); setError('Change saved. Reload your records to see the update.'); }
    } finally { setBusy(false); }
  }
  async function remove(row) {
    if (!window.confirm('Delete this transaction for ' + money(row.amount) + '?')) return;
    try { await mutation(() => api(user, 'transactions/' + row.id, 'DELETE'), 'Transaction deleted.'); }
    catch (err) { setError(err.message); }
  }
  const summary = data && summarize(data.rows, data.budget, currentDate);
  return <div className="shell"><aside>
    <Brand /><nav aria-label="Main navigation">{Object.entries(pages).map(([dest, name], i) =>
      <a key={dest} href={dest} onClick={e => go(e, dest)} aria-current={page === name ? 'page' : undefined}>
      <span aria-hidden="true">{navSign[i]}</span>{name}</a>)}</nav>
    <div className="account"><small>{user.email}</small><button onClick={() => signOut(auth).catch(err => setError(err.message))}>Sign out</button></div>
  </aside><main className="workspace">
    <header className="page-head"><div><p className="date">{dateLabel(currentDate)}</p><h1>{page}</h1></div>
    {page !== 'My Budget' && <button className="primary" disabled={!data || busy} onClick={() => setEditing(null)}>＋ Add transaction</button>}</header>
    {error && <div className="notice" role="alert">{error} <button onClick={() => refresh().catch(err => setError(err.message))}>Reload records</button></div>}
    {message && <p role="status" className="success">{message}</p>}
    {!data && !error && <p role="status">Loading your records…</p>}
    {summary && page === 'Dashboard' && <>
      <div className="stats">{[['Remaining balance', summary.balance], ['Total allowance received', summary.income], ['Total expenses', summary.spent], ["Today's spending", summary.daily]].map(([label, value], i) =>
        <section className={'stat stat-' + i} key={label}><h2>{label}</h2><strong>{money(value)}</strong></section>)}</div>
      <div className="columns"><section className="panel"><div className="panel-head"><h2>Weekly budget</h2>
        <a href="/budget" onClick={e => go(e, '/budget')}>Manage budget</a></div>
        <BudgetProgress budget={data.budget} summary={summary} /></section><Breakdown summary={summary} /></div>
      <section className="panel"><div className="panel-head"><h2>Recent transactions</h2><a href="/transactions" onClick={e => go(e, '/transactions')}>View all</a></div><History rows={data.rows.slice(0, 5)} /></section>
    </>}
    {summary && page === 'Transactions' && <section className="panel"><div className="panel-head"><h2>Transaction history</h2><small>{data.rows.length} recorded</small></div>
      <History rows={data.rows} edit={setEditing} remove={remove} busy={busy} /></section>}
    {summary && page === 'My Budget' && <div className="columns"><section className="panel"><h2>Weekly spending</h2>
      <BudgetProgress budget={data.budget} summary={summary} /><p>Weekly limit <strong>{money(data.budget)}</strong></p></section>
      <section className="panel"><h2>Set your budget</h2><p className="muted">Your limit repeats each Monday, Philippine time.</p>
      <BudgetForm budget={data.budget} busy={busy} save={value => mutation(() => api(user, 'settings', 'PUT', { weeklyBudget: value }), 'Weekly budget saved.').catch(err => setError(err.message))} /></section></div>}
    {editing !== false && <TransactionForm row={editing} close={() => setEditing(false)} save={fields => mutation(
      () => api(user, editing ? 'transactions/' + editing.id : 'transactions', editing ? 'PUT' : 'POST', fields), 'Transaction saved.')} />}
  </main></div>;
}
