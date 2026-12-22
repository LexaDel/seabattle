---
name: Project Conventions
description: Архитектура, стек и правила написания кода в проекте seabattle
---

# Project Conventions

## Stack
- React 19 + TypeScript 7.
- Маршрутизация: `react-router` в data router-режиме (`createBrowserRouter`, `RouterProvider`).
- Серверное состояние и запросы: `@tanstack/react-query`; клиентское состояние: `zustand`.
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
- Компоненты отвечают за разметку и локальное UI-состояние. Запросы, Query-кэш и работу с глобальным стором выноси в специализированные hooks, а не в компоненты.
- Не применяй `useCallback`/`useMemo` по умолчанию. Используй их только когда стабильность действительно нужна (например, для effect dependencies или мемоизированного потомка). `mutateAsync`/`refetch` из TanStack Query и actions Zustand уже стабильны — передавай их без дополнительных обёрток. Простые inline-обработчики событий допустимы.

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
- `src/app` — entry point, `ui/App`, data router в `router`, QueryClient и service worker в `lib`, глобальные стили в `styles`.
- `src/features/auth` — auth-формы, токены в Zustand, query/mutation hooks для API и восстановление сессии.
- `src/features/login` — форма выбора игроков для локальной игры.
- `src/features/online-lobby` — Socket.IO-лобби, создание/вход в комнату, ready/start, reconnect до 15 минут, восстановление комнаты по коду из `sessionStorage` и состояние в Zustand. После окна или отключения второго игрока восстановление не предлагать.
- `src/features/online-game` — адаптация серверного `PlayerGameView` к `BattleShipGameView` и онлайн-поля игрока/соперника.
- `src/features/profile` — запрос статистики и вычисление процента побед.
- `src/widgets/battleship` — игровой экран, очередь ходов, таймеры и начальное состояние.
- `src/entities/cell` — клетка, координаты и `CELL_STATE`.
- `src/entities/field` — поле, строки, расстановка и проверка координат.
- `src/entities/game` — правила хода, константы игры и AI.
- `src/entities/player` — игрок, его модель и панель информации.
- `src/entities/ship` — корабль, создание кораблей и их отображение.
- `src/shared` — `lib/random`, SCSS-переменные, типы и assets.

## Routing
- Router живёт в `src/app/router`. `useRouter.tsx` возвращает фабрику router, создаёт его через `createBrowserRouter` + `createRoutesFromElements` и кэширует в `useRef`; `AppRouter` только передаёт результат в `RouterProvider`.
- Глобальные loading/Suspense/`Outlet` размещай в `AppRootRoute`. Route-компоненты держи в `src/app/router/ui/*Route`, а не в `App.tsx`. Маршруты с авторизацией оборачивай в `Protected`; для онлайн-игры и профиля используй `requireVerifiedEmail`.
- Все пути объявляй в `src/app/router/config/paths.ts` (`APP_PATHS`) и используй в route tree, навигации и вычислении basename. Не дублируй строковые пути по проекту.
- Страницы загружай через `lazyPage` из `src/app/router/lib/lazyPage.ts`; lazy-импорты собраны в `src/app/router/config/lazyPages.ts`:

```ts
export const LazyAuthPage = lazyPage(() => import('../../../pages/auth'));
```

- Для такого lazy-импорта публичный `index.ts` страницы дополнительно содержит default re-export экрана. Именованный экспорт тоже сохраняется; сам компонент по-прежнему объявляется named `FC`, без `export default function`.
- Алиасы `~`/`@` не настроены: используй относительные пути. Сохраняй deep links `/verify-email` и `/reset-password`, очистку token из URL и поддержку basename для размещения в подпути. Production build генерирует `404.html` для SPA fallback при F5 на любом маршруте.
- Auth-маршруты: `/login` и `/signin`. Forgot/reset password открываются через `AuthModal` поверх логина, без отдельной страницы forgot; `/reset-password?token=...` открывает reset-модалку. Старые `/auth*` маршруты перенаправляются на новые.

## Data and state
- Разделяй состояние: TanStack Query хранит серверные данные (`user`, запросы, ошибки), Zustand — клиентские данные (`tokens`, позже socket/room/game snapshot). Не дублируй `user` в Zustand.
- Сырой HTTP-код держи в `features/*/api/*Api.ts`. Чтение оформляй как `use*Query`, изменения — как `use*Mutation` в `features/*/api`; компоненты не вызывают `useQuery`/`useMutation` напрямую.
- Обновление Query-кэша и сохранение токенов выполняй внутри специализированного mutation hook. Не создавай дополнительный `useCallback` вокруг `mutateAsync`.
- TanStack Query передаёт в `mutationFn` дополнительный контекстный аргумент. Оборачивай API-вызов стрелкой, чтобы сохранить точную сигнатуру: `mutationFn: (input: Input) => apiRequest(input)`.
- Доступ к Zustand из React инкапсулируй в hooks (`useAuthTokens`, `useClearSession`, `useAuthorizedRequest`). `getAuthTokens()` используй только внутри таких hooks или для кода вне React, например будущего Socket.IO-клиента.
- QueryClient создаётся через `src/app/lib/queryClient.ts` и подключается в `App`. Его defaults: `networkMode: 'always'`, retry отключены, `refetchOnReconnect`/`refetchOnWindowFocus` отключены, `staleTime: Infinity`.
- В тестах используй `QueryTestProvider`/`AuthTestProvider` и `renderWithQuery`/`renderWithAuth` из `src/test/authTestUtils.tsx`. Мокай сырой `authApi`, а не TanStack Query. Глобальный Zustand сбрасывается между тестами в `src/test/setup.ts`; для async-обновлений Query используй `findBy*`/`waitFor`.

## BattleShip
- `BattleShip` — презентационный компонент: принимает `gameView` и `onShot`, не хранит игровое состояние и не работает с Socket.IO. Локальный режим передаёт `useLocalBattleShip`, онлайн — `useOnlineGameView` с серверным `PlayerGameView`.
- Локальная игра показывает одно поле и сохраняет таймеры/AI. Онлайн показывает одновременно `ownField` и `enemyField`; выстрелы разрешены только по `enemyField` в ход текущего пользователя.

## SCSS
- Переменные храни в `src/shared/styles/_variables.scss` и подключай через `@use 'shared/styles/variables' as *;`. Путь разрешается от `src` через `sassOptions.loadPaths` в `sass-loader`.
- Стили компонента держи рядом с ним в `ComponentName.scss` и импортируй в `ComponentName.tsx` (`import './ComponentName.scss';`).
- Глобальные стили находятся в `src/app/styles/global.scss`.
- Webpack и `stylelint "src/**/*.scss"` поддерживают стили в любой папке `src`.

## General
- Не меняй поведение игры или существующие константы без явной необходимости и объяснения.
- Не удаляй и не переписывай чужой код, не относящийся к задаче.
- Соблюдай стиль текущего файла и не добавляй новые библиотеки без обоснования.
- В одном файле держи только одну экспортируемую функцию.
