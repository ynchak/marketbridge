/**
 * Content Script для сервиса Lisa.
 */

import { startContentScript } from "@services/createContentScript.js";
import { modules, service } from "./registry.js";

startContentScript({ service, modules });
