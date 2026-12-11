(() => {
  const ATTRIBUTES = [
    { id: 'Anima', color: '#73b790' },
    { id: 'Chaos', color: '#ec786d' },
    { id: 'Cosmos', color: '#66b3d0' },
    { id: 'Incantation', color: '#c8a6e9' },
    { id: 'Lakshana', color: '#e5b96f' },
    { id: 'Psyche', color: '#e38cbd' },
  ].map(a => ({ ...a, icon: `https://www.kaiden.gg/img/nte/elements/${a.id}.webp` }));
  const STORE_KEY = 'favorite-nte-v1';
  const selected = Object.fromEntries(ATTRIBUTES.map(a => [a.id, null]));
  const params = new URLSearchParams(location.hash.slice(1));
  for (const a of ATTRIBUTES) {
    const name = params.get(a.id) || readSaved()[a.id];
    const c = CHARACTERS.find(item => item.name === name && item.element === a.id);
    if (c) selected[a.id] = c.name;
  }
  let activeAttribute = null;
  let toastTimer;
  const slots = document.querySelector('#selectedSlots');
  const grid = document.querySelector('#catalogGrid');
  const filters = document.querySelector('#filters');
  const search = document.querySelector('#searchInput');
  const count = document.querySelector('#selectionCount');
  const empty = document.querySelector('#emptyState');
  const toastEl = document.querySelector('#toast');
  const downloadButton = document.querySelector('#downloadButton');
  const attrInfo = id => ATTRIBUTES.find(a => a.id === id);
  const getChar = name => CHARACTERS.find(c => c.name === name);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; }
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(selected)); } catch {}
    const p = new URLSearchParams();
    for (const a of ATTRIBUTES) if (selected[a.id]) p.set(a.id, selected[a.id]);
    history.replaceState(null, '', p.size ? `${location.pathname}${location.search}#${p}` : `${location.pathname}${location.search}`);
  }
  function update() { renderSlots(); renderGrid(); persist(); }
  function renderSlots() {
    slots.innerHTML = ATTRIBUTES.map((a, i) => {
      const c = getChar(selected[a.id]);
      return `<article class="selected-slot ${c ? 'has-character' : ''}" style="--attr-color:${a.color}">
        <button type="button" class="slot-pick" data-slot="${a.id}" aria-label="Choose ${a.id} character">
          ${c ? `<span class="slot-art"><img src="${esc(c.artwork)}" alt="" loading="lazy"></span><span class="slot-shade"></span><span class="slot-number">0${i + 1}</span><span class="attribute-badge"><img src="${a.icon}" alt=""><span>${a.id}</span></span><span class="slot-name">${esc(c.name)}</span>` : `<span class="slot-empty-art"></span><span class="slot-number">0${i + 1}</span><span class="attribute-badge"><img src="${a.icon}" alt=""><span>${a.id}</span></span><span class="slot-name">EMPTY</span>`}
        </button>
      </article>`;
    }).join('');
    count.textContent = `${ATTRIBUTES.filter(a => selected[a.id]).length} / 6 selected`;
  }
  function renderFilters() {
    filters.innerHTML = ATTRIBUTES.map(a => `<button type="button" class="filter-chip ${activeAttribute === a.id ? 'active' : ''}" data-filter="${a.id}" style="--attr-color:${a.color}" aria-pressed="${activeAttribute === a.id}"><img src="${a.icon}" alt=""><span>${a.id}</span></button>`).join('') + `<button type="button" class="filter-chip all-chip ${activeAttribute === null ? 'active' : ''}" data-filter="all" aria-pressed="${activeAttribute === null}">All</button>`;
  }
  function renderGrid() {
    const q = search.value.trim().toLocaleLowerCase();
    const shown = CHARACTERS.filter(c => (!activeAttribute || c.element === activeAttribute) && (!q || c.name.toLocaleLowerCase().includes(q)));
    grid.innerHTML = shown.map(c => {
      const a = attrInfo(c.element), chosen = selected[c.element] === c.name;
      return `<button type="button" class="character-card ${chosen ? 'selected' : ''}" data-character="${esc(c.name)}" style="--attr-color:${a.color}" aria-pressed="${chosen}" title="${esc(c.name)} · ${c.element}"><span class="check">✓</span><img src="${esc(c.portrait)}" alt="" loading="lazy"><span class="char-name">${esc(c.name)}</span><span class="char-element"><img src="${a.icon}" alt="">${c.element}</span></button>`;
    }).join('');
    empty.hidden = shown.length > 0;
  }
  function toast(message) {
    toastEl.textContent = message; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img); img.onerror = () => reject(new Error(`Image unavailable: ${src}`)); img.src = src;
    });
  }
  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  }
  function drawCover(ctx, img, x, y, w, h) {
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale, sh = h / scale;
    const sx = (img.width - sw) / 2, sy = (img.height - sh) * .36;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  async function downloadPng() {
    downloadButton.disabled = true; downloadButton.classList.add('busy');
    const label = downloadButton.innerHTML; downloadButton.textContent = 'Preparing…';
    try {
      await Promise.all(document.fonts ? [document.fonts.ready] : []);
      const loaded = await Promise.all(ATTRIBUTES.map(async a => {
        const c = getChar(selected[a.id]);
        const [icon, art] = await Promise.all([loadImage(a.icon), c ? loadImage(c.artwork).catch(() => loadImage(c.portrait)) : Promise.resolve(null)]);
        return { a, c, icon, art };
      }));
      const canvas = document.createElement('canvas'); canvas.width = 1920; canvas.height = 1080;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#121317'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const margin = 20, gap = 12, y = 20, h = 1040, w = (canvas.width - margin * 2 - gap * 5) / 6;
      for (let i = 0; i < loaded.length; i++) {
        const { a, c, icon, art } = loaded[i], x = margin + i * (w + gap);
        ctx.save(); roundedRect(ctx, x, y, w, h, 29); ctx.clip();
        ctx.fillStyle = '#20212a'; ctx.fillRect(x, y, w, h);
        if (art) drawCover(ctx, art, x, y, w, h);
        else {
          const bg = ctx.createLinearGradient(x, y, x + w, y + h); bg.addColorStop(0, `${a.color}66`); bg.addColorStop(.52, '#36303e'); bg.addColorStop(1, '#18191f');
          ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
          ctx.save(); ctx.strokeStyle = '#ffffff16'; ctx.lineWidth = 1;
          for (let k = -h; k < w + h; k += 30) { ctx.beginPath(); ctx.moveTo(x + k, y); ctx.lineTo(x + k + h, y + h); ctx.stroke(); }
          ctx.restore();
        }
        const overlay = ctx.createLinearGradient(0, y + 155, 0, y + h);
        overlay.addColorStop(0, '#11131c1a'); overlay.addColorStop(.58, '#10111708'); overlay.addColorStop(1, '#111217ed');
        ctx.fillStyle = overlay; ctx.fillRect(x, y, w, h);
        const cx = x + w / 2, iconY = y + 146, radius = 58;
        ctx.beginPath(); ctx.arc(cx, iconY, radius + 3, 0, Math.PI * 2); ctx.fillStyle = a.color; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, iconY, radius, 0, Math.PI * 2); ctx.fillStyle = '#12131b'; ctx.fill();
        ctx.drawImage(icon, cx - 43, iconY - 43, 86, 86);
        ctx.font = '600 25px Manrope, Arial, sans-serif'; const attrW = ctx.measureText(a.id).width + 28;
        roundedRect(ctx, cx - attrW / 2, iconY + 76, attrW, 39, 8); ctx.fillStyle = '#171821c9'; ctx.fill();
        ctx.fillStyle = '#f5f4f6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(a.id, cx, iconY + 96);
        ctx.font = '700 28px Manrope, Arial, sans-serif'; ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = '#000'; ctx.shadowBlur = 12; ctx.fillText(c ? c.name : 'EMPTY', cx, y + h - 28); ctx.shadowBlur = 0;
        ctx.restore();
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG could not be created');
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'favorite-nte-1920x1080.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('PNG downloaded');
    } catch (err) {
      console.error(err); toast('Could not create PNG. Please try again.');
    } finally {
      downloadButton.disabled = false; downloadButton.classList.remove('busy'); downloadButton.innerHTML = label;
    }
  }
  filters.addEventListener('click', e => {
    const button = e.target.closest('[data-filter]'); if (!button) return;
    activeAttribute = button.dataset.filter === 'all' ? null : button.dataset.filter;
    renderFilters(); renderGrid();
  });
  grid.addEventListener('click', e => {
    const button = e.target.closest('[data-character]'); if (!button) return;
    const c = getChar(button.dataset.character);
    selected[c.element] = selected[c.element] === c.name ? null : c.name;
    update();
  });
  slots.addEventListener('click', e => {
    const button = e.target.closest('[data-slot]'); if (!button) return;
    activeAttribute = button.dataset.slot; search.value = ''; renderFilters(); renderGrid();
    document.querySelector('.catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  search.addEventListener('input', renderGrid);
  downloadButton.addEventListener('click', downloadPng);
  renderSlots(); renderFilters(); renderGrid();
})();
