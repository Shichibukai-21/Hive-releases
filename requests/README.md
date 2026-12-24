Change a file here and push to start a build of the private Hive repo (first line: a Hive branch or commit).
- `check`: compile + unit tests
- `beta`: tests, then publish Hive Beta (add `dry` to build and sign only)
- `deploy`: the Worker (add `rules` for the Firestore rules too)
- `pc-beta`: Hive Beta for PC, published, with Hive's own twin kept as a draft (add `dry` to publish nothing, `quick` for the beta alone)
- `pc`: Hive for PC alone, as a draft on Hive-desktop-releases
