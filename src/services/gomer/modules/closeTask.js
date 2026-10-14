import { appendToolbarButton, createButton } from "@utils/dom.js";
import * as Log from "@utils/log.js";
import { API_ENDPOINT, getRequestId, updateRequest } from "./api.js";

export const meta = {
  title: "Додати кнопку закрити задачу",
  description: "",
  defaultEnabled: false,
};

const MODULE_SOURCE = "Gomer/closeTask";
const BUTTON_CONTAINER_SELECTOR = ".navbar-static-top";
const BUTTON_ID = "close-task-custom-btn";
const STATUS_CLOSE_TASK = 11; // Статус для "Закрыть Задачу"

let closeTaskButton = null;

const closeTask = async (requestId) => {
  Log.info(
    MODULE_SOURCE,
    `Отправка PUT-запроса на: ${API_ENDPOINT}${requestId} со статусом ${STATUS_CLOSE_TASK})`
  );

  await updateRequest(requestId, { status: STATUS_CLOSE_TASK });
};

const handleCloseAction = async (event) => {
  event.preventDefault();

  const requestId = getRequestId();
  if (!requestId) {
    Log.error(MODULE_SOURCE, "🚨 Не удалось получить ID запроса из URL.");
    return;
  }

  closeTaskButton.disabled = true;
  closeTaskButton.innerText = "⏳ Загрузка...";

  try {
    await closeTask(requestId);

    // Успех
    Log.info(MODULE_SOURCE, `✅ Задача ${requestId} закрыта.`);
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    Log.error(
      MODULE_SOURCE,
      `❌ Ошибка при выполнении "Закрыть Задачу": ${errorMessage}`,
      e
    );
  } finally {
    closeTaskButton.disabled = false;
    closeTaskButton.innerText = "📤 Закрыть"; // Возвращаем исходный текст
  }
};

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

  closeTaskButton = createButton({
    id: BUTTON_ID,
    className: "btn btn-primary",
    text: "📤 Закрыть",
    style: { marginLeft: "10px", marginRight: "5px" },
    onClick: handleCloseAction,
  });

  if (!appendToolbarButton(closeTaskButton)) {
    closeTaskButton = null;
    return false;
  }

  Log.info(MODULE_SOURCE, '✨ Кнопка "Закрыть Задачу" добавлена.');
  return true;
};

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

export function cleanup() {
  if (closeTaskButton) {
    closeTaskButton.removeEventListener("click", handleCloseAction);
    // Удаляем вместе с <ul>-обёрткой, чтобы не оставлять пустую группу
    const group = closeTaskButton.parentNode;
    if (group) {
      group.remove();
    }
  }
  closeTaskButton = null;
  Log.info(MODULE_SOURCE, "✨ Модуль Close Task Остановлен.");
}
