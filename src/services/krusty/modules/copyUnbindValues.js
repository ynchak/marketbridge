import { copyText } from "@utils/clipboard.js";
import { createButton } from "@utils/dom.js";
import * as Log from "@utils/log.js";

export const meta = {
  title: "Скопіювати не прив'язані значення",
  description: "",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Krusty/copyUnbindValues";
const BUTTON_ID = "copy-unbind-values-btn";

/**
 * Логика сбора данных и копирования
 */
async function handleCopyAction() {
  const rows = document.querySelectorAll("tbody tr");
  const result = [];

  rows.forEach((row) => {
    const cells = row.querySelectorAll("td");

    // Проверяем наличие минимум 3 колонок
    if (cells.length >= 3) {
      const leftCell = cells[1];
      const rightCell = cells[2];

      // Проверка на пустоту (нет выбранного элемента и пустой инпут)
      const hasSelectedValue = rightCell.querySelector(".v-list-item-title");
      const input = rightCell.querySelector("input");
      const isInputEmpty = input
        ? input.value === "" || !input.value.trim()
        : true;

      if (!hasSelectedValue && isInputEmpty) {
        const text = leftCell.innerText.trim();
        if (text) result.push(text);
      }
    }
  });

  if (result.length > 0) {
    if (await copyText(result.join("\n"))) {
      Log.info(MODULE_SOURCE, `Скопировано ${result.length} значений.`);
    } else {
      Log.error(MODULE_SOURCE, "Ошибка при копировании в буфер обмена.");
    }
  } else {
    Log.info(MODULE_SOURCE, "Все поля заполнены, нечего копировать.");
  }
}

/**
 * Создание и добавление кнопки в интерфейс
 */
function initializeButtons() {
  if (document.getElementById(BUTTON_ID)) return;

  const btn = createButton({
    id: BUTTON_ID,
    text: "📋 Скопировать пустые",
    // Стили под плавающую кнопку
    style: {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      zIndex: "9999",
      padding: "10px 15px",
      backgroundColor: "#1867c0", // Цвет Vuetify Primary
      color: "white",
      border: "none",
      borderRadius: "4px",
      cursor: "pointer",
      boxShadow: "0 2px 5px rgba(0,0,0,0.3)",
      fontWeight: "bold",
    },
    onClick: handleCopyAction,
  });

  document.body.appendChild(btn);
}

/**
 * Удаление кнопки
 */
function cleanupButtons() {
  const btn = document.getElementById(BUTTON_ID);
  if (btn) {
    btn.remove();
  }
}

export function init() {
  try {
    initializeButtons();
    Log.info(MODULE_SOURCE, `Модуль ${MODULE_SOURCE} Запущен.`);
  } catch (e) {
    Log.error(MODULE_SOURCE, "Ошибка при инициализации.", e);
    cleanup();
  }
}

export function cleanup() {
  cleanupButtons();
  Log.info(MODULE_SOURCE, `Модуль ${MODULE_SOURCE} Остановлен.`);
}
