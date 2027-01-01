# DataCraft Academy

A browser app for learning SQL, data modelling, data quality and analytics, from guided exercises to professional-level problems. SQLite, PostgreSQL (PGlite) and DuckDB all run inside the browser. All datasets are fictional.

## Run it

```sh
git clone https://github.com/DjamelZair/DataCraft.git
cd DataCraft/DataCraft_Academy
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000/. There is nothing to install or build.

## What is here

- [`DataCraft_Academy/`](DataCraft_Academy/README.md): the app, its structure and how to add exercises
- [`CURRICULUM.md`](CURRICULUM.md): what each exam question needs and which lessons teach it
- [`tests/`](tests/README.md): grading, content, curriculum and browser tests

SQLite (sql.js), PGlite, DuckDB, Apache Arrow and CodeMirror are third-party software. Their licences are included next to their files.
