import * as Log from "@utils/log.js";

export const meta = {
  title: "Фікс панели",
  description: "",
  defaultEnabled: false,
};

const MODULE_SOURCE = "Gomer/uiFixes";

// Селекторы
const AFFIX_TOP_SELECTOR = ".affix-top";
const TOOLBAR_ID = "#toolbar";

let adoptedStyleSheet = null;

const applyAffixFix = () => {
  const titlePrice = document.querySelector(
    "ul.nav.navbar-nav.btn-group.nav-group.nav-groupsourceHref span"
  );
  if (titlePrice) {
    titlePrice.innerText = "Price";
  }
  const affixTop = document.querySelector(AFFIX_TOP_SELECTOR);

  if (!affixTop) {
    return false;
  }

  try {
    // Получаем ширину
    const widthAffix = affixTop.offsetWidth;

    // Создаем и применяем CSSStyleSheet (для изоляции и приоритета)
    const sheet = new CSSStyleSheet();
    const styles = `
            ${TOOLBAR_ID}.affix {
                position: fixed !important; 
                width: ${widthAffix}px !important; /* Гарантированная перезапись */
            }
        `;

    sheet.replaceSync(styles);
    document.adoptedStyleSheets.push(sheet);
    adoptedStyleSheet = sheet;

    Log.info(
      MODULE_SOURCE,
      `✨ Фиксация ширины ${TOOLBAR_ID}.affix установлена на ${widthAffix}px.`
    );
    return true;
  } catch (e) {
    Log.error(MODULE_SOURCE, "🚨 Ошибка при применении Affix Fix:", e);
    return true;
  }
};

export async function init() {
  applyAffixFix();
}

export function cleanup() {
  if (adoptedStyleSheet) {
    const index = document.adoptedStyleSheets.indexOf(adoptedStyleSheet);
    if (index > -1) {
      document.adoptedStyleSheets.splice(index, 1);
    }
    adoptedStyleSheet = null;
  }

  Log.info(
    MODULE_SOURCE,
    "✨ Модуль UI Fixes Остановлен. Изменения ширины отменены."
  );
}
