/* ==========================================================================
   AAYREK INTERIORS — Lead Admin Panel Client Application
   ========================================================================== */
(function () {
  'use strict';

  const qs = (s, c = document) => c.querySelector(s);
  const qsa = (s, c = document) => Array.from(c.querySelectorAll(s));

  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const formatINR = (num) => {
    const n = Number(num || 0);
    if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2).replace(/\.00$/, '')} Cr`;
    if (n >= 100_000) return `₹${(n / 100_000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${Math.round(n).toLocaleString('en-IN')}`;
  };

  const formatDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const cleanPhone = (phone) => String(phone || '').replace(/\D/g, '');
  const waHref = (lead) => {
    let digits = cleanPhone(lead.phone);
    if (digits.length === 10) digits = `91${digits}`;
    const msg = [
      `Hello ${lead.name},`,
      `Thank you for contacting AAYREK Interiors!`,
      lead.quote_id ? `Regarding your quote ref: ${lead.quote_id}` : '',
      lead.bhk_label ? `Project: ${lead.bhk_label}` : '',
      lead.estimate_range ? `Indicative Estimate: ${lead.estimate_range}` : '',
      `When would be a convenient time for a quick call or free site visit?`,
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  const statusClass = (s) => `status-badge--${String(s || 'New').replace(/\s+/g, '-')}`;
  const stageLabel = (s) => {
    if (s === 'COMPLETE') return 'Home + Quote';
    if (s === 'HOME_ONLY') return 'Home Only';
    if (s === 'BRIEF') return 'Contact Form';
    if (s === 'FURNITURE') return 'Custom Furniture';
    if (s === 'MANUAL') return 'Manual Entry';
    return s || 'Inquiry';
  };

  const sentPill = (l) =>
    l.submitted_at
      ? '<span class="sent-pill sent-pill--yes">✓ Sent by customer</span>'
      : l.source === 'calculator'
        ? '<span class="sent-pill">Saved, not sent</span>'
        : '';

  const STATUS_LIST = ['New', 'Contacted', 'Site Visit Scheduled', 'Quoted', 'Won', 'Lost'];
  const VIEW_META = {
    dashboard: { title: 'Dashboard', sub: 'Real-time summary of incoming interior leads & homepage showcase' },
    leads: { title: 'Leads', sub: 'Manage, filter, follow up, and export every calculator & contact form lead' },
    slides: { title: 'Homepage Slides', sub: 'Upload high-quality photos daily to rotate on the main website banner' },
    pricing: { title: 'Pricing & quotes', sub: 'Saved rates apply to newly opened calculators. Existing quotes keep their prices.' },
    builder: { title: 'Quotation Builder', sub: 'Choose the questions, materials and hardware each package offers in the customer’s quote' },
    settings: { title: 'Settings', sub: 'Account security, database backups & quick shortcuts' },
  };

  const state = {
    view: 'dashboard',
    admin: null,
    leads: [],
    slides: [],
    activeLead: null,
    filters: { status: 'All', stage: 'All', city: 'All', sort: 'newest', search: '', sent: '' },
    selectedUploadFile: null,
  };

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    const el = qs('#toast');
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2800);
  }

  /* ---------------- API Helper ---------------- */
  async function api(url, opts = {}) {
    const res = await fetch(url, { credentials: 'same-origin', ...opts });
    if (res.status === 401 && !url.includes('/login')) {
      showLogin();
      throw new Error('Session expired');
    }
    const ct = res.headers.get('Content-Type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      throw new Error((data && data.error) || `Request failed (${res.status})`);
    }
    return data;
  }

  /* ---------------- Auth ---------------- */
  let pricingStudio = null;
  let quoteBuilder = null;
  function showLogin() {
    pricingStudio?.discard();
    quoteBuilder?.discard();
    qs('#loginScreen').hidden = false;
    qs('#adminShell').hidden = true;
  }

  function showShell(admin) {
    state.admin = admin;
    qs('#adminDisplayName').textContent = admin.display_name || 'AAYREK Owner';
    qs('#adminUsername').textContent = `@${admin.username}`;
    qs('#adminAvatar').textContent = (admin.display_name || admin.username || 'A')[0].toUpperCase();
    qs('#loginScreen').hidden = true;
    qs('#adminShell').hidden = false;
    switchView(state.view);
  }

  qs('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = qs('#loginError');
    const btn = qs('#loginSubmit');
    errEl.textContent = '';
    btn.disabled = true;
    try {
      const data = await api('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: qs('#loginUser').value.trim(),
          password: qs('#loginPass').value,
        }),
      });
      qs('#loginPass').value = '';
      showShell(data.admin);
      toast('Welcome back!');
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  qs('#logoutBtn').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch {}
    showLogin();
  });

  /* ---------------- Navigation & Sidebar ---------------- */
  function setMobileSidebar(open) {
    qs('#sidebar').classList.toggle('is-open', open);
    qs('#sidebarScrim').classList.toggle('is-open', open);
  }
  qs('#menuToggle').addEventListener('click', () => setMobileSidebar(true));
  qs('#sidebarClose').addEventListener('click', () => setMobileSidebar(false));
  qs('#sidebarScrim').addEventListener('click', () => setMobileSidebar(false));

  function switchView(view) {
    if (!VIEW_META[view]) view = 'dashboard';
    state.view = view;
    qsa('.view').forEach((el) => el.classList.toggle('is-active', el.id === `view-${view}`));
    qsa('.sidebar .nav-item[data-view]').forEach((btn) =>
      btn.classList.toggle('is-active', btn.dataset.view === view)
    );
    qs('#pageTitle').textContent = VIEW_META[view].title;
    qs('#pageSub').textContent = VIEW_META[view].sub;
    setMobileSidebar(false);
    qs('#topbarActions').hidden = view === 'pricing' || view === 'builder';

    if (view === 'dashboard') loadDashboard();
    if (view === 'leads') loadLeads();
    if (view === 'slides') loadSlides();
    if (view === 'pricing') loadPricing();
    if (view === 'builder') loadBuilder();
  }

  function loadBuilder() {
    if (!window.AAYREK_QUOTE_BUILDER) return;
    quoteBuilder ??= window.AAYREK_QUOTE_BUILDER.createBuilder(qs('#quoteBuilderRoot'), {
      apiFetch: api,
      onToast: toast,
      shrinkPhoto,
      onSaved: (data) => pricingStudio?.follow(data),
    });
    quoteBuilder.load();
  }

  async function loadPricing() {
    const root = qs('#adminPricingRoot');
    if (!root || !window.AAYREK_PRICING_UI) return;
    if (!pricingStudio) {
      pricingStudio = window.AAYREK_PRICING_UI.createStudio(root, { apiFetch: api, onToast: toast, standalone: false });
    }
    try {
      await pricingStudio.load();
    } catch (err) {
      toast(err.message || 'Could not load pricing');
    }
  }

  qsa('[data-view]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  qsa('[data-goto]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.goto)));
  qs('#globalRefreshBtn').addEventListener('click', () => {
    switchView(state.view);
    toast('Refreshed');
  });

  function updateNewBadge(count) {
    const b = qs('#navNewBadge');
    const n = Number(count || 0);
    b.textContent = String(n);
    b.hidden = n === 0;
  }

  /* ---------------- Dashboard ---------------- */
  async function loadDashboard() {
    try {
      const data = await api('/api/admin/stats');
      const k = data.kpis;
      qs('#kpiTotal').textContent = k.total_leads;
      qs('#kpiToday').textContent = `${k.today_leads} received today`;
      qs('#kpiNew').textContent = k.new_leads;
      qs('#kpiPipeline').textContent = formatINR(k.pipeline_value);
      qs('#kpiComplete').textContent = `${k.complete_quotes} complete quote${k.complete_quotes === 1 ? '' : 's'}`;
      qs('#kpiSlides').textContent = `${k.active_slides} / ${k.total_slides}`;
      updateNewBadge(k.new_leads);

      // Recent leads table
      const tbody = qs('#recentLeadsBody');
      if (!data.recent_leads.length) {
        tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><strong>No leads yet</strong>Submit a quote in the calculator or add a manual lead to see it here.</div></td></tr>`;
      } else {
        tbody.innerHTML = data.recent_leads
          .map(
            (l) => `
            <tr data-lead-id="${l.id}">
              <td>
                <span class="cell-primary">${esc(l.name)}</span>
                <span class="cell-sub">${esc(l.city)} · ${esc(l.phone)}</span>
                ${sentPill(l)}
              </td>
              <td>
                <span>${esc(l.bhk_label || 'Inquiry')}</span>
                <span class="cell-sub">${esc(l.package_name || stageLabel(l.stage))}</span>
              </td>
              <td><span class="est-val">${esc(l.estimate_range || '—')}</span></td>
              <td><span class="status-badge ${statusClass(l.status)}">${esc(l.status)}</span></td>
              <td class="col-actions">
                <div class="row-actions">
                  <a class="wa-chip" href="${waHref(l)}" target="_blank" rel="noopener" title="WhatsApp" onclick="event.stopPropagation()">WA</a>
                  <button type="button" class="btn btn--ghost btn--sm">Open</button>
                </div>
              </td>
            </tr>`
          )
          .join('');
        qsa('tr[data-lead-id]', tbody).forEach((tr) =>
          tr.addEventListener('click', () => openLeadDrawer(Number(tr.dataset.leadId)))
        );
      }

      // Pipeline bars
      const maxStatus = Math.max(1, ...Object.values(data.by_status));
      qs('#pipelineBars').innerHTML = STATUS_LIST.map((st) => {
        const count = data.by_status[st] || 0;
        const pct = Math.round((count / maxStatus) * 100);
        return `
          <div class="pipe-row">
            <div class="pipe-row__top"><span>${esc(st)}</span><strong>${count}</strong></div>
            <div class="pipe-track"><div class="pipe-fill pipe-fill--${st.replace(/\s+/g, '-')}" style="width:${count ? Math.max(6, pct) : 0}%"></div></div>
          </div>`;
      }).join('');

      // Follow-ups
      const fuEl = qs('#followUpsList');
      if (!data.follow_ups.length) {
        fuEl.innerHTML = `<p style="color:var(--ink-3);font-size:0.83rem;margin:0;">No follow-up dates scheduled yet. Open any lead to set a reminder date.</p>`;
      } else {
        fuEl.innerHTML = data.follow_ups
          .map(
            (l) => `
            <div class="compact-item" data-lead-id="${l.id}">
              <div><strong>${esc(l.name)}</strong><span>${esc(l.bhk_label || l.city)} · ${esc(l.status)}</span></div>
              <span class="compact-pill">${esc(l.follow_up_date)}</span>
            </div>`
          )
          .join('');
        qsa('.compact-item[data-lead-id]', fuEl).forEach((el) =>
          el.addEventListener('click', () => openLeadDrawer(Number(el.dataset.leadId)))
        );
      }

      // Cities
      const cityEl = qs('#cityBreakdown');
      if (!data.by_city.length) {
        cityEl.innerHTML = `<p style="color:var(--ink-3);font-size:0.83rem;margin:0;">City insights will appear once leads come in.</p>`;
      } else {
        cityEl.innerHTML = data.by_city
          .map(
            (c) => `
            <div class="compact-item" data-city-jump="${esc(c.city)}">
              <div><strong>${esc(c.city)}</strong><span>Lead inquiries</span></div>
              <span class="compact-pill">${c.count}</span>
            </div>`
          )
          .join('');
        qsa('[data-city-jump]', cityEl).forEach((el) =>
          el.addEventListener('click', () => {
            state.filters.city = el.dataset.cityJump;
            switchView('leads');
          })
        );
      }
    } catch (err) {
      toast(err.message);
    }
  }

  /* ---------------- Leads List ---------------- */
  function buildLeadQuery() {
    const p = new URLSearchParams();
    if (state.filters.status !== 'All') p.set('status', state.filters.status);
    if (state.filters.stage !== 'All') p.set('stage', state.filters.stage);
    if (state.filters.city !== 'All') p.set('city', state.filters.city);
    if (state.filters.sent) p.set('sent', state.filters.sent);
    if (state.filters.sort) p.set('sort', state.filters.sort);
    if (state.filters.search.trim()) p.set('search', state.filters.search.trim());
    return p.toString();
  }

  async function loadLeads() {
    try {
      const q = buildLeadQuery();
      const data = await api(`/api/admin/leads${q ? `?${q}` : ''}`);
      state.leads = data.leads;
      updateNewBadge(data.new_count);

      // Populate city dropdown
      const citySel = qs('#filterCity');
      const curCity = state.filters.city;
      citySel.innerHTML =
        `<option value="All">All Cities</option>` +
        data.cities.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      citySel.value = data.cities.includes(curCity) ? curCity : 'All';

      qs('#leadsCountLabel').textContent = `Showing ${data.total} lead${data.total === 1 ? '' : 's'}`;

      const tbody = qs('#leadsTableBody');
      if (!data.leads.length) {
        tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><strong>No matching leads found</strong>Try clearing filters or click "+ Add Lead" above.</div></td></tr>`;
        return;
      }

      tbody.innerHTML = data.leads
        .map(
          (l) => `
          <tr data-lead-id="${l.id}">
            <td>
              <span class="cell-primary">${esc(l.name)}</span>
              <span class="cell-sub">${esc(l.phone)}${l.email ? ` · ${esc(l.email)}` : ''}</span>
              <span class="cell-sub">${esc(l.city)}</span>
              ${sentPill(l)}
            </td>
            <td>
              <span class="mono-id">${esc(l.quote_id)}</span><br />
              <span class="stage-pill stage-pill--${esc(l.stage)}">${esc(stageLabel(l.stage))}</span>
              <span class="cell-sub">${formatDate(l.created_at)}</span>
            </td>
            <td>
              <span class="cell-primary">${esc(l.bhk_label || 'Custom Inquiry')}</span>
              <span class="cell-sub">${esc(l.package_name || '—')}${l.wardrobe_count > 0 ? ` · ${l.wardrobe_count} wardrobe${l.wardrobe_count === 1 ? '' : 's'}` : ''}</span>
            </td>
            <td>
              <span class="est-val">${esc(l.estimate_range || '—')}</span>
            </td>
            <td>
              <span class="status-badge ${statusClass(l.status)}">${esc(l.status)}</span>
              <span class="cell-sub"><span class="priority-dot priority-dot--${esc(l.priority)}">${esc(l.priority)} priority</span></span>
              <span class="cell-sub">${l.follow_up_date ? 'Follow up ' + esc(l.follow_up_date) : 'No follow-up set'}</span>
            </td>
            <td class="col-actions">
              <div class="row-actions">
                <a class="wa-chip" href="${waHref(l)}" target="_blank" rel="noopener" title="Message on WhatsApp" onclick="event.stopPropagation()">WA</a>
                <button type="button" class="btn btn--ghost btn--sm">Details</button>
              </div>
            </td>
          </tr>`
        )
        .join('');

      qsa('tr[data-lead-id]', tbody).forEach((tr) =>
        tr.addEventListener('click', () => openLeadDrawer(Number(tr.dataset.leadId)))
      );
    } catch (err) {
      toast(err.message);
    }
  }

  qsa('#statusTabs .status-tab').forEach((btn) =>
    btn.addEventListener('click', () => {
      qsa('#statusTabs .status-tab').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.filters.status = btn.dataset.status;
      loadLeads();
    })
  );

  let searchTimer = null;
  qs('#leadSearch').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.filters.search = e.target.value;
      loadLeads();
    }, 220);
  });
  qs('#filterStage').addEventListener('change', (e) => {
    state.filters.stage = e.target.value;
    loadLeads();
  });
  qs('#filterSent').addEventListener('change', (e) => {
    state.filters.sent = e.target.value;
    loadLeads();
  });
  qs('#filterCity').addEventListener('change', (e) => {
    state.filters.city = e.target.value;
    loadLeads();
  });
  qs('#filterSort').addEventListener('change', (e) => {
    state.filters.sort = e.target.value;
    loadLeads();
  });
  qs('#exportCsvBtn').addEventListener('click', () => {
    const q = buildLeadQuery();
    window.location.href = `/api/admin/leads/export.csv${q ? `?${q}` : ''}`;
  });

  /* ---------------- Lead Detail Drawer ---------------- */
  function closeLeadDrawer() {
    qs('#leadDrawer').classList.remove('is-open');
    qs('#drawerScrim').classList.remove('is-open');
    qs('#leadDrawer').setAttribute('aria-hidden', 'true');
    state.activeLead = null;
  }
  qs('#drawerClose').addEventListener('click', closeLeadDrawer);
  qs('#drawerScrim').addEventListener('click', closeLeadDrawer);

  async function openLeadDrawer(leadId) {
    try {
      const data = await api(`/api/admin/leads/${leadId}`);
      const l = data.lead;
      state.activeLead = l;

      qs('#dQuoteId').textContent = `${l.quote_id} · ${stageLabel(l.stage)}`;
      qs('#dName').textContent = l.name;

      const roomsEntries = Object.entries(l.rooms || {}).filter(([, v]) => Number(v) > 0);
      const roomsHtml = roomsEntries.length
        ? `<div class="rooms-chips">${roomsEntries.map(([k, v]) => `<span class="room-chip">${esc(k)}: ${v}</span>`).join('')}</div>`
        : '';

      /* Calculator choices are saved as "Kitchen: Layout", "Wardrobe: Laminate look", "False ceiling: Rooms",
         or "<Category Title>: <Label>" for dynamic categories; older leads without a prefix belong to wardrobe or home. */
      const specsList = Array.isArray(l.specs) ? l.specs : [];
      const PART = /^(Quote|Home|Kitchen|Wardrobe|False ceiling): /;
      const specsOf = (part) => specsList.filter(([label]) => String(label).startsWith(`${part}: `)).map(([label, value]) => [String(label).replace(PART, ''), value]);
      const dynamicGroups = new Map();
      const otherSpecs = [];
      specsList.forEach(([label, value]) => {
        const s = String(label ?? '');
        if (PART.test(s)) return;
        const m = s.match(/^([^:]{2,60}): (.+)$/);
        if (m) {
          const title = m[1].trim();
          if (!dynamicGroups.has(title)) dynamicGroups.set(title, []);
          dynamicGroups.get(title).push([m[2], value]);
        } else {
          otherSpecs.push([label, value]);
        }
      });
      const spec = (label, value) => `<div class="d-spec"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
      const specRows = (specs) => specs.map(([label, value]) => spec(label, value)).join('');
      const quoteSpecs = specsOf('Quote');
      const homeSpecs = specsOf('Home');
      const kitchenSpecs = specsOf('Kitchen');
      const ceilingSpecs = specsOf('False ceiling');
      const section = (title, rows) => `<div class="d-section"><h3>${esc(title)}</h3><div class="d-spec-grid">${rows}</div></div>`;
      const dynamicSectionsHtml = Array.from(dynamicGroups.entries())
        .map(([title, rows]) => section(title, specRows(rows)))
        .join('');

      qs('#drawerBody').innerHTML = `
        <div class="d-contact-bar">
          <a href="${waHref(l)}" target="_blank" rel="noopener" class="btn btn--secondary btn--sm">WhatsApp Client ↗</a>
          <a href="tel:${esc(l.phone)}" class="btn btn--ghost btn--sm">Call ${esc(l.phone)}</a>
          ${l.email ? `<a href="mailto:${esc(l.email)}" class="btn btn--ghost btn--sm">Email</a>` : ''}
        </div>

        <div class="d-sent">${sentPill(l)}${l.submitted_at ? `<span>${formatDate(l.submitted_at)}</span>` : ''}</div>

        <div class="d-estimate-box">
          <div>
            <span>Indicative Estimate</span>
            <strong>${esc(l.estimate_range || (l.source === 'calculator' ? 'No quote made yet' : 'To Be Discussed'))}</strong>
          </div>
          <div style="text-align:right;">
            <span>Package Tier</span>
            <strong style="font-size:1.25rem;">${esc(l.package_name || 'Not Set')} ${esc(l.package_price_mark || '')}</strong>
          </div>
        </div>
        ${quoteSpecs.length ? section('Customer quote breakdown', specRows([
          ...quoteSpecs,
          ['Lead value before range rounding', window.AAYREK_QUOTE.money(l.estimated_value)],
        ])) : ''}

        <div class="d-section">
          <h3>Lead Management</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="dStatus">Pipeline Status</label>
              <select id="dStatus">
                ${STATUS_LIST.map((s) => `<option value="${esc(s)}" ${s === l.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="dPriority">Priority</label>
              <select id="dPriority">
                ${['High', 'Medium', 'Low'].map((p) => `<option value="${p}" ${p === l.priority ? 'selected' : ''}>${p}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-group" style="margin-top:0.8rem;">
            <label for="dFollowUp">Follow-Up Date</label>
            <input type="date" id="dFollowUp" value="${esc(l.follow_up_date || '')}" />
          </div>
          <div class="form-group" style="margin-top:0.8rem;">
            <label for="dAdminNotes">Internal Notes (Owner Only)</label>
            <textarea id="dAdminNotes" rows="3" placeholder="Add call summary, site visit timing, discount notes…">${esc(l.admin_notes || '')}</textarea>
          </div>
        </div>

        <div class="d-section">
          <h3>Home</h3>
          <div class="d-spec-grid">
            ${spec('Home / project', `${l.bhk_label || '—'}${l.size_sqft ? ` (~${l.size_sqft} sq.ft)` : ''}`)}
            ${spec('City / area', l.city || '—')}
            ${l.source === 'calculator' ? spec('WhatsApp updates', l.whatsapp_opt_in ? 'Yes' : 'No') : ''}
            ${specRows(homeSpecs)}
            ${l.wardrobe_count > 0 ? '' : specRows(otherSpecs)}
            ${l.home_rooms_cost ? spec('Rooms cost', formatINR(l.home_rooms_cost)) : ''}
            ${l.kitchen_cost && !kitchenSpecs.length ? spec('Modular kitchen cost', formatINR(l.kitchen_cost)) : ''}
          </div>
          ${roomsHtml}
        </div>

        ${kitchenSpecs.length ? section('Kitchen', specRows([...kitchenSpecs, ['Adjusted cost', window.AAYREK_QUOTE.money(l.kitchen_cost)]])) : ''}
        ${
          l.wardrobe_count > 0
            ? section(
                'Wardrobes',
                specRows([
                  ['Quantity and height', `${l.wardrobe_count} × ${l.wardrobe_height}`],
                  ['Doors', l.wardrobe_type],
                  ['Finish', l.finish_label],
                  ...otherSpecs,
                  ...specsOf('Wardrobe'),
                  ['Board', l.core_label],
                  ['Adjusted cost', window.AAYREK_QUOTE.money(l.wardrobe_cost)],
                ])
              )
            : ''
        }
        ${ceilingSpecs.length ? section('False ceiling', specRows(ceilingSpecs)) : ''}
        ${dynamicSectionsHtml}

        <div class="d-section" ${l.notes ? '' : 'hidden'}>
          ${l.notes ? `<div class="d-spec" style="margin-top:0.7rem;"><span>Client Notes</span><strong style="font-weight:500;">${esc(l.notes)}</strong></div>` : ''}
        </div>

        <div class="d-section">
          <h3>Activity Timeline</h3>
          <div class="activity-list">
            ${data.activities
              .map(
                (a) => `
                <div class="activity-item">
                  <strong>${esc(a.action)}</strong>
                  ${a.detail ? `<p>${esc(a.detail)}</p>` : ''}
                  <span>${formatDate(a.created_at)}</span>
                </div>`
              )
              .join('')}
          </div>
        </div>
      `;

      qs('#leadDrawer').classList.add('is-open');
      qs('#drawerScrim').classList.add('is-open');
      qs('#leadDrawer').setAttribute('aria-hidden', 'false');
    } catch (err) {
      toast(err.message);
    }
  }

  qs('#dSaveBtn').addEventListener('click', async () => {
    if (!state.activeLead) return;
    try {
      await api(`/api/admin/leads/${state.activeLead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: qs('#dStatus').value,
          priority: qs('#dPriority').value,
          follow_up_date: qs('#dFollowUp').value,
          admin_notes: qs('#dAdminNotes').value,
        }),
      });
      toast('Lead updated');
      openLeadDrawer(state.activeLead.id);
      if (state.view === 'dashboard') loadDashboard();
      if (state.view === 'leads') loadLeads();
    } catch (err) {
      toast(err.message);
    }
  });

  qs('#dDeleteBtn').addEventListener('click', async () => {
    if (!state.activeLead) return;
    if (!confirm(`Delete lead "${state.activeLead.name}" permanently?`)) return;
    try {
      await api(`/api/admin/leads/${state.activeLead.id}`, { method: 'DELETE' });
      toast('Lead deleted');
      closeLeadDrawer();
      if (state.view === 'dashboard') loadDashboard();
      if (state.view === 'leads') loadLeads();
    } catch (err) {
      toast(err.message);
    }
  });

  /* ---------------- Add Manual Lead Modal ---------------- */
  function toggleAddLead(open) {
    qs('#addLeadModal').hidden = !open;
    qs('#addLeadScrim').classList.toggle('is-open', open);
  }
  qs('#quickAddLeadBtn').addEventListener('click', () => toggleAddLead(true));
  qs('#addLeadClose').addEventListener('click', () => toggleAddLead(false));
  qs('#addLeadCancel').addEventListener('click', () => toggleAddLead(false));
  qs('#addLeadScrim').addEventListener('click', () => toggleAddLead(false));

  qs('#addLeadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: qs('#mName').value.trim(),
          phone: qs('#mPhone').value.trim(),
          email: qs('#mEmail').value.trim(),
          city: qs('#mCity').value.trim() || 'Hyderabad',
          bhk_label: qs('#mBhk').value.trim(),
          package_name: qs('#mPkg').value,
          estimate_range: qs('#mRange').value.trim(),
          follow_up_date: qs('#mFollowUp').value,
          notes: qs('#mNotes').value.trim(),
        }),
      });
      e.target.reset();
      qs('#mCity').value = 'Hyderabad';
      toggleAddLead(false);
      toast('Lead added successfully');
      if (state.view === 'dashboard') loadDashboard();
      else switchView('leads');
    } catch (err) {
      toast(err.message);
    }
  });

  /* ---------------- Homepage Slides Manager ---------------- */
  const dropzone = qs('#uploadDropzone');
  const fileInput = qs('#slideImageInput');

  function setPreviewFile(file) {
    if (!file) {
      state.selectedUploadFile = null;
      qs('#dropzoneEmpty').hidden = false;
      qs('#dropzonePreview').hidden = true;
      return;
    }
    state.selectedUploadFile = file;
    const url = URL.createObjectURL(file);
    qs('#previewImg').src = url;
    qs('#dropzoneEmpty').hidden = true;
    qs('#dropzonePreview').hidden = false;
  }

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) setPreviewFile(fileInput.files[0]);
  });
  ['dragenter', 'dragover'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('is-drag');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-drag');
    })
  );
  dropzone.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) setPreviewFile(f);
  });

  /* Camera photos are resized here first: the site never shows them wider than this,
     and online hosts refuse uploads above about 4 MB */
  async function shrinkPhoto(file, widest = 2560) {
    try {
      const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, widest / Math.max(photo.width, photo.height));
      if (scale === 1 && file.size < 1.5e6) return file;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(photo.width * scale);
      canvas.height = Math.round(photo.height * scale);
      canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height);
      const save = (type, quality) => new Promise((done) => canvas.toBlob(done, type, quality));
      let small = await save('image/webp', 0.86);
      if (!small || small.type !== 'image/webp') small = await save('image/jpeg', 0.86);
      return small && small.size < file.size ? new File([small], 'photo', { type: small.type }) : file;
    } catch {
      return file; /* the server still checks it */
    }
  }

  qs('#slideUploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = qs('#slideUploadError');
    const btn = qs('#slideUploadBtn');
    errEl.textContent = '';

    if (!state.selectedUploadFile) {
      errEl.textContent = 'Please select or drop a high-quality image file first.';
      return;
    }
    const title = qs('#slideTitle').value.trim();
    if (!title) {
      errEl.textContent = 'Please enter a title for this slide.';
      return;
    }

    const fd = new FormData();
    fd.append('title', title);
    fd.append('meta', qs('#slideMeta').value.trim());
    fd.append('alt_text', qs('#slideAlt').value.trim() || title);
    fd.append('position', qs('#slidePosition').value);
    fd.append('is_active', qs('#slideActive').checked ? '1' : '0');

    btn.disabled = true;
    btn.textContent = 'Uploading…';
    try {
      fd.append('image', await shrinkPhoto(state.selectedUploadFile));
      await api('/api/admin/hero-slides', { method: 'POST', body: fd });
      e.target.reset();
      qs('#slideActive').checked = true;
      setPreviewFile(null);
      toast('High-quality photo uploaded & added to homepage rotation!');
      loadSlides();
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Upload & Publish →';
    }
  });

  async function loadSlides() {
    try {
      const data = await api('/api/admin/hero-slides');
      state.slides = data.slides;
      const grid = qs('#slidesGrid');
      if (!state.slides.length) {
        grid.innerHTML = `<div class="empty-state"><strong>No slides uploaded</strong>Use the uploader above to add your first homepage hero photo.</div>`;
        return;
      }

      grid.innerHTML = state.slides
        .map(
          (s, idx) => `
          <article class="slide-card ${s.is_active ? '' : 'is-hidden'}" data-slide-id="${s.id}">
            <div class="slide-card__media">
              <img src="/${esc(s.image_url)}" alt="${esc(s.alt_text || s.title)}" loading="lazy" />
              <span class="slide-order">${esc(s.index)}</span>
              <span class="slide-status-chip ${s.is_active ? '' : 'is-off'}">${s.is_active ? 'Active' : 'Hidden'}</span>
            </div>
            <div class="slide-card__body">
              <h3>${esc(s.title)}</h3>
              <p>${esc(s.meta || 'No subtitle set')}</p>
            </div>
            <div class="slide-card__foot">
              <div class="slide-move-btns">
                <button type="button" class="btn btn--ghost btn--sm" data-move="up" ${idx === 0 ? 'disabled' : ''} title="Move earlier">↑</button>
                <button type="button" class="btn btn--ghost btn--sm" data-move="down" ${idx === state.slides.length - 1 ? 'disabled' : ''} title="Move later">↓</button>
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn--ghost btn--sm" data-toggle-slide="${s.id}">${s.is_active ? 'Hide' : 'Show'}</button>
                <button type="button" class="btn btn--ghost btn--sm" data-edit-slide="${s.id}">Edit</button>
                <button type="button" class="btn btn--danger btn--sm" data-del-slide="${s.id}">Delete</button>
              </div>
            </div>
          </article>`
        )
        .join('');

      qsa('[data-move]', grid).forEach((btn) =>
        btn.addEventListener('click', async () => {
          const card = btn.closest('.slide-card');
          const id = Number(card.dataset.slideId);
          const idx = state.slides.findIndex((x) => x.id === id);
          const targetIdx = btn.dataset.move === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= state.slides.length) return;
          const order = state.slides.map((x) => x.id);
          [order[idx], order[targetIdx]] = [order[targetIdx], order[idx]];
          await api('/api/admin/hero-slides/reorder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ order }),
          });
          toast('Slide order updated');
          loadSlides();
        })
      );

      qsa('[data-toggle-slide]', grid).forEach((btn) =>
        btn.addEventListener('click', async () => {
          const s = state.slides.find((x) => x.id === Number(btn.dataset.toggleSlide));
          await api(`/api/admin/hero-slides/${s.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_active: !s.is_active }),
          });
          toast(s.is_active ? 'Slide hidden from homepage' : 'Slide published to homepage');
          loadSlides();
        })
      );

      qsa('[data-edit-slide]', grid).forEach((btn) =>
        btn.addEventListener('click', () => {
          const s = state.slides.find((x) => x.id === Number(btn.dataset.editSlide));
          if (!s) return;
          qs('#esId').value = s.id;
          qs('#esTitle').value = s.title;
          qs('#esMeta').value = s.meta || '';
          qs('#esAlt').value = s.alt_text || '';
          qs('#esActive').checked = s.is_active;
          qs('#esImage').value = '';
          qs('#editSlideModal').hidden = false;
          qs('#editSlideScrim').classList.add('is-open');
        })
      );

      qsa('[data-del-slide]', grid).forEach((btn) =>
        btn.addEventListener('click', async () => {
          const s = state.slides.find((x) => x.id === Number(btn.dataset.delSlide));
          if (!s || !confirm(`Delete homepage slide "${s.title}"?`)) return;
          await api(`/api/admin/hero-slides/${s.id}`, { method: 'DELETE' });
          toast('Slide removed');
          loadSlides();
        })
      );
    } catch (err) {
      toast(err.message);
    }
  }

  function closeEditSlide() {
    qs('#editSlideModal').hidden = true;
    qs('#editSlideScrim').classList.remove('is-open');
  }
  qs('#editSlideClose').addEventListener('click', closeEditSlide);
  qs('#editSlideCancel').addEventListener('click', closeEditSlide);
  qs('#editSlideScrim').addEventListener('click', closeEditSlide);

  qs('#editSlideForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = qs('#esId').value;
    const fd = new FormData();
    fd.append('title', qs('#esTitle').value.trim());
    fd.append('meta', qs('#esMeta').value.trim());
    fd.append('alt_text', qs('#esAlt').value.trim());
    fd.append('is_active', qs('#esActive').checked ? '1' : '0');
    const imgInput = qs('#esImage');
    if (imgInput.files && imgInput.files[0]) {
      fd.append('image', await shrinkPhoto(imgInput.files[0]));
    }
    try {
      await api(`/api/admin/hero-slides/${id}`, { method: 'PATCH', body: fd });
      closeEditSlide();
      toast('Slide updated');
      loadSlides();
    } catch (err) {
      toast(err.message);
    }
  });

  /* ---------------- Settings ---------------- */
  qs('#changePasswordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = qs('#pwMsg');
    msg.textContent = '';
    msg.classList.remove('is-error');
    try {
      await api('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: qs('#curPw').value,
          new_password: qs('#newPw').value,
        }),
      });
      e.target.reset();
      msg.textContent = 'Password updated successfully.';
      toast('Password updated');
    } catch (err) {
      msg.textContent = err.message;
      msg.classList.add('is-error');
    }
  });

  /* ---------------- Password Visibility Toggles ---------------- */
  const EYE_OPEN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const EYE_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

  qsa('[data-toggle-pw]').forEach((btn) => {
    const input = qs(`#${btn.dataset.togglePw}`);
    if (!input) return;
    btn.innerHTML = EYE_OPEN;
    btn.addEventListener('click', () => {
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.innerHTML = showing ? EYE_OPEN : EYE_OFF;
      btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      btn.setAttribute('aria-pressed', String(!showing));
      input.focus();
    });
  });

  /* ---------------- Boot ---------------- */
  api('/api/admin/me')
    .then((data) => showShell(data.admin))
    .catch(() => showLogin());
})();
