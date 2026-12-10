/**
 * Общее для связи с Akin (сервис подготовки файла для Krusty).
 * Протокол: docs/extension-bridge-plan.md в репозитории Akin (ccc-app).
 */

export const AKIN_URL = "https://ccc-app-brown.vercel.app/";
export const AKIN_TAB_PATTERN = "https://ccc-app-brown.vercel.app/*";

/** Обёртка сообщений между страницей Akin и расширением. */
export const AKIN_CHANNEL = "akin";
export const AKIN_PROTOCOL_VERSION = 1;

/** Сколько ID Akin принимает за одну загрузку. */
export const AKIN_MAX_IDS = 100;

/** Типы сообщений расширения (между content scripts и service worker). */
export const AKIN_MESSAGES = {
  /** Gomer → service worker: передать ID в Akin. */
  importIds: "AKIN_IMPORT_IDS",
  /** service worker → content script Akin: переслать сообщение странице. */
  forward: "AKIN_FORWARD",
  /** content script Akin → service worker: страница Akin готова. */
  ready: "AKIN_READY",
  /** content script Akin → service worker: заполнить форму Krusty. */
  sendToKrusty: "AKIN_SEND_TO_KRUSTY",
};

/** Форма загрузки файла в Krusty. */
export const KRUSTY_BRING_URL =
  "https://gomer.rozetka.company/gomerApp/#/krusty/bring";
export const KRUSTY_BRING_HASH = "#/krusty/bring";
export const KRUSTY_TAB_PATTERN = "https://gomer.rozetka.company/gomerApp/*";

/** Сообщения между service worker и content script Krusty. */
export const KRUSTY_MESSAGES = {
  /** service worker → Krusty: заполнить форму (флоу, номер заявки, файл). */
  fill: "KRUSTY_FILL_FROM_AKIN",
  /** content script Krusty → service worker: модуль заполнения готов. */
  ready: "KRUSTY_READY",
};
