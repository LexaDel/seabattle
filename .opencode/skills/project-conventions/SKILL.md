---
name: Project Conventions
description: Архитектура, стек и правила написания кода в проекте seabattle
---

# Project Conventions

## Stack
- React 19 + TypeScript 7.
- Сборка: Webpack 5 + `esbuild-loader` (without typecheck), `sass-loader` + Sass, `MiniCssExtractPlugin`.
- Стили: SCSS в `src/scss/components`, переменные в `src/scss/variables/_variables.scss`.
- Линтер: `oxlint` (`.oxlintrc.json`) и `stylelint` (`.stylelintrc.json`), форматтер: `oxfmt` (`.oxfmtrc.json`), проверка типов: `tsc --noEmit`.

## Component rules
- Используй только функциональные компоненты и хуки; классовые React-компоненты не добавляй.
- Для JSX настроен классический режим (`"jsx": "react"`), поэтому сохраняй `import * as React from "react"` в файлах с JSX.
- Хуки импортируй именованно: `import { useState, useEffect, useRef } from "react"`.
- Сохраняй публичные имена и форму экспорта компонентов (`default` / named export).
- Для компонентов без состояния используй обычные функции и явные пропсы-интерфейсы.

## Imports and structure
- Импорты внутри `src` делай относительными (`./`, `../`); не используй абсолютные вида `src/...`.
- Компоненты: `src/components`.
- Игровые сущности и контроллеры: `src/controls` (`Player`, `Ship` — обычные классы, не React-компоненты).
- Константы: `src/constants/Constants.ts`.
- Типы модели: `src/definition/Model.d.ts`.
- Утилиты и игровая логика: `src/utils/Utils.ts`.
- Не смешивай бизнес-логику игры с рендером без необходимости.

## SCSS
- Подключай переменные через `@use '../variables/variables' as *;`.
- Новые стили компонентов добавляй отдельными файлами в `src/scss/components` и подключай их в `src/scss/main.scss`; Webpack собирает стили в `build/css/seabattle.min.css`.

## General
- Не меняй поведение игры или существующие константы без явной необходимости и объяснения.
- Не удаляй и не переписывай чужой код, не относящийся к задаче.
- Соблюдай стиль текущего файла и не добавляй новые библиотеки без обоснования.
