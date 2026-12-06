import { TECH_UPGRADES } from './config.js';

/**
 * Updates the diegetic telemetry HUD, Earth Archive vs Live Present banner,
 * Truth Validation Log, Epoch Validation Modal, and Light-Cone Star Map panel.
 */
export class HudController {
  constructor() {
    this.el = {
      modeBadge: document.getElementById('mode-badge'),
      fuelVal: document.getElementById('fuel-val'),
      fuelBar: document.getElementById('fuel-bar'),
      hullVal: document.getElementById('hull-val'),
      hullBar: document.getElementById('hull-bar'),
      kardashevVal: document.getElementById('kardashev-val'),
      cyclesVal: document.getElementById('cycles-val'),
      validatedVal: document.getElementById('validated-val'),
      upgradesStrip: document.getElementById('upgrades-strip'),
      archiveReadout: document.getElementById('archive-readout'),
      truthReadout: document.getElementById('truth-readout'),
      systemCoords: document.getElementById('system-coords'),
      discoveryLog: document.getElementById('discovery-log'),
      targetHint: document.getElementById('target-hint'),
      modal: document.getElementById('validation-modal'),
      modalKicker: document.getElementById('modal-kicker'),
      modalTitle: document.getElementById('modal-title'),
      modalExpected: document.getElementById('modal-expected'),
      modalActual: document.getElementById('modal-actual'),
      modalStory: document.getElementById('modal-story'),
      modalRewards: document.getElementById('modal-rewards'),
      mapPanel: document.getElementById('map-panel'),
      mapList: document.getElementById('map-list'),
      titleOverlay: document.getElementById('title-overlay'),
      reticle: document.getElementById('reticle'),
      worldMarkers: document.getElementById('world-markers'),
      refitRow: document.getElementById('refit-row'),
      refitOptions: document.getElementById('refit-options'),
    };
  }

  renderWorldMarkers(markers) {
    if (!this.el.worldMarkers) return;
    this.el.worldMarkers.innerHTML = '';
    for (const m of markers) {
      if (!m.pos || m.pos.x < 40 || m.pos.x > window.innerWidth - 40 || m.pos.y < 60 || m.pos.y > window.innerHeight - 60) {
        continue;
      }
      const el = document.createElement('div');
      el.className = `w-marker ${m.tone || ''}`;
      el.style.left = `${Math.round(m.pos.x)}px`;
      el.style.top = `${Math.round(m.pos.y)}px`;
      el.innerHTML = `<div class="w-tag">${m.label}<span class="w-sub">${m.sub || ''}</span></div><div class="w-stem"></div><div class="w-dot"></div>`;
      this.el.worldMarkers.appendChild(el);
    }
  }

  hideTitle() {
    this.el.titleOverlay.classList.add('hidden');
  }

  renderState(state, catalog, hintText = '') {
    const modeNames = {
      space: 'ORBITAL FLIGHT',
      surface: `SURFACE ROVER · ${state.landedPlanet?.name || ''}`,
      map: 'LIGHT-CONE CHART',
    };
    this.el.modeBadge.textContent = modeNames[state.mode] || 'ORBITAL FLIGHT';

    const fuel = Math.round(state.fuel);
    const hull = Math.round(state.hull);
    this.el.fuelVal.textContent = `${fuel}%`;
    this.el.fuelBar.style.width = `${fuel}%`;
    this.el.hullVal.textContent = `${hull}%`;
    this.el.hullBar.style.width = `${hull}%`;

    this.el.kardashevVal.textContent = state.kardashev.toFixed(2);
    this.el.cyclesVal.textContent = String(state.cycles);
    this.el.validatedVal.textContent = `${state.validatedSystems.size}/${catalog.length}`;

    // Tech upgrades strip
    this.el.upgradesStrip.innerHTML = '';
    for (const id of state.upgrades) {
      const info = TECH_UPGRADES[id];
      if (!info) continue;
      const chip = document.createElement('span');
      chip.className = 'upgrade-chip';
      chip.textContent = info.label;
      this.el.upgradesStrip.appendChild(chip);
    }

    // Archive vs Live Truth banner
    const sys = state.currentSystem;
    this.el.archiveReadout.textContent = `${sys.name} · ${sys.earthArchive.label} (${sys.earthArchive.ageYears.toLocaleString()} yr lag)`;
    if (state.validatedSystems.has(sys.id)) {
      this.el.truthReadout.textContent = `${sys.truePresent.label} [VERIFIED]`;
    } else {
      this.el.truthReadout.textContent = 'UNVERIFIED — PULSE CHRONO-SCAN [SPACE]';
    }
    this.el.systemCoords.textContent = `${sys.distanceLy.toLocaleString()} LY · DRIFT ${sys.driftLevel}`;

    this.el.targetHint.textContent = hintText;
    this.el.reticle.classList.toggle('hidden', state.mode === 'map');
    this.el.mapPanel.classList.toggle('hidden', state.mode !== 'map');
  }

  renderLog(entries) {
    this.el.discoveryLog.innerHTML = '';
    for (const item of entries.slice(0, 3)) {
      const div = document.createElement('div');
      div.className = `log-item ${item.kind || ''}`;
      div.innerHTML = `
        <div class="log-item-head">
          <span>${item.title}</span>
          <span class="log-item-delta">${item.delta || ''}</span>
        </div>
        <div class="log-item-body">${item.detail}</div>
      `;
      this.el.discoveryLog.appendChild(div);
    }
  }

  showValidationModal({ kicker, title, expected, actual, story, rewards, refitChoices, onSelectRefit }) {
    this.el.modalKicker.textContent = kicker || 'EPOCH DISCREPANCY CONFIRMED';
    this.el.modalTitle.textContent = title;
    this.el.modalExpected.textContent = expected;
    this.el.modalActual.textContent = actual;
    this.el.modalStory.textContent = story;
    this.el.modalRewards.innerHTML = '';

    for (const r of rewards) {
      const span = document.createElement('span');
      span.className = `reward-pill ${r.tech ? 'tech' : ''}`;
      span.textContent = r.text;
      this.el.modalRewards.appendChild(span);
    }

    if (Array.isArray(refitChoices) && refitChoices.length > 0 && this.el.refitRow) {
      this.el.refitRow.classList.remove('hidden');
      this.el.refitOptions.innerHTML = '';
      refitChoices.forEach((choice, idx) => {
        const btn = document.createElement('button');
        btn.className = `refit-btn ${idx === 0 ? 'selected' : ''}`;
        btn.innerHTML = `<strong>${choice.label}</strong>${choice.effect}`;
        btn.addEventListener('click', () => {
          this.el.refitOptions.querySelectorAll('.refit-btn').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          if (onSelectRefit) onSelectRefit(choice.id);
        });
        this.el.refitOptions.appendChild(btn);
      });
    } else if (this.el.refitRow) {
      this.el.refitRow.classList.add('hidden');
    }

    this.el.modal.classList.remove('hidden');
  }

  hideValidationModal() {
    this.el.modal.classList.add('hidden');
  }

  renderStarMapList(catalog, state, onSelectSystem) {
    this.el.mapList.innerHTML = '';
    for (const sys of catalog) {
      const btn = document.createElement('button');
      const isCurrent = sys.id === state.currentSystem.id;
      const isValidated = state.validatedSystems.has(sys.id);
      const locked = sys.distanceLy > 1500 && !state.upgrades.has('warp_coils') && !isCurrent;

      btn.className = `map-star-btn ${isCurrent ? 'current' : ''} ${isValidated ? 'validated' : ''}`;
      btn.innerHTML = `
        <div class="map-star-top">
          <span>${sys.name} ${isValidated ? '✓' : ''}</span>
          <span style="color:${locked ? '#ff5c72' : '#f6b94c'}">${isCurrent ? 'HERE' : locked ? 'NEED MK.II' : `-${sys.fuelCost} FUEL`}</span>
        </div>
        <div class="map-star-sub">
          Archive: ${sys.earthArchive.label} (${sys.earthArchive.ageYears.toLocaleString()} yr lag) · Drift ${sys.driftLevel}
        </div>
      `;
      btn.disabled = isCurrent || locked || state.fuel < sys.fuelCost;
      btn.addEventListener('click', () => onSelectSystem(sys));
      this.el.mapList.appendChild(btn);
    }
  }
}
