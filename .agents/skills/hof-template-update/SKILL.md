---
name: hof-template-update
description: Bring the template's later improvements into this mod, one template commit at a time. Use when the user wants to update the mod from the template, or to know what the template changed since the mod was made or where the mod departs from it.
---

# Update the mod from the template

Runs in the mod's repository, from its root.
The update procedure lives in the template, so each run fetches the latest one and follows it.

1. Read `.template.json` at the mod's root.
   Without it, say in one line that this skill runs in a mod: copy it into the mod's skills folder, renamed to the mod's prefix, and run it there. Then stop.
2. Clone the repository its `template` field names, full history and default branch, into a new temporary folder: `git clone <template> <folder>`.
3. Read `template/update.md` in that clone and follow it, the mod being this repository and the template being the clone.
4. Delete the clone once the run ends, whether the procedure finished or stopped.
