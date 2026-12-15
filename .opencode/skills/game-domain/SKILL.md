---
name: Game Domain
description: Правила и устройство игровой логики морского боя в проекте seabattle
---

# Game Domain

## Структура
Проект использует FSD. Игровой код разделён на:
- `src/entities/cell` — клетка, координаты, `CELL_STATE` (`EMPTY`, `SHIP`, `HIT`, `MISS`) и UI клетки.
- `src/entities/field` — `Row`, `ORIENTATION`, `SIZE_FIELD = 10`, создание поля, расстановка и проверка координат.
- `src/entities/ship` — `IShip`, класс `Ship`, `listOfShip`, `createShips` и `ShipForm`.
- `src/entities/player` — `PlayerInfo`, `PlayerModel`, `History`, класс `Player` и `PlayerInfoForm`.
- `src/entities/game` — константы игры, выстрел `ply`, подсветка и выбор хода компьютером.
- `src/widgets/battleship` — игровой экран, начальное состояние, очередь ходов и таймеры.
- `src/shared/lib/random.ts` — генерация случайных чисел.

Внешние импорты между слайсами выполняются только через их `index.ts`.

## Основные константы
- `SIZE_FIELD = 10` — `src/entities/field/model/constants.ts`, поле 10×10.
- `listOfShip` — `src/entities/ship/model/constants.ts`, 10 кораблей: 4×1, 3×2, 2×3, 1×4.
- `STEP_TIME = 1500`, `STATUS`, `GAME_MODE`, `GAME_OVER`, `COMPUTER_NAME` — `src/entities/game/model/constants.ts`.
- `CELL_STATE` — `src/entities/cell/model/types.ts`.
- `ORIENTATION` — `src/entities/field/model/types.ts`.

## Модель
- `CellModel` содержит `x`, `y`, `state`, `ship` (индекс корабля или `-1`), `highlight`.
- `RowModel` содержит `x` и массив `cells`.
- `PlayerInfo`: `name`, `kills`, `misses`, `field`, `history`, `ships` (`Map<number, IShip>`), `isPC`.

`src/entities/player/model/Player.ts` и `src/entities/ship/model/Ship.ts` — обычные классы, не React-компоненты.
В `BattleShip` игрок 1 получает поле игрока 2 и наоборот: в `state[gameState].field` лежит поле, по которому ходит текущий игрок.

## BattleShip
`src/widgets/battleship/ui/BattleShip/BattleShip.tsx`:
- состояние игры хранится в объекте с динамическими ключами имён игроков;
- `stateRef` синхронизирован с состоянием, чтобы таймеры и компьютерный ход читали актуальные данные;
- `queuePlayersRef` хранит очередь ходов;
- `timersRef` собирает `setTimeout` и очищается в `useEffect` при размонтировании;
- после выстрела поле показывается `STEP_TIME`, затем ход переходит следующему игроку;
- компьютер ходит через 900 мс;
- `highlightRiskCells` подсвечивает соседние пустые клетки вокруг попадания.

Начальное состояние и имена игроков создаются в `src/widgets/battleship/model/createInitialState.ts`.

## Правила и AI
`src/entities/game/lib`:
- `ply.ts` — применяет выстрел, обновляет клетку/корабль/счёт и определяет победителя;
- `highlightRiskCells.ts` — подсветка клеток вокруг попадания;
- `calculateCoordinate.ts` — выбор клетки компьютером; модуль хранит изменяемое состояние `tentativeSteps` (шаги, попадания, ориентация) для добивания корабля.

`src/entities/field/lib/field.ts`:
- `createField`, `fillRandom`, `checkCoordinate`;
- `getPlaces` / `isShipAround` учитывают соседние клетки при расстановке;
- `createShips` находится в `src/entities/ship/lib/createShips.ts`.

## Правила изменений
- Сохраняй существующее игровое поведение, если задача явно не требует его изменить.
- Учитывай мутабельность клеток, поля, кораблей и состояния AI: не делай поверхностную копию модели, не обновив все связанные ссылки.
- Не добавляй `React.memo` к клеткам и полю без проверки мутаций модели.
- После изменений в игровой логике запускай `yarn lint`, `yarn format:check`, `yarn typecheck`, `yarn build`.
