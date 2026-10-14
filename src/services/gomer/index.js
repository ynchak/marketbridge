/**
 * Content Script для сервиса Gomer.
 */

import { startContentScript } from "@services/createContentScript.js";
import { modules, service } from "./registry.js";

startContentScript({ service, modules });
