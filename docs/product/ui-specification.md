# UI Specification

The approved visual reference is `docs/design-references/approved-platform-matrix.png`. The same information architecture appears on macOS, Windows, and Linux; only native chrome, fonts, shortcuts, pickers, scale, and menus adapt.

## Layout

- Left zone: projects, project search, threads, recent projects, and creation controls.
- Center zone: project/thread header, model and permission controls, conversation, work log, approvals, and composer.
- Right zone: file, Git, search, terminal, MCP, problems, and tools views behind a slim rail.
- Status bar: runtime, privacy/offline state, model, permission mode, and Seeko version.

Unpinned panels are mutually exclusive. The center conversation never disappears. Narrow layouts overlay one panel at a time without width-janky text animation.

## Visual Tokens

Graphite neutrals define surfaces and borders. Blue is the restrained primary accent; green, amber, and red communicate state with text or icons so color is never the only signal. Radii are 5, 8, and 11 pixels. System UI fonts render interface text and a native monospace stack renders code.

## Interaction

`Ctrl/Cmd+K` opens the command palette. `Ctrl/Cmd+L` focuses the composer. Enter sends, Shift+Enter inserts a newline, and Escape interrupts or closes the most recent transient surface. Focus rings remain visible and reduced-motion preferences disable nonessential transitions.
