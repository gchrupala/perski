# Perski

See `README.md` for how the app works and `docs/design.md` for why.

## Merging into master

`master` is the live app (GitHub Pages). The owner has approved merging
finished work into it without asking each time:

- Work on a branch. When the change is done and all tests pass
  (`node --test tests/*.test.js`), merge it into `master` by fast-forward and
  push, check that the live page has it, and say what went in.
- Never force-push `master`. No pull request is needed.

Ask first when

- the change could harm the saved progress (card ids, the format of the
  progress, `sync.js`),
- something has to be chosen by ear, or how something should work is open,
- `master` has commits that are not from this work.
