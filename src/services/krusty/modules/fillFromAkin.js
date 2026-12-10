import { KRUSTY_BRING_HASH, KRUSTY_MESSAGES } from "@utils/akin.js";
import * as Log from "@utils/log.js";

export const meta = {
  title: "Форма з Akin",
  description:
    "Заповнює флоу, номер заявки в Lisa і файл, передані з Akin. «Добавить задание» натискаєте ви",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Krusty/fillFromAkin";
/** Сколько ждать, пока Vue отрисует форму. */
const FORM_TIMEOUT_MS = 15_000;
/** Сколько ждать пункт в меню «Флоу». */
const MENU_TIMEOUT_MS = 5000;
const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const LABELS = {
  flow: "Флоу",
  task: "Номер заявки в Lisa",
};

let active = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Ждёт, пока `find()` вернёт значение; null — не дождались. */
async function waitFor(find, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = find();
    if (value) return value;
    await sleep(100);
  }
  return null;
}

/** Текст без звёздочки обязательного поля и лишних пробелов. */
const normalize = (text) =>
  (text ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Поле Vuetify по тексту подписи. id вида `input-N` Vuetify раздаёт по
 * порядку, поэтому на них не опираемся.
 */
function findInputByLabel(label) {
  const wanted = normalize(label);
  for (const el of document.querySelectorAll(".v-field-label")) {
    if (normalize(el.textContent) === wanted) {
      const input = el.closest(".v-input")?.querySelector("input");
      if (input) return input;
    }
  }
  return null;
}

/** Значение через нативный setter и событие `input`, иначе Vue не заметит. */
function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  ).set;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const selectedFlow = (input) =>
  normalize(
    input.closest(".v-field")?.querySelector(".v-autocomplete__selection")
      ?.textContent
  );

/** Выбор пункта в v-autocomplete «Флоу»: ввести текст и кликнуть пункт. */
async function selectFlow(input, flow) {
  const wanted = normalize(flow);
  if (selectedFlow(input) === wanted) return true;

  input.focus();
  input
    .closest(".v-field")
    ?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  setInputValue(input, flow);

  const item = await waitFor(
    () =>
      [
        ...document.querySelectorAll(".v-overlay-container .v-list-item"),
      ].find(
        (el) =>
          normalize(
            el.querySelector(".v-list-item-title")?.textContent ??
              el.textContent
          ) === wanted
      ),
    MENU_TIMEOUT_MS
  );
  if (!item) return false;
  item.click();

  return Boolean(
    await waitFor(() => selectedFlow(input) === wanted, MENU_TIMEOUT_MS)
  );
}

function base64ToFile({ name, base64 }) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type: XLSX_TYPE });
}

/** Прикрепляет файлы к полю загрузки (vue-upload-component). */
function attachFiles(fileInput, files) {
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(base64ToFile(file));
  fileInput.files = transfer.files;
  fileInput.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Заполняет форму: флоу, номер заявки, файлы. Форму не отправляет. */
async function fill(payload) {
  const flow = typeof payload?.flow === "string" ? payload.flow : "";
  const files = Array.isArray(payload?.files) ? payload.files : [];
  if (!flow || files.length === 0) {
    return { ok: false, error: "Akin не передав флоу або файл" };
  }

  if (!window.location.hash.startsWith(KRUSTY_BRING_HASH)) {
    window.location.hash = KRUSTY_BRING_HASH;
  }

  const flowInput = await waitFor(
    () => findInputByLabel(LABELS.flow),
    FORM_TIMEOUT_MS
  );
  if (!flowInput) {
    return { ok: false, error: "Не знайдено форму Krusty (поле «Флоу»)" };
  }

  if (!(await selectFlow(flowInput, flow))) {
    return { ok: false, error: `У «Флоу» немає пункту «${flow}»` };
  }

  if (payload.taskId) {
    const taskInput = await waitFor(
      () => findInputByLabel(LABELS.task),
      FORM_TIMEOUT_MS
    );
    if (!taskInput) {
      return { ok: false, error: "Не знайдено поле «Номер заявки в Lisa»" };
    }
    setInputValue(taskInput, String(payload.taskId));
  }

  const fileInput = document.querySelector(
    '.file-uploads input[type="file"], input[type="file"][name="file"]'
  );
  if (!fileInput) {
    return { ok: false, error: "Не знайдено поле для файлу в Krusty" };
  }
  attachFiles(fileInput, files);

  Log.info(
    MODULE_SOURCE,
    `Форму заповнено: ${flow}, заявка ${payload.taskId ?? "—"}, файлів ${files.length}.`
  );
  return { ok: true };
}

const handleMessage = (message, _sender, sendResponse) => {
  if (message?.type !== KRUSTY_MESSAGES.fill) return false;
  fill(message.payload)
    .catch((err) => {
      Log.error(MODULE_SOURCE, "Помилка заповнення форми:", err);
      return { ok: false, error: "Не вдалося заповнити форму Krusty" };
    })
    .then(sendResponse);
  return true; // ответ асинхронный
};

export function init() {
  if (active) return;
  active = true;
  chrome.runtime.onMessage.addListener(handleMessage);
  // Service worker ждёт этого, когда сам открыл вкладку Krusty.
  chrome.runtime.sendMessage({ type: KRUSTY_MESSAGES.ready }).catch(() => {});
  Log.info(MODULE_SOURCE, "Заповнення форми з Akin запущено.");
}

export function cleanup() {
  if (!active) return;
  active = false;
  chrome.runtime.onMessage.removeListener(handleMessage);
  Log.info(MODULE_SOURCE, "Заповнення форми з Akin зупинено.");
}
