/**
 * Реестр сервиса SF.
 * Модули обнаруживаются автоматически из папки ./modules.
 */

import { discoverModules } from "@services/discoverModules.js";

export const service = {
  name: "SF",
  title: "ContentScript SF",
  order: 2,
};

export const modules = discoverModules(
  import.meta.webpackContext("./modules", {
    recursive: false,
    regExp: /\.js$/,
  })
);
