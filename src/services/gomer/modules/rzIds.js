/**
 * Общий сбор RZ ID со страницы Gomer.
 * Используется модулями fillTask и copyRzIds.
 * Не модуль (нет init/cleanup) — discoverModules его пропускает.
 */

const RZ_ID_ITEM_SELECTOR = "tr.sync-sources li";
const RZ_ID_REGEX = /RZ ID:\s*(\d+)/i;

/**
 * Собирает все RZ ID со страницы (в порядке появления, с повторами).
 * @param {ParentNode} [root=document]
 * @returns {string[]}
 */
export function collectRzIds(root = document) {
  const ids = [];

  for (const li of root.querySelectorAll(RZ_ID_ITEM_SELECTOR)) {
    const match = li.textContent.match(RZ_ID_REGEX);
    if (match) {
      ids.push(match[1]);
    }
  }

  return ids;
}
