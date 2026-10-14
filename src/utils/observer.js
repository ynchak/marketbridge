/**
 * Общие обёртки над MutationObserver.
 *
 * Убирают повторяющийся код создания/наблюдения/троттлинга в модулях и
 * гарантируют единый способ отключения через cleanup().
 */

const DEFAULT_WAIT_CONFIG = { childList: true, subtree: true };

/**
 * Создаёт MutationObserver и сразу начинает наблюдение.
 *
 * Если `delay > 0`, колбэк вызывается не чаще, чем раз в `delay` мс: вызовы,
 * попавшие в окно после предыдущего, пропускаются (троттлинг).
 *
 * @param {Node} target - узел для наблюдения
 * @param {(mutations: MutationRecord[], observer: MutationObserver) => void} callback
 * @param {Object} [options]
 * @param {MutationObserverInit} options.config - настройки наблюдения
 * @param {number} [options.delay=0] - троттлинг в мс (0 — без ограничений)
 * @returns {MutationObserver}
 */
export function observeMutations(target, callback, { config, delay = 0 } = {}) {
  let lastRun = 0;

  const observer = new MutationObserver((mutations, obs) => {
    if (delay > 0) {
      const now = Date.now();
      if (now - lastRun < delay) {
        return;
      }
      lastRun = now;
    }

    callback(mutations, obs);
  });

  observer.observe(target, config);
  return observer;
}

/**
 * Наблюдает за DOM, пока `predicate()` не вернёт истину, затем отключается.
 * `predicate` вызывается сразу — если условие уже выполнено, наблюдение не стартует.
 *
 * @param {Node} target - узел для наблюдения
 * @param {() => boolean} predicate - проверка готовности
 * @param {Object} [options]
 * @param {MutationObserverInit} [options.config]
 * @returns {MutationObserver | null} observer или null, если условие выполнено сразу
 */
export function waitUntil(
  target,
  predicate,
  { config = DEFAULT_WAIT_CONFIG } = {}
) {
  if (predicate()) {
    return null;
  }

  let observer = null;
  observer = new MutationObserver(() => {
    if (predicate()) {
      observer?.disconnect();
    }
  });
  observer.observe(target, config);

  return observer;
}

export default { observeMutations, waitUntil };
