import {
  AKIN_CHANNEL,
  AKIN_MESSAGES,
  AKIN_PROTOCOL_VERSION,
} from "@utils/akin.js";
import * as Log from "@utils/log.js";

export const meta = {
  title: "Зв'язок з Akin",
  description:
    "Передає сторінці Akin RZ ID з Gomer, а файл з Akin — у форму Krusty",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Akin/bridge";
/** Сколько ждать ответа страницы на пересланное сообщение. */
const REPLY_TIMEOUT_MS = 5000;

/** requestId → resolve: ответы страницы на пересланные сообщения. */
const pendingReplies = new Map();
let active = false;

const isAppMessage = (data) =>
  data &&
  typeof data === "object" &&
  data.channel === AKIN_CHANNEL &&
  data.from === "app" &&
  typeof data.type === "string";

const postToPage = (message) => {
  window.postMessage(message, window.location.origin);
};

/** Сообщения от страницы Akin. */
const handlePageMessage = (event) => {
  if (event.source !== window || event.origin !== window.location.origin) {
    return;
  }
  const data = event.data;
  if (!isAppMessage(data)) return;

  if (data.requestId && pendingReplies.has(data.requestId)) {
    pendingReplies.get(data.requestId)(data);
    pendingReplies.delete(data.requestId);
  }

  if (data.type === "ready") {
    // Service worker ждёт этого, когда сам открыл вкладку Akin.
    chrome.runtime.sendMessage({ type: AKIN_MESSAGES.ready }).catch(() => {});
  }

  if (data.type === "send-to-krusty") sendToKrusty(data);
};

const toPage = (type, requestId, payload) => ({
  channel: AKIN_CHANNEL,
  from: "extension",
  version: AKIN_PROTOCOL_VERSION,
  type,
  requestId,
  payload,
});

/**
 * Akin просит заполнить форму Krusty. Сразу подтверждаем приём (так Akin
 * знает, что расширение есть), итог присылаем, когда Krusty ответит.
 */
const sendToKrusty = (data) => {
  postToPage(toPage("send-to-krusty:received", data.requestId));
  chrome.runtime
    .sendMessage({ type: AKIN_MESSAGES.sendToKrusty, payload: data.payload })
    .then((result) => result ?? { ok: false, error: "Розширення не відповіло" })
    .catch(() => ({
      ok: false,
      error: "Розширення оновлено. Оновіть вкладку Akin і спробуйте ще раз.",
    }))
    .then((result) => {
      postToPage(toPage("send-to-krusty:result", data.requestId, result));
    });
};

/** Пересылает сообщение странице и ждёт ответ с тем же requestId. */
const forwardToPage = (message) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      pendingReplies.delete(message.requestId);
      resolve(null);
    }, REPLY_TIMEOUT_MS);
    pendingReplies.set(message.requestId, (reply) => {
      clearTimeout(timer);
      resolve(reply);
    });
    postToPage(message);
  });

/** Сообщения от service worker. */
const handleRuntimeMessage = (message, _sender, sendResponse) => {
  if (message?.type !== AKIN_MESSAGES.forward) return false;
  forwardToPage(message.message).then((reply) => sendResponse({ reply }));
  return true; // ответ асинхронный
};

export function init() {
  if (active) return;
  active = true;
  window.addEventListener("message", handlePageMessage);
  chrome.runtime.onMessage.addListener(handleRuntimeMessage);

  // Страница могла сообщить «ready» раньше, чем загрузился content script.
  postToPage({
    channel: AKIN_CHANNEL,
    from: "extension",
    version: AKIN_PROTOCOL_VERSION,
    type: "ping",
  });
  Log.info(MODULE_SOURCE, "Зв'язок з Akin запущено.");
}

export function cleanup() {
  if (!active) return;
  active = false;
  window.removeEventListener("message", handlePageMessage);
  chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
  pendingReplies.clear();
  Log.info(MODULE_SOURCE, "Зв'язок з Akin зупинено.");
}
