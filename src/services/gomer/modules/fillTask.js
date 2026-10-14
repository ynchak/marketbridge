// src/services/gomer/modules/fillTask.js

import { appendToolbarButton, createButton } from "@utils/dom.js";
import * as Log from "@utils/log.js";
import { API_ENDPOINT, getRequestId, updateRequest } from "./api.js";

export const meta = {
  title: "Додати кнопку заповнити задачу",
  description: "",
  defaultEnabled: false,
};

const MODULE_SOURCE = "Gomer/fillTask";

// --- Константы ---
const BUTTON_CONTAINER_SELECTOR = ".navbar-static-top";
const BUTTON_ID = "fill-task-custom-btn";
const STATUS_FILL_TASK = 9; // Статус для "Заполнить Задачу"

let fillTaskButton = null;

// --- Утилиты Сбора Данных ---

/**
 * Собирает и форматирует URL товаров для API.
 * @returns {Promise<Array<string>>} Массив URL товаров.
 */
const collectItemUrls = async () => {
  // Использование более прямого, селективного запроса: ищем сразу целевые span
  const allRzIdSpans = document.querySelectorAll("tr.sync-sources li span");
  const targetText = "RZ ID:";
  const itemUrls = [];

  if (allRzIdSpans.length === 0) {
    Log.warn(
      MODULE_SOURCE,
      "RZ ID элементы не найдены. Возвращаем пустой массив."
    );
    return [];
  }

  for (const span of allRzIdSpans) {
    // Проверяем, что текст li содержит RZ ID: (проверяем родителя)
    if (span.parentNode.textContent.includes(targetText)) {
      // Используем текст родителя, чтобы быть уверенным в формате 'RZ ID: 12345'
      const fullText = span.parentNode.textContent;

      // Regex для более надежного извлечения ID: ищем 1+ цифр после "RZ ID:"
      const match = fullText.match(/RZ ID:\s*(\d+)/i);

      if (match) {
        const itemId = match[1].trim();
        // Собираем полный URL
        itemUrls.push(`https://rozetka.com.ua/ua/${itemId}/p${itemId}`);
      }
    }
  }

  if (itemUrls.length === 0) {
    Log.warn(MODULE_SOURCE, "❌ Найдено 0 валидных RZ ID. Отмена.");
    return [];
  }

  Log.info(MODULE_SOURCE, `✅ Найдено RZ ID: ${itemUrls.length} элементов.`);
  return itemUrls;
};

// --- API-Логика ---

/**
 * Отправляет PUT-запрос для заполнения задачи.
 * @param {string} requestId ID запроса.
 * @param {Array<string>} itemUrls Массив URL товаров.
 */
const updateRequestStatus = async (requestId, itemUrls) => {
  Log.info(
    MODULE_SOURCE,
    `Отправка PUT-запроса на: ${API_ENDPOINT}${requestId} со статусом ${STATUS_FILL_TASK} (${itemUrls.length} ID)`
  );

  await updateRequest(requestId, {
    65: itemUrls.length,
    121: itemUrls.join("\n"),
    currentStatus: STATUS_FILL_TASK,
  });
};

// --- Обработчик Клика ---

const handleFillAction = async (event) => {
  event.preventDefault();

  const requestId = getRequestId();
  if (!requestId) {
    Log.error(MODULE_SOURCE, "🚨 Не удалось получить ID запроса из URL.");
    return;
  }

  fillTaskButton.disabled = true;
  fillTaskButton.innerText = "⏳ Загрузка...";

  try {
    // Сбор данных
    const itemUrls = await collectItemUrls();

    if (itemUrls.length === 0) {
      Log.warn(MODULE_SOURCE, "❌ Не найдено Item URL. Отмена.");
      return;
    }

    await updateRequestStatus(requestId, itemUrls);

    // Успех
    Log.info(
      MODULE_SOURCE,
      `✅ Задача ${requestId} заполнена. ${itemUrls.length} товаров отправлено.`
    );
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    Log.error(
      MODULE_SOURCE,
      `❌ Ошибка при выполнении "Заполнить Задачу": ${errorMessage}`,
      e
    );
  } finally {
    fillTaskButton.disabled = false;
    fillTaskButton.innerText = "✅ Заполнить"; // Возвращаем исходный текст
  }
};

// --- DOM и Жизненный Цикл ---

/**
 * Создает и размещает кнопку в DOM.
 * @returns {boolean} true, если кнопка успешно создана.
 */
const createAndPlaceButton = () => {
  const container = document.querySelector(BUTTON_CONTAINER_SELECTOR);

  if (!container) {
    Log.error(
      MODULE_SOURCE,
      `🚨 Контейнер кнопки "${BUTTON_CONTAINER_SELECTOR}" не найден.`
    );
    return false;
  }

  // Проверяем, что кнопка еще не существует (для предотвращения дублирования при горячей перезагрузке)
  if (document.getElementById(BUTTON_ID)) {
    return true;
  }

  fillTaskButton = createButton({
    id: BUTTON_ID,
    className: "btn btn-success",
    text: "✅ Заполнить",
    style: { marginLeft: "10px", marginRight: "5px" },
    onClick: handleFillAction,
  });

  if (!appendToolbarButton(fillTaskButton)) {
    fillTaskButton = null;
    return false;
  }

  Log.info(MODULE_SOURCE, '✨ Кнопка "Заполнить Задачу" добавлена.');
  return true;
};

/**
 * Инициализирует модуль.
 */
export function init() {
  // Проверяем наличие элемента DOM, который всегда есть на странице задачи
  if (!document.querySelector("tr.sync-sources")) {
    Log.info(
      MODULE_SOURCE,
      "Не страница задачи с синхронизацией, инициализация пропущена."
    );
    return;
  }

  // Проверка ID - вторая линия обороны
  if (!getRequestId()) {
    Log.info(MODULE_SOURCE, "ID запроса не найден, инициализация пропущена.");
    return;
  }

  createAndPlaceButton();
}

/**
 * Очищает модуль, удаляя кнопку и слушателей.
 */
export function cleanup() {
  if (fillTaskButton) {
    fillTaskButton.removeEventListener("click", handleFillAction);
    // Удаляем вместе с <ul>-обёрткой, чтобы не оставлять пустую группу
    const group = fillTaskButton.parentNode;
    if (group) {
      group.remove();
    }
  }
  fillTaskButton = null;
  Log.info(MODULE_SOURCE, "✨ Модуль Fill Task Остановлен.");
}
