/**
 * The slider panel for tuning the game while it runs.
 *
 * It builds one slider per entry in TUNING_GROUPS (config/Balance.js) and
 * writes straight into the shared `tuning` object, which gameplay reads every
 * frame. Values are saved to localStorage so they survive a reload.
 */
import { game, isTestMode } from '../core/GameState.js';
import { input } from '../core/Input.js';
import { TUNING_GROUPS, DEFAULT_SLIDER_STEP, tuning, saveTuning } from '../config/Balance.js';

/** Which `data-area` value each panel kind uses; the CSS and `refreshTuningPanel` match on it. */
const PANEL_AREA = { all: 'all', street: '0', garden: '1', hazards: 'haz' };

let panel = null;

/** Build the panel's sliders and buttons. Call once at startup. */
export function initTuningPanel() {
  panel = document.getElementById('panel');
  for (const group of TUNING_GROUPS) {
    const box = document.createElement('div');
    box.innerHTML = '<b>' + group.title + '</b>';
    box.dataset.area = PANEL_AREA[group.panel];
    for (const slider of group.sliders) {
      box.append(createSlider(slider));
    }
    panel.append(box);
  }

  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML =
    '<button class="ui" id="defBtn">Default sliders</button>' +
    '<button class="ui" id="copyBtn">Copy settings</button>' +
    '<button class="ui" id="statBtn">Copy stats</button>' +
    '<input id="out" readonly>';
  panel.append(row);

  document.getElementById('defBtn').addEventListener('click', (event) => {
    for (const group of TUNING_GROUPS) {
      for (const slider of group.sliders) {
        const input = panel.querySelector(`[data-k="${slider.key}"]`);
        input.value = slider.default;
        input.dispatchEvent(new Event('input'));
      }
    }
    event.target.blur();
  });
  document.getElementById('copyBtn').addEventListener('click', () => {
    showAndCopy(JSON.stringify(tuning));
  });
  document.getElementById('statBtn').addEventListener('click', (event) => {
    event.target.blur();
    const stats = game.stats;
    showAndCopy(
      JSON.stringify({
        test: game.mode,
        cleared: game.done,
        ...stats,
        time: +stats.time.toFixed(1),
        air: +stats.air.toFixed(1),
      })
    );
  });
  document.getElementById('hideBtn').addEventListener('click', (event) => {
    event.target.blur();
    document.body.classList.toggle('closed');
  });
}

/** One labelled range input bound to `tuning[slider.key]`. */
function createSlider(slider) {
  const label = document.createElement('label');
  const valueText = document.createElement('span');
  const range = document.createElement('input');
  range.type = 'range';
  range.min = slider.min;
  range.max = slider.max;
  range.step = slider.step || DEFAULT_SLIDER_STEP;
  range.value = tuning[slider.key];
  range.dataset.k = slider.key;
  valueText.textContent = ' ' + tuning[slider.key].toFixed(1);
  range.addEventListener('input', () => {
    tuning[slider.key] = +range.value;
    valueText.textContent = ' ' + tuning[slider.key].toFixed(1);
    saveTuning();
  });
  range.addEventListener('change', () => range.blur());
  label.append(slider.label, valueText, range);
  return label;
}

/** Show the read-only text box with `value` selected and copy it to the clipboard. */
function showAndCopy(value) {
  const output = document.getElementById('out');
  output.value = value;
  output.style.display = 'inline-block';
  output.select();
  try {
    navigator.clipboard.writeText(value).catch(() => {});
  } catch (error) {
    // Clipboard access can be blocked; the selected text can still be copied by hand.
  }
}

/**
 * Show only the slider groups that apply to the current mode and area, and
 * lay them out in the right number of columns.
 */
export function refreshTuningPanel() {
  if (!panel) return;
  for (const box of panel.querySelectorAll('[data-area]')) {
    const area = box.dataset.area;
    let visible;
    if (area === 'all') visible = true;
    else if (isTestMode()) visible = area === 'haz';
    else visible = area !== 'haz' && +area === game.area;
    box.style.display = visible ? '' : 'none';
  }
  if (input.touchMode) {
    panel.style.gridTemplateColumns = '';
  } else {
    let columns = 3;
    if (isTestMode()) columns = 6;
    else if (game.area) columns = 4;
    panel.style.gridTemplateColumns = `repeat(${columns},minmax(0,1fr))`;
  }
}
