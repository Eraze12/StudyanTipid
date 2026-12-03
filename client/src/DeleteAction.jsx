import React, { useId, useRef } from 'react';
import Icon from './Icon.jsx';

export default function DeleteAction({ message, disabled, onConfirm }) {
  const dialog = useRef(null);
  const title = useId();
  const description = useId();
  return <>
    <button className="delete-action" disabled={disabled} onClick={() => dialog.current.showModal()}>
      <Icon name="trash" /> Delete
    </button>
    <dialog ref={dialog} className="confirm" aria-labelledby={title} aria-describedby={description}>
      <h2 id={title}>Confirm deletion</h2>
      <p id={description}>{message}</p>
      <form method="dialog" className="actions">
        <button autoFocus>Cancel</button>
        <button className="delete-action" type="button" onClick={() => { dialog.current.close(); onConfirm(); }}>
          <Icon name="trash" /> Delete
        </button>
      </form>
    </dialog>
  </>;
}
