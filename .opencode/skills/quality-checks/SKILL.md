---
name: Quality Checks
description: Обязательные проверки lint, typecheck, build и правила работы с git перед завершением задачи
---

# Quality Checks

## Before finishing a task
Запускай проверки из корня проекта:

```bash
yarn lint
yarn format:check
yarn typecheck
yarn test
yarn build
```

- `yarn lint` — `oxlint src` и `stylelint "src/**/*.scss"`; ошибки нужно исправлять, предупреждения желательно устранять.
- `yarn lint:fix` — автоисправление замечаний `oxlint` и `stylelint`.
- `yarn format` — отформатировать код через `oxfmt`; `yarn format:check` — проверить форматирование без изменений.
- `yarn typecheck` — `tsc --noEmit`.
- `yarn test` — unit-тесты через Vitest; `yarn test:coverage` — тесты с отчётом покрытия и порогами 90%.
- `yarn build` — production Webpack build (TypeScript + SCSS).
- При изменении конфигурации сборки дополнительно проверь `yarn build:dev` и запуск dev-сервера.
- Не заявляй об успехе, пока проверки не прошли; при падении покажи точную ошибку.

## CI
Файл `.github/workflows/ci.yml` запускает на push/PR в `master`:
1. `yarn install --frozen-lockfile`;
2. `yarn lint`;
3. `yarn typecheck`;
4. `yarn test:coverage`;
5. `yarn build`.

Job называется `Typecheck and build` и может быть обязательной проверкой ветки `master`.
Coverage публикуется как workflow summary, артефакт `coverage` и комментарий в PR с изменением покрытия относительно последнего baseline из `master` (baseline сохраняется в Actions cache на push в `master`). Job `Coverage report` пропускается для PR из форков, так как `GITHUB_TOKEN` там read-only.
Release workflow запускается только после успешного завершения CI на push в `master`.
После создания GitHub Release тот же workflow проверяет релизный тег и публикует `build/` на GitHub Pages.
При добавлении зависимостей обновляй `yarn.lock` через Yarn; lockfile должен быть согласован.

## Git conventions
- Всегда отчитывайся по этапам работы.
- Не делай `git push` без явной просьбы пользователя.
- Коммиты обычно делает пользователь сам; не создавай коммит, если он не попросил.
- Ветка `master` защищена: изменения попадают в неё только через PR после зелёного CI.
- Не откатывай и не перезаписывай пользовательские изменения.
