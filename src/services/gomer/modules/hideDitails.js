import { appendToolbarButton, createButton } from "@utils/dom.js";
import * as log from "@utils/log.js";

export const meta = {
  title: "Приховати деталі",
  description: "Додає кнопку приховати деталі",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Gomer/hideDetails";
let controlButton = null;
let buttonClickListener = null;

// --- Вспомогательные функции ---

// Изменяет размер изображений в переданном NodeList
const resizeImg = (imgs) => {
  if (imgs.length < 1) {
    return;
  }
  imgs.forEach((img) => {
    // Используем style.maxWidth для сохранения пропорций и лучшей адаптивности
    img.style.maxWidth = "300px";
    img.style.height = "auto";
  });
};

// Основная логика скрытия/показа строк
const toggleDetails = (event) => {
  const tables = document.querySelectorAll(".kv-table-wrap tbody .table-striped");
  const isHiding = event.target.innerText.includes("Приховати");

  tables.forEach((table) => {
    const trs = table.querySelectorAll("tbody tr");
    trs.forEach((tr) => {
      const th = tr.querySelector("th");

      // Проверяем, существует ли заголовок и не содержит ли он исключений
      const isExclusion =
        th &&
        (th.innerText.includes("Фото") || th.innerText.includes("Действия"));

      if (!isExclusion) {
        // Скрываем или показываем строки, которые не являются исключениями
        tr.style.display = isHiding ? "none" : "";
      } else {
        // Если это строка с исключением (Фото/Действия) - изменяем размер изображений
        const imgs = tr.querySelectorAll("img");
        resizeImg(imgs);
      }
    });
  });

  // Обновляем текст кнопки
  event.target.innerText = isHiding ? "Показати деталі" : "Приховати деталі";

  log.info(MODULE_SOURCE, isHiding ? "Детали скрыты." : "Детали показаны.");
};

// --- Функции Жизненного Цикла ---

export function init() {
  if (controlButton) {
    log.warn(MODULE_SOURCE, "Модуль уже запущен.");
    return;
  }

  try {
    // 1. Создание кнопки
    buttonClickListener = toggleDetails;
    controlButton = createButton({
      className: "btn-warning btn open",
      text: "Приховати деталі",
      onClick: buttonClickListener,
    });

    // 2. Вставка в DOM
    if (!appendToolbarButton(controlButton, { groupClass: "hide-details-ext" })) {
      log.error(
        MODULE_SOURCE,
        "Не найден элемент .navbar-custom-menu. Инициализация отменена."
      );
      controlButton = null;
      buttonClickListener = null;
      return;
    }

    log.info(MODULE_SOURCE, "Модуль Запущен. Кнопка управления добавлена.");
  } catch (e) {
    log.error(MODULE_SOURCE, "Ошибка при инициализации модуля.", e);
    cleanup(); // Вызов cleanup в случае ошибки
  }
}

export function cleanup() {
  if (controlButton) {
    // 1. Удаление слушателя событий
    if (buttonClickListener) {
      controlButton.removeEventListener("click", buttonClickListener);
    }

    // 2. Удаление контейнера (родитель controlButton - ul)
    const container = controlButton.parentNode;
    if (container) {
      container.remove();
    }

    // 3. Обнуление ссылок
    controlButton = null;
    buttonClickListener = null;

    log.info(MODULE_SOURCE, "Модуль Остановлен. Элементы удалены.");
  }
}
