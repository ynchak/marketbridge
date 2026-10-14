/**
 * Утилита для работы с буфером обмена.
 * Возвращает результат, а логирование остаётся на стороне модуля
 * (чтобы в логах был правильный источник).
 */

/**
 * Копирует текст в буфер обмена.
 * @param {string} text
 * @returns {Promise<boolean>} true при успехе
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default { copyText };
