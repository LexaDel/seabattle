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

- `yarn lint` — `yarn lint:js` и `yarn lint:styles`; ошибки нужно исправлять, предупреждения желательно устранять.
- `yarn lint:js` — `oxlint src e2e playwright.config.ts`; `yarn lint:styles` — `stylelint "src/**/*.scss"`.
- `yarn lint:fix` — автоисправление замечаний `oxlint` и `stylelint`.
- `yarn format` — отформатировать код через `oxfmt`; `yarn format:check` — проверить форматирование без изменений.
- `yarn typecheck` — `tsc --noEmit`.
- `yarn test` — unit-тесты через Vitest; `yarn test:coverage` — тесты с отчётом покрытия и порогами 90%.
- `yarn test:e2e` — функциональные Playwright e2e тесты (логин, ходы, ответ компьютера, конец игры).
- `yarn test:visual` — Playwright visual regression тесты; `yarn test:visual:update` — обновить эталонные скриншоты для текущей ОС.
- `yarn build` — production Webpack build (TypeScript + SCSS).
- При изменении пользовательских сценариев или вёрстки дополнительно запускай `yarn test:e2e` и `yarn test:visual`.
- При изменении конфигурации сборки дополнительно проверь `yarn build:dev` и запуск dev-сервера.
- Не заявляй об успехе, пока проверки не прошли; при падении покажи точную ошибку.

## CI
Файл `.github/workflows/ci.yml` выполняет на push/PR в `master` три этапа:
1. `Checks` — `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn lint:styles`, `yarn lint:js`.
2. `Unit tests`, `End-to-end`, `Visual regression` — параллельно после `Checks`. Unit-тесты идут с покрытием и порогами 90%; Playwright-проекты запускаются в контейнере `mcr.microsoft.com/playwright:v1.66.0-noble` и сами собирают приложение для сервера.
3. `Build` — `yarn build` после завершения всех тестовых job'ов, если `Checks` прошли. Запускается даже при падении тестов, чтобы отдельно проверить собираемость; при упавших `Checks` пропускается. Готовый `build/` публикуется артефактом.

Job `Checks` может быть обязательной проверкой ветки `master`.
Coverage публикуется как workflow summary, артефакт `coverage` и комментарий в PR с изменением покрытия относительно последнего baseline из `master` (baseline сохраняется в Actions cache на push в `master`). Сводка появляется один раз за запуск: для PR из своего репозитория её публикует job `Coverage report` вместе с комментарием, в остальных случаях — job `Unit tests`. Job `Coverage report` зависит от `Unit tests` и пропускается для PR из форков, так как `GITHUB_TOKEN` там read-only.
Job `End-to-end` запускает проект `e2e`, job `Visual regression` — проект `chromium` со скриншотными тестами; HTML-отчёты и `test-results` обоих job'ов публикуются артефактами. Эталонные скриншоты хранятся рядом с тестами в `e2e/visual/*-snapshots` и разделены по ОС (`*-win32.png`, `*-linux.png`). CI сравнивает Linux-эталоны, поэтому после изменения UI обновляй оба набора: `yarn test:visual:update` для текущей ОС и контейнерный запуск с `--update-snapshots` для Linux.
Release workflow запускается только после успешного завершения CI на push в `master`.
После создания GitHub Release тот же workflow проверяет релизный тег и публикует `build/` на GitHub Pages.
При добавлении зависимостей обновляй `yarn.lock` через Yarn; lockfile должен быть согласован.

## Git conventions
- Всегда отчитывайся по этапам работы.
- Не делай `git push` без явной просьбы пользователя.
- Коммиты обычно делает пользователь сам; не создавай коммит, если он не попросил.
- После выполнения задачи предлагай commit message (Conventional Commits), но не выполняй `git commit` без явной просьбы. Commit message пиши на русском, глаголы в прошедшем/страдательном виде (например: «добавлен», «исправлена», «обновлён»), не в форме «добавляет».
- Если работа ведётся по плану/чеклисту (например, `docs/*_plan.md`), отмечай выполненные пункты (`[x]`) в этом плане по ходу работы.
- Ветка `master` защищена: изменения попадают в неё только через PR после зелёного CI.
- Не откатывай и не перезаписывай пользовательские изменения.
