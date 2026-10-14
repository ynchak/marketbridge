/**
 * Реестр сервиса Krusty.
 * Модули обнаруживаются автоматически из папки ./modules.
 */

import { discoverModules } from "@services/discoverModules.js";

export const service = {
  name: "Krusty",
  title: "ContentScript Krusty",
  order: 4,
};

export const modules = discoverModules(
  import.meta.webpackContext("./modules", {
    recursive: false,
    regExp: /\.js$/,
  })
);
