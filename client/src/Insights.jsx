import React from 'react';
import { dateLabel, money } from '../../shared/finance.js';

const labels = { need: 'Needs', want: 'Wants', unclassified: 'Unclassified' };

export function PurposeMix({ shares }) {
  return <div className="purpose-mix">
    <div className="mix-track" aria-hidden="true">{shares.map(item =>
      <span key={item.type} className={item.type} style={{ flexGrow: item.amount }} />)}</div>
    <ul>{shares.filter(item => item.type !== 'unclassified' || item.amount > 0).map(item =>
      <li key={item.type}><span className={'dot ' + item.type} />{labels[item.type]} <strong>{item.percent}%</strong></li>)}</ul>
  </div>;
}

export default function Insights({ summary, insights, currentDate }) {
  return <>
    <p className="period">{dateLabel(summary.weekStart)} – {dateLabel(currentDate)} · Philippine time</p>
    <div className="insight-stats">
      <section className="stat stat-0"><h2>Spent this week</h2><strong className="expense">{money(summary.weekly)}</strong></section>
      <section className="stat"><h2>Daily average</h2><strong className="expense">{money(insights.average)}</strong><small>Across elapsed days this week</small></section>
      <section className="stat"><h2>Highest spending category</h2><strong>{insights.breakdown[0]?.name || 'No expenses yet'}</strong></section>
    </div>
    <div className="columns"><section className="panel"><h2>Category breakdown</h2>
      {insights.breakdown.length ? <ul className="breakdown">{insights.breakdown.map(item =>
        <li key={item.name}><div><strong>{item.name}</strong><span>{money(item.amount)} · {item.percent}%</span></div>
          <progress value={item.percent} max="100" aria-label={item.name} /></li>)}</ul>
        : <p className="empty">No expenses recorded this week.</p>}
    </section><section className="panel"><h2>Needs vs. wants</h2><PurposeMix shares={insights.shares} />
      <p className="muted">Percentages use all expenses this week. Older expenses can be classified in Transactions.</p>
      <h2>TipidTip</h2><p className="tip">{insights.tip}</p></section></div>
  </>;
}

export function SafeCard({ estimate, nextDate, balance, detail = false, children }) {
  return <section className="panel safe-card"><h2>Safe to spend</h2>
    {!estimate ? <p className="empty">Choose a future allowance date to estimate your daily spending.</p> :
      <>{estimate.daily === null ? <p className="notice">Your commitments exceed your balance by <strong className="expense">{money(-estimate.available)}</strong>.</p>
        : <p className="budget-value">{money(estimate.daily)} <small>per day</small></p>}
        <p className="muted">{estimate.days} {estimate.days === 1 ? 'day' : 'days'} until your allowance on {dateLabel(nextDate)}.</p>
        {detail && <dl className="ledger">
          <div><dt>Current balance</dt><dd>{money(balance)}</dd></div>
          <div><dt>Unpaid payments due by allowance</dt><dd>{money(estimate.payments)}</dd></div>
          <div><dt>Active goal savings</dt><dd>{money(estimate.goals)}</dd></div>
          <div><dt>Available spending money</dt><dd className={estimate.available < 0 ? 'expense' : undefined}>{money(estimate.available)}</dd></div>
        </dl>}</>}
    {children}
    <p className="footnote">An estimate based on your recorded balance and commitments. Actual cash available may differ.</p>
  </section>;
}
