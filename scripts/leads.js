/* ==========================================================================
   AAYREK INTERIORS — Sends customer details to the backend (POST /api/leads),
   where they appear in the admin panel under Leads.
   Used by the quote calculator and the contact form.
   ========================================================================== */
(function () {
  'use strict';

  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  /* Requests run one at a time, so an automatic save and "Send my details" never race */
  let last = Promise.resolve();

  async function post(record) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 12000);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        signal: abort.signal,
        body: JSON.stringify(record),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `Request failed (${res.status})`);
    } finally {
      clearTimeout(timer);
    }
  }

  window.AAYREK_LEADS = {
    /* Hard-to-guess reference: sending the same one again updates that lead */
    newRef(prefix) {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      return `${prefix}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')}`;
    },

    /* Resolves once the backend has saved the lead; rejects if it was not saved */
    send(record) {
      last = last.catch(() => {}).then(() => post(record));
      return last;
    },
  };
})();
