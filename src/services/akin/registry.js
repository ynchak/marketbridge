/**
 * Реестр сервиса Akin.
 * Модули обнаруживаются автоматически из папки ./modules.
 */

import { discoverModules } from "@services/discoverModules.js";

export const service = {
  name: "Akin",
  title: "ContentScript Akin",
  order: 5,
};

export const modules = discoverModules(
  import.meta.webpackContext("./modules", {
    recursive: false,
    regExp: /\.js$/,
  })
);
