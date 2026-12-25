/* ==========================================================================
   AAYREK INTERIORS — Custom furniture: home page cards and furniture.html
   furniture.html lists every item; furniture.html?item=sofa is the sofa page.
   Content lives in data.js: furniture.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  const byId = (id) => document.getElementById(id);

  const cards = (items, loading) =>
    items
      .map(
        (f) => `
        <a class="fn-card" href="furniture.html?item=${f.id}">
          <span class="fn-card__img"><img src="${f.image}" alt="${f.alt}" loading="${loading}" /></span>
          <span class="fn-card__body">
            <span class="fn-card__name">${f.name}<span aria-hidden="true">→</span></span>
            <span class="fn-card__text">${f.summary}</span>
          </span>
        </a>`
      )
      .join('');

  const homeCards = byId('fnCards');
  if (homeCards) homeCards.innerHTML = cards(D.furniture, 'lazy');

  const page = byId('fnPage');
  if (!page) return;

  const item = D.furniture.find((f) => f.id === new URLSearchParams(window.location.search).get('item'));

  /* ---- Page content ---- */
  if (item) {
    document.title = `${item.title} in Hyderabad — AAYREK Interiors`;
    document.querySelector('meta[name="description"]').content = `${item.title} from AAYREK Interiors, Hyderabad. ${item.summary}`;
    page.innerHTML = `
      <section class="wrap fn-hero" aria-labelledby="fnTitle">
        <div>
          <a href="furniture.html" class="fn-back">← All custom furniture</a>
          <h1 class="heading fn-hero__title" id="fnTitle">${item.title}</h1>
          <p class="section-lead">${item.summary}</p>
          <div class="fn-hero__actions">
            <a href="#contact" class="action-navy">Contact us</a>
            <a href="#fnMaterials" class="text-action">See the materials</a>
          </div>
        </div>
        <figure>
          <img src="${item.image}" alt="${item.alt}" width="1500" height="1000" />
          <figcaption>${item.id === 'invisible-grill' ? 'Illustration' : 'Design inspiration'}</figcaption>
        </figure>
      </section>
      <div class="wrap">
        <section class="fn-materials" id="fnMaterials" aria-labelledby="fnMaterialsTitle">
          <div class="fn-materials__intro">
            <h2 class="heading" id="fnMaterialsTitle">What we use</h2>
            <p>We show you samples and confirm availability before you decide.</p>
          </div>
          <dl class="mg-list">
            ${item.materials.map(([name, detail]) => `<div><dt>${name}</dt><dd>${detail}</dd></div>`).join('')}
          </dl>
        </section>
        <section class="fn-others" aria-labelledby="fnOthersTitle">
          <h2 class="heading" id="fnOthersTitle">More custom furniture</h2>
          <div class="fn-cards">${cards(D.furniture.filter((f) => f !== item), 'lazy')}</div>
        </section>
      </div>`;
  } else {
    page.innerHTML = `
      <section class="wrap fn-hero fn-hero--list" aria-labelledby="fnTitle">
        <h1 class="heading fn-hero__title" id="fnTitle">Custom furniture</h1>
        <p class="section-lead">Made to your size and matched to your home. Choose an item to see the materials we use.</p>
      </section>
      <div class="wrap" style="padding-bottom:var(--band);">
        <div class="fn-cards">${cards(D.furniture, 'eager')}</div>
      </div>`;
  }

  /* ---- Contact form ---- */
  const form = byId('fnForm');
  const done = byId('fnDone');
  const err = byId('fnErr');
  const button = byId('fnSend');
  const choices = item ? item.types : D.furniture.map((f) => f.name);

  byId('fnContactTitle').textContent = item ? `Ask us about ${item.id === 'wallpaper' ? 'wallpaper' : `your ${item.name.toLowerCase()}`}` : 'Tell us what you need';
  byId('fnLegend').textContent = item ? item.typesTitle : 'What do you need?';
  byId('fnChoices').innerHTML = choices
    .map((c) => `<label class="fn-choice"><input type="radio" name="choice" value="${c}" /><span>${c}</span></label>`)
    .join('');
  byId('fnWa').href = `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(
    `Hello AAYREK Interiors, I would like to know more about ${item ? item.title.toLowerCase() : 'custom furniture'}.`
  )}`;

  /* The server assigns the sequential reference on first save; kept on retry */
  let quoteId = '';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (name) => form.elements[name].value.trim();
    const [name, phone, area, note, choice] = [val('name'), val('phone'), val('area'), val('note'), val('choice')];
    const digits = phone.replace(/\D/g, '');

    const fail = (message, field) => {
      err.textContent = message;
      if (field) form.elements[field].focus();
    };
    if (!item && !choice) return fail('Please choose what you need.');
    if (!name) return fail('Please enter your name.', 'name');
    if (digits.length < 10 || digits.length > 15) return fail('Please enter a valid phone number.', 'phone');

    err.textContent = '';
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const resp = await window.AAYREK_LEADS.send({
        quoteId,
        source: 'furniture',
        stage: 'FURNITURE',
        submitted: true,
        name,
        phone,
        city: area || 'Hyderabad',
        whatsappOptIn: false, // this form does not ask
        projectType: `Custom furniture: ${item ? item.name : choice}`,
        specs: item && choice ? [[item.typesTitle.replace(/\?$/, ''), choice]] : [],
        note,
      });
      if (resp && (resp.quoteId || resp.quote_id)) quoteId = resp.quoteId || resp.quote_id;
      byId('fnDoneText').textContent = `Thank you, ${name}. Our team will contact you on ${phone}.${quoteId ? ` Ref: ${quoteId}.` : ''}`;
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch {
      fail('Your details were not sent. Please try again, or message us on WhatsApp.');
    } finally {
      button.disabled = false;
      button.textContent = 'Send my details';
    }
  });

  /* The page is drawn by this script, so a link that ends in #contact needs a nudge */
  if (window.location.hash === '#contact') requestAnimationFrame(() => byId('contact').scrollIntoView());
})();
