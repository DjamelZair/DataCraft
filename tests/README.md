# Tests

```sh
node --test tests/grader.test.mjs   # grading rules, no installation needed
npm install --no-save playwright-core && npx playwright-core install chromium-headless-shell
node tests/content.mjs              # every answer, in its real engine, on both datasets
node tests/audit.mjs CURRICULUM.md  # every exam question is taught first; updates the overview
node tests/update.mjs               # an installed app moves to a new version
node tests/ui.mjs                   # the app in a browser; add a folder for screenshots, then flow names
```

Set `PLAYWRIGHT` (path to playwright-core's index.mjs) and `CHROME` (path to a browser) to use existing copies.
