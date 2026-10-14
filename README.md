# Rsbuild project

## Setup

Install the dependencies:

```bash
pnpm install
```

## Get started

Start the dev server, and the app will be available at [http://localhost:3000](http://localhost:3000).

```bash
pnpm dev
```

Build the app for production:

```bash
pnpm build
```

Preview the production build locally:

```bash
pnpm preview
```

## Architecture

Расширение состоит из фонового service worker, popup и набора content scripts.
Каждый сервис — это папка `src/services/<service>/`:

```
src/services/gomer/
  index.js          # entry content script: startContentScript({ service, modules })
  registry.js       # автоматически собирает модули из ./modules
  modules/
    hideDitails.js
    fillTask.js
    ...
```

- Модули **обнаруживаются автоматически** (`import.meta.webpackContext`) — ручного
  реестра и общего конфига больше нет.
- Модулем считается любой файл в `modules/`, экспортирующий функции `init` и
  `cleanup`. Утилиты (например, `api.js`) отбрасываются автоматически.
- Popup строит интерфейс из тех же `registry.js` и метаданных модулей.

## Adding a module

Добавить новый модуль = создать **один файл** `src/services/<service>/modules/<name>.js`:

```js
export const meta = {
  title: "Название модуля",   // отображается в popup
  description: "Описание",
  defaultEnabled: true,
};

export function init() {
  // запуск: добавить кнопку, слушатели, observers...
}

export function cleanup() {
  // остановка: убрать за собой всё, что добавил init()
}
```

Имя модуля = имя файла без расширения (оно же используется как ключ в настройках).
После этого модуль автоматически появится и в content script, и в popup —
править `index.js`, `registry.js` или конфиг не нужно.

> Требование: модуль должен быть «чистым» при импорте — никаких обращений к
> `document`/`chrome` на верхнем уровне (только внутри `init`/`cleanup`), так как
> popup импортирует модули для чтения метаданных.

## Learn more

To learn more about Rsbuild, check out the following resources:

- [Rsbuild documentation](https://rsbuild.rs) - explore Rsbuild features and APIs.
- [Rsbuild GitHub repository](https://github.com/web-infra-dev/rsbuild) - your feedback and contributions are welcome!
