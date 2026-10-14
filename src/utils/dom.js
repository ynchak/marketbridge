/**
 * Общие DOM-утилиты для модулей Content Scripts.
 * Убирают повторяющийся код создания кнопок и вставки их в панель навигации.
 */

// Стандартный селектор панели навигации на страницах сервисов
export const TOOLBAR_MENU_SELECTOR = ".navbar-custom-menu";

/**
 * Создаёт кнопку с настройками и обработчиком клика.
 * @param {Object} options
 * @param {string} [options.id]            - id кнопки (для проверки дублирования)
 * @param {string} options.text            - текст на кнопке
 * @param {string} [options.className]     - классы через пробел
 * @param {Object} [options.style]         - объект инлайн-стилей
 * @param {(event: Event) => void} [options.onClick] - обработчик клика
 * @returns {HTMLButtonElement}
 */
export function createButton({ id, text, className, style, onClick }) {
  const button = document.createElement("button");

  if (id) {
    button.id = id;
  }
  if (className) {
    button.classList.add(...className.split(" ").filter(Boolean));
  }
  if (style) {
    Object.assign(button.style, style);
  }

  button.innerText = text;

  if (onClick) {
    button.addEventListener("click", onClick);
  }

  return button;
}

/**
 * Оборачивает кнопку в <ul>-группу навигации.
 * @param {HTMLElement} button
 * @param {string} [extraClass] - дополнительный класс группы (например, для поиска/очистки)
 * @returns {HTMLUListElement}
 */
export function createToolbarGroup(button, extraClass = "") {
  const ul = document.createElement("ul");
  ul.className = [
    "nav",
    "navbar-nav",
    "btn-group",
    "nav-group",
    extraClass,
  ]
    .filter(Boolean)
    .join(" ");
  ul.appendChild(button);
  return ul;
}

/**
 * Вставляет кнопку в панель навигации перед меню.
 * @param {HTMLElement} button
 * @param {Object} [options]
 * @param {string} [options.menuSelector] - селектор панели навигации
 * @param {string} [options.groupClass]   - дополнительный класс <ul>-группы
 * @returns {boolean} true, если кнопка была вставлена
 */
export function appendToolbarButton(
  button,
  { menuSelector = TOOLBAR_MENU_SELECTOR, groupClass = "" } = {}
) {
  const navMenu = document.querySelector(menuSelector);
  if (!navMenu || !navMenu.parentNode) {
    return false;
  }

  navMenu.parentNode.insertBefore(createToolbarGroup(button, groupClass), navMenu);
  return true;
}

/**
 * Вставляет узел сразу после опорного узла.
 * @param {Node} referenceNode
 * @param {Node} node
 */
export function insertAfter(referenceNode, node) {
  referenceNode.parentNode.insertBefore(node, referenceNode.nextSibling);
}
