/**
 * Реестр сервиса Gomer.
 * Модули обнаруживаются автоматически из папки ./modules.
 */

import { discoverModules } from "@services/discoverModules.js";

export const service = {
  name: "Gomer",
  title: "ContentScript Gomer",
  order: 1,
};

export const modules = discoverModules(
  import.meta.webpackContext("./modules", {
    recursive: false,
    regExp: /\.js$/,
  })
);
