// src/services/sf/modules/copyTable.js
import { copyText } from "@utils/clipboard.js";
import { appendToolbarButton, createButton } from "@utils/dom.js";
import * as Log from "@utils/log.js";

export const meta = {
  title: "Додати кнопки да сторінку конструктор умов",
  description: "",
  defaultEnabled: true,
};

const MODULE_SOURCE = "SF/copyTable";
const TABLE_BODY_SELECTOR = "#smart-folder-container tbody";
const MENU_SELECTOR = ".navbar-custom-menu";

let createdButtons = []; // Для хранения всех созданных кнопок

// --- КОНФИГУРАЦИИ КОПИРОВАНИЯ ---

const writeClipboard = async (text, successMessage) => {
  if (await copyText(text)) {
    Log.info(MODULE_SOURCE, `Успешно скопировано ${successMessage}`);
  } else {
    Log.error(MODULE_SOURCE, "Не удалось скопировать в буфер обмена.");
  }
};

// 1. Копировать только уникальные значения (Джерела)
const copyUniqueSourcesHandler = (head, data) => {
  const unique = [
    ...new Set(data.flatMap((item) => Object.values(item)).filter(Boolean)),
  ];
  writeClipboard(
    [head, ...unique].join("\n"),
    `${unique.length} унікальних елементів.`
  );
};

// 2. Копировать строки (tab-separated). Конфиги различаются лишь подписью.
const copyRowsHandler = (label) => (head, data) => {
  const rows = data.map((item) => Object.values(item).join("\t"));
  writeClipboard([head, ...rows].join("\n"), `${rows.length} ${label}`);
};

const COPY_CONFIGS = [
  {
    title: "Копіювати ID і Джерела",
    head: "id\tsource",
    fields: ["1", "sync_source_id"], // '1' = ID
    handler: copyRowsHandler("строк ID и Джерел."),
    styleClass: "btn-info",
  },
  {
    title: "Копіювати Джерела (Унікальні)",
    head: "source",
    fields: ["sync_source_id"],
    handler: copyUniqueSourcesHandler,
    styleClass: "btn-warning",
  },
  {
    title: "Копіювати всю таблицю",
    head: [
      "id",
      "sync_source_id",
      "article",
      "title",
      "sell_status",
      "upload_status",
      "group",
      "category",
      "seller",
      "producer",
    ].join("\t"),
    fields: [
      "1",
      "sync_source_id",
      "article",
      "title",
      "sell_status",
      "upload_status",
      "group",
      "category",
      "seller",
      "producer",
    ],
    handler: copyRowsHandler("строк полной таблицы."),
    styleClass: "btn-success",
  },
];

// --- Вспомогательные функции для DOM и данных ---

/**
 * Извлекает данные из таблицы, основываясь на заданных полях (data-col-seq).
 */
const getColumns = (fields) => {
  const tbody = document.querySelector(TABLE_BODY_SELECTOR);
  if (!tbody) {
    Log.error(
      MODULE_SOURCE,
      `Не найден tbody по селектору: ${TABLE_BODY_SELECTOR}`
    );
    return [];
  }

  const trs = Array.from(tbody.querySelectorAll("tr"));

  const result = trs.map((tr) => {
    const tds = tr.querySelectorAll("td");
    const line = {};

    for (const td of tds) {
      const attr = td.getAttribute("data-col-seq");
      if (fields.includes(attr)) {
        const prop = attr === "1" ? "id" : attr;

        let content = td.innerHTML;
        // Применяем логику обрезки, если это не ID и не один из коротких списков полей
        if (prop !== "id" && fields.length > 2) {
          content = content.split("/")[0].trim();
        }

        line[prop] = content;
      }
    }

    // Гарантируем правильный порядок полей для Object.values
    const finalLine = {};
    fields.forEach((field) => {
      const prop = field === "1" ? "id" : field;
      finalLine[prop] = line[prop] || "";
    });

    return finalLine;
  });

  return result;
};

/**
 * Обрабатывает клик по кнопке копирования.
 */
const copyColuns = (head, fields, handler) => {
  const data = getColumns(fields);
  if (data.length > 0) {
    handler(head, data);
  } else {
    Log.warn(
      MODULE_SOURCE,
      "Невозможно скопировать: таблица пуста или не найдена."
    );
  }
};

/**
 * Создает кнопку и добавляет ее на панель.
 */
const createButtonOnPanel = (config) => {
  const { title, head, fields, handler, styleClass } = config;

  // Используем замыкание для передачи head, fields и handler
  const button = createButton({
    className: `btn ${styleClass}`,
    text: title,
    onClick: () => copyColuns(head, fields, handler),
  });

  const navMenu = document.querySelector(MENU_SELECTOR);
  if (!navMenu) {
    Log.error(MODULE_SOURCE, `Не найден элемент меню: ${MENU_SELECTOR}`);
    return null;
  }

  if (!appendToolbarButton(button, { groupClass: "copy-table-ext" })) {
    return null;
  }

  return button;
};

/**
 * Динамическое создание всех кнопок из конфигурации.
 */
const initializeButtons = () => {
  cleanupButtons();

  COPY_CONFIGS.forEach((config) => {
    const button = createButtonOnPanel(config);
    if (button) {
      createdButtons.push(button);
    }
  });

  if (createdButtons.length > 0) {
    Log.info(
      MODULE_SOURCE,
      `Успешно добавлено ${createdButtons.length} кнопок копирования.`
    );
  } else {
    Log.warn(
      MODULE_SOURCE,
      "Не удалось добавить кнопки. Возможно, не найдено меню."
    );
  }
};

const cleanupButtons = () => {
  createdButtons.forEach((button) => {
    // Удаляем контейнер (UL) из DOM
    if (button.parentNode) {
      button.parentNode.remove();
    }
  });
  createdButtons = [];
};

// --- Функции Жизненного Цикла ---

export function init() {
  try {
    // Просто запускаем инициализацию кнопок один раз
    initializeButtons();

    Log.info(MODULE_SOURCE, "Модуль Copy Table Запущен.");
  } catch (e) {
    Log.error(MODULE_SOURCE, "Ошибка при инициализации.", e);
    cleanup();
  }
}

export function cleanup() {
  // Удаление кнопок из DOM
  cleanupButtons();

  Log.info(MODULE_SOURCE, "Модуль Copy Table Остановлен. Кнопки удалены.");
}
