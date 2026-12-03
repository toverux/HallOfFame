---
date: 2026-09-14
area: UI
symptoms:
  - 'Escape does not close a panel opened from the main-menu slideshow controls'
  - 'A vanilla dropdown in the slideshow controls stays open on Escape'
  - 'The shoulder buttons do not switch the tabs of a window opened from the slideshow controls'
  - 'The slideshow hotkeys act behind a modal covering the slideshow controls'
  - "A gamepad's select does not press a slideshow button, even with an `onSelect` passed"
  - 'A gamepad moves the focus over the controls a full-screen overlay covers, and presses one'
tags: [cs2-ui, cs2-input, input-action, focus, main-menu, escape, switch-tab, gamepad, overlay]
updated: 2026-12-03
---

# Back never reaches the slideshow controls

## Problem

Escape did nothing on a vanilla panel opened from the main-menu slideshow controls, and a vanilla
dropdown there stays open on it too.

## Root cause

In the main menu Escape arrives as the `Back` input action, and a plain input consumer is
`ActiveOnFocus` (`index.js:32942-32943`): it hears an action only while the focus sits on its
branch. The slideshow controls are mounted outside the focus path the main menu drives, so nothing
in them ever holds the focus, and every focus-bound consumer there stays deaf, the vanilla
`Panel`'s own close handling, the vanilla `TabNav`'s `Switch Tab` and the vanilla `Button`'s
`Select`, which runs its `onSelect` for a gamepad, included.

## Fix

Listen whatever holds the focus. `InputActionConsumer` from `cs2/input` with `ignoreFocusState`
runs `AlwaysActive` (`index.js:33061`), attached to the input root rather than to a focus branch
(`index.js:32928`):

```tsx
const backActions = useMemo(() => ({ Back: onClose }), [onClose]);

<InputActionConsumer actions={backActions} ignoreFocusState={true}>
```

## Prevention

Anything the slideshow controls open binds its own dismissal, and its own tab switching, this way. `screenshot-details-window.test.tsx`
covers it by sending `Back` and `Switch Tab` through an `EventInputProvider` with nothing focused.

The slideshow's own hotkeys are the reverse case: they reach the UI as input phases C# binds
(`useMenuControlsInputAction`), which no consumer, focus-bound or not, can swallow. A modal covering
the controls gates them in that hook, as the Creator Dashboard's open state does.

An overlay that holds no focus over controls that do takes more than its own actions: the input
stack hands an action to the first consumer from its top whose handler does not return `false`, so
one the overlay leaves untaken reaches the focus-bound navigation under it. Such an overlay maps
every action of `navActions` from `cs2/input` to a no-op beside its own, as `FullscreenImage` does,
pinned by its test; `InputActionBarrier` is focus-bound, so it cannot stand in.

The slideshow's round buttons stay mouse-only: a gamepad presses them only once the controls sit
in a navigation scope the main menu moves its focus into.
