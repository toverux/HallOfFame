---
date: 2026-12-03
status: accepted
area: UI/components
---

# Error boundaries report a crash by the tree it hit, not by its stack

## Context

The game has no error boundary of its own, so the mod wraps everything it injects in
`ModErrorBoundary`, and an extension of a vanilla component falls back to that component through
`guardExtension`. Each boundary must decide which crashes to report as the mod's.

Three rules were live: report only a crash whose stack names the mod's bundle; report every crash a
boundary commits, since a vanilla component that crashes on its own throws again in the fallback and
never commits; or decide by the tree the boundary encloses.

The stack rule drops real mod bugs: a crash the mod causes in React or in a game component, such as
an undefined `cs2` import rendered, names no frame of the bundle. Reporting every committed catch
blames the mod for others' crashes: `extend` hands the enhancer the export's current value, another
mod's extension when that mod registered first, and a boundary also commits for a crash in an
effect.

## Decision

A boundary reports every crash under a tree the mod alone renders, and, under a guard where the
game's component or another mod's extension renders (`hasVanillaChildren`), only a crash whose stack
names the bundle. Each tree the mod renders inside a guarded extension, through a portal or
otherwise, gets a boundary of its own.

## Consequences

- A crash of the mod's own components reaches the player and Sentry whatever its stack names.
- A guarded wrapper's own body crashing with no frame of the bundle falls back unreported.
- A new tree the mod renders under a guarded extension needs its own `ModErrorBoundary`, as the
  slideshow controls and the photo mode's picture button have.
- A boundary's crash callback runs for any crash it catches, its fallback having replaced what the
  mod rendered.
