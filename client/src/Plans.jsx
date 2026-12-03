import React, { useEffect, useRef, useState } from 'react';
import { categories, cents, dateLabel, daysBetween, money } from '../../shared/finance.js';
import DeleteAction from './DeleteAction.jsx';

function MoneyInput({ label, name, value, zero = false, max = 999999999.99 }) {
  return <label>{label}<input name={name} type="number" inputMode="decimal" step=".01" required
    min={zero ? 0 : .01} max={max} defaultValue={value} /></label>;
}

function PlanForm({ goal, mode, row, close, save }) {
  const dialog = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current.showModal(); }, []);
  const title = mode === 'contribute' ? 'Add contribution' : mode === 'pay' ? 'Mark as paid' :
    (row ? 'Edit ' : 'Add ') + (goal ? 'savings goal' : 'upcoming expense');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values = Object.fromEntries(form);
    for (const key of ['targetAmount', 'savedAmount', 'expectedAmount', 'setAside', 'amount']) {
      if (form.has(key)) values[key] = Number(form.get(key));
    }
    if (row) values.version = row.version;
    setBusy(true);
    try { await save(values); close(); }
    catch (err) { setError(err.message); setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="plan-title" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <div className="panel-head"><h2 id="plan-title">{title}</h2><button aria-label="Close form" onClick={close} disabled={busy}>×</button></div>
    <form onSubmit={submit}>
      {mode === 'contribute' ? <>
        <p>{row.name} · {money(row.targetAmount - row.savedAmount)} still needed</p>
        <MoneyInput name="amount" label="Contribution (₱)" max={(cents(row.targetAmount) - cents(row.savedAmount)) / 100} />
      </> : mode === 'pay' ? <>
        <p>Record <strong className="expense">{money(row.expectedAmount)}</strong> for {row.name} as an expense dated today.</p>
        <label>Primary purpose<select name="spendingType" required defaultValue=""><option disabled value="">Choose need or want</option>
          <option value="need">Need</option><option value="want">Want</option></select></label>
      </> : <>
        <label>{goal ? 'Goal name' : 'Expense name'}<input name="name" maxLength="100" required defaultValue={row?.name} /></label>
        {goal ? <>
          <MoneyInput label="Target amount (₱)" name="targetAmount" value={row?.targetAmount} />
          <MoneyInput label="Saved amount (₱)" name="savedAmount" zero value={row?.savedAmount ?? 0} />
          <label>Target date (optional)<input type="date" name="targetDate" defaultValue={row?.targetDate || ''} /></label>
          <label>Status<select name="status" defaultValue={row?.status || 'active'}><option value="active">Active · reserve savings</option>
            <option value="released">Released · return savings to available money</option></select></label>
        </> : <>
          <MoneyInput label="Expected amount (₱)" name="expectedAmount" value={row?.expectedAmount} />
          <MoneyInput label="Already set aside (₱)" name="setAside" zero value={row?.setAside ?? 0} />
          <label>Due date<input type="date" name="dueDate" required defaultValue={row?.dueDate} /></label>
          <label>Category<select name="category" defaultValue={row?.category || categories[0]}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
        </>}
      </>}
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="actions"><button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : mode === 'pay' ? 'Record payment' : 'Save'}</button></div>
    </form>
  </dialog>;
}

export function dueLabel(date, currentDate) {
  const days = daysBetween(currentDate, date);
  if (!days) return 'Due today';
  return days < 0 ? Math.abs(days) + (days === -1 ? ' day overdue' : ' days overdue') :
    'Due in ' + days + (days === 1 ? ' day' : ' days');
}

export default function Plans({ goal, rows, currentDate, write, busy }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const path = goal ? 'savingsGoals' : 'upcomingExpenses';
  async function save(values) {
    const { row, mode } = form;
    const base = row ? path + '/' + row.id : path;
    if (mode === 'pay') return write(base + '/pay', 'POST', values, 'Payment recorded in Transactions.');
    if (mode === 'contribute') return write(base + '/contributions', 'POST', values, 'Savings contribution added.');
    return write(base, row ? 'PUT' : 'POST', values, goal ? 'Goal saved.' : 'Upcoming expense saved.');
  }
  async function remove(row) {
    try { await write(path + '/' + row.id, 'DELETE', undefined, 'Record deleted.'); }
    catch (err) { setError(err.message); }
  }
  return <>
    <div className="panel-head plan-intro"><p className="muted">{goal ? 'Allocate money to a goal. Release it when you want the money available again.' :
      'Set money aside for individual payments, then record each payment when it happens.'}</p>
      <button className="primary" disabled={busy} onClick={() => setForm({mode:'create'})}>{goal ? 'Add savings goal' : 'Add upcoming expense'}</button></div>
    {error && <p className="notice" role="alert">{error}</p>}
    {!rows.length && <section className="panel"><p>{goal ? 'Your savings goals will appear here.' : 'Your upcoming expenses will appear here, nearest due date first.'}</p></section>}
    <div className="plan-list">{rows.map(row => {
      const target = goal ? row.targetAmount : row.expectedAmount;
      const saved = goal ? row.savedAmount : row.setAside;
      const paid = row.status === 'paid';
      const remaining = paid ? 0 : (cents(target) - cents(saved)) / 100;
      const percent = paid ? 100 : Math.round(saved / target * 100);
      return <article className="panel plan" key={row.id}>
        <div className="panel-head"><h2>{row.name}</h2><span className="plan-status">{row.status}</span></div>
        <p className="muted">{goal ? (row.targetDate ? 'Target · ' + dateLabel(row.targetDate) : 'No target date') :
          <>{row.category} · {dateLabel(row.dueDate)} {!paid && <span className={daysBetween(currentDate, row.dueDate) <= 3 ? 'due-soon' : ''}>{dueLabel(row.dueDate, currentDate)}</span>}</>}</p>
        <strong className={paid ? 'plan-value expense' : 'plan-value'}>{money(paid ? target : saved)} <small>/ {money(target)}</small></strong>
        <progress aria-label={'Progress for ' + row.name} max="100" value={percent} />
        <div className="progress-label"><span>{percent}%</span><strong>{money(remaining)} still needed</strong></div>
        <div className="plan-actions">
          {goal && row.status === 'active' && remaining > 0 && <button disabled={busy} onClick={() => setForm({ mode:'contribute', row })}>Add contribution</button>}
          {!goal && !paid && <button disabled={busy} onClick={() => setForm({ mode:'pay', row })}>Mark as paid</button>}
          {!paid && <button disabled={busy} onClick={() => setForm({ mode:'edit', row })}>Edit</button>}
          <DeleteAction disabled={busy} onConfirm={() => remove(row)} message={'Delete ' + row.name + '?' +
            (paid ? ' The recorded transaction will stay in history.' : '')} />
        </div>
      </article>;
    })}</div>
    {form && <PlanForm {...form} goal={goal} close={() => setForm(null)} save={save} />}
  </>;
}
