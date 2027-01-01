# DataCraft Academy — portable source (version 7)

A learning app in plain HTML, CSS and JavaScript. There is no build step and nothing to install.

## Run locally

Open a terminal in this folder and run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000/. Opening index.html directly does not work, because the databases and offline support need a web server. For your own deployment, serve these files over HTTPS.

Progress is stored in the browser and is not in this folder. Version 7 reads progress from versions 4, 5 and 6. Progress belongs to one address, so use the same host and port as before, or export and import it on the My progress page.

## Progress, backups and devices

| | What it does | What it does not do |
|---|---|---|
| Saved progress (`localStorage`) | Survives closing the app, restarts and updates | Belongs to one browser and one address; gone when site data is cleared |
| Automatic backups (IndexedDB, same browser) | Bring back earlier progress after a mistake or damage: 14 days, 5 updates, 10 imports or restores | Do not survive clearing site data or losing the device |
| Exported file | Survives both; can be added to the progress on another device | Only as new as the last export |
| Synchronisation between devices | Not built in | |

`progress.js` combines two copies of progress, for open windows and imports. Finished lessons, study days, exam attempts and skill evidence are added together. For unfinished SQL and exam answers the latest change wins. An import can also replace everything; `epoch` then tells other windows that this was on purpose. New fields in the progress need a rule in `merge()` only if the latest value is not good enough, and a check in `readProgress()` in `app.js`.

## Databases

| Engine | Where | Loaded |
|---|---|---|
| SQLite (sql.js) | `sql-wasm.*` | Always |
| PostgreSQL (PGlite 0.6.4) | `vendor/pglite`, 17 MB | When first used |
| DuckDB (duckdb-wasm 1.33.1-dev57.0) | `vendor/duckdb`, 37 MB | When first used |

All of them run inside the browser. After first use they also work offline. `vendor/duckdb/duckdb.js` is the package's browser build bundled with Apache Arrow using esbuild. Keep the licence files with the engines.

## Where things are

| File | Purpose |
|---|---|
| `courses.js`, `challenges.js`, `build-labs.js` | Original courses and guided workshops |
| `pro-courses.js` | Independent SQL, PostgreSQL, and Analytics & Big Data |
| `foundations.js` | Lessons that prepare for the exams, extra worked examples, and `examPrep`: which lessons prepare each exam question |
| `mixed.js` | Mixed practice problems and page |
| `exams.js`, `exam-bank.js`, `exam-engine.js` | Exam questions, practical questions with alternatives, exam pages |
| `hints.js` | Progressive hints and feedback for each wrong option |
| `dictionary.js` | Meaning, type, links and values of every column, notes under a task, and tips for empty results |
| `explorer.js` | Data explorer, and the messages for rows, no rows and errors |
| `editor.js`, `codemirror.js` | SQL editor and the bundled CodeMirror 6 |
| `datasets.js` | Generated datasets; seed 2 is the hidden data used for checking |
| `engines.js`, `grader.js` | Running SQL, and comparing and explaining results |
| `mastery.js` | Skill evidence, separate from XP |
| `progress.js`, `saved.js` | Combining progress and backups; the saved progress panel on My progress |
| `version.js` | Version number shown on My progress |
| `workbench.js`, `build-engine.js`, `app.js` | Lesson pages, workshops, navigation |

## Publishing a change

For a release, raise the number in `version.js`. After changing any app file, run `node tests/update.mjs --write` from the project folder. It sets the build in `version.js` and the version in `sw.js`, which tells installed apps that there is an update. They download it in the background and use it from the next opening. Without this step they keep the old version.

## Adding an exercise

Add an object to a course in `pro-courses.js` or to `mixed.js` with `task`, `answer`, `skill`, `dataset`, `hints` and optionally `engine`. Lessons in the older files must stay in order, because saved progress uses their position. To place a lesson between others, add it to `foundations.js` with its own id and the id of the lesson it follows. Set `ordered: true` only if the task states a complete order. For tasks that change data, add `verify`: a query that reads the data afterwards. Then run the tests in `../tests`.

Exam questions may only be reworded or added at the end of a list, because unfinished exams refer to their position. Add the lessons that prepare a new question to `examPrep`, and a different correct answer to `../tests/alternatives.mjs`. `../tests/audit.mjs` fails when an exam uses something that earlier lessons do not explain and practise, or when a column or value is missing from `dictionary.js`.

## Editor

`codemirror.js` is CodeMirror 6 bundled with esbuild as one file (MIT, see `CODEMIRROR-LICENSE.txt`). Suggestions contain SQL words and the exercise's own table and column names, never values or conditions. If the file is missing, a plain text box takes its place.
