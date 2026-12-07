# A Dark Room in Saxon Planner

A Dark Room (v1.4) by Michael Townsend and contributors, from https://github.com/doublespeakgames/adarkroom at commit
1fada46 (2025-05-23), under the Mozilla Public License 2.0 (LICENSE.md). The source files here are the original files,
with these changes:

- index.html: jQuery loads from the copy the game ships (lib/jquery.min.js) instead of Google's CDN, and the Google
  Analytics tag is removed.
- index.html: the "saved." label and the language files are added with ordinary DOM calls instead of document.write
  (the planner starts the game's scripts after its save is restored, when document.write would wipe the page).
- script/audio.js: loadAudioFile resolves a sound's address against the page's base address (document.baseURI) instead
  of building it from window.location, so sounds load when the page is written into a frame.
- Left out (not used when the game runs): the translation sources (lang/*/strings.po and .pot; the compiled
  lang/*/strings.js are kept), doc/, tools/, dev-server.js, package.json, yarn.lock, contributing.md.
