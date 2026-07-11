# TelliGenerator

TelliGenerator is a synthetic relational data generator built for healthcare
schemas. It designs multi-table, foreign-key-aware datasets in the browser,
generates realistic-looking (never real) patient, provider, and claims data
via faker.js, and exports it as CSV, pipe-delimited, fixed-width, JSON, or SQL
insert statements. A built-in Express server also serves the same generation
engine as a live mock API for local app development.

## Data model: Projects -> Sets -> Tables -> Columns

- **Project** (`SavedLayout`) is the top-level saved schema -- what you load,
  save, or export. A project can hold multiple **Sets**.
- **Set** (`TableSet`) is an independent, self-contained schema (job/batch)
  within a project. Foreign keys only resolve *within* one Set -- there's no
  cross-Set FK linking, so one project can host several unrelated schemas
  side by side without them colliding. Table names only need to be unique
  within a Set for schema storage; the single-table Mock API endpoint below
  looks tables up by name across every Set, so keep names globally unique if
  you plan to query that endpoint (or use the all-tables endpoint, which is
  scoped by Set id and has no such ambiguity).
- **Table** (`TableDefinition`) has a name, a row count, and a list of
  columns.
- **Column** (`ColumnDefinition`) has a name, a generation strategy
  (`type`/`generator`), and a `config` object controlling everything else
  (nullability, prefix/suffix, fixed-width padding, foreign key target, etc).

Custom reference vocabularies (user-declared lookup lists) live at the
Project level and are shared across every Set in that project.

## Column generation strategies

Pick a strategy per column from the Schema Designer's Strategy dropdown:

- **Healthcare Presets** -- a curated set of domain-specific generators
  (patient names, DOB, SSN, diagnosis codes, vitals, etc).
- **Full Faker Library** -- every zero-argument, scalar-returning method
  across faker.js's modules (person, phone, finance, commerce, and dozens
  more), browsable by module with a method sub-select, for anything the
  presets don't cover. Methods that require arguments (e.g. `helpers.*`) or
  return unsupported structured values are left out, since there's no column
  UI for supplying arguments.
- **SQL Composite Formula** -- build a column's value from a small formula
  language evaluated against the other columns already generated for that
  row: `CONCAT(a, b, ...)`, `SUBSTR(str, start, length)` (1-based), `YEAR(date_str)`,
  `RANDOM_INT(min, max)`, and `SEQUENCE()`. Useful for composite IDs like
  `CONCAT('PAT-', UPPER(SUBSTR(last_name, 1, 3)), '-', YEAR(date_of_birth), '-', SEQUENCE())`.
- **Auto-Sequence #** -- a simple incrementing integer.
- **Constant Value** -- a fixed literal for every row.
- **Reference Vocabulary** -- picks a random value from one of the project's
  custom lookup lists (e.g. a fixed set of insurance plan codes).

Any column can also reference another table in the same Set as a **foreign
key** (Advanced Settings -> Referential Integrity), turning it into a
relationally-consistent pointer instead of an independent value.

## Referential integrity

- FK columns always resolve to a real row from the referenced parent table,
  generated in the same pass -- never a dangling reference.
- **Row-count ceiling**: a child table can never be configured with more rows
  than its smallest referenced parent table, since every child row needs a
  real parent to point to.
- **Relationship groups**: by default, two FK columns pointing at the same
  parent table are treated as independent relationships (e.g.
  `primary_provider_id` and `referring_provider_id`, both -> `Providers`) and
  each resolves against its own random parent row. If two or more FK columns
  actually describe *the same* relationship (e.g. `patient_id` and
  `patient_last_name`, both really about "this patient"), give them the same
  **Relationship Group** label in Advanced Settings to lock them to one
  consistent parent row per generated record.

## Schema Designer

- Add, rename, and delete columns; drag a column's left-side grip handle to
  reorder it within the table.
- Every column has an Advanced Settings panel for nullability (with a
  configurable null-percentage), prefix/suffix, fixed-width padding, and (for
  FK columns) the parent table/column and relationship group.

## Export formats

- `csv`, `pipe` -- delimited text, with an **Include Header Row** opt-in
  (enabled by default) to control whether the column-name header row is
  emitted. Only meaningful for these two formats.
- `fixedWidth` -- fixed-column-width flat file, using each column's
  configured width/padding.
- `json` -- a plain JSON array of row objects.
- `sql` -- `INSERT INTO ... VALUES (...)` statements.

The Data Previewer lets you preview any table's output live, download the
whole project as a zip of per-table export files, and (in the Developer Mock
API tab) copy ready-to-use API URLs.

## Developer Mock API

The Express server exposes the same generation engine as a live mock API,
useful for pointing another app's dev environment at realistic sample data
without a real database:

- `GET /api/mock/:tableName?count=15&format=json&includeHeader=false` --
  generates one table. Each call runs its own isolated generation pass, so
  calling this separately for two related tables will **not** produce
  matching FK values between the two responses.
- `GET /api/mock/all/:setId?format=json&multiplier=2&includeHeader=false` --
  generates every table in a Set from **one** consistent pass, so FK columns
  in the response always resolve against a parent row present in that same
  response. Use this whenever you need more than one table with correct
  cross-table relationships. `multiplier` scales every table's configured row
  count by the same factor (default 1); this endpoint doesn't accept a hard
  `count` override, since that would break the parent/child row-count ratio
  the referential-integrity guarantee depends on.

Query params, where applicable: `count` (number, single-table endpoint only,
default 10), `format` (`csv | pipe | fixedWidth | json | sql`, default
`json`), `multiplier` (number, all-tables endpoint only, default 1),
`includeHeader` (boolean, csv/pipe only, default true).

## Setup

**Prerequisites:** Node.js

```bash
npm install       # install dependencies
npm run dev       # start the dev server (Express + Vite middleware) on http://localhost:3000
npm test          # run the test suite (vitest)
npx tsc --noEmit  # or: npm run lint -- typecheck the whole project
npm run build     # production build (client bundle + bundled server)
npm start         # run the production build (after npm run build)
```

## Tech stack

React 19, Vite, Express, Tailwind CSS, @faker-js/faker, TypeScript. Tests run
on vitest, with @testing-library/react + jsdom for component tests.
