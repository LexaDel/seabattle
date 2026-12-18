---
name: barrel-imports
description: Соблюдать правило barrel и public API в TypeScript/FSD-проекте: импорты через index сегментов, public API слайса, относительные импорты внутри слайса, запрет proxy re-export и циклов barrel ↔ лист.
---

# Barrel Imports

Применяй правило при добавлении/переносе файлов, импортов и экспортов в TypeScript-проекте. Если в проекте уже есть свои конвенции — сначала изучи их и следуй им. В примерах используется алиас `@/`; если в проекте другой алиас (например, `@app/`, `@features/`) — подставляй его.

## Основные правила

1. Сегменты слайса (`lib`, `model`, `ui`, `api`) импортируй через их `index`, а не deep-путём в файл.

```ts
// ❌ BAD
import { isRepeatedDigitsPin } from '../lib/isRepeatedDigitsPin';
import { ESIA_POLL_INTERVAL_MS } from '../model/constants';

// ✅ GOOD
import { isRepeatedDigitsPin } from '../lib';
import { ESIA_POLL_INTERVAL_MS } from '../model';
```

2. Снаружи слайса — только его public API (`index`), не deep-путь внутрь сегмента.

```ts
// ❌ BAD
import { useCardLimit } from '@/features/card-limit/model/useCardLimit';

// ✅ GOOD
import { useCardLimit } from '@/features/card-limit';
```

3. Внутри своего слайса/пакета — относительные пути, не алиас на собственный корень.

```ts
// файл: src/features/logout/ui/LogoutSync.tsx

// ❌ BAD
import { subscribeLogout } from '@/features/logout';

// ✅ GOOD
import { subscribeLogout } from '../lib';
```

4. Barrel агрегирует только своё. Не делай proxy re-export чужих символов.

```ts
// ❌ BAD — pass-through чужого символа
export { CARD_LIMIT_MAX_VALUE } from '@/shared/api';

// ✅ GOOD — импортируй из источника
import { CARD_LIMIT_MAX_VALUE } from '@/shared/api';
```

5. Лист слайса не импортирует свой же barrel — это создаёт цикл barrel ↔ лист и может ломать тесты/сборку.

```ts
// файл: src/entities/foo/model/useFoo.ts

// ❌ BAD
import { helper } from '@/entities/foo';

// ✅ GOOD
import { helper } from '../lib';
```

6. Между сущностями (если проект на FSD) — только через явный `@x`-public API, а не импорт чужого внутреннего сегмента.

## Где создавать barrel

- `src/<layer>/<slice>/<segment>/index.ts` — агрегирует свои файлы сегмента.
- `src/<layer>/<slice>/index.ts` — public API слайса, экспортирует свои сегменты/символы.
- UI-компонент — своя папка со своим `index.ts`; общего barrel всего `shared/ui` обычно не делают.
- Пустой или чисто proxy `index.ts` не создавай.

## Алгоритм работы агента

1. Перед импортом проверь, есть ли `index.ts` у сегмента/слайса; используй его.
2. Новый модуль в сегменте — добавь экспорт в `index.ts` сегмента, если он нужен другим файлам сегмента/слайса.
3. Новый публичный символ слайса — добавь в его корневой `index.ts`.
4. Проверь, что импорт не создаёт цикл (`barrel → файл → barrel`).
5. Не выравнивай legacy deep-imports без задачи — меняй только затронутый код.
6. В тестах допустим sidestep только если это разрешено конфигом проекта; не копируй его в прод-код.

## Проверка

- Запусти typecheck и линтер проекта.
- Если есть Steiger/FSD-линтер — убедись, что нет `no-public-api-sidestep`.
- Проверь циклические импорты (`import/no-cycle` или аналог).
- Поиском проверь новые deep-импорты: `from '.*/(lib|model|ui|api)/[^']+'`.
- В новом коде не должно быть `export { X } from` чужого слоя без доменной логики.
