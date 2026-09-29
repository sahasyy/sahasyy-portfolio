# Portfolio Reference Pass

Reference: https://imdaryl.com/
Local preview: http://localhost:3000/
Status: local only, not committed or deployed.

## Implemented

- Five drafting-sheet sections, outer registration marks, dimension rules, and section rail.
- Plus Jakarta Sans, JetBrains Mono, and handwritten notes.
- Nine-cell opening gallery with three, two, and one-column responsive layouts.
- Experience viewer with image tabs, play/pause, previous/next, keyboard scrubbing,
  collapsible tracks, elastic keyframes, sorting, and filtering.
- Expandable project collage using Sahas's projects and original links.
- Draggable personal photographs with paper, color treatment, glare, and bounded movement.
- Coordinate tooltips and a personal-geography map.
- Idle-fading, draggable, keyboard-accessible page minimap with small image variants.
- Spring-tilted paper ticket, cursor-following light, live drawing readouts, cutouts,
  and a self-contained SVG download.
- Year strip beginning in 2003, with known milestones and keyboard navigation.
- Revision title block, default-off audio, Last.fm integration, and existing contact links.
- Native detail dialogs with Escape, focus restoration, and background scroll locking.
- Reduced-motion styles, touch-specific behavior, and print styles.

## Intentional Adaptations

- Sahas's career, projects, photographs, interests, and links replace Daryl's content.
- Custom project cover art and existing still images replace the reference's video reels.
- The map is personal geography, not live visitor analytics. No visitor counts are fabricated.
- The ticket is a personal edition, not a globally numbered or geolocated visitor ticket.
- Project details open in dialogs; the reference uses separate work pages.
- No private reference backend, source repository, or analytics system has been copied.

## Checked

- Production compilation, TypeScript, focused ESLint, and whitespace checks.
- All 39 directly referenced local media/document assets exist.
- Desktop preview and narrow 390px / 320px layouts, including page-width overflow checks.
- Image switching, timeline keyboard selection, keyframe dragging, and track expansion.
- Project expansion, detail open/close, Escape, focus return, and body scroll restoration.
- Photo dragging without an accidental modal opening.
- Minimap drag and keyboard navigation.
- Ticket download and live spring readouts.
- Birth-year milestone selection.
- Production mobile browser check: no console errors or completed broken images observed.

Native iPhone Safari and Android hardware have not been tested. Print and reduced-motion
handling are implemented but have not had a separate visual-device pass.
