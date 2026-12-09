---
name: Sentra
description: A calm, warm app that protects a person before, during and after a sextortion attack.
colors:
  ground: "#F7EFE9"
  ground-deep: "#EDE0D6"
  sand: "#FBF6F2"
  sand-line: "#EADDD3"
  chip: "#F1E4DA"
  chip-ink: "#5B4636"
  card: "#FFFFFF"
  ink: "#0B1433"
  ink-2: "#4A4F68"
  ink-3: "#6B6F86"
  blue: "#3344DD"
  blue-deep: "#1B2590"
  blue-tint: "#E3E6FB"
  blue-line: "#B9C0F4"
  rail-lavender: "#CDD3FF"
  magenta: "#D4126F"
  magenta-deep: "#B00F62"
  magenta-tint: "#FCE3EF"
  brand-magenta: "#E6197F"
  danger: "#C8102E"
  warn: "#B45309"
  ok: "#15803D"
typography:
  display:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "96px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  rail-title:
    fontFamily: "Oswald, Arial Narrow, sans-serif"
    fontSize: "38px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  report-title:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  subhead:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  body-chat:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.4
  chip:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.4
  rail-when:
    fontFamily: "Figtree, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "0.2em"
  mono:
    fontFamily: "Cascadia Mono, Consolas, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  mark: "7px"
  quiet: "11px"
  ctl: "14px"
  row: "16px"
  bubble: "20px"
  card: "24px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  card: "28px"
  page-x: "44px"
components:
  button-primary:
    backgroundColor: "{colors.magenta}"
    textColor: "{colors.card}"
    typography: "{typography.title}"
    rounded: "{rounded.ctl}"
    padding: "0 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "#BD0E62"
  button-ghost:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.ctl}"
    padding: "0 22px"
    height: "48px"
  button-ghost-hover:
    backgroundColor: "{colors.sand}"
  button-soft:
    backgroundColor: "{colors.magenta-tint}"
    textColor: "{colors.magenta-deep}"
    rounded: "{rounded.ctl}"
    padding: "0 22px"
    height: "48px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.quiet}"
    padding: "0 14px"
    height: "38px"
  button-disabled:
    backgroundColor: "{colors.ground-deep}"
    textColor: "#9A93A0"
  button-rail:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.ctl}"
    height: "48px"
  input:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "12px 16px"
  input-focus:
    backgroundColor: "{colors.card}"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "28px"
  chip:
    backgroundColor: "{colors.chip}"
    textColor: "{colors.chip-ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  chip-identifying:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue-deep}"
  clue-mark:
    backgroundColor: "{colors.card}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.mark}"
    padding: "1px 7px"
  bubble-them:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body-chat}"
    rounded: "{rounded.bubble}"
    padding: "10px 16px 12px"
  bubble-us:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.card}"
    typography: "{typography.body-chat}"
    rounded: "{rounded.bubble}"
    padding: "10px 16px 12px"
  collected-item:
    backgroundColor: "{colors.sand}"
    rounded: "{rounded.row}"
    padding: "12px 14px"
  advice:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.row}"
    padding: "16px 18px"
  rail:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.card}"
    width: "310px"
  rail-tab:
    textColor: "{colors.rail-lavender}"
    typography: "{typography.rail-title}"
    padding: "24px 14px 24px 84px"
  rail-tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.row}"
    padding: "14px 22px"
---

# Design System: Sentra

## Overview

**Creative North Star: "The Calm Witness"**

Sentra is a warm room for a frightened person that quietly writes everything down. The canvas is a cream ground holding soft white cards, navy ink and plain sentences; nothing on it shouts except the one thing she should press next. Beside it, a 310px royal-blue timeline rail tells her where she is in the story (Before, During, After) with a magenta line that draws itself from step to step. The blue is her voice and the evidence she is gathering; the magenta is action and position; the warm neutrals are the calm around both.

Density is low and type is large, because the first audience reads it from the back of a room on a projector and the real audience may be a distressed minor. Every panel opens with one balanced headline and one line of help, then the tool. Numbers that matter (the risk score, the points behind it, amounts, account numbers, timestamps) are set in tabular figures so they read as records, not decoration.

The world rejects the cold security-dashboard default: no slate sidebar with grey panels, no teal, no blue primary button. The royal-blue rail is the brand's poster colour carrying navigation, not a dark admin chrome; the main canvas stays warm.

**Key Characteristics:**
- Cream ground (#F7EFE9) with white cards on a warm, two-layer shadow; no card borders.
- A 310px royal-blue timeline rail with Oswald uppercase step titles and a wavy magenta progress line.
- Magenta only on what can be pressed and on her position in the timeline (the wavy line and the node rings).
- Royal blue for the victim's approved messages, identifying clues, advice and AI status.
- Figtree throughout the canvas at 17px body, 800-weight headlines, tabular figures for every number.
- Motion that eases out and settles (cubic-bezier(0.16, 1, 0.3, 1)), all of it removed under reduced motion.

## Colors

A warm cream-and-navy base with two saturated poster colours that each carry one job: royal blue speaks for the victim, magenta asks for action.

### Primary
- **Action Magenta** (magenta): the fill of primary buttons (Analyze, Approve & copy, Generate report, Print / Save as PDF) with white 16px bold text. Deepened from the brand pink so white text clears contrast.
- **Poster Magenta** (brand-magenta): the undiluted brand pink, used only to mark position inside the rail (the wavy progress line, the active node and its halo ring) and in the glow under primary buttons.
- **Pressed Magenta** (magenta-deep): text on the soft "Add message" button.
- **Blush** (magenta-tint): fill of the soft secondary-action button.

### Secondary
- **Royal Blue** (blue): the rail's ground (inside a gradient from #3949EA to #2D3CCB), the victim's approved chat bubbles, the "Suggested reply" label, disclosure summaries, text links, report section headings, focus outlines and checkbox accents.
- **Midnight Blue** (blue-deep): text on blue tints: clue marks, identifying chips, advice boxes, the SHA-256 seal label, the AI pill.
- **Blue Mist** (blue-tint): advice and seal panels, identifying chips, the AI pill, the input focus halo, the flash a newly collected item arrives with, and text selection.
- **Clue Outline** (blue-line): the 1.5px inset ring around a highlighted clue in a message.
- **Rail Lavender** (rail-lavender): inactive rail step titles and the ring on unvisited nodes.

### Tertiary (risk levels)
- **Alarm Red** (danger): the high-risk score, its meter, and "Blackmailer" in the report conversation.
- **Amber** (warn): the medium-risk score and meter.
- **Safe Green** (ok): the low-risk score and meter.

### Neutral
- **Cream Ground** (ground): the page, the blackmailer's bubbles, rule-number tiles, the rail button's hover.
- **Deep Cream** (ground-deep): meter track, disabled buttons.
- **Sand** (sand): input fill, signal rows, collected items, the hash block, ghost-button hover.
- **Sand Line** (sand-line): input stroke and the dashed empty-list outline.
- **Beige Chip** (chip) with **Cocoa** (chip-ink): non-identifying clue-type chips (Demand, Deadline given, Amount demanded) and the offline-script pill.
- **Paper White** (card): every card, the report sheet, clue marks.
- **Navy Ink** (ink): all primary text, the rail's active band, the toast.
- **Slate Navy** (ink-2): lead paragraphs, rules, signal text, report row headers.
- **Mist Navy** (ink-3): hints, counts, metadata, timestamps.

### Named Rules
**The Pressable Magenta Rule.** Magenta marks what you can press and where you are in the timeline (the wavy line and the node rings), nothing else. In the canvas, exactly one magenta-filled button leads each moment; when the report is built, the magenta moves from Generate report to Print / Save as PDF.

**The Her Voice Is Blue Rule.** Royal blue belongs to the victim's side: her approved replies, the clues she is drawing out, advice to her, and the AI working for her. The blackmailer's words sit on cream and are never coloured.

**The Warm Neutral Rule.** Surfaces are cream, sand and beige with a warm undertone; text greys are navy-tinted. Pure black and neutral or cool grey surfaces do not appear.

## Typography

**Display Font:** Figtree (with Segoe UI, system-ui, sans-serif), self-hosted at 400 to 800
**Rail Font:** Oswald (with Arial Narrow, sans-serif), self-hosted at 600 and 700
**Mono Font:** Cascadia Mono (with Consolas, monospace), for SHA-256 fingerprints only

**Character:** Figtree is round, friendly and very legible at heavy weights, so headlines can be 800 without turning aggressive. Oswald is the one condensed, poster-like voice, reserved for the three timeline steps so the navigation reads like the hackathon poster.

### Hierarchy
- **Display** (800, 96px, line-height 1, -0.04em, tabular): the risk score percentage, coloured by level.
- **Rail Title** (Oswald 700, 38px, line-height 1, 0.01em, uppercase): "01 DETECT", "02 SHIELD", "03 EVIDENCE". The number is a separate tabular span in a lighter lavender (#B3BCFB) when inactive, turning hot pink (#FF4FA3) when active.
- **Headline** (800, 34px, line-height 1.15, -0.02em, balanced wrap): one per panel, a short plain sentence ("The AI talks. You breathe.").
- **Report Title** (800, 28px): the incident report heading.
- **Subhead** (800, 22px, -0.01em): the profile handle in a result, empty-state titles.
- **Title** (700, 18px, -0.01em): card headings ("Conversation", "Collected for the police"), with an inline 14px count beside them.
- **Body** (400, 17px, line-height 1.5): leads (max 84ch), help text. Chat messages step up to 18px at 1.45; the suggested reply is 18px semibold in a one-row textarea that grows with its content.
- **Label** (700, 14px): field labels, bubble metadata (600), suggestion labels.
- **Chip** (700, 13px): clue-type chips and pills.
- **Rail When** (800, 13px, 0.2em, uppercase, white, preceded by "· "): the Before / During / After line under each rail title.
- **Mono** (400, 14px, line-height 1.5, break-all): fingerprints in the seal and the report.

### Named Rules
**The One Condensed Voice Rule.** Oswald appears only in the rail's step titles. Every headline, label and number in the canvas is Figtree.

**The Tabular Evidence Rule.** Every number that is evidence or a measurement (score, signal points, collected values, counts, report tables) uses tabular figures.

## Layout

A two-column shell: a sticky, full-height 310px rail on the left and a fluid canvas on the right (max 1280px, centered, padded 32px 44px 72px). Each panel stacks a heading block (max 920px wide, 24px below) above its tool. Tools are asymmetric two-column grids with a 20px gap, wide side first: Detect splits 1.1fr / 1fr (form, result); Shield is fluid plus a 440px right column (conversation and suggested reply; collected list and safety rules); Evidence is fluid plus a 360px sticky control column (report sheet; notes, actions, seal). Cards stack with 16px gaps; card padding is 28px, card headers 22px 24px.

Spacing is a soft rhythm rather than a strict scale: 6 to 10px inside rows and between list items, 12 to 18px between related controls, 20 to 24px between cards and blocks, 28px card padding, 44px page gutter.

Below 1100px the canvas gutter drops to 16px 20px and every tool grid collapses to one column (the Evidence controls stop being sticky). Below 1000px the rail stops being sticky and stacks above the canvas. Below 640px the three-up number fields go single-column. Print shows only the report, edge to edge, without shadow or radius. The product is desktop-first; mobile is not yet designed.

## Elevation & Depth

A soft hybrid: one warm ambient shadow lifts cards off the cream, and everything inside a card is flat and tonal (sand rows, blue-tint panels, cream bubbles). Coloured glows are reserved for the magenta and the rail. Empty states drop the shadow entirely and use a 2px dashed warm outline on a half-transparent card, so "nothing here yet" reads as a slot rather than an object.

### Shadow Vocabulary
- **Card lift** (`box-shadow: 0 1px 2px rgba(11, 20, 51, 0.04), 0 10px 30px rgba(84, 52, 30, 0.07)`): every card and the report sheet. The long layer is brown-tinted so the shadow stays warm on cream.
- **Magenta glow** (`box-shadow: 0 4px 14px rgba(230, 25, 127, 0.26)`): under primary buttons only.
- **Rail lift** (`box-shadow: 0 6px 16px rgba(11, 20, 51, 0.22)`): the white New case button on the blue rail (0.3 alpha under the logo tile).
- **Toast** (`box-shadow: 0 14px 34px rgba(11, 20, 51, 0.28)`): the navy toast floating at the bottom center.
- **Focus halo** (`box-shadow: 0 0 0 4px` Blue Mist): focused inputs, with a royal-blue stroke.

### Named Rules
**The Flat Inside Rule.** Only cards, the toast and controls on the rail cast shadows. Rows, chips, bubbles and panels inside a card are separated by tone, never by shadow or border.

## Shapes

Soft, nested rounding that tightens as elements get smaller: cards and the report sheet at 24px, chat bubbles at 20px with the speaker's corner pinched to 6px, list rows and info panels at 16px, buttons and inputs at 14px, the quiet button at 11px, rule-number tiles at 9px, clue marks and the disclosure icon at 7px. Chips, pills, meters and status dots are fully round. The rail is the one square-edged surface: its active band runs edge to edge with no radius.

Borders are rare and meaningful: a 1px warm stroke on inputs and ghost buttons, a 1.5px inset blue ring on clue marks, a dashed stroke for empty states and the quiet demo button, and 1px warm dividers in the report table.

## Components

### Buttons
Confident, warm and unmistakable: one loud button per moment, the rest quiet.
- **Shape:** gently rounded (14px), 48px tall, 22px side padding, Figtree 700 16px.
- **Primary:** Action Magenta fill, white text, magenta glow. Hover deepens to #BD0E62.
- **Ghost:** white fill, navy text, 1px #E3D5CA stroke; hover warms to Sand with a #CDB9AA stroke.
- **Soft:** Blush fill with Pressed Magenta text, for adding a message; hover #F9D2E5.
- **Quiet:** 38px, dashed #D8C6B8 stroke, transparent, 14px semibold Slate Navy, for the demo trigger only.
- **Press:** every button scales to 0.97 on press (0.18s, ease-out).
- **Disabled:** Deep Cream fill, #9A93A0 text, no shadow, not-allowed cursor.
- **Text link:** royal blue 700 with a trailing arrow icon, deepening to Midnight Blue on hover.

### Chips
- **Style:** fully round, 13px bold, 4px 10px. Beige Chip with Cocoa text for clue types that describe the threat; Blue Mist with Midnight Blue for clue types that identify the blackmailer (bank account, RIB, phone, name, account).
- **Pills:** the reply-source pill uses the same shapes; beige for "Offline script", blue for AI.

### Cards / Containers
- **Corner Style:** 24px.
- **Background:** Paper White on the Cream Ground.
- **Shadow Strategy:** Card lift (see Elevation & Depth).
- **Border:** none; empty states use a 2px dashed #E3D5CA outline instead of a shadow.
- **Internal Padding:** 28px; header rows 22px 24px 0, lists 16px 20px 20px.

### Inputs / Fields
- **Style:** Sand fill, 1px Sand Line stroke, 14px radius, 12px 16px padding, placeholder #6A6E83. The profile-link input is 54px tall.
- **Hover:** stroke warms to #DCCBBE.
- **Focus:** fill turns white, stroke turns royal blue, 4px Blue Mist halo; no outline.
- **Labels:** 14px bold navy above the field, 8px gap. Checkboxes are 18px with royal-blue accent.

### Navigation (timeline rail)
- **Structure:** a sticky 310px column on a vertical royal-blue gradient: logo tile and "Sentra" (800, 24px) at top, three step buttons centered as a vertical tablist, AI status badge and New case button at the foot.
- **Step anatomy:** Oswald title with number, the uppercase "· BEFORE / DURING / AFTER" line, and a 16px description (84% white, max 24ch), left-padded 84px (rows padded 24px 14px 24px 84px) past a node centered 42px from the rail edge.
- **Line:** a 7px round-capped wavy SVG path through the three nodes, each stretch bulging to the opposite side by 30px. A faded magenta base line runs the full length; the live Poster Magenta line, flat with no glow, is drawn only down to the active node.
- **Nodes:** 14px blue dots with a lavender ring (unvisited), solid white (done), 30px magenta with a white inner ring and 6px magenta halo (active).
- **Active state:** a Navy Ink band fills the full row behind the active step; the title turns white and its number hot pink. Inactive titles brighten to white on hover.
- **Motion (GSAP):** on change, the band slides to the new row (0.6s, power3.inOut), the line redraws to the new node (0.9s, power2.inOut), the node pops from 0.3 scale (0.7s, back.out(2.6), 0.25s delay), the title nudges in 10px (0.5s, power3.out), and the panel's head and blocks rise 22px into place with a 0.07s stagger (0.55s, power3.out). On load, the line draws down to the current step (1.1s) while the rows slide in with a 0.1s stagger. Arrow Up / Down move between steps. All of it is skipped under prefers-reduced-motion.
- **Focus:** white outline inset 4px inside the rail.

### Chat Bubbles
- **Them:** Cream Ground fill, aligned left, bottom-left corner pinched to 6px, max 86% wide.
- **Us:** Royal Blue fill, white text, aligned right, bottom-right corner pinched, metadata at 78% white ("You · approved · 20:09").
- **Arrival:** each bubble settles up 6px and fades in (0.35s). The log scrolls between 240px and the viewport height minus 470px, fading at its top and bottom edges with a mask.

### Suggested Reply
A white card under the conversation (padding 16px 20px 18px 24px). One header row: on the left the royal-blue 14px bold "Suggestion" label with its source pill; on the right a ghost "Try another" and the primary "Approve & copy". Below it, a one-row auto-sizing textarea on Sand with no visible stroke holds the editable reply in 18px semibold. Below 1100px the header stacks, actions under the label. It settles in over 0.4s.

### Clue Mark (signature)
Identifying details inside the blackmailer's message (amounts, deadlines, RIB, phone numbers) are wrapped in a white, 7px-rounded mark with a 1.5px inset Clue Outline ring and bold Midnight Blue text, never breaking across lines. It is the visual moment where her side of the palette reaches into his words.

### Collected Item (signature)
A three-part row on Sand (16px radius, 12px 14px): clue-type chip, bold tabular value, and a "msg N" source on the right. New items arrive with a 1.6s flash: they scale up from 0.96 on Blue Mist and fade back to Sand.

### Risk Score Result
Handle as Subhead, platform and source in Mist Navy, then the Display score coloured by level, a bold 19px verdict, a 10px fully round meter that fills over 0.9s, a Blue Mist advice panel, the next-step button (primary when risk is high, ghost otherwise), and Sand signal rows with bold tabular "+N" points.

### Incident Report
A white sheet (24px radius, 44px 52px padding) with an 800 28px title, Mist Navy metadata, royal-blue 15px section headings, and full-width tables with 1px #F0E6DE row rules and Slate Navy row headers. The fingerprint sits in a Sand mono block. It prints alone, flat, at full width.

## Do's and Don'ts

### Do:
- **Do** keep exactly one magenta-filled button per moment, and move the magenta when the next step changes (Generate report, then Print / Save as PDF).
- **Do** put the victim's side in royal blue: her approved bubbles, clue marks, identifying chips, advice and AI status.
- **Do** set every number that is evidence or a measurement in tabular figures.
- **Do** lift cards with the warm two-layer Card lift shadow and keep everything inside them flat and tonal.
- **Do** open each panel with one plain, balanced 34px headline and one 17px lead line before the tool.
- **Do** use a dashed warm outline and no shadow for empty states.
- **Do** ease motion out with cubic-bezier(0.16, 1, 0.3, 1) or GSAP power3, and remove all of it under prefers-reduced-motion.

### Don't:
- **Don't** use magenta for decoration, headings, icons or status in the canvas; it only marks what you can press and your position in the timeline.
- **Don't** colour the blackmailer's messages; they stay on Cream Ground in Navy Ink.
- **Don't** introduce slate, teal, neutral grey surfaces or pure black; the canvas stays warm and the ink stays navy.
- **Don't** use Oswald outside the rail's step titles.
- **Don't** add borders around cards or shadows to rows, chips and bubbles inside them.
- **Don't** make royal blue the primary button colour; blue speaks for her, magenta asks for action.
