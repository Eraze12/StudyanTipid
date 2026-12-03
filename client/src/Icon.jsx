import React from 'react';

const paths = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  transactions: 'M3 7h17m-5-5 5 5-5 5 M21 17H4m5-5-5 5 5 5',
  wallet: 'M4 6h15l-1-3L4 6v14h17V8H4 M21 12h-6v5h6',
  target: 'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l8-8 M16 4h4v4',
  calendar: 'M3 5h18v16H3z M7 3v5m10-5v5 M3 11h18 M7 15h4',
  insights: 'M3 3v18h18 M7 16v-4m5 4V7m5 9v-6',
  income: 'M12 3v12m-5-5 5 5 5-5 M4 15v6h16v-6',
  expense: 'M12 16V4m-5 5 5-5 5 5 M4 15v6h16v-6',
  trash: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7',
};

export default function Icon({ name }) {
  return <svg className="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
