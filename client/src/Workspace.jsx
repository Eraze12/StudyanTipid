import React, { useEffect, useState } from 'react';
import { signOut } from '@firebase/auth';
import { money, summarize, today, dateLabel, safeToSpend, weeklyInsights } from '../../shared/finance.js';
import { api } from './session.js';
import { Brand } from './Brand.jsx';
import TransactionForm from './TransactionForm.jsx';
import Insights, { PurposeMix, SafeCard } from './Insights.jsx';
import Plans, { dueLabel } from './Plans.jsx';
import Icon from './Icon.jsx';
import DeleteAction from './DeleteAction.jsx';

const pages = { '/': 'Dashboard', '/transactions': 'Transactions', '/budget': 'My Budget',
  '/goals': 'Tipid Goals', '/upcoming': 'Be Ready For', '/insights': 'Spending Insights' };
const navIcons = ['dashboard', 'transactions', 'wallet', 'target', 'calendar', 'insights'];
const statIcons = ['wallet', 'income', 'expense', 'calendar'];

function History({ rows, edit, remove, busy }) {
  if (!rows.length) return <p className="empty">Add your first allowance or expense to start your history.</p>;
  return <ul className="history">{rows.map(row => <li key={row.id}>
    <span className={'direction ' + row.type} aria-hidden="true">{row.type === 'income' ? '↓' : '↑'}</span>
    <div className="row-title"><strong>{row.description || row.category}</strong><small className="row-meta">
      <span>{row.category}</span>{row.type === 'expense' && <span className={'purpose-tag ' + (row.spendingType || 'unclassified')}>
        {{need:'Need', want:'Want'}[row.spendingType] || 'Unclassified'}</span>}<time dateTime={row.date}>{dateLabel(row.date)}</time>
    </small></div>
    <strong className={'amount ' + row.type}>{row.type === 'income' ? '+' : '−'}{money(row.amount)}</strong>
    {edit && <div className="row-actions"><button onClick={() => edit(row)} disabled={busy}>Edit</button>
      <DeleteAction disabled={busy} onConfirm={() => remove(row)} message={'Delete this transaction for ' + money(row.amount) + '?' +
        (row.upcomingExpenseId ? ' Its linked upcoming expense will reopen if it still exists.' : '')} /></div>}
  </li>)}</ul>;
}

const budgetLabels = { within: 'Within budget', near: 'Nearing limit', over: 'Over budget' };

function BudgetProgress({ summary }) {
  const { budgetStatus, left, percent } = summary;
  const utilization = percent.toLocaleString('en-PH', { maximumFractionDigits: 2 }) + '% used';
  return <div className={'weekly-budget ' + budgetStatus}>
    <p className="muted">Week of {dateLabel(summary.weekStart)}</p>
    <p className="budget-value expense">{money(summary.weekly)} <small>spent this week</small></p>
    {budgetStatus === 'unset' ? <p className="muted">Set a weekly budget to see your remaining amount.</p> : <>
      <div className="progress-label"><span className="budget-status">{budgetLabels[budgetStatus]}</span><span>{utilization}</span></div>
      <progress max="100" value={Math.min(percent, 100)} aria-label="Weekly budget used" aria-valuetext={utilization} />
      <p className="budget-detail">{budgetStatus === 'over'
        ? <>You’re <strong>{money(-left)}</strong> over your weekly budget!</>
        : <><strong>{money(left)}</strong> remaining in your weekly budget.</>}</p>
      {budgetStatus === 'near' && <p className="footnote">{left === 0 ? 'You’ve reached your weekly budget.' : 'You’re getting close to your weekly budget.'}</p>}
    </>}
  </div>;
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
    const [rows, settings, goals, payments] = await Promise.all(
      ['transactions', 'settings', 'savingsGoals', 'upcomingExpenses'].map(path => api(user, path)));
    setData({ rows, budget: settings.weeklyBudget, nextDate: settings.nextAllowanceDate, goals, payments });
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
    try { await mutation(() => api(user, 'transactions/' + row.id, 'DELETE'), 'Transaction deleted.'); }
    catch (err) { setError(err.message); }
  }
  const summary = data && summarize(data.rows, data.budget, currentDate);
  const insights = data && weeklyInsights(data.rows, summary, currentDate);
  const estimate = data && safeToSpend(summary.balance, data.goals, data.payments, data.nextDate, currentDate);
  const write = (endpoint, method, body, success) => mutation(() => api(user, endpoint, method, body), success);
  const pending = data?.payments.filter(bill => bill.status === 'unpaid') || [];
  const active = data?.goals.filter(goal => goal.status === 'active') || [];
  const pageLink = (dest, label) => <a href={dest} onClick={e => go(e, dest)}>{label}</a>;
  return <div className="shell"><aside>
    <Brand /><nav aria-label="Main navigation">{Object.entries(pages).map(([dest, name], i) =>
      <a key={dest} href={dest} onClick={e => go(e, dest)} aria-current={page === name ? 'page' : undefined}>
      <Icon name={navIcons[i]} />{name}</a>)}</nav>
    <div className="account"><small>{user.email}</small><button onClick={() => signOut(auth).catch(err => setError(err.message))}>Sign out</button></div>
  </aside><main className="workspace">
    <header className="page-head"><div><p className="date"><Icon name="calendar" />{dateLabel(currentDate)}</p><h1>{page}</h1></div>
    {['Dashboard', 'Transactions'].includes(page) && <button className="primary" disabled={!data || busy} onClick={() => setEditing(null)}>＋ Add transaction</button>}</header>
    {error && <div className="notice" role="alert">{error} <button onClick={() => refresh().catch(err => setError(err.message))}>Reload records</button></div>}
    {message && <p role="status" className="success">{message}</p>}
    {!data && !error && <p role="status">Loading your records…</p>}
    {summary && page === 'Dashboard' && <>
      <div className="stats">{[['Remaining balance', summary.balance], ['Total allowance received', summary.income], ['Total expenses', summary.spent], ["Today's spending", summary.daily]].map(([label, value], i) =>
        <section className={'stat stat-' + i} key={label}><div className="stat-label"><Icon name={statIcons[i]} /><h2>{label}</h2></div><strong>{money(value)}</strong></section>)}</div>
      <div className="columns"><section className="panel"><div className="panel-head"><h2>Weekly budget</h2>
        <a href="/budget" onClick={e => go(e, '/budget')}>Manage budget</a></div>
        <BudgetProgress summary={summary} /></section>
        <SafeCard estimate={estimate} nextDate={data.nextDate}>{pageLink('/budget', 'Plan daily spending')}</SafeCard></div>
      <div className="columns"><section className="panel"><div className="panel-head"><h2>Upcoming expenses</h2>{pageLink('/upcoming', 'Manage payments')}</div>
        {pending.length ? <ul className="preview">{pending.slice(0, 2).map(bill => <li key={bill.id}><span>{bill.name}<small>{dueLabel(bill.dueDate, currentDate)}</small></span><strong>{money(bill.expectedAmount)}</strong></li>)}</ul> : <p className="empty">No unpaid expenses planned.</p>}</section>
        <section className="panel"><div className="panel-head"><h2>Savings goals</h2>{pageLink('/goals', 'Manage goals')}</div>
        {active.length ? <ul className="preview">{active.slice(0, 2).map(goal => <li key={goal.id}><span>{goal.name}<small>Target {money(goal.targetAmount)}</small></span><strong>{money(goal.savedAmount)} saved</strong></li>)}</ul> : <p className="empty">No active savings goals.</p>}</section></div>
      <div className="columns"><section className="panel"><div className="panel-head"><h2>Spending insights</h2>{pageLink('/insights', 'Weekly details')}</div>
        <p className="muted">Needs vs. wants this week</p><PurposeMix shares={insights.shares} /><p className="tip">{insights.tip}</p></section>
        <Breakdown summary={summary} /></div>
      <section className="panel"><div className="panel-head"><h2>Recent transactions</h2><a href="/transactions" onClick={e => go(e, '/transactions')}>View all</a></div><History rows={data.rows.slice(0, 5)} /></section>
    </>}
    {summary && page === 'Transactions' && <section className="panel"><div className="panel-head"><h2>Transaction history</h2><small>{data.rows.length} recorded</small></div>
      <History rows={data.rows} edit={setEditing} remove={remove} busy={busy} /></section>}
    {summary && page === 'My Budget' && <><div className="columns"><section className="panel"><h2>Weekly spending</h2>
      <BudgetProgress summary={summary} /><p>Weekly limit <strong>{money(data.budget || 0)}</strong></p></section>
      <section className="panel"><h2>Set your budget</h2><p className="muted">Your limit repeats each Monday, Philippine time.</p>
      <BudgetForm budget={data.budget} busy={busy} save={value => mutation(() => api(user, 'settings', 'PUT', { weeklyBudget: value }), 'Weekly budget saved.').catch(err => setError(err.message))} /></section></div>
      <SafeCard estimate={estimate} nextDate={data.nextDate} balance={summary.balance} detail>
        <form className="allowance-form" onSubmit={e => { e.preventDefault();
          const nextAllowanceDate = new FormData(e.currentTarget).get('nextAllowanceDate');
          write('settings', 'PUT', {nextAllowanceDate}, 'Allowance date saved.').catch(err => setError(err.message));
        }}><label>Next allowance date<input type="date" name="nextAllowanceDate" required
          min={new Date(Date.parse(currentDate) + 86400000).toISOString().slice(0, 10)} defaultValue={data.nextDate || ''} /></label>
        <button disabled={busy}>Save allowance date</button></form>
        <p className="footnote">Each unpaid bill due by allowance day is reserved in full, including its set-aside amount. Keep goal allocations separate from bill set-asides.</p>
      </SafeCard></>}
    {data && ['Tipid Goals', 'Be Ready For'].includes(page) && <Plans key={page} goal={page === 'Tipid Goals'} rows={page === 'Tipid Goals' ? data.goals : data.payments}
      currentDate={currentDate} write={write} busy={busy} />}
    {summary && page === 'Spending Insights' && <Insights summary={summary} insights={insights} currentDate={currentDate} />}
    {editing !== false && <TransactionForm row={editing} close={() => setEditing(false)} save={fields => mutation(
      () => api(user, editing ? 'transactions/' + editing.id : 'transactions', editing ? 'PUT' : 'POST', fields), 'Transaction saved.')} />}
  </main></div>;
}
