import { copyText } from "@utils/clipboard.js";
import { appendToolbarButton, createButton } from "@utils/dom.js";
import * as Log from "@utils/log.js";
import { collectRzIds } from "./rzIds.js";

export const meta = {
  title: "Скопіювати RZ ID",
  description: "Копіює всі RZ ID зі сторінки source через кому",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Gomer/copyRzIds";
const BUTTON_ID = "copy-rz-ids-btn";
// Работает только на /gomer/items/source/* (и /ukr/gomer/items/source/*)
const SOURCE_PAGE_REGEX = /^\/(?:ukr\/)?gomer\/items\/source(?:\/|$)/;

const svg = (path) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block">${path}</svg>`;

const ICONS = {
  copy: svg(
    '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
  ),
  done: svg('<polyline points="20 6 9 17 4 12"/>'),
  error: svg(
    '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
  ),
};

let copyButton = null;
let resetTimer = null;

const isSourcePage = () => SOURCE_PAGE_REGEX.test(window.location.pathname);

// Уникальные ID в порядке появления на странице
const getUniqueIds = () => [...new Set(collectRzIds())];

const setTooltip = (text) => {
  if (!copyButton) return;
  copyButton.title = text;
  copyButton.setAttribute("aria-label", text);
};

// Подсказка при наведении: что именно будет скопировано
const updateTooltip = () => {
  const count = getUniqueIds().length;
  setTooltip(
    count > 0
      ? `Скопіювати RZ ID через кому (${count} шт.)`
      : "RZ ID на сторінці не знайдено"
  );
};

const flashIcon = (icon, tooltip) => {
  if (!copyButton) return;
  copyButton.innerHTML = ICONS[icon];
  setTooltip(tooltip);
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    if (copyButton) copyButton.innerHTML = ICONS.copy;
  }, 2000);
};

const handleCopyAction = async (event) => {
  event.preventDefault();

  const ids = getUniqueIds();

  if (ids.length === 0) {
    Log.warn(MODULE_SOURCE, "RZ ID на странице не найдены.");
    flashIcon("error", "RZ ID на сторінці не знайдено");
    return;
  }

  if (await copyText(ids.join(","))) {
    Log.info(MODULE_SOURCE, `Скопировано ${ids.length} RZ ID.`);
    flashIcon("done", `Скопійовано ${ids.length} RZ ID`);
  } else {
    Log.error(MODULE_SOURCE, "Ошибка при копировании в буфер обмена.");
    flashIcon("error", "Помилка копіювання");
  }
};

export function init() {
  if (!isSourcePage()) {
    Log.info(MODULE_SOURCE, "Не страница source, инициализация пропущена.");
    return;
  }

  if (copyButton || document.getElementById(BUTTON_ID)) {
    return;
  }

  copyButton = createButton({
    id: BUTTON_ID,
    className: "btn btn-info",
    text: "",
    style: { padding: "6px 9px", lineHeight: "1" },
    onClick: handleCopyAction,
  });
  copyButton.innerHTML = ICONS.copy;
  copyButton.addEventListener("mouseenter", updateTooltip);
  updateTooltip();

  if (!appendToolbarButton(copyButton, { groupClass: "copy-rz-ids-ext" })) {
    Log.error(MODULE_SOURCE, "Панель навигации не найдена.");
    copyButton = null;
    return;
  }

  Log.info(MODULE_SOURCE, "Кнопка копирования RZ ID добавлена.");
}

export function cleanup() {
  clearTimeout(resetTimer);
  resetTimer = null;

  if (copyButton) {
    copyButton.removeEventListener("click", handleCopyAction);
    copyButton.removeEventListener("mouseenter", updateTooltip);
    copyButton.parentNode?.remove();
    copyButton = null;
  }

  Log.info(MODULE_SOURCE, "Модуль остановлен.");
}
