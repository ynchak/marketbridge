import { createButton, createToolbarGroup, insertAfter } from "@utils/dom.js";
import * as Log from "@utils/log.js";
import { waitUntil } from "@utils/observer.js";

export const meta = {
  title: "Відкрити всі послання з задач",
  description: "",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Lisa/openLinks";
const BUTTON_CONTAINER_SELECTOR = ".sidebar-toggle";
const DESCRIPTION_HEADER_SELECTOR =
  '.v-data-table-header [aria-label^="Описание"]';
const TABLE_ROWS_SELECTOR = "tbody tr";

let openLinksButton = null;
let buttonContainer = null;
let mutationObserver = null; // Переменная для MutationObserver

// --- Функции сбора данных и открытия ---

/**
 * Определяет индекс колонки "Описание" по заголовку.
 * @returns {number | null} Индекс колонки (cellIndex) или null, если не найдено.
 */
const getDescriptionColumnIndex = () => {
  const targetElement = document.querySelector(DESCRIPTION_HEADER_SELECTOR);
  if (targetElement) {
    const targetHeaderCell = targetElement.closest("th");
    if (targetHeaderCell) {
      return targetHeaderCell.cellIndex;
    }
  }

  Log.warn(
    MODULE_SOURCE,
    `👀 Заголовок "${DESCRIPTION_HEADER_SELECTOR}" не найден.`
  );
  return null;
};

/**
 * Извлекает ссылки из колонки "Описание" и запрашивает открытие в новых вкладках.
 */
const openLinksInNewTabs = () => {
  const columnIndex = getDescriptionColumnIndex();

  if (columnIndex === null) {
    Log.warn(
      MODULE_SOURCE,
      'Не найдена колонка "Описание" для открытия ссылок.'
    );
    return;
  }

  const trs = document.querySelectorAll(TABLE_ROWS_SELECTOR);
  const links = [];

  // 1. Сбор ссылок
  trs.forEach((tr) => {
    const tds = tr.querySelectorAll("td");
    if (tds.length > columnIndex) {
      const td = tds[columnIndex];
      const anchor = td.querySelector("a");

      if (anchor) {
        links.push(anchor.href);
      }
    }
  });

  if (links.length === 0) {
    Log.warn(MODULE_SOURCE, "Не найдено ссылок для открытия. Таблица пуста?");
    return;
  }

  // 2. Открытие ссылок через Service Worker
  try {
    chrome.runtime.sendMessage(
      {
        type: "OPEN_TABS_REQUEST", // Уникальный тип запроса
        links: links,
      },
      () => {
        if (chrome.runtime.lastError) {
          Log.error(
            MODULE_SOURCE,
            "🚨 Ошибка отправки сообщения Service Worker:",
            chrome.runtime.lastError
          );
        } else {
          Log.info(
            MODULE_SOURCE,
            `✨ Запрос на открытие ${links.length} ссылок отправлен.`
          );
        }
      }
    );
  } catch (e) {
    Log.error(MODULE_SOURCE, "🚨 Ошибка при отправке сообщения:", e);
  }
};

// --- Функции DOM-манипуляций ---

/**
 * Создает и размещает кнопку.
 */
const createAndPlaceButton = () => {
  buttonContainer = document.querySelector(BUTTON_CONTAINER_SELECTOR);

  if (!buttonContainer) {
    // Контейнер не найден, возвращаем false
    return false;
  }

  // Проверяем, не была ли кнопка уже создана (для защиты от повторного вызова Observer)
  if (openLinksButton) {
    return true;
  }

  openLinksButton = createButton({
    className: "btn btn-success",
    text: "Відкрити всі посилання",
    style: { marginLeft: "10px" },
    onClick: openLinksInNewTabs,
  });

  const group = createToolbarGroup(openLinksButton, "select_type");

  // Добавляем кнопку после целевого элемента
  insertAfter(buttonContainer, group);

  Log.info(MODULE_SOURCE, '✨ Кнопка "Відкрити всі посилання" добавлена.');
  return true;
};

// --- Функции Жизненного Цикла ---

export function init() {
  // 1. Попытка создать кнопку сразу
  if (createAndPlaceButton()) {
    Log.info(
      MODULE_SOURCE,
      "✨ Модуль Open Links Запущен (кнопка создана сразу)."
    );
    return;
  }

  // 2. Если контейнер не найден, запускаем Observer
  Log.info(
    MODULE_SOURCE,
    "👀 Контейнер кнопки не найден, запускаем MutationObserver."
  );

  // Наблюдаем за DOM, пока не появится контейнер кнопки
  try {
    mutationObserver = waitUntil(document.body, () => {
      if (!createAndPlaceButton()) {
        return false;
      }
      Log.info(
        MODULE_SOURCE,
        "✨ Модуль Open Links Запущен (Observer сработал)."
      );
      return true;
    });
  } catch (e) {
    Log.error(MODULE_SOURCE, "🚨 Ошибка при запуске MutationObserver.", e);
    cleanup();
  }
}

export function cleanup() {
  // 1. Отключение Observer
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }

  // 2. Удаление кнопки
  if (openLinksButton) {
    openLinksButton.removeEventListener("click", openLinksInNewTabs);
    const group = openLinksButton.parentNode;
    if (group) {
      group.remove();
    }
  }

  openLinksButton = null;
  buttonContainer = null;

  Log.info(MODULE_SOURCE, "✨ Модуль Open Links Остановлен. Кнопка удалена.");
}
