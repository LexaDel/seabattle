---
name: Game Domain
description: Правила и устройство игровой логики морского боя в проекте seabattle
---

# Game Domain

## Основные константы
Файл `src/constants/Constants.ts`:
- `SIZE_FIELD = 10` — размер поля 10×10;
- `STEP_TIME = 1500` — задержка смены хода;
- `listOfShip` — 10 кораблей: 4×1, 3×2, 2×3, 1×4;
- состояния клетки `CELL_STATE`: `EMPTY`, `SHIP`, `HIT`, `MISS`;
- статусы хода `STATUS`: `ATTACK`, `SHOW`;
- режимы `GAME_MODE`: `USER_VS_PC`, `USER_VS_USER`;
- `COMPUTER_NAME = "computer"`.

## Модель
`src/definition/Model.d.ts`:
- `Row` содержит `x` и массив `cells`;
- `Cell` содержит `x`, `y`, `state`, `ship` (индекс корабля или `-1`), `highlight`;
- `PlayerInfo`: `name`, `kills`, `misses`, `field`, `history`, `ships` (`Map<number, IShip>`), `isPC`.

`src/controls/Player.ts` и `src/controls/Ship.ts` — обычные классы, не React-компоненты.
В `BattleShip` игрок 1 получает поле игрока 2 и наоборот: в `state[gameState].field` лежит поле, по которому ходит текущий игрок.

## BattleShip
`src/components/BattleShip.tsx`:
- состояние игры хранится в объекте с динамическими ключами имён игроков;
- `stateRef` синхронизирован с состоянием, чтобы таймеры и компьютерный ход читали актуальные данные;
- `queuePlayersRef` хранит очередь ходов;
- `timersRef` собирает `setTimeout` и очищается в `useEffect` при размонтировании;
- после выстрела поле показывается `STEP_TIME`, затем ход переходит следующему игроку;
- компьютер ходит через 900 мс;
- `highlightRiskCells` подсвечивает соседние пустые клетки вокруг попадания.

## Utils / AI
`src/utils/Utils.ts`:
- `createField`, `createShips`, `fillRandom` — создание и расстановка кораблей;
- `checkCoordinate` проверяет границы и что клетка `EMPTY`;
- `calculateCoordinate` — выбор клетки компьютером;
- модуль хранит изменяемое состояние `tentativeSteps` (шаги, попадания, ориентация) для добивания корабля;
- `getPlaces` / `isShipAround` учитывают соседние клетки при расстановке.

## Правила изменений
- Сохраняй существующее игровое поведение, если задача явно не требует его изменить.
- Учитывай мутабельность клеток, поля, кораблей и состояния AI: не делай поверхностную копию модели, не обновив все связанные ссылки.
- После изменений в игровой логике запускай `yarn lint`, `yarn typecheck`, `yarn build`.
