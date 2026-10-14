/**
 * Авто-обнаружение модулей сервиса.
 *
 * Модуль — это любой файл в папке `modules/`, который экспортирует функции
 * `init` и `cleanup`. Имя модуля совпадает с именем файла без расширения, а
 * метаданные берутся из экспорта `meta`.
 *
 * За счёт этого добавление нового модуля = создание одного файла,
 * без правки реестров и конфигов.
 */

/**
 * Превращает контекст `import.meta.webpackContext(...)` в реестр модулей.
 * @param {Function} context - результат import.meta.webpackContext("./modules", ...)
 * @returns {Object<string, object>} объект { moduleName: moduleNamespace }
 */
export function discoverModules(context) {
  const modules = {};

  for (const key of context.keys()) {
    const name = key.replace(/^\.\//, "").replace(/\.js$/, "");
    const mod = context(key);

    // Модулем считается только то, что умеет запускаться и останавливаться.
    // Утилиты (например, api.js) отбрасываются автоматически.
    if (typeof mod.init === "function" && typeof mod.cleanup === "function") {
      modules[name] = mod;
    }
  }

  return modules;
}

/**
 * Собирает настройки по умолчанию из метаданных модулей.
 * @param {Object<string, object>} modules
 * @returns {Object<string, boolean>}
 */
export function getModuleDefaults(modules) {
  const defaults = {};

  for (const [name, mod] of Object.entries(modules)) {
    defaults[name] = mod.meta?.defaultEnabled ?? false;
  }

  return defaults;
}

export default discoverModules;
