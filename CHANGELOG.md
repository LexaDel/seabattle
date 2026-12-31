# Changelog

## [0.10.1](https://github.com/LexaDel/seabattle/compare/v0.10.0...v0.10.1) (2026-12-31)


### Bug Fixes

* **client:** добавлены игры и победы в статистику игроков ([#121](https://github.com/LexaDel/seabattle/issues/121)) ([9991fb0](https://github.com/LexaDel/seabattle/commit/9991fb07e9c7ba94755787af2fd94e53e14b2df6))
* **client:** исправлен подсчёт промахов без автоматических отметок ([#120](https://github.com/LexaDel/seabattle/issues/120)) ([8d6b623](https://github.com/LexaDel/seabattle/commit/8d6b6236272c1380377a9b959b44b2ad150fd9ee))

## [0.10.0](https://github.com/LexaDel/seabattle/compare/v0.9.0...v0.10.0) (2026-12-30)


### Features

* **client:** добавлена страница рейтинга игроков ([#94](https://github.com/LexaDel/seabattle/issues/94)) ([#118](https://github.com/LexaDel/seabattle/issues/118)) ([bc552ac](https://github.com/LexaDel/seabattle/commit/bc552acf6b841815d129db7c6b68fd844863f2f0))
* **client:** История матчей ([#93](https://github.com/LexaDel/seabattle/issues/93)) ([#116](https://github.com/LexaDel/seabattle/issues/116)) ([a3c498a](https://github.com/LexaDel/seabattle/commit/a3c498a07cc103dec060d6ba442aa1c81cb3ab4b))
* **client:** Расширенная статистика ([#95](https://github.com/LexaDel/seabattle/issues/95)) ([#119](https://github.com/LexaDel/seabattle/issues/119)) ([53cd2ac](https://github.com/LexaDel/seabattle/commit/53cd2acd60601c841757d343fe7ee6d278632f70))

## [0.9.0](https://github.com/LexaDel/seabattle/compare/v0.8.0...v0.9.0) (2026-12-29)


### Features

* **client:** общий Socket.IO lifecycle и realtime-события друзей ([#91](https://github.com/LexaDel/seabattle/issues/91)) ([#110](https://github.com/LexaDel/seabattle/issues/110)) ([93e063e](https://github.com/LexaDel/seabattle/commit/93e063e9466ded05288752992802c83df883663b))
* **client:** Приглашения в онлайн-бой ([#91](https://github.com/LexaDel/seabattle/issues/91)) ([#113](https://github.com/LexaDel/seabattle/issues/113)) ([5d9fcdb](https://github.com/LexaDel/seabattle/commit/5d9fcdb8993a4431fa199b751ac47b9c516017e0))
* **client:** Профиль друзей ([#91](https://github.com/LexaDel/seabattle/issues/91)) ([#112](https://github.com/LexaDel/seabattle/issues/112)) ([b5b25b5](https://github.com/LexaDel/seabattle/commit/b5b25b5306eba9503299fdbf340ae3adae24f6da))


### Bug Fixes

* **ci:** ускорен прогон CI за счёт параллельного графа, воркеров E2E и чистки ожиданий Storybook ([#115](https://github.com/LexaDel/seabattle/issues/115)) ([eede931](https://github.com/LexaDel/seabattle/commit/eede9314d50b1a68354e42b398ee9ec8028fb34b))
* **client:** синхронизированы дружба, видимость, сессия вкладок и активные приглашения при reconnect ([#114](https://github.com/LexaDel/seabattle/issues/114)) ([e194e98](https://github.com/LexaDel/seabattle/commit/e194e98c3f56eca7133076100ce90c955a864a83))

## [0.8.0](https://github.com/LexaDel/seabattle/compare/v0.7.6...v0.8.0) (2026-12-28)


### Features

* **i18n:** Интернационализация интерфейса и английский язык ([#99](https://github.com/LexaDel/seabattle/issues/99)) ([c7446c7](https://github.com/LexaDel/seabattle/commit/c7446c7a587190f7dfe991737b898c61cf63cf58))
* **model:** Модель матча и live-запись и backfill ([#105](https://github.com/LexaDel/seabattle/issues/105)) ([25bf654](https://github.com/LexaDel/seabattle/commit/25bf654e98a3c0d983a1a94d28bb0a7d76d99b01))
* **server:** PWA-критичный backend ([#104](https://github.com/LexaDel/seabattle/issues/104)) ([9c8ab29](https://github.com/LexaDel/seabattle/commit/9c8ab295876ca9fe39952ed3f38eda774041eb5d))
* **server:** добавлены API истории, рейтинга и расширенной статистики ([#98](https://github.com/LexaDel/seabattle/issues/98)) ([#106](https://github.com/LexaDel/seabattle/issues/106)) ([faf69ed](https://github.com/LexaDel/seabattle/commit/faf69ed66d056854064324a5c706cedce8ff1c8c))
* **server:** Друзья и приглашения ([#107](https://github.com/LexaDel/seabattle/issues/107)) ([bffda1e](https://github.com/LexaDel/seabattle/commit/bffda1e3bb99f89f6d29f92a1eba0dfa4cfa3b74))

## [0.7.6](https://github.com/LexaDel/seabattle/compare/v0.7.5...v0.7.6) (2026-12-24)


### Bug Fixes

* **client:** фикс расположения поля боля на смартфоне и списка потопленых кораблей ([#90](https://github.com/LexaDel/seabattle/issues/90)) ([9ab0db7](https://github.com/LexaDel/seabattle/commit/9ab0db778618118a9cd78cfbfa81bc14abb669f7))

## [0.7.5](https://github.com/LexaDel/seabattle/compare/v0.7.4...v0.7.5) (2026-12-24)


### Bug Fixes

* **ai:** блокировка стрельбы вокруг корабля когда тот убит ([#88](https://github.com/LexaDel/seabattle/issues/88)) ([fd3c370](https://github.com/LexaDel/seabattle/commit/fd3c37008919621de4d6f5dd5fbf806887ff0f55))

## [0.7.4](https://github.com/LexaDel/seabattle/compare/v0.7.3...v0.7.4) (2026-12-24)


### Bug Fixes

* **ai:** Исправление стрельбы ai и повторного хода после попадания ([#85](https://github.com/LexaDel/seabattle/issues/85)) ([17ebbf4](https://github.com/LexaDel/seabattle/commit/17ebbf469f1d7e97c5dbe0920b4e6439b16e1566))
* **dependabot:** Фикс уязвимостей ([#87](https://github.com/LexaDel/seabattle/issues/87)) ([f88d7c1](https://github.com/LexaDel/seabattle/commit/f88d7c15ba01d27e6749d7dcf9b30676671db7d7))

## [0.7.3](https://github.com/LexaDel/seabattle/compare/v0.7.2...v0.7.3) (2026-12-23)


### Bug Fixes

* **server:** Исправление иконки о неработающем сервере ([#83](https://github.com/LexaDel/seabattle/issues/83)) ([0acb13e](https://github.com/LexaDel/seabattle/commit/0acb13ef0603167dac8a3271b19f2e8c5e889959))

## [0.7.2](https://github.com/LexaDel/seabattle/compare/v0.7.1...v0.7.2) (2026-12-23)


### Bug Fixes

* **server:** Исправление иконки о неработающем сервере ([#81](https://github.com/LexaDel/seabattle/issues/81)) ([5f2b075](https://github.com/LexaDel/seabattle/commit/5f2b0756975a8033b78ad0def6d47fc2237d62c3))

## [0.7.1](https://github.com/LexaDel/seabattle/compare/v0.7.0...v0.7.1) (2026-12-23)


### Bug Fixes

* **ci:** Исправление деплоя ([#79](https://github.com/LexaDel/seabattle/issues/79)) ([1f49e36](https://github.com/LexaDel/seabattle/commit/1f49e36410382c17b8fdf8b140c662d07f7f7498))

## [0.7.0](https://github.com/LexaDel/seabattle/compare/v0.6.7...v0.7.0) (2026-12-23)


### Features

* **client:** Новые экраны предигрового сценария ([#72](https://github.com/LexaDel/seabattle/issues/72)) ([491138c](https://github.com/LexaDel/seabattle/commit/491138cd6c8fc1924d015fe1a3827bf397a32c98))
* **client:** онлайн-расстановка флота и ожидание соперника ([#77](https://github.com/LexaDel/seabattle/issues/77)) ([ff67a43](https://github.com/LexaDel/seabattle/commit/ff67a432bb7382130bc85c01af48e7076c2577b0))
* **server:** ручная онлайн-расстановка кораблей в протоколе и на сервере ([#76](https://github.com/LexaDel/seabattle/issues/76)) ([5ecbca5](https://github.com/LexaDel/seabattle/commit/5ecbca5c38d22ff079f21e20a4b3d0a557b207c0))

## [0.6.7](https://github.com/LexaDel/seabattle/compare/v0.6.6...v0.6.7) (2026-12-21)


### Bug Fixes

* **client:** Редизайн ([#70](https://github.com/LexaDel/seabattle/issues/70)) ([f144f44](https://github.com/LexaDel/seabattle/commit/f144f4462822dc6718c2eeb5e44811ca9322a79b))

## [0.6.6](https://github.com/LexaDel/seabattle/compare/v0.6.5...v0.6.6) (2026-12-21)


### Bug Fixes

* fix send url in email ([#66](https://github.com/LexaDel/seabattle/issues/66)) ([ef5db21](https://github.com/LexaDel/seabattle/commit/ef5db21c19482d682c788f431e0e52b364d9988a))
* run prisma migrations on Railway server startup ([#69](https://github.com/LexaDel/seabattle/issues/69)) ([bc28527](https://github.com/LexaDel/seabattle/commit/bc28527be3299c89cdf2442947890a1183a8573e))

## [0.6.5](https://github.com/LexaDel/seabattle/compare/v0.6.4...v0.6.5) (2026-12-20)


### Bug Fixes

* fix CI ([#62](https://github.com/LexaDel/seabattle/issues/62)) ([a2a055f](https://github.com/LexaDel/seabattle/commit/a2a055fc18218bf20c917a562130b272e7d92027))

## [0.6.4](https://github.com/LexaDel/seabattle/compare/v0.6.3...v0.6.4) (2026-12-20)


### Bug Fixes

* use prod env vars only for release build step ([#60](https://github.com/LexaDel/seabattle/issues/60)) ([e0144a3](https://github.com/LexaDel/seabattle/commit/e0144a320175113ad6eb595e6a22f4dba8d52f6f))

## [0.6.3](https://github.com/LexaDel/seabattle/compare/v0.6.2...v0.6.3) (2026-12-20)


### Bug Fixes

* Fix release ([#58](https://github.com/LexaDel/seabattle/issues/58)) ([da71aaa](https://github.com/LexaDel/seabattle/commit/da71aaa919dcf07de15d6520085fc5813dc897cc))

## [0.6.2](https://github.com/LexaDel/seabattle/compare/v0.6.1...v0.6.2) (2026-12-20)


### Bug Fixes

* fix CI ([#56](https://github.com/LexaDel/seabattle/issues/56)) ([073cac1](https://github.com/LexaDel/seabattle/commit/073cac1ac9de49418062660404e1c1c847380788))

## [0.6.1](https://github.com/LexaDel/seabattle/compare/v0.6.0...v0.6.1) (2026-12-20)


### Bug Fixes

* фикс процесса релиза ([#52](https://github.com/LexaDel/seabattle/issues/52)) ([0b5160f](https://github.com/LexaDel/seabattle/commit/0b5160f22bfcc940bacdf6cd18fc2eac9b0c7caa))
* фикс сборки сервера ([#54](https://github.com/LexaDel/seabattle/issues/54)) ([80ccad7](https://github.com/LexaDel/seabattle/commit/80ccad7256d50fe064e73baa5c02ecbbc9c40559))

## [0.6.0](https://github.com/LexaDel/seabattle/compare/v0.5.2...v0.6.0) (2026-12-20)


### Features

* add highlight for cells which hitted ([24cbe11](https://github.com/LexaDel/seabattle/commit/24cbe115372f07bee2fda636a8ce7de0336499dd))
* add oxfrm and stylelint  ([#33](https://github.com/LexaDel/seabattle/issues/33)) ([f8c9f57](https://github.com/LexaDel/seabattle/commit/f8c9f57fe3cbc2eeac7708e36050c482851fc5b1))
* add tests ([#36](https://github.com/LexaDel/seabattle/issues/36)) ([4237b07](https://github.com/LexaDel/seabattle/commit/4237b0712c447b84f19503feafbc80374fe5eefd))
* **client:** Реализация онлайн игры ([#43](https://github.com/LexaDel/seabattle/issues/43)) ([f10cc95](https://github.com/LexaDel/seabattle/commit/f10cc95dab3e5cedb0f7c416e862a5e308df07e2))
* **client:** Редизайн ([#44](https://github.com/LexaDel/seabattle/issues/44)) ([7db6b6c](https://github.com/LexaDel/seabattle/commit/7db6b6c76b7e22298500006a27c9fe3804a00668))
* **game-server:** Протокол и игровой сервер ([#42](https://github.com/LexaDel/seabattle/issues/42)) ([4df9397](https://github.com/LexaDel/seabattle/commit/4df9397e8d96ab11bb86c35ec20cfbd0e6d4f97a))
* make turn pc smarter ([a9e9356](https://github.com/LexaDel/seabattle/commit/a9e9356fe29fd8c6172e36613cfa119878e930ab))
* refactoring project ([#34](https://github.com/LexaDel/seabattle/issues/34)) ([673f23f](https://github.com/LexaDel/seabattle/commit/673f23f00ac579eb64ab29a3f1e3de6a741a09fd))
* remove gulp ([#31](https://github.com/LexaDel/seabattle/issues/31)) ([71edd66](https://github.com/LexaDel/seabattle/commit/71edd664388b99c434cae2b944e879e696be3a77))
* **server:** каркас игрового сервера и автоматическое версионирование ([#39](https://github.com/LexaDel/seabattle/issues/39)) ([21f08c7](https://github.com/LexaDel/seabattle/commit/21f08c7ac6c10662527a37a3f65eae563b9268d3))


### Bug Fixes

* fix crash outside the array ([97c3442](https://github.com/LexaDel/seabattle/commit/97c34423b34b7abe2ad3806a25174e2d1fe411ff))
* fix display ship ([04f6120](https://github.com/LexaDel/seabattle/commit/04f6120ca9a85bde631accf8c4e1ef04308b1ba7))
* fix highlight around hit cell ([f2552af](https://github.com/LexaDel/seabattle/commit/f2552af2776d05cc9636ac71dfc3f5b7953f37ed))
* fix style for panel information of player ([d40584c](https://github.com/LexaDel/seabattle/commit/d40584c9883f670e96d9fb9154a53b187b195600))
* remove console log ([be2374e](https://github.com/LexaDel/seabattle/commit/be2374e4dddebf003dd67dd3e89ade08627e2ea5))
* фикс процесса релиза ([#49](https://github.com/LexaDel/seabattle/issues/49)) ([8a2d453](https://github.com/LexaDel/seabattle/commit/8a2d453166751e1b93f4a9138c10048e91070e6f))
* фикс процесса релиза ([#51](https://github.com/LexaDel/seabattle/issues/51)) ([47a60f6](https://github.com/LexaDel/seabattle/commit/47a60f673d8bb06707d2dd2c593ebd3120c42e00))
* фикс сборки релиза ([#45](https://github.com/LexaDel/seabattle/issues/45)) ([4894313](https://github.com/LexaDel/seabattle/commit/489431341c3f5deb443ba1c3cc9e81b275bd17f9))
* фикс сборки релиза ([#47](https://github.com/LexaDel/seabattle/issues/47)) ([8b1055f](https://github.com/LexaDel/seabattle/commit/8b1055f5c7075fae4e04ee622c083ea7a7bd9734))

## [0.5.2](https://github.com/LexaDel/seabattle/compare/v0.5.1...v0.5.2) (2026-12-20)


### Bug Fixes

* фикс сборки релиза ([#47](https://github.com/LexaDel/seabattle/issues/47)) ([8b1055f](https://github.com/LexaDel/seabattle/commit/8b1055f5c7075fae4e04ee622c083ea7a7bd9734))

## [0.5.1](https://github.com/LexaDel/seabattle/compare/v0.5.0...v0.5.1) (2026-12-20)


### Bug Fixes

* фикс сборки релиза ([#45](https://github.com/LexaDel/seabattle/issues/45)) ([4894313](https://github.com/LexaDel/seabattle/commit/489431341c3f5deb443ba1c3cc9e81b275bd17f9))

## [0.5.0](https://github.com/LexaDel/seabattle/compare/v0.4.0...v0.5.0) (2026-12-20)


### Features

* add tests ([#36](https://github.com/LexaDel/seabattle/issues/36)) ([4237b07](https://github.com/LexaDel/seabattle/commit/4237b0712c447b84f19503feafbc80374fe5eefd))
* **client:** Реализация онлайн игры ([#43](https://github.com/LexaDel/seabattle/issues/43)) ([f10cc95](https://github.com/LexaDel/seabattle/commit/f10cc95dab3e5cedb0f7c416e862a5e308df07e2))
* **client:** Редизайн ([#44](https://github.com/LexaDel/seabattle/issues/44)) ([7db6b6c](https://github.com/LexaDel/seabattle/commit/7db6b6c76b7e22298500006a27c9fe3804a00668))
* **game-server:** Протокол и игровой сервер ([#42](https://github.com/LexaDel/seabattle/issues/42)) ([4df9397](https://github.com/LexaDel/seabattle/commit/4df9397e8d96ab11bb86c35ec20cfbd0e6d4f97a))
* **server:** каркас игрового сервера и автоматическое версионирование ([#39](https://github.com/LexaDel/seabattle/issues/39)) ([21f08c7](https://github.com/LexaDel/seabattle/commit/21f08c7ac6c10662527a37a3f65eae563b9268d3))

## [0.4.0](https://github.com/LexaDel/seabattle/compare/v0.3.0...v0.4.0) (2026-12-15)


### Features

* refactoring project ([#34](https://github.com/LexaDel/seabattle/issues/34)) ([673f23f](https://github.com/LexaDel/seabattle/commit/673f23f00ac579eb64ab29a3f1e3de6a741a09fd))

## [0.3.0](https://github.com/LexaDel/seabattle/compare/v0.2.0...v0.3.0) (2026-12-15)


### Features

* add oxfrm and stylelint  ([#33](https://github.com/LexaDel/seabattle/issues/33)) ([f8c9f57](https://github.com/LexaDel/seabattle/commit/f8c9f57fe3cbc2eeac7708e36050c482851fc5b1))
* remove gulp ([#31](https://github.com/LexaDel/seabattle/issues/31)) ([71edd66](https://github.com/LexaDel/seabattle/commit/71edd664388b99c434cae2b944e879e696be3a77))
