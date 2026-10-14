import * as Log from "@utils/log.js";
import { observeMutations } from "@utils/observer.js";

const topSellers = [
  "«ISP»",
  "WomanClub",
  "DRS",
  "KaraMix",
  "MetroCarryStyle",
  "Sport-Team-V",
  "INT",
  "Айзек",
  "UrbanFit",
  "Take a step",
  "SC adidas Ukraine",
  "AgoraIntertop",
  "MDF",
  "All4Sport",
  "New Balance",
  "D.O.O",
  "TOP OG",
  "Несамовите",
  "Jasper",
  "ShuZik",
  "DOAK",
  "LAMA-SHOP",
  "TightsStore",
  "Барви тіла",
  "EXCLUSIVITY",
  "My Baggage",
  "opsale",
  "MARITIM",
  "AmTour",
  "3a 5minut",
  "Lovelitta",
  "DNS Underwear",
  "kidsDM",
  "ELMASTOREUA",
  "TERMOPROX",
  "Rensmo",
  "Be in fashion",
  "Smile Sun",
  "WearZone",
  "COZ",
  "Inspired by Rabbits",
  "Nikshopik",
  "TanHats",
  "VsimShapki",
  "Ласточка",
  "JUST TRY",
  "DiMasha",
  "HAMSTER Co",
  "KD Toys",
  "COLIN'S",
  "BigOns",
  "Сappo (78086)",
  "Mamba24Ever",
  "LVNS",
  "Secret & Myster",
  "American World",
  "Buffer",
  "Athletic Team",
  "NikiShop",
  "Zenviro",
];

export const meta = {
  title: "Підсвічувати топ продавців",
  description: "Підсвічує панель, якщо вибраний продавець зі списку топ",
  defaultEnabled: true,
};

const MODULE_SOURCE = "Gomer/topSellers";
const HIGHLIGHT_COLOR = "#6bd5c6";

// Откуда читаем выбранного продавца (сам контейнер select2, не вложенный span —
// внутри него кнопка очистки "×" и текст продавца)
const SOURCE_SELECTOR = "#select2-w0-container";
const CLEAR_SELECTOR = ".select2-selection__clear";
// Что подсвечиваем
const TARGET_SELECTOR =
  "body > div.wrapper > header > nav > ul.nav.navbar-nav.btn-group.nav-group.nav-groupdefault > span > span.selection > span";

const DEBOUNCE_DELAY = 100;

let observer = null;

/**
 * Проверяет, содержит ли текст название продавца из списка топ.
 * @param {string} text
 * @returns {boolean}
 */
const isTopSeller = (text) => {
  const value = (text || "").trim();
  if (!value) {
    return false;
  }
  return topSellers.some((seller) => value.includes(seller));
};

/**
 * Возвращает имя выбранного продавца.
 * Внутри контейнера select2 есть кнопка очистки "×", поэтому её исключаем.
 * @returns {string}
 */
const getSelectedSeller = () => {
  const container = document.querySelector(SOURCE_SELECTOR);
  if (!container) {
    return "";
  }

  const clone = container.cloneNode(true);
  clone.querySelector(CLEAR_SELECTOR)?.remove();

  const text = (clone.textContent || "").trim();
  // Фолбэк: select2 дублирует выбранное значение в атрибут title
  return text || (container.getAttribute("title") || "").trim();
};

/**
 * Применяет/снимает подсветку в зависимости от выбранного продавца.
 */
const applyHighlight = () => {
  const target = document.querySelector(TARGET_SELECTOR);
  if (!target) {
    return;
  }

  if (isTopSeller(getSelectedSeller())) {
    target.style.backgroundColor = HIGHLIGHT_COLOR;
  } else {
    target.style.backgroundColor = "";
  }
};

export function init() {
  applyHighlight();

  observer = observeMutations(document.body, applyHighlight, {
    config: {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["title"],
    },
    delay: DEBOUNCE_DELAY,
  });

  Log.info(MODULE_SOURCE, "Підсвічування топ продавців увімкнено.");
}

export function cleanup() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }

  const target = document.querySelector(TARGET_SELECTOR);
  if (target) {
    target.style.backgroundColor = "";
  }

  Log.info(MODULE_SOURCE, "Підсвічування топ продавців вимкнено.");
}
