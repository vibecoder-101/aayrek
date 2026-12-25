/* ==========================================================================
   AAYREK INTERIORS — Sends customer details to the backend (POST /api/leads),
   where they appear in the admin panel under Leads.
   The server assigns sequential reference numbers: AAY-HYD-0001, AAY-MAC-0002, ...
   Used by the quote calculator, contact form, furniture and kitchen pages.
   ========================================================================== */
(function () {
  'use strict';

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
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  window.AAYREK_LEADS = {
    /* Kept only for callers that haven't moved to server-assigned IDs */
    newRef() {
      return '';
    },

    /* Resolves with the server JSON (including sequential quoteId) once saved */
    send(record) {
      const run = last.catch(() => {}).then(() => post(record));
      last = run.catch(() => {});
      return run;
    },
  };
})();
