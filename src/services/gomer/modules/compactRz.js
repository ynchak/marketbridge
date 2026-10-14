/**
 * Компактний перегляд товару.
 *
 * Перенесено з Tampermonkey-скрипта: GM_* замінено на localStorage,
 * а одноразова IIFE — на життєвий цикл модуля (init/cleanup).
 *
 * Модуль нічого не робить під час імпорту — уся робота починається в init(),
 * бо popup імпортує модулі лише заради meta.
 */

import * as Log from "@utils/log.js";
import { observeMutations } from "@utils/observer.js";
// Стилі винесені в окремий файл і інлайняться рядком (?raw).
import css from "./compactRz.css?raw";

export const meta = {
  title: "Компактний перегляд товару",
  description:
    "Компактні характеристики, описи, кольори та приховування порожніх полів",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Gomer/compactRz";
const TOOLBAR_ID = "prh-toolbar";
const STYLE_ID = "prh-style";

/**
 * Читає JSON із localStorage (аналог GM_getValue).
 * @param {string} key
 * @param {*} fallback
 */
function readValue(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * Записує JSON у localStorage (аналог GM_setValue).
 * @param {string} key
 * @param {*} value
 */
function saveValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Поточна сесія все одно працює. */
  }
}

let helper = null;

export function init() {
  if (helper) return;
  if (document.getElementById(TOOLBAR_ID)) return;
  helper = createHelper();
}

export function cleanup() {
  helper?.destroy();
  helper = null;
}

function createHelper() {
  const KEY = 'product-review-helper-v1';
  const DEFAULTS = {
    hideEmpty: true,
    compact: false,
    compactAttributes: false,
    compactAttributeSize: 14,
    nameSize: 14,
    descriptionSize: 14,
    center: false,
    hideVarParams: false,
    sideBySideDesc: true,
    separateUnlinked: true,
    manufacturerAbovePhotos: false,
    compactDescriptions: true,
    hiddenLabels: []
  };
  const COLOR_DEFAULTS = {
    shop: '#e1f3fe',
    rz: '#edf3ec',
    valuesNotLinked: '#fbf3db',
    missing: '#fbf3db',
    notLinked: '#fdebec'
  };

  // Захист від подвійного запуску (напр. якщо init викликано двічі).
  if (document.getElementById(TOOLBAR_ID)) return null;

  function readSettings() {
    let stored = readValue(KEY, null);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) stored = {};
    const result = { ...DEFAULTS };
    for (const name of Object.keys(DEFAULTS)) {
      if (name === 'hiddenLabels') continue;
      if (typeof DEFAULTS[name] === 'boolean' && typeof stored[name] === 'boolean') result[name] = stored[name];
      if (typeof DEFAULTS[name] === 'number' && Number.isFinite(stored[name])) result[name] = stored[name];
    }
    if (Array.isArray(stored.hiddenLabels)) {
      result.hiddenLabels = stored.hiddenLabels.filter(x => typeof x === 'string');
    }
    return result;
  }

  function readColors() {
    const stored = readValue(`${KEY}-colors`, {}) || {};
    const result = { ...COLOR_DEFAULTS };
    for (const name of Object.keys(COLOR_DEFAULTS)) {
      if (typeof stored[name] === 'string' && /^#[0-9a-f]{6}$/iu.test(stored[name])) result[name] = stored[name];
    }
    return result;
  }

  const settings = readSettings();
  const colors = readColors();
  const originalCellColors = new WeakMap();
  const contrastColor = hex => {
    const value = Number.parseInt(hex.slice(1), 16);
    const red = (value >> 16) & 255;
    const green = (value >> 8) & 255;
    const blue = value & 255;
    return (red * 299 + green * 587 + blue * 114) / 1000 >= 150 ? '#17303d' : '#ffffff';
  };
  function applyColors() {
    const root = document.documentElement.style;
    for (const [name, value] of Object.entries(colors)) {
      root.setProperty(`--prh-${name}-bg`, value);
      root.setProperty(`--prh-${name}-fg`, contrastColor(value));
    }
    for (const table of document.querySelectorAll('.prh-attr-table')) paintHighlightedCells(table);
  }
  function paintHighlightedCells(table) {
    const colorByClass = [
      ['prh-value-values-not-linked', 'valuesNotLinked'],
      ['prh-value-not-linked', 'notLinked'],
      ['prh-value-unlinked', 'missing'],
      ['prh-value-shop', 'shop'],
      ['prh-value-rz', 'rz']
    ];
    for (const cell of table.querySelectorAll('td, th')) {
      const match = colorByClass.find(([className]) => cell.classList.contains(className));
      if (!match) continue;
      if (!originalCellColors.has(cell)) {
        originalCellColors.set(cell, {
          background: cell.style.getPropertyValue('background-color'),
          backgroundPriority: cell.style.getPropertyPriority('background-color'),
          color: cell.style.getPropertyValue('color'),
          colorPriority: cell.style.getPropertyPriority('color')
        });
      }
      const color = colors[match[1]];
      cell.style.setProperty('background-color', color, 'important');
      cell.style.setProperty('color', contrastColor(color), 'important');
    }
  }
  function restoreCellColor(cell) {
    const original = originalCellColors.get(cell);
    if (!original) return;
    for (const [property, value, priority] of [
      ['background-color', original.background, original.backgroundPriority],
      ['color', original.color, original.colorPriority]
    ]) {
      if (value) cell.style.setProperty(property, value, priority);
      else cell.style.removeProperty(property);
    }
    originalCellColors.delete(cell);
  }
  function saveColors() {
    saveValue(`${KEY}-colors`, colors);
  }
  applyColors();
  const normalize = value => String(value || '').replace(/\s+/g, ' ').replace(/[:：]+$/, '').trim().toLocaleLowerCase();
  const searchableText = value => {
    if (!value || typeof value === 'string') return String(value || '');
    const parts = [value.textContent || ''];
    if (value.getAttribute) {
      for (const name of ['title', 'aria-label', 'data-original-title', 'data-content']) {
        const attribute = value.getAttribute(name);
        if (attribute) parts.push(attribute);
      }
    }
    if (value.querySelectorAll) {
      for (const element of value.querySelectorAll('[title], [aria-label], [data-original-title], [data-content]')) {
        for (const name of ['title', 'aria-label', 'data-original-title', 'data-content']) {
          const attribute = element.getAttribute(name);
          if (attribute) parts.push(attribute);
        }
      }
    }
    return parts.join(' ');
  };
  const unlinkedKind = value => {
    const visible = normalize(typeof value === 'string' ? value : value?.textContent);
    const text = normalize(searchableText(value));
    const parameterNotLinked = /параметр\s+не\s+(?:привязан|прив['’]?язаний)/u;
    const parameterMissing = /(?:отсутствует\s+параметр(?:\s+для\s+привязки)?|відсутн(?:ій|я)\s+параметр(?:\s+для\s+прив['’]?язки)?)/u;
    // A tooltip may mention a value even when the visible row says the parameter is not linked.
    if (parameterNotLinked.test(visible)) return 'not-linked';
    if (parameterMissing.test(visible)) return 'missing';
    const mentionsValue = /значени|значенн/u.test(text);
    const negativeLink = /не\s+(?:привязан|прив['’]?язан|связан|пов['’]?язан|сопоставлен|зіставлен)/u.test(text);
    if ((negativeLink && (mentionsValue || !/параметр/u.test(text))) || /непривязанн(?:ое|ые)\s+значени/u.test(text)) return 'values-not-linked';
    if (parameterNotLinked.test(text)) return 'not-linked';
    if (parameterMissing.test(text)) return 'missing';
    return null;
  };
  const labelOf = row => normalize(row?.cells?.[0]?.textContent);
  const rowsOf = table => Array.from(table.rows);
  const findRow = (table, pattern) => rowsOf(table).find(row => pattern.test(labelOf(row)) && row.cells.length === 2);
  const descriptionLayouts = new Map();
  const descriptionPreviews = new Map();
  const unlinkedLayouts = new Map();
  const manufacturerLayouts = new Map();

  const styleElement = document.createElement('style');
  styleElement.id = STYLE_ID;
  styleElement.textContent = css;
  (document.head || document.documentElement).appendChild(styleElement);

  const toolbar = document.createElement('div');
  toolbar.id = 'prh-toolbar';
  toolbar.setAttribute('aria-label', 'Налаштування перегляду товарів');
  toolbar.innerHTML = `
    <details>
      <summary>
        <span class="prh-toolbar-title">Перевірка товару <span class="prh-count"></span></span>
        <span class="prh-collapse-hint"><span class="prh-collapse-text"></span><span class="prh-chevron"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></span></span>
      </summary>
      <div class="prh-section-heading">Вигляд</div>
      <div class="prh-controls">
        <label><input type="checkbox" data-option="hideEmpty"> Сховати порожні</label>
        <label><input type="checkbox" data-option="compact"> Компактно</label>
        <label title="Увімкніть, якщо потрібно окремо стиснути таблицю «Характеристики»"><input type="checkbox" data-option="compactAttributes"> Стиснути характеристики</label>
        <label><input type="checkbox" data-option="center"> По центру</label>
        <label><input type="checkbox" data-option="hideVarParams"> Без вар. параметрів</label>
        <label><input type="checkbox" data-option="sideBySideDesc"> Описи поруч</label>
        <label><input type="checkbox" data-option="compactDescriptions"> Без пустих рядків в описі</label>
        <label><input type="checkbox" data-option="separateUnlinked"> Неприв’язані вниз</label>
        <label title="Показує копію рядка «Производитель / Производитель RZ» перед фотографіями; оригінал залишається на місці"><input type="checkbox" data-option="manufacturerAbovePhotos"> Виробник над фото</label>
      </div>
      <div class="prh-actions">
        <button type="button" data-action="sizes" aria-expanded="false" aria-controls="prh-size-panel"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M2.5 5.5h7"/><circle cx="12.4" cy="5.5" r="1.6"/><path d="M13.5 10.5h-7"/><circle cx="3.6" cy="10.5" r="1.6"/></svg>Розміри</button>
        <button type="button" data-action="palette" aria-expanded="false" aria-controls="prh-color-panel"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.4c2.2 2.6 3.5 4.5 3.5 6.2a3.5 3.5 0 1 1-7 0c0-1.7 1.3-3.6 3.5-6.2z"/></svg>Кольори</button>
        <button type="button" data-action="labels">Поля…</button>
        <button type="button" data-action="reset">Скинути вигляд</button>
      </div>
      <div class="prh-settings-panel prh-size-panel" id="prh-size-panel" hidden>
        <div class="prh-panel-title">Розміри тексту</div>
        <label class="prh-size-control" title="Розмір назв товару">Назва <input type="range" data-setting="nameSize" min="11" max="20" step="1"><output></output></label>
        <label class="prh-size-control" title="Розмір тексту характеристик; стискання рядків вмикається окремим чекбоксом">Характеристики <input type="range" data-setting="compactAttributeSize" min="11" max="20" step="1"><output></output></label>
        <label class="prh-size-control" title="Розмір тексту описів товару">Опис <input type="range" data-setting="descriptionSize" min="11" max="24" step="1"><output></output></label>
      </div>
      <div class="prh-settings-panel prh-palette" id="prh-color-panel" hidden>
        <div class="prh-panel-title">Кольори полів</div>
        <label class="prh-color-item">Значення магазину <input type="color" data-color="shop"></label>
        <label class="prh-color-item">Значення Rozetka <input type="color" data-color="rz"></label>
        <label class="prh-color-item" title="Колір рядків із написом «Значения не привязаны»">Значення не прив’язані <span class="prh-color-count" data-count-for="valuesNotLinked"></span><input type="color" data-color="valuesNotLinked"></label>
        <label class="prh-color-item" title="Колір рядків із написом «Отсутствует параметр для привязки»">Параметр відсутній <span class="prh-color-count" data-count-for="missing"></span><input type="color" data-color="missing"></label>
        <label class="prh-color-item" title="Колір рядків із написом «Параметр не привязан»">Параметр не прив’язаний <span class="prh-color-count" data-count-for="notLinked"></span><input type="color" data-color="notLinked"></label>
        <button type="button" class="prh-reset-colors" data-action="reset-colors">Стандартні кольори</button>
      </div>
    </details>
  `;
  document.body.appendChild(toolbar);

  const details = toolbar.querySelector('details');
  details.open = readValue(`${KEY}-toolbar-open`, true) !== false;
  details.addEventListener('toggle', () => {
    saveValue(`${KEY}-toolbar-open`, details.open);
  });

  const optionNames = Object.keys(DEFAULTS).filter(name => typeof DEFAULTS[name] === 'boolean');
  function syncControls() {
    for (const name of optionNames) toolbar.querySelector(`[data-option="${name}"]`).checked = settings[name];
  }
  function saveSettings() {
    saveValue(KEY, settings);
    scheduleRefresh();
  }
  syncControls();
  for (const name of optionNames) {
    toolbar.querySelector(`[data-option="${name}"]`).addEventListener('change', event => {
      settings[name] = event.target.checked;
      saveSettings();
    });
  }
  const sizePanel = toolbar.querySelector('.prh-size-panel');
  const sizeButton = toolbar.querySelector('[data-action="sizes"]');
  const attributeSizeInput = toolbar.querySelector('[data-setting="compactAttributeSize"]');
  const attributeSizeOutput = attributeSizeInput.nextElementSibling;
  function applyAttributeSize() {
    const size = Math.min(20, Math.max(11, Number(settings.compactAttributeSize) || DEFAULTS.compactAttributeSize));
    settings.compactAttributeSize = size;
    attributeSizeInput.value = String(size);
    attributeSizeOutput.value = `${size} px`;
    const root = document.documentElement.style;
    root.setProperty('--prh-attr-size', `${size}px`);
    root.setProperty('--prh-attr-pad-y', `${Math.max(1, Math.round((size - 10) / 3))}px`);
    root.setProperty('--prh-attr-pad-x', `${Math.max(3, Math.round(size / 4))}px`);
  }
  applyAttributeSize();
  attributeSizeInput.addEventListener('input', () => {
    settings.compactAttributeSize = Number(attributeSizeInput.value);
    applyAttributeSize();
  });
  attributeSizeInput.addEventListener('change', saveSettings);
  const nameSizeInput = toolbar.querySelector('[data-setting="nameSize"]');
  const nameSizeOutput = nameSizeInput.nextElementSibling;
  function applyNameSize() {
    const size = Math.min(20, Math.max(11, Number(settings.nameSize) || DEFAULTS.nameSize));
    settings.nameSize = size;
    nameSizeInput.value = String(size);
    nameSizeOutput.value = `${size} px`;
    document.documentElement.style.setProperty('--prh-name-size', `${size}px`);
  }
  applyNameSize();
  nameSizeInput.addEventListener('input', () => {
    settings.nameSize = Number(nameSizeInput.value);
    applyNameSize();
  });
  nameSizeInput.addEventListener('change', saveSettings);
  const descriptionSizeInput = toolbar.querySelector('[data-setting="descriptionSize"]');
  const descriptionSizeOutput = descriptionSizeInput.nextElementSibling;
  const watchedDescriptionFrames = new WeakSet();
  function updateDescriptionFrame(frame) {
    try {
      const frameDocument = frame.contentDocument;
      if (!frameDocument?.head) return;
      let style = frameDocument.getElementById('prh-description-font-size');
      if (!style) {
        style = frameDocument.createElement('style');
        style.id = 'prh-description-font-size';
        frameDocument.head.appendChild(style);
      }
      style.textContent = `body, body p, body div, body span, body li, body a {
        font-size: ${settings.descriptionSize}px !important;
      }`;
    } catch { /* An inaccessible editor frame keeps its own font size. */ }
  }
  function watchDescriptionFrames(scope = document) {
    for (const frame of scope.querySelectorAll('iframe')) {
      if (!frame.closest('[class*="tabcontent"].text, .content-tabs.text')) continue;
      if (!watchedDescriptionFrames.has(frame)) {
        frame.addEventListener('load', () => updateDescriptionFrame(frame));
        watchedDescriptionFrames.add(frame);
      }
      updateDescriptionFrame(frame);
    }
  }
  function applyDescriptionSize() {
    const size = Math.min(24, Math.max(11, Number(settings.descriptionSize) || DEFAULTS.descriptionSize));
    settings.descriptionSize = size;
    descriptionSizeInput.value = String(size);
    descriptionSizeOutput.value = `${size} px`;
    document.documentElement.style.setProperty('--prh-description-size', `${size}px`);
    watchDescriptionFrames();
  }
  applyDescriptionSize();
  descriptionSizeInput.addEventListener('input', () => {
    settings.descriptionSize = Number(descriptionSizeInput.value);
    applyDescriptionSize();
  });
  descriptionSizeInput.addEventListener('change', saveSettings);
  const palette = toolbar.querySelector('.prh-palette');
  const paletteButton = toolbar.querySelector('[data-action="palette"]');
  function setPanelOpen(panel, button, open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    button.classList.toggle('prh-active', open);
  }
  sizeButton.addEventListener('click', () => {
    const open = sizePanel.hidden;
    setPanelOpen(sizePanel, sizeButton, open);
    if (open) setPanelOpen(palette, paletteButton, false);
  });
  paletteButton.addEventListener('click', () => {
    const open = palette.hidden;
    setPanelOpen(palette, paletteButton, open);
    if (open) setPanelOpen(sizePanel, sizeButton, false);
  });
  for (const input of toolbar.querySelectorAll('[data-color]')) {
    const name = input.dataset.color;
    input.value = colors[name];
    const updateColor = () => {
      colors[name] = input.value;
      applyColors();
    };
    input.addEventListener('input', updateColor);
    input.addEventListener('change', () => {
      updateColor();
      saveColors();
    });
  }
  toolbar.querySelector('[data-action="reset-colors"]').addEventListener('click', () => {
    Object.assign(colors, COLOR_DEFAULTS);
    for (const input of toolbar.querySelectorAll('[data-color]')) input.value = colors[input.dataset.color];
    applyColors();
    saveColors();
  });
  toolbar.querySelector('[data-action="labels"]').addEventListener('click', () => {
    const input = prompt('Назви полів, які слід ховати, через крапку з комою:', settings.hiddenLabels.join('; '));
    if (input === null) return;
    settings.hiddenLabels = [...new Set(input.split(';').map(x => x.trim()).filter(Boolean))];
    saveSettings();
  });
  toolbar.querySelector('[data-action="reset"]').addEventListener('click', () => {
    for (const name of optionNames) settings[name] = false;
    settings.compactAttributeSize = DEFAULTS.compactAttributeSize;
    settings.nameSize = DEFAULTS.nameSize;
    settings.descriptionSize = DEFAULTS.descriptionSize;
    settings.hiddenLabels = [];
    applyAttributeSize();
    applyNameSize();
    applyDescriptionSize();
    syncControls();
    saveSettings();
  });

  let refreshQueued = false;
  function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(() => {
      refreshQueued = false;
      try { refresh(); }
      catch (error) {
        console.error('Помічник перевірки товарів:', error);
        const count = toolbar.querySelector('.prh-count');
        count.textContent = '— помилка оформлення';
        count.classList.add('prh-error');
      }
    });
  }

  function isEmptyValue(cell) {
    if (cell.querySelector('input, select, textarea, button, img, svg, a, iframe, video, canvas, [contenteditable]')) return false;
    return /^(?:|—|–|-)$/u.test(normalize(cell.textContent));
  }

  function makeDescriptionLayout(ruRow, uaRow) {
    const ruCell = ruRow.cells[1];
    const uaCell = uaRow.cells[1];
    const ruMarker = document.createComment('prh-ru');
    const uaMarker = document.createComment('prh-ua');
    ruCell.insertBefore(ruMarker, ruCell.firstChild);
    uaCell.insertBefore(uaMarker, uaCell.firstChild);
    const wrapper = document.createElement('div');
    wrapper.className = 'prh-description-pair';
    const boxes = [];
    for (const [cell, heading] of [[ruCell, 'Описание'], [uaCell, 'Опис (UA)']]) {
      const box = document.createElement('section');
      box.className = 'prh-description-box';
      const header = document.createElement('h3');
      header.textContent = heading;
      const content = document.createElement('div');
      content.className = 'prh-description-content';
      for (const node of [...cell.childNodes]) {
        if (node !== ruMarker && node !== uaMarker) content.appendChild(node);
      }
      box.append(header, content);
      wrapper.appendChild(box);
      boxes.push(content);
    }
    ruCell.appendChild(wrapper);
    uaRow.classList.add('prh-description-source-hidden');
    descriptionLayouts.set(ruRow, { ruCell, uaCell, uaRow, ruMarker, uaMarker, wrapper, ruContent: boxes[0], uaContent: boxes[1] });
  }

  function restoreDescriptionLayout(ruRow, layout) {
    for (const node of [...layout.ruContent.childNodes]) layout.ruCell.insertBefore(node, layout.ruMarker);
    for (const node of [...layout.uaContent.childNodes]) layout.uaCell.insertBefore(node, layout.uaMarker);
    layout.wrapper.remove();
    layout.ruMarker.remove();
    layout.uaMarker.remove();
    layout.uaRow.classList.remove('prh-description-source-hidden');
    descriptionLayouts.delete(ruRow);
  }

  function updateDescriptions(table) {
    const ruRow = findRow(table, /^(?:описание|опис)$/u);
    const uaRow = findRow(table, /^(?:описание|опис)\s*\((?:ua|укр)\)$/u);
    if (!ruRow || !uaRow) return;
    const current = descriptionLayouts.get(ruRow);
    if (settings.sideBySideDesc && !current) makeDescriptionLayout(ruRow, uaRow);
    if (!settings.sideBySideDesc && current) restoreDescriptionLayout(ruRow, current);
  }

  function safeDescriptionFragment(html) {
    const template = document.createElement('template');
    template.innerHTML = String(html || '')
      .replace(/^\s*\[html\]\s*/iu, '')
      .replace(/\s*\[\/html\]\s*$/iu, '');
    template.content
      .querySelectorAll('script, style, iframe, object, embed, form, input, button')
      .forEach(node => {
        node.remove();
      });
    template.content.querySelectorAll('*').forEach(node => {
      for (const attribute of [...node.attributes]) {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim().toLowerCase();
        if (name.startsWith('on') || name === 'style' || ((name === 'href' || name === 'src') && value.startsWith('javascript:'))) {
          node.removeAttribute(attribute.name);
        }
      }
    });
    template.content.querySelectorAll('p, div, span').forEach(node => {
      const text = node.textContent.replace(/\u00a0/g, '').trim();
      const meaningful = node.querySelector('img, video, table, ul, ol, li, hr');
      if (!text && !meaningful) node.remove();
    });
    template.content.querySelectorAll('br').forEach(node => {
      const parentText = node.parentElement?.textContent.replace(/\u00a0/g, '').trim();
      if (!parentText && !node.parentElement?.querySelector('img, video, table')) node.remove();
    });
    const blocks = [...template.content.querySelectorAll('p, h1, h2, h3, h4, h5, h6')]
      .filter(node => node.textContent.replace(/\u00a0/g, '').trim());
    const lastBlock = blocks.at(-1);
    if (lastBlock && /[:：]\s*$/u.test(lastBlock.textContent.trim())) lastBlock.remove();
    return template.content;
  }

  function updateDescriptionPreviews(table) {
    const fields = [...table.querySelectorAll('textarea[id^="description"]')];
    const active = new Set(fields);
    for (const field of fields) {
      const textPanel = field.closest('[class*="tabcontent"].text, .content-tabs.text');
      if (!textPanel) continue;
      let entry = descriptionPreviews.get(field);
      if (!settings.compactDescriptions) {
        entry?.preview.remove();
        textPanel.classList.remove('prh-description-compacted');
        descriptionPreviews.delete(field);
        continue;
      }
      if (!entry) {
        const preview = document.createElement('div');
        preview.className = 'prh-compact-description';
        preview.setAttribute('aria-label', 'Компактний перегляд опису');
        textPanel.appendChild(preview);
        entry = { preview, source: null };
        descriptionPreviews.set(field, entry);
      }
      textPanel.classList.add('prh-description-compacted');
      if (entry.source !== field.value) {
        entry.preview.replaceChildren(safeDescriptionFragment(field.value));
        entry.source = field.value;
      }
    }
    for (const [field, entry] of descriptionPreviews) {
      if (!field.isConnected || (!active.has(field) && field.closest('table.detail-view') === table)) {
        entry.preview.remove();
        descriptionPreviews.delete(field);
      }
    }
  }

  function updateUnlinked(attributeTable) {
    const tbody = attributeTable.tBodies[0];
    if (!tbody) return;
    let markers = unlinkedLayouts.get(attributeTable);
    if (!markers) {
      markers = new Map();
      unlinkedLayouts.set(attributeTable, markers);
    }
    if (!settings.separateUnlinked) {
      for (const [row, marker] of markers) {
        if (marker.parentNode) marker.parentNode.insertBefore(row, marker);
        marker.remove();
        row.classList.remove('prh-unlinked-start');
      }
      unlinkedLayouts.delete(attributeTable);
      return;
    }
    const rows = [...tbody.rows];
    const normal = rows.filter(row => !unlinkedKind(row));
    const valuesNotLinked = rows.filter(row => unlinkedKind(row) === 'values-not-linked');
    const missing = rows.filter(row => unlinkedKind(row) === 'missing');
    const notLinked = rows.filter(row => unlinkedKind(row) === 'not-linked');
    const affected = [...valuesNotLinked, ...notLinked, ...missing];
    for (const row of affected) {
      if (!markers.has(row)) {
        const marker = document.createComment('prh-original-row-position');
        row.before(marker);
        markers.set(row, marker);
      }
      row.classList.remove('prh-unlinked-start');
    }
    const desired = [...normal, ...valuesNotLinked, ...notLinked, ...missing];
    const orderChanged = rows.length !== desired.length || rows.some((row, index) => row !== desired[index]);
    if (orderChanged) {
      for (const row of [...valuesNotLinked, ...notLinked, ...missing]) tbody.appendChild(row);
    }
    valuesNotLinked[0]?.classList.add('prh-unlinked-start');
    notLinked[0]?.classList.add('prh-unlinked-start');
    missing[0]?.classList.add('prh-unlinked-start');
  }

  function restoreManufacturerCopy(table) {
    const layout = manufacturerLayouts.get(table);
    if (!layout) return;
    layout.copy.remove();
    manufacturerLayouts.delete(table);
  }

  function manufacturerCopy(row) {
    const copy = row.cloneNode(true);
    copy.classList.add('prh-manufacturer-copy');
    // Duplicate IDs can redirect the site's selectors away from the original controls.
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(element => {
      element.removeAttribute('id');
    });
    copy.addEventListener('click', event => {
      const action = event.target.closest('a, button, input, select, textarea, [role="button"], [onclick]');
      if (!action || !copy.contains(action)) return;
      const path = [];
      for (let node = action; node !== copy; node = node.parentNode) {
        path.unshift(Array.prototype.indexOf.call(node.parentNode.childNodes, node));
      }
      let original = row;
      for (const index of path) original = original?.childNodes[index];
      event.preventDefault();
      event.stopImmediatePropagation();
      if (original?.isConnected && typeof original.click === 'function') original.click();
    }, true);
    return copy;
  }

  function updateManufacturerPosition(table) {
    const manufacturerRow = rowsOf(table).find(row =>
      !row.classList.contains('prh-manufacturer-copy') &&
      row.cells.length === 2 &&
      /^(?:производитель|виробник)(?:\s*\/|$)/u.test(labelOf(row))
    );
    const photoRow = findRow(table, /^фото(?:\s*\(|$)/u);
    if (!settings.manufacturerAbovePhotos || !manufacturerRow || !photoRow) {
      restoreManufacturerCopy(table);
      return;
    }
    let layout = manufacturerLayouts.get(table);
    const signature = manufacturerRow.innerHTML;
    if (!layout || layout.row !== manufacturerRow || layout.signature !== signature) {
      restoreManufacturerCopy(table);
      layout = { row: manufacturerRow, copy: manufacturerCopy(manufacturerRow), signature };
      manufacturerLayouts.set(table, layout);
    }
    if (layout.copy.nextElementSibling !== photoRow) photoRow.before(layout.copy);
  }

  function updateAttributeHighlights(attributeTable) {
    for (const row of attributeTable.rows) {
      const cells = [...row.cells];
      cells.forEach(cell => {
        restoreCellColor(cell);
        cell.classList.remove('prh-header-shop', 'prh-header-rz', 'prh-value-shop', 'prh-value-rz', 'prh-value-unlinked', 'prh-value-not-linked', 'prh-value-values-not-linked');
      });
      const rowText = normalize(row.textContent);
      if (/характеристики магазин/u.test(rowText)) {
        cells.forEach(cell => {
          const text = normalize(cell.textContent);
          if (/характеристики магазин/u.test(text)) cell.classList.add('prh-header-shop');
          if (/характеристики розетки|характеристики rozetka|связанные|пов['’]?язані/u.test(text)) cell.classList.add('prh-header-rz');
        });
        continue;
      }
      const hasValue = cell => cell && !/^(?:|—|–|-)$/u.test(normalize(cell.textContent));
      const kind = unlinkedKind(row);
      const warningClass = kind === 'not-linked'
        ? 'prh-value-not-linked'
        : kind === 'values-not-linked' ? 'prh-value-values-not-linked' : 'prh-value-unlinked';
      if (cells.length >= 4) {
        if (hasValue(cells[1])) cells[1].classList.add('prh-value-shop');
        if (kind) {
          cells.slice(2).forEach(cell => {
            cell.classList.add(warningClass);
          });
        } else if (hasValue(cells[3])) cells[3].classList.add('prh-value-rz');
      } else if (cells.length === 3 && hasValue(cells[2])) {
        if (hasValue(cells[1])) cells[1].classList.add('prh-value-shop');
        cells[2].classList.add(kind ? warningClass : 'prh-value-rz');
      } else if (cells.length === 2 && kind) {
        cells[1].classList.add(warningClass);
      }
    }
    paintHighlightedCells(attributeTable);
  }

  function refresh() {
    if (!document.body) return;
    if (!toolbar.isConnected) document.body.appendChild(toolbar);
    for (const [row, layout] of descriptionLayouts) {
      if (!row.isConnected || !layout.uaRow.isConnected) descriptionLayouts.delete(row);
    }
    for (const [table] of unlinkedLayouts) {
      if (!table.isConnected) unlinkedLayouts.delete(table);
    }
    for (const [table, layout] of manufacturerLayouts) {
      if (!table.isConnected || !layout.row.isConnected) restoreManufacturerCopy(table);
    }
    for (const [field, entry] of descriptionPreviews) {
      if (!field.isConnected) {
        entry.preview.remove();
        descriptionPreviews.delete(field);
      }
    }
    document.body.classList.toggle('prh-compact', settings.compact);
    document.body.classList.toggle('prh-center', settings.center);
    const hiddenLabels = new Set(settings.hiddenLabels.map(normalize));
    let hiddenCount = 0;

    for (const table of document.querySelectorAll('table.detail-view')) {
      const charsRow = findRow(table, /^характеристики$/u);
      if (!charsRow) continue;
      table.classList.add('prh-detail');
      const charsCell = charsRow.cells[1];
      const hint = [...charsCell.children].find(element => element.classList.contains('group-strategy-hint'));
      hint?.classList.toggle('prh-hidden-var', settings.hideVarParams);

      const attributeTable = charsCell.querySelector('table');
      if (attributeTable) {
        attributeTable.classList.add('prh-attr-table');
        attributeTable.classList.toggle('prh-attributes-compact', settings.compactAttributes);
        updateAttributeHighlights(attributeTable);
        updateUnlinked(attributeTable);
      }
      updateDescriptions(table);
      updateDescriptionPreviews(table);
      watchDescriptionFrames(table);
      updateManufacturerPosition(table);

      for (const row of rowsOf(table)) {
        if (row.classList.contains('prh-description-source-hidden')) continue;
        if (row.cells.length !== 2) continue;
        const label = labelOf(row);
        const isName = /^(?:название|назва)(?:\s*\((?:ua|укр)\))?$/u.test(label);
        const centerMain = isName || /^(?:производитель|виробник)(?:\s*\/|$)/u.test(label);
        row.classList.toggle('prh-name-main-row', isName);
        row.classList.toggle('prh-center-main-row', centerMain);
        if (!label || label.length > 100 || row.cells[0].querySelector('table, input, button, img')) continue;
        const hide = hiddenLabels.has(label) || (settings.hideEmpty && isEmptyValue(row.cells[1]));
        row.classList.toggle('prh-hidden-row', hide);
        if (hide) hiddenCount++;
      }
    }
    const count = toolbar.querySelector('.prh-count');
    const next = `сховано ${hiddenCount}`;
    if (count.textContent !== next) count.textContent = next;
    count.classList.remove('prh-error');
    for (const [name, className] of [
      ['valuesNotLinked', 'prh-value-values-not-linked'],
      ['missing', 'prh-value-unlinked'],
      ['notLinked', 'prh-value-not-linked']
    ]) {
      const total = [...document.querySelectorAll('.prh-attr-table tr')]
        .filter(row => row.querySelector(`.${className}`)).length;
      toolbar.querySelector(`[data-count-for="${name}"]`).textContent = `(${total})`;
    }
  }

  const observer = observeMutations(
    document.documentElement,
    mutations => {
      const externalChange = mutations.some(mutation => {
        const element =
          mutation.target.nodeType === 1
            ? mutation.target
            : mutation.target.parentElement;
        return !element?.closest('#prh-toolbar');
      });
      if (externalChange) scheduleRefresh();
    },
    { config: { childList: true, characterData: true, subtree: true } }
  );
  document.addEventListener('input', scheduleRefresh, true);
  document.addEventListener('change', scheduleRefresh, true);
  scheduleRefresh();

  function destroy() {
    observer.disconnect();
    document.removeEventListener('input', scheduleRefresh, true);
    document.removeEventListener('change', scheduleRefresh, true);

    // Прибираємо стиль розміру тексту, вставлений у фрейми описів.
    for (const frame of document.querySelectorAll('iframe')) {
      try {
        frame.contentDocument?.getElementById('prh-description-font-size')?.remove();
      } catch {
        /* Недоступний фрейм — пропускаємо. */
      }
    }

    // Повертаємо описи на місце та прибираємо компактні прев'ю.
    for (const [row, layout] of [...descriptionLayouts]) restoreDescriptionLayout(row, layout);
    for (const [field, entry] of [...descriptionPreviews]) {
      entry.preview.remove();
      field
        .closest('[class*="tabcontent"].text, .content-tabs.text')
        ?.classList.remove('prh-description-compacted');
    }
    descriptionPreviews.clear();

    // Повертаємо неприв'язані рядки на їхні початкові позиції.
    for (const [, markers] of [...unlinkedLayouts]) {
      for (const [row, marker] of markers) {
        if (marker.parentNode) marker.parentNode.insertBefore(row, marker);
        marker.remove();
        row.classList.remove('prh-unlinked-start');
      }
    }
    unlinkedLayouts.clear();

    // Видаляємо копії рядка виробника.
    for (const table of [...manufacturerLayouts.keys()]) restoreManufacturerCopy(table);
    document.querySelectorAll('.prh-manufacturer-copy').forEach(copy => {
      copy.remove();
    });

    // Знімаємо класи та інлайн-кольори з таблиць характеристик.
    for (const table of document.querySelectorAll('.prh-attr-table')) {
      for (const cell of table.querySelectorAll('td, th')) {
        restoreCellColor(cell);
        cell.classList.remove(
          'prh-header-shop',
          'prh-header-rz',
          'prh-value-shop',
          'prh-value-rz',
          'prh-value-unlinked',
          'prh-value-not-linked',
          'prh-value-values-not-linked'
        );
      }
      table.classList.remove('prh-attr-table', 'prh-attributes-compact');
    }

    // Знімаємо класи з таблиць деталей і повертаємо приховані рядки.
    for (const table of document.querySelectorAll('.prh-detail')) {
      table.classList.remove('prh-detail');
      for (const row of table.rows) {
        row.classList.remove(
          'prh-hidden-row',
          'prh-name-main-row',
          'prh-center-main-row',
          'prh-description-source-hidden',
          'prh-unlinked-start'
        );
      }
    }
    document.querySelectorAll('.prh-hidden-var').forEach(element => {
      element.classList.remove('prh-hidden-var');
    });

    if (document.body) document.body.classList.remove('prh-compact', 'prh-center');

    const root = document.documentElement.style;
    for (const property of [
      '--prh-attr-size',
      '--prh-attr-pad-y',
      '--prh-attr-pad-x',
      '--prh-name-size',
      '--prh-description-size'
    ]) {
      root.removeProperty(property);
    }
    for (const name of Object.keys(colors)) {
      root.removeProperty(`--prh-${name}-bg`);
      root.removeProperty(`--prh-${name}-fg`);
    }

    toolbar.remove();
    styleElement.remove();
    Log.info(MODULE_SOURCE, 'Компактний перегляд вимкнено.');
  }

  Log.info(MODULE_SOURCE, 'Компактний перегляд увімкнено.');
  return { destroy };
}
