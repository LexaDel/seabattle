---
name: Project Conventions
description: Архитектура, стек и правила написания кода в проекте seabattle
---

# Project Conventions

## Stack
- React 19 + TypeScript 7.
- Сборка: Webpack 5 + `esbuild-loader` (without typecheck), `sass-loader` + Sass, `MiniCssExtractPlugin`.
- Стили: SCSS рядом с компонентами, переменные в `src/shared/styles/_variables.scss`, глобальные стили в `src/app/styles/global.scss`.
- Линтер: `oxlint` (`.oxlintrc.json`) и `stylelint` (`.stylelintrc.json`), форматтер: `oxfmt` (`.oxfmtrc.json`), проверка типов: `tsc --noEmit`.

## Component rules
- Используй только функциональные компоненты и хуки; классовые React-компоненты не добавляй.
- Для JSX настроен automatic runtime (`"jsx": "react-jsx"` и `jsx: 'automatic'` в `esbuild-loader`), поэтому `import * as React from "react"` не добавляй.
- Хуки и JSX-утилиты импортируй именованно: `import { Fragment, useState, useEffect, useRef } from "react"`; типы — через `import type { FC, ChangeEvent, JSX } from "react"`.
- Для пропсов объявляй явный интерфейс `ComponentNameProps`.
- Каждый компонент размещай в собственной папке: `.../ui/ComponentName/ComponentName.tsx`; рядом держи его `index.ts`, стили и тесты.
- Новые и рефакторимые React-компоненты объявляй только как named arrow function с типом `FC<Props>`, без `export default function`:

```tsx
import type { FC } from 'react';

interface CellProps {
  // props
}

export const Cell: FC<CellProps> = ({ cell, onCellClick }) => {
  // component
};
```

- Не используй форму `export default function Cell({ ... }: CellProps) { ... }`. При переводе компонента на `FC` сохраняй его публичное имя и обновляй re-export в `index.ts`.

## Imports and structure
Проект использует Feature-Sliced Design (FSD).

### Layers
- `src/app` — точка входа, инициализация и композиция приложения, глобальные стили.
- `src/pages` — экраны и страницы.
- `src/widgets` — крупные составные UI-блоки, например игровое поле с панелями игроков.
- `src/features` — пользовательские сценарии и действия.
- `src/entities` — игровые сущности: клетка, поле, игрок, корабль.
- `src/shared` — переиспользуемые UI-компоненты, утилиты, константы, типы и стили.

Зависимости направлены только сверху вниз: `app → pages → widgets → features → entities → shared`. Нижний слой не импортирует верхний.

### Slices and public API
- Внутри слоя создавай слайсы по предметному смыслу, например `entities/cell`, `entities/player`, `features/login`.
- Сегменты `ui`, `model`, `lib`, `api`, `config` добавляй только при необходимости; пустые папки не создавай.
- Каждый слайс и компонент предоставляет наружу public API через `index.ts`: внешний код импортирует из корня слайса/папки, а не из внутренних файлов `ui/...` или `model/...`.
- `index.ts` содержит только re-export, без бизнес-логики.
- Глубокие импорты разрешены внутри одного слайса; между слайсами используй только public API.
- Пока path aliases не настроены, используй относительные импорты (`./`, `../`), ведущие к `index.ts`; не используй абсолютные вида `src/...`.

### Current slices
- `src/app` — entry point, `ui/App`, service worker в `lib`, глобальные стили в `styles`.
- `src/features/login` — форма входа и выбора игроков.
- `src/widgets/battleship` — игровой экран, очередь ходов, таймеры и начальное состояние.
- `src/entities/cell` — клетка, координаты и `CELL_STATE`.
- `src/entities/field` — поле, строки, расстановка и проверка координат.
- `src/entities/game` — правила хода, константы игры и AI.
- `src/entities/player` — игрок, его модель и панель информации.
- `src/entities/ship` — корабль, создание кораблей и их отображение.
- `src/shared` — `lib/random`, SCSS-переменные, типы и assets.

## SCSS
- Переменные храни в `src/shared/styles/_variables.scss` и подключай через `@use 'shared/styles/variables' as *;`. Путь разрешается от `src` через `sassOptions.loadPaths` в `sass-loader`.
- Стили компонента держи рядом с ним в `ComponentName.scss` и импортируй в `ComponentName.tsx` (`import './ComponentName.scss';`).
- Глобальные стили находятся в `src/app/styles/global.scss`.
- Webpack и `stylelint "src/**/*.scss"` поддерживают стили в любой папке `src`.

## General
- Не меняй поведение игры или существующие константы без явной необходимости и объяснения.
- Не удаляй и не переписывай чужой код, не относящийся к задаче.
- Соблюдай стиль текущего файла и не добавляй новые библиотеки без обоснования.
