---
name: Release Process
description: Процесс версионирования и релизов через release-please, Conventional Commits и PR в master
---

# Release Process

## Branch and PR flow
1. Ветка создаётся от актуального `master`.
2. Изменения отправляются в ветку и попадают в `master` только через pull request.
3. Перед merge PR должен пройти CI (`lint`, `typecheck`, `build`).
4. Напрямую в `master` не пушить.

## Commit messages
Используй Conventional Commits:
- `feat: ...` — новая функциональность, повышает MINOR (`0.2.0` → `0.3.0`);
- `fix: ...` — исправление, повышает PATCH (`0.2.0` → `0.2.1`);
- `refactor: ...`, `chore: ...`, `docs: ...`, `ci: ...` — сами по себе релиз обычно не создают;
- breaking change: `feat!: ...` или футер `BREAKING CHANGE:`.

Правило versioning: проект использует SemVer, теги с префиксом `v` (`v0.2.0`).

## release-please
Workflow `.github/workflows/release.yml` запускается по событию `workflow_run` только после успешного завершения workflow `CI` на push в `master` и использует `googleapis/release-please-action@v5` с `release-type: node` и `target-branch: master`.

После merge обычных PR release-please автоматически открывает/обновляет release-PR вида:

```text
chore(master): release 0.3.0
```

В нём обновляются `package.json` и `CHANGELOG.md`. После merge этого release-PR release-please создаёт git-тег `vX.Y.Z` и GitHub Release.

## Deploy to GitHub Pages
В том же `.github/workflows/release.yml` после `release-please` запускаются jobs `build` и `deploy`:
- они выполняются только при `steps.release.outputs.release_created == 'true'`;
- checkout выполняется на созданный релизный тег, а не на текущий `master`;
- перед деплоем повторно запускаются `yarn lint`, `yarn format:check`, `yarn typecheck`, `yarn build`;
- содержимое `build/` публикуется на GitHub Pages через `actions/upload-pages-artifact` и `actions/deploy-pages`.

Отдельный workflow на `release: published` не используется: созданные через `GITHUB_TOKEN` релизы могут не запускать последующие workflows. Поэтому деплой связан с output `release_created` внутри release workflow.

В настройках репозитория **Settings → Pages → Build and deployment** нужно выбрать **GitHub Actions** как источник публикации.

## Rules
- Не поднимай версию в `package.json` вручную и не создавай релизные теги вручную без явной причины.
- Чтобы выпустить релиз, нужно смержить release-PR в `master`.
- Не мержить release-PR, если CI красный.
- release-please запускается только после успешного CI на `master`; при падении чеков релиз и release-PR не обновляются.
- Теги ищутся release-please в формате `vX.Y.Z`; теги без `v` им не распознаются.
- В репозитории должен быть базовый тег предыдущей версии, иначе release-please начнёт историю с `1.0.0`.
- Для GitHub Actions должны быть разрешены создание PR и запись contents (уже настроено в workflow permissions).
