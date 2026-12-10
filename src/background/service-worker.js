/**
 * Background Script (Service Worker)
 * Посредник между Popup и Content Scripts
 */

import {
  AKIN_CHANNEL,
  AKIN_MESSAGES,
  AKIN_PROTOCOL_VERSION,
  AKIN_TAB_PATTERN,
  AKIN_URL,
  KRUSTY_BRING_URL,
  KRUSTY_MESSAGES,
  KRUSTY_TAB_PATTERN,
} from "@utils/akin.js";
import * as log from "@utils/log.js";

const SOURCE = "Background";

/**
 * Обрабатывает сообщения от Popup
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  log.debug(SOURCE, "Получено сообщение:", message);

  if (message.type === "SETTINGS_UPDATED") {
    const { serviceName, moduleName, isEnabled } = message.payload;

    log.info(
      SOURCE,
      `Получено обновление настроек: ${serviceName}/${moduleName} = ${isEnabled}`
    );

    // Отправляем команду на активную вкладку
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(
          tabs[0].id,
          {
            type: "TOGGLE_MODULE",
            payload: { moduleName, isEnabled },
          },
          (_response) => {
            if (chrome.runtime.lastError) {
              log.error(
                SOURCE,
                "Ошибка отправки сообщения:",
                chrome.runtime.lastError
              );
            } else {
              log.info(SOURCE, "Команда успешно отправлена на вкладку");
            }
          }
        );
      }
    });
    sendResponse({ success: true });
  }

  if (message.type === "OPEN_TABS_REQUEST") {
    const links = message.links || [];

    links.forEach((link) => {
      chrome.tabs.create({ url: link, active: true });
    });

    sendResponse({ status: "TABS_CREATED", count: links.length });
  }

  return true; // Асинхронный ответ
});

// --- Akin: RZ ID из Gomer в Akin, файл из Akin в Krusty ---

/** Сколько ждать готовности новой вкладки (может понадобиться вход). */
const TAB_READY_TIMEOUT_MS = 120_000;

/** tabId → resolve: ждём «ready» от вкладки, которую открыли сами. */
const readyWaiters = new Map();

const waitForTabReady = (tabId) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      readyWaiters.delete(tabId);
      resolve(false);
    }, TAB_READY_TIMEOUT_MS);
    readyWaiters.set(tabId, () => {
      clearTimeout(timer);
      readyWaiters.delete(tabId);
      resolve(true);
    });
  });

/** Пересылает сообщение странице Akin; null — некому ответить. */
const forwardToAkin = async (tabId, message) => {
  try {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: AKIN_MESSAGES.forward,
      message,
    });
    return response?.reply ?? null;
  } catch {
    // На вкладке нет content script: открыта до установки/обновления расширения.
    return null;
  }
};

const focusTab = async (tab) => {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
};

const akinResult = (reply) => {
  if (reply?.type === "import-ids:accepted") {
    return { ok: true, count: reply.payload?.count };
  }
  if (reply?.type === "import-ids:rejected") {
    return { ok: false, error: reply.payload?.error ?? "Akin не прийняв ID" };
  }
  return {
    ok: false,
    error: "Akin не відповідає. Оновіть вкладку Akin і спробуйте ще раз.",
  };
};

/** Находит или открывает вкладку Akin и передаёт ей ID. */
const sendIdsToAkin = async (payload) => {
  const message = {
    channel: AKIN_CHANNEL,
    from: "extension",
    version: AKIN_PROTOCOL_VERSION,
    type: "import-ids",
    requestId: crypto.randomUUID(),
    payload,
  };

  const [existing] = await chrome.tabs.query({ url: AKIN_TAB_PATTERN });
  if (existing) {
    await focusTab(existing);
    return akinResult(await forwardToAkin(existing.id, message));
  }

  const tab = await chrome.tabs.create({ url: AKIN_URL, active: true });
  if (!(await waitForTabReady(tab.id))) {
    return {
      ok: false,
      error: "Akin не відкрився. Увійдіть в Akin і спробуйте ще раз.",
    };
  }
  return akinResult(await forwardToAkin(tab.id, message));
};

/** Просит content script Krusty заполнить форму; null — некому ответить. */
const fillKrusty = async (tabId, payload) => {
  try {
    return await chrome.tabs.sendMessage(tabId, {
      type: KRUSTY_MESSAGES.fill,
      payload,
    });
  } catch {
    // На вкладке нет content script: открыта до установки/обновления расширения.
    return null;
  }
};

const openKrustyAndFill = async (payload) => {
  const tab = await chrome.tabs.create({ url: KRUSTY_BRING_URL, active: true });
  if (!(await waitForTabReady(tab.id))) {
    return {
      ok: false,
      error: "Krusty не відкрився. Увійдіть у Gomer і спробуйте ще раз.",
    };
  }
  return (
    (await fillKrusty(tab.id, payload)) ?? {
      ok: false,
      error: "Krusty не відповідає. Оновіть вкладку Krusty.",
    }
  );
};

/**
 * Находит вкладку Krusty (лучше уже с формой загрузки) или открывает её и
 * передаёт флоу, номер заявки и файлы. Форму отправляет пользователь.
 */
const sendFileToKrusty = async (payload) => {
  const tabs = await chrome.tabs.query({ url: KRUSTY_TAB_PATTERN });
  const existing =
    tabs.find((tab) => tab.url?.includes("#/krusty/bring")) ??
    tabs.find((tab) => tab.url?.includes("#/krusty"));
  if (!existing) return openKrustyAndFill(payload);

  await focusTab(existing);
  const result = await fillKrusty(existing.id, payload);
  // Старая вкладка без content script — открываем новую.
  return result ?? openKrustyAndFill(payload);
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (
    message?.type === AKIN_MESSAGES.ready ||
    message?.type === KRUSTY_MESSAGES.ready
  ) {
    const tabId = sender.tab?.id;
    if (tabId !== undefined) readyWaiters.get(tabId)?.();
    return false;
  }

  if (message?.type === AKIN_MESSAGES.sendToKrusty) {
    sendFileToKrusty(message.payload)
      .then(sendResponse)
      .catch((err) => {
        log.error(SOURCE, "Ошибка передачи в Krusty:", err);
        sendResponse({ ok: false, error: "Не вдалося передати файл у Krusty" });
      });
    return true; // ответ асинхронный
  }

  if (message?.type === AKIN_MESSAGES.importIds) {
    sendIdsToAkin(message.payload)
      .then(sendResponse)
      .catch((err) => {
        log.error(SOURCE, "Ошибка передачи в Akin:", err);
        sendResponse({ ok: false, error: "Не вдалося передати в Akin" });
      });
    return true; // ответ асинхронный
  }

  return false;
});

/**
 * Обработчик установки расширения
 */
chrome.runtime.onInstalled.addListener((details) => {
  log.info(
    SOURCE,
    "Расширение установлено/обновлено. Инициализация модулей..."
  );
  if (details.reason === "install") {
    log.info(SOURCE, "Расширение установлено");
  } else if (details.reason === "update") {
    log.info(SOURCE, "Расширение обновлено");
  }
});

log.info(SOURCE, "Service Worker запущен");
