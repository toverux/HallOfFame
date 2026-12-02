---
date: 2026-12-02
area: UI
symptoms:
  - 'Interface Scaling is off in the settings, yet the root font size reads empty and useRem() follows the viewport'
tags: [cs2-ui, interface-scaling, rem, use-rem, bindings, ui-reload, testing]
---

# The UI forgets Interface Scaling off after a reload

## Problem

With Interface Scaling off, a UI reload (the dev watcher's, or `location.reload()`) brings the UI
back in the scaling-on state: `<html>` loses its inline `1px` font size and `useRem()` returns the
viewport's rem, so a layout tested for scaling off is silently tested for scaling on.

## What didn't work

Changing the setting again from the unity eval
(`Game.Settings.SharedSettings.instance.userInterface.interfaceScaling` then `Apply()`), in one
eval or toggled across two: the reloaded UI never received it.

## Root cause

The UI reads the setting from the `options.interfaceScaling` binding, defaulting to `true`
(`Xr(El, "interfaceScaling", !0)` in the UI bundle), and only its value sets the root's `1px`
(`document.documentElement.style.fontSize = e ? "" : "1px"`). After the reload that binding sits
at its default.

## Fix

Push the value straight into the binding from `game_eval`, which sets the `1px` root and makes
`useRem()` return 1:

```js
engine.trigger('options.interfaceScaling.update', false);
```

Push `true` the same way when done, and put the C# setting back before any clean quit saves it.
