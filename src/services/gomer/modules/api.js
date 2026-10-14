/**
 * Общий API-слой модулей Gomer.
 * Используется модулями fillTask и closeTask (и любыми будущими).
 */

export const API_ENDPOINT = "https://gomer.rozetka.company/lisa/api/request/update/";

/**
 * Извлекает числовой ID запроса (bpm_number) из адресной строки.
 * @returns {string | null}
 */
export function getRequestId() {
  const urlParams = new URLSearchParams(window.location.search);
  const bpmNumber = urlParams.get("ItemSearch[bpm_number]");

  // Проверяем, что это числовая строка
  return bpmNumber && /^\d+$/.test(bpmNumber) ? bpmNumber : null;
}

/**
 * Отправляет PUT-запрос на обновление статуса запроса.
 * @param {string} requestId - ID запроса
 * @param {Object} body      - тело запроса
 * @throws {Error} при неуспешном ответе API
 */
export async function updateRequest(requestId, body) {
  const apiUrl = `${API_ENDPOINT}${requestId}`;

  const response = await fetch(apiUrl, {
    method: "PUT",
    // 'credentials: "include"' — необходимо для отправки cookie и аутентификации
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      accept: "application/ld+json",
      "Cache-Control": "no-cache",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    // Более подробная обработка ответа API
    let errorData = `Статус: ${response.status}`;
    try {
      const json = await response.json();
      errorData += `. Сообщение: ${json.detail || JSON.stringify(json)}`;
    } catch (_e) {
      const text = await response.text();
      errorData += `. Тело: ${text.substring(0, 100)}...`; // Ограничиваем длинное тело
    }

    throw new Error(`Ошибка API: ${errorData}`);
  }
}
