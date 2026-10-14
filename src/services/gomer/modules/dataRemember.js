import * as Log from "@utils/log.js";
import { observeMutations } from "@utils/observer.js";

export const meta = {
  title: "Пам'ятати налаштовані фільтри",
  description:
    "При переході по вкладкам зберігаються фільтри, id, bpm_number, category_id",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Gomer/DataRemember";

// Список всех ТОЧНЫХ ключей, которые нужно синхронизировать
const SYNCHRONIZED_KEYS = [
  "ItemSearch[id]",
  "ItemSearch[bpm_number]",
  "rz_category_id",
];

let observer = null;
const DEBOUNCE_DELAY = 100; // Задержка для предотвращения чрезмерного количества обновлений

// --- Вспомогательные функции ---

/**
 * Определяет, является ли ключ одним из трех требуемых синхронизируемых параметров.
 */
const isSynchronizedKey = (key) => {
  return SYNCHRONIZED_KEYS.includes(key);
};

/**
 * Получает только требуемые параметры из адресной строки.
 */
const getSearchParameters = () => {
  const params = new URLSearchParams(window.location.search);
  const searchParams = {};

  for (const [key, value] of params.entries()) {
    if (isSynchronizedKey(key) && value) {
      searchParams[key] = value;
    }
  }
  return searchParams;
};

/**
 * Основная функция обновления ссылок на панели инструментов.
 */
const updateLinks = () => {
  const links = Array.from(document.querySelectorAll("#toolbar .pull-left a"));
  const searchParams = getSearchParameters();

  if (links.length === 0) {
    // Логируем, только если ссылки нужны, но не найдены
    // Log.warn(MODULE_SOURCE, 'Не найдены ссылки для обновления.');
    return;
  }

  links.forEach((a) => {
    const url = new URL(a.href);
    const urlParams = url.searchParams;

    // 1. Очистка: Удаляем все старые синхронизированные параметры
    const keysToDelete = [];
    urlParams.forEach((_value, key) => {
      if (isSynchronizedKey(key)) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((key) => {
      urlParams.delete(key);
    });

    // 2. Добавление: Добавляем новые параметры из текущего URL
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value) {
        urlParams.set(key, value);
      }
    });

    a.href = url.toString();
  });

  if (Object.keys(searchParams).length > 0) {
    Log.info(
      MODULE_SOURCE,
      `Ссылки обновлены с параметрами: ${JSON.stringify(searchParams)}`
    );
  } else {
    Log.info(
      MODULE_SOURCE,
      "Ссылки очищены, синхронизируемые параметры в URL не найдены."
    );
  }
};

// --- Функции Жизненного Цикла ---

export function init() {
  const targetNode = document.body; // Мониторим все тело документа или конкретный контейнер

  if (!targetNode) {
    Log.error(
      MODULE_SOURCE,
      "Невозможно запустить Observer, целевой узел не найден."
    );
    return;
  }

  try {
    // 1. Создание и запуск наблюдателя (с троттлингом)
    observer = observeMutations(targetNode, updateLinks, {
      config: { childList: true, subtree: true, attributes: false },
      delay: DEBOUNCE_DELAY,
    });

    // 2. Первоначальный запуск
    updateLinks();

    Log.info(
      MODULE_SOURCE,
      `Модуль DataRemember Запущен. MutationObserver активен.`
    );
  } catch (e) {
    Log.error(MODULE_SOURCE, "Ошибка при инициализации Observer.", e);
    cleanup();
  }
}

export function cleanup() {
  // 1. Отключение наблюдателя
  if (observer) {
    observer.disconnect();
    observer = null;
    Log.info(MODULE_SOURCE, "MutationObserver отключен.");
  }

  // 2. Очистка ссылок (возвращаем их в чистое состояние)
  const links = Array.from(document.querySelectorAll("#toolbar .pull-left a"));
  links.forEach((a) => {
    const url = new URL(a.href);
    const urlParams = url.searchParams;

    const keysToDelete = [];
    urlParams.forEach((_value, key) => {
      if (isSynchronizedKey(key)) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((key) => {
      urlParams.delete(key);
    });

    a.href = url.toString();
  });

  Log.info(MODULE_SOURCE, "Модуль DataRemember Остановлен. Ссылки очищены.");
}
