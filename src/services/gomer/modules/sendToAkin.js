import { AKIN_MAX_IDS, AKIN_MESSAGES } from "@utils/akin.js";
import { appendToolbarButton, createButton } from "@utils/dom.js";
import * as Log from "@utils/log.js";
import { getRequestId } from "./api.js";
import { collectRzIds } from "./rzIds.js";

export const meta = {
  title: "Відкрити в Akin",
  description:
    "Передає RZ ID, номер заявки й джерело зі сторінки source в Akin для групування",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Gomer/sendToAkin";
const BUTTON_ID = "send-to-akin-btn";
const BUTTON_TEXT = "Akin";
// Страница source: /gomer/items/source/<источник> (и /ukr/...)
const SOURCE_PAGE_REGEX = /^\/(?:ukr\/)?gomer\/items\/source\/(\d+)/;

let sendButton = null;
let resetTimer = null;

const getSourceId = () =>
  window.location.pathname.match(SOURCE_PAGE_REGEX)?.[1] ?? null;

const getUniqueIds = () => [...new Set(collectRzIds())];

const setTooltip = (text) => {
  if (!sendButton) return;
  sendButton.title = text;
  sendButton.setAttribute("aria-label", text);
};

const updateTooltip = () => {
  const count = getUniqueIds().length;
  setTooltip(
    count === 0
      ? "RZ ID на сторінці не знайдено"
      : count > AKIN_MAX_IDS
        ? `На сторінці ${count} RZ ID, Akin приймає до ${AKIN_MAX_IDS}`
        : `Відкрити ${count} RZ ID в Akin`
  );
};

/** Короткий итог на кнопке, через 3 с — обычный вид. */
const flash = (text, tooltip) => {
  if (!sendButton) return;
  sendButton.innerText = text;
  setTooltip(tooltip);
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    if (!sendButton) return;
    sendButton.innerText = BUTTON_TEXT;
    sendButton.disabled = false;
  }, 3000);
};

const handleSendAction = async (event) => {
  event.preventDefault();

  const ids = getUniqueIds();
  if (ids.length === 0) {
    flash("✕ Akin", "RZ ID на сторінці не знайдено");
    return;
  }
  if (ids.length > AKIN_MAX_IDS) {
    flash(
      "✕ Akin",
      `На сторінці ${ids.length} RZ ID, Akin приймає до ${AKIN_MAX_IDS}`
    );
    return;
  }

  const payload = {
    ids,
    taskId: getRequestId() ?? undefined,
    sourceId: getSourceId() ?? undefined,
  };

  sendButton.disabled = true;
  sendButton.innerText = "⏳ Akin";
  try {
    const result = await chrome.runtime.sendMessage({
      type: AKIN_MESSAGES.importIds,
      payload,
    });
    if (result?.ok) {
      Log.info(MODULE_SOURCE, `Передано в Akin ${ids.length} RZ ID.`, payload);
      flash("✓ Akin", `Передано в Akin: ${ids.length} RZ ID`);
    } else {
      const error = result?.error ?? "Akin не відповів";
      Log.error(MODULE_SOURCE, error);
      flash("✕ Akin", error);
    }
  } catch (e) {
    // Например, расширение обновили, а страницу Gomer ещё нет.
    Log.error(MODULE_SOURCE, "Не вдалося передати в Akin.", e);
    flash("✕ Akin", "Не вдалося передати. Оновіть сторінку Gomer.");
  }
};

export function init() {
  if (!getSourceId()) {
    Log.info(MODULE_SOURCE, "Не страница source, инициализация пропущена.");
    return;
  }
  if (sendButton || document.getElementById(BUTTON_ID)) return;

  sendButton = createButton({
    id: BUTTON_ID,
    className: "btn btn-primary",
    text: BUTTON_TEXT,
    style: { padding: "6px 9px", lineHeight: "1" },
    onClick: handleSendAction,
  });
  sendButton.addEventListener("mouseenter", updateTooltip);
  updateTooltip();

  if (!appendToolbarButton(sendButton, { groupClass: "send-to-akin-ext" })) {
    Log.error(MODULE_SOURCE, "Панель навигации не найдена.");
    sendButton = null;
    return;
  }
  Log.info(MODULE_SOURCE, "Кнопка «Akin» добавлена.");
}

export function cleanup() {
  clearTimeout(resetTimer);
  resetTimer = null;
  if (sendButton) {
    sendButton.removeEventListener("click", handleSendAction);
    sendButton.removeEventListener("mouseenter", updateTooltip);
    sendButton.parentNode?.remove();
    sendButton = null;
  }
  Log.info(MODULE_SOURCE, "Модуль остановлен.");
}
