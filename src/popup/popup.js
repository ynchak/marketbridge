/**
 * Popup Script - Интерфейс управления модулями
 *
 * Сервисы и модули обнаруживаются автоматически (import.meta.webpackContext),
 * поэтому при добавлении нового модуля popup править не нужно.
 */

import { getModuleDefaults } from "@services/discoverModules.js";
import * as log from "@utils/log.js";
import * as store from "@utils/store.js";
import "./popup.css";

const SOURCE = "Popup";

// Обнаруживаем все registry.js из src/services/*/
const registryContext = import.meta.webpackContext("../services", {
  recursive: true,
  regExp: /\/registry\.js$/,
});

/**
 * Загружает сервисы, отсортированные по order.
 * @returns {Array<{ service: object, modules: object }>}
 */
function loadServices() {
  return registryContext
    .keys()
    .map((key) => registryContext(key))
    .sort((a, b) => (a.service.order ?? 0) - (b.service.order ?? 0));
}

/**
 * Обрабатывает изменение состояния модуля
 */
async function handleModuleToggle(serviceName, moduleName, isEnabled) {
  log.info(
    SOURCE,
    `Переключение модуля: ${serviceName}/${moduleName} = ${isEnabled}`
  );

  await store.updateModuleState(serviceName, moduleName, isEnabled);

  // Отправляем сообщение в Background Script
  chrome.runtime.sendMessage(
    {
      type: "SETTINGS_UPDATED",
      payload: { serviceName, moduleName, isEnabled },
    },
    (_response) => {
      if (chrome.runtime.lastError) {
        log.error(
          SOURCE,
          "Ошибка отправки сообщения:",
          chrome.runtime.lastError
        );
      } else {
        log.info(SOURCE, "Настройки успешно обновлены");
      }
    }
  );
}

/**
 * Создает строку модуля.
 */
function createModuleElement(serviceName, moduleName, meta, isEnabled, index) {
  const row = document.createElement("div");
  row.className = "module";
  row.style.setProperty("--index", index);

  const info = document.createElement("div");
  info.className = "module__info";

  const title = document.createElement("span");
  title.className = "module__title";
  title.textContent = meta.title ?? moduleName;
  info.appendChild(title);

  if (meta.description) {
    const desc = document.createElement("span");
    desc.className = "module__desc";
    desc.textContent = meta.description;
    info.appendChild(desc);
  }

  const control = document.createElement("div");
  control.className = "module__control";

  const badge = document.createElement("span");
  const setBadge = (enabled) => {
    badge.className = `badge ${enabled ? "badge--on" : "badge--off"}`;
    badge.textContent = enabled ? "Вкл" : "Выкл";
  };
  setBadge(isEnabled);

  const switchLabel = document.createElement("label");
  switchLabel.className = "switch";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = isEnabled;
  input.setAttribute("role", "switch");
  input.setAttribute("aria-label", meta.title ?? moduleName);

  const track = document.createElement("span");
  track.className = "switch__track";
  const thumb = document.createElement("span");
  thumb.className = "switch__thumb";
  track.appendChild(thumb);

  switchLabel.appendChild(input);
  switchLabel.appendChild(track);

  input.addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    setBadge(enabled);
    await handleModuleToggle(serviceName, moduleName, enabled);
    updateSummary();
  });

  control.appendChild(badge);
  control.appendChild(switchLabel);

  row.appendChild(info);
  row.appendChild(control);

  return row;
}

/**
 * Создает секцию сервиса.
 */
function createServiceSection(service, modules, serviceSettings, index) {
  const section = document.createElement("section");
  section.className = "service";
  section.style.setProperty("--index", index);

  const moduleNames = Object.keys(modules);

  const header = document.createElement("div");
  header.className = "service__header";

  const label = document.createElement("span");
  label.className = "service__label";
  label.textContent = service.title;

  const count = document.createElement("span");
  count.className = "service__count";
  count.textContent = String(moduleNames.length);

  header.appendChild(label);
  header.appendChild(count);

  const card = document.createElement("div");
  card.className = "service__card";

  moduleNames.forEach((moduleName, moduleIndex) => {
    card.appendChild(
      createModuleElement(
        service.name,
        moduleName,
        modules[moduleName].meta ?? {},
        serviceSettings[moduleName] || false,
        moduleIndex
      )
    );
  });

  section.appendChild(header);
  section.appendChild(card);

  return section;
}

/**
 * Обновляет подпись со статистикой в футере.
 */
async function updateSummary() {
  const el = document.getElementById("app-summary");
  if (!el) return;

  try {
    const settings = await store.getSettings();
    let total = 0;
    let enabled = 0;

    for (const { service, modules } of loadServices()) {
      const serviceSettings = settings[`${service.name}_modules`] || {};
      for (const moduleName of Object.keys(modules)) {
        total += 1;
        if (serviceSettings[moduleName]) enabled += 1;
      }
    }

    el.textContent = `${enabled} из ${total} включено`;
  } catch {
    el.textContent = "";
  }
}

/**
 * Проставляет версию расширения в футер.
 */
function setVersion() {
  const el = document.getElementById("app-version");
  if (!el) return;

  try {
    el.textContent = `v${chrome.runtime.getManifest().version}`;
  } catch {
    el.textContent = "APL Helper";
  }
}

/**
 * Отрисовывает интерфейс
 */
async function renderUI() {
  const content = document.getElementById("content");
  content.innerHTML = "";

  try {
    const services = loadServices();

    // Инициализируем настройки по умолчанию (не перезаписывая существующие)
    for (const { service, modules } of services) {
      await store.initializeServiceDefaults(
        service.name,
        getModuleDefaults(modules)
      );
    }

    const settings = await store.getSettings();
    log.info(SOURCE, "Загружены настройки:", settings);

    services.forEach(({ service, modules }, index) => {
      const serviceSettings = settings[`${service.name}_modules`] || {};
      content.appendChild(
        createServiceSection(service, modules, serviceSettings, index)
      );
    });

    if (content.children.length === 0) {
      content.innerHTML =
        '<div class="empty-state">Нет доступных модулей</div>';
    }

    updateSummary();
  } catch (err) {
    log.error(SOURCE, "Отрисовка интерфейса:", err);
    content.innerHTML =
      '<div class="empty-state">Не удалось загрузить настройки</div>';
  }
}

// Инициализация при загрузке
document.addEventListener("DOMContentLoaded", () => {
  log.info(SOURCE, "Popup загружен");
  setVersion();
  renderUI();
});
