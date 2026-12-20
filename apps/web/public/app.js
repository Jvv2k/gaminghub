const API_BASE = 'https://gaminghub-api.gaminghub-api.workers.dev';

const state = {
  activeTab: 'matches',
  liveMatches: [
    {
      league: 'VCT Americas · Bo3',
      left: 'Sentinels',
      right: 'G2 Esports',
      score: '2 – 1',
      live: true,
    },
    {
      league: 'BLAST Premier · CS2',
      left: 'NAVI',
      right: 'Vitality',
      score: '13 – 10',
      live: true,
    },
    {
      league: 'Six Invitational · R6',
      left: 'FaZe Clan',
      right: 'w7m',
      score: '19:00',
      live: false,
    },
    {
      league: 'LCK Split · LoL',
      left: 'T1',
      right: 'Gen.G',
      score: '21:30',
      live: false,
    },
  ],
};

function renderPhoneTab(tab) {
  const container = document.getElementById('phone-body');
  if (!container) return;

  if (tab === 'matches') {
    container.innerHTML = state.liveMatches
      .slice(0, 4)
      .map(
        (m) => `
        <div class="p-row">
          <div>
            <div class="p-meta">${m.league}</div>
            <div class="p-title">${m.left} vs ${m.right}</div>
          </div>
          <div class="p-score tabular ${m.live ? 'p-score-live' : ''}">${m.score}</div>
        </div>
      `,
      )
      .join('');
    return;
  }

  if (tab === 'br') {
    container.innerHTML = `
      <div class="p-row">
        <div>
          <div class="p-meta">FNCS Major · 50 Dúos</div>
          <div class="p-title">Partida 5 de 6 en vivo</div>
        </div>
        <div class="p-score p-score-live tabular">TOP 4</div>
      </div>
      <div class="p-row">
        <div>
          <div class="p-meta">#1 · 2 VR · 31 Elims</div>
          <div class="p-title">Peterbot &amp; Pollo</div>
        </div>
        <div class="p-score tabular">248</div>
      </div>
      <div class="p-row">
        <div>
          <div class="p-meta">#2 · 1 VR · 24 Elims</div>
          <div class="p-title">Acorn &amp; Cold</div>
        </div>
        <div class="p-score tabular">219</div>
      </div>
      <div class="p-row">
        <div>
          <div class="p-meta">#3 · 1 VR · 22 Elims</div>
          <div class="p-title">K1nG &amp; Fazer</div>
        </div>
        <div class="p-score tabular">204</div>
      </div>
    `;
    return;
  }

  if (tab === 'setups') {
    container.innerHTML = `
      <div class="p-row">
        <div>
          <div class="p-meta">Valorant · Duelista · SEN</div>
          <div class="p-title">TenZ · 1600 DPI · 0.20</div>
        </div>
        <div class="p-score tabular">320 eDPI</div>
      </div>
      <div class="p-row">
        <div>
          <div class="p-meta">Fortnite · FNCS · NA</div>
          <div class="p-title">Peterbot · 800 DPI · 6.4%</div>
        </div>
        <div class="p-score tabular">51 eDPI</div>
      </div>
      <div class="p-row">
        <div>
          <div class="p-meta">CS2 · AWPer · Vitality</div>
          <div class="p-title">ZywOo · 400 DPI · 2.00</div>
        </div>
        <div class="p-score tabular">800 eDPI</div>
      </div>
      <div class="p-row">
        <div>
          <div class="p-meta">Rainbow Six · Entry · BDS</div>
          <div class="p-title">Shaiiko · 400 DPI · 12-12</div>
        </div>
        <div class="p-score tabular">4:3</div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="p-coach-box">
      <div class="p-meta">Consulta real · Valorant · Platino → Ascendente</div>
      <div class="p-title">“¿Cómo dejo de morir primero en mid de Ascent?”</div>
      <p>
        Pide humo en Catwalk antes de abrir Tiles, juega con un compañero en rango de trade
        y cambia de ángulo justo después de tu primera eliminación.
      </p>
      <div class="p-meta">Drill: PREMS Method · 2x Sheriff + 2x Vandal</div>
    </div>
    <div class="p-row">
      <div>
        <div class="p-meta">Motor activo en Cloudflare Edge</div>
        <div class="p-title">Llama 3.3 70B · 5 gratis / día</div>
      </div>
      <div class="p-score p-score-live tabular">LIVE</div>
    </div>
  `;
}

function updateBetaCounters(total, cap) {
  const safeTotal = Number.isFinite(total) ? total : 0;
  const safeCap = Number.isFinite(cap) && cap > 0 ? cap : 14;
  const remaining = Math.max(0, safeCap - safeTotal);

  const heroSpots = document.getElementById('hero-spots-text');
  if (heroSpots) {
    heroSpots.textContent =
      remaining > 0
        ? `Beta Fundadora abierta — quedan ${remaining} de ${safeCap} lugares`
        : `Beta Fundadora llena (${safeTotal} registros) — lista de espera activa`;
  }

  const meterCount = document.getElementById('meter-count');
  if (meterCount) {
    meterCount.textContent = `${safeTotal} / ${safeCap} ocupados`;
  }

  const meterFill = document.getElementById('meter-fill');
  if (meterFill) {
    const pct = Math.min(100, Math.max(8, Math.round((safeTotal / safeCap) * 100)));
    meterFill.style.width = `${pct}%`;
  }

  const meterBarWrap = document.getElementById('meter-bar-wrap');
  if (meterBarWrap) {
    meterBarWrap.setAttribute('aria-valuenow', String(Math.min(safeCap, safeTotal)));
  }
}

async function hydrateLiveApiData() {
  try {
    const [betaRes, gamesRes, matchesRes] = await Promise.all([
      fetch(`${API_BASE}/api/v1/beta/status`),
      fetch(`${API_BASE}/api/v1/games`),
      fetch(`${API_BASE}/api/v1/esports/matches`),
    ]);

    if (betaRes.ok) {
      const beta = await betaRes.json();
      updateBetaCounters(beta.total_registered, beta.founder_cap);
    }

    if (gamesRes.ok) {
      const gamesData = await gamesRes.json();
      const count = Array.isArray(gamesData.games) ? gamesData.games.length : 34;
      const factGames = document.getElementById('fact-games');
      if (factGames && count > 0) {
        factGames.textContent = `${count} juegos competitivos`;
      }
    }

    if (matchesRes.ok) {
      const matchData = await matchesRes.json();
      const rawMatches = Array.isArray(matchData.matches) ? matchData.matches : [];
      const h2h = rawMatches
        .filter((m) => m.home_roster && m.away_roster)
        .slice(0, 4)
        .map((m) => ({
          league: `${m.tournament?.name || m.game?.full_name || 'Esports'} · Bo${m.best_of_games || 3}`,
          left: m.home_roster.team_name || m.home_roster.display_name || 'Equipo A',
          right: m.away_roster.team_name || m.away_roster.display_name || 'Equipo B',
          score:
            m.status === 'live' || m.status === 'completed'
              ? `${m.home_score ?? 0} – ${m.away_score ?? 0}`
              : 'Hoy',
          live: m.status === 'live',
        }));

      if (h2h.length >= 2) {
        state.liveMatches = h2h;
        if (state.activeTab === 'matches') {
          renderPhoneTab('matches');
        }
      }
    }
  } catch {
    // Graceful static fallback already rendered
  }
}

function getSourceChannel() {
  const params = new URLSearchParams(window.location.search);
  return params.get('ref') || params.get('utm_source') || 'landing';
}

function initTabs() {
  const buttons = document.querySelectorAll('.phone-tab');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab');
      if (!tab) return;
      state.activeTab = tab;
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderPhoneTab(tab);
    });
  });
  renderPhoneTab(state.activeTab);
}

function initBetaForm() {
  const form = document.getElementById('beta-form');
  const submitBtn = document.getElementById('beta-submit');
  const feedback = document.getElementById('form-feedback');
  if (!form || !submitBtn || !feedback) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    feedback.className = 'form-feedback';
    feedback.textContent = '';

    const data = new FormData(form);
    const payload = {
      email: String(data.get('email') || '').trim(),
      gamertag: String(data.get('gamertag') || '').trim(),
      discord_handle: String(data.get('discord_handle') || '').trim(),
      platform: String(data.get('platform') || 'android'),
      primary_game: String(data.get('primary_game') || 'Valorant'),
      rank_or_team: String(data.get('rank_or_team') || '').trim(),
      source_channel: getSourceChannel(),
    };

    if (!payload.email.includes('@') || payload.gamertag.length < 2) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Ingresa un correo válido y tu nickname de al menos 2 caracteres.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Reservando lugar...';

    try {
      const res = await fetch(`${API_BASE}/api/v1/beta/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await res.json();

      if (!res.ok) {
        feedback.classList.add('is-error');
        feedback.textContent = result.error || 'No se pudo completar el registro. Intenta de nuevo.';
        return;
      }

      feedback.classList.add('is-ok');
      feedback.textContent = result.message || '¡Registro recibido! Revisa tu correo pronto.';
      updateBetaCounters(result.total_registered, result.founder_cap);
      if (!result.already_registered) {
        form.reset();
      }
    } catch {
      feedback.classList.add('is-error');
      feedback.textContent = 'Error de conexión con el servidor. Intenta de nuevo en unos segundos.';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Solicitar mi lugar en la Beta';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initBetaForm();
  hydrateLiveApiData();
});
