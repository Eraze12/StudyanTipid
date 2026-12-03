import React, { useEffect, useRef, useState } from 'react';
import { categories, incomeCategory, today } from '../../shared/finance.js';

export default function TransactionForm({ row, close, save }) {
  const dialog = useRef(null);
  const [type, setType] = useState(row?.type || 'expense');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { dialog.current.showModal(); }, []);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await save({ type, category: type === 'income' ? incomeCategory : form.get('category'),
        ...(type === 'expense' && { spendingType: form.get('spendingType') }),
        date: form.get('date'), description: form.get('description'), amount: Number(form.get('amount')) });
    } catch (err) { setError(err.message); setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="form-heading" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <div className="panel-head"><h2 id="form-heading">{row ? 'Edit' : 'Add'} transaction</h2><button aria-label="Close form" onClick={close} disabled={busy}>×</button></div>
    <form onSubmit={submit}>
      <label>Transaction type<select value={type} onChange={e => setType(e.target.value)}>
        <option value="expense">Expense</option><option value="income">Allowance / Income</option></select></label>
      <div className="form-pair">
        <label>Amount (₱)<input name="amount" inputMode="decimal" type="number" min=".01" max="999999999.99" step=".01" required defaultValue={row?.amount} /></label>
        <label>Date<input name="date" type="date" max={today()} required defaultValue={row?.date || today()} /></label>
      </div>
      {type === 'expense' && <label>Category<select name="category" defaultValue={row?.type === 'expense' ? row.category : categories[0]}>
        {categories.map(name => <option key={name}>{name}</option>)}</select></label>}
      {type === 'expense' && <label>Primary purpose<select name="spendingType" defaultValue={row?.spendingType || ''} required>
        <option value="" disabled>Choose need or want</option><option value="need">Need</option><option value="want">Want</option>
      </select><small>For a mixed purchase, choose its main purpose.</small></label>}
      <label><span>Description <small>(optional)</small></span><input name="description" maxLength="200" defaultValue={row?.description} /></label>
      {error && <p role="alert" className="notice">{error}</p>}
      <div className="actions"><button type="button" onClick={close} disabled={busy}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save transaction'}</button></div>
    </form>
  </dialog>;
}
