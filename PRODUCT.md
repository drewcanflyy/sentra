# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Anyone facing or helping with online sextortion can use Sentra: the victim herself (the pitch centers women and girls in Morocco), a relative, or a support association. They are usually scared, under time pressure from a blackmailer's deadline, and alone. The first audience is the jury of the Hackathon Stop Cyberviolence (Wednesday 9 December 2026), who will watch a live demo on a laptop and projector.

## Product Purpose

Sentra protects a person at the three stages of a sextortion attack:

- **Detect (before):** scores a suspicious profile from its link for the red flags of fake sextortion accounts.
- **Shield (during):** suggests calm replies to the blackmailer that stall, never send photos, and draw out identifying details (bank account, phone, name, other accounts), which are collected automatically.
- **Evidence (after):** builds a timestamped incident report with a SHA-256 fingerprint, ready for a complaint on E-Blagh (DGSN) or at a police station.

Success at the hackathon: the jury understands the full before/during/after flow in a two-minute demo and believes it could be deployed.

## Positioning

One tool that covers before, during and after the attack, with an AI that talks to the blackmailer in the victim's place while she approves every message, and turns that conversation into police-ready evidence.

## Operating Context

- Live demo on a laptop and projector (desktop only for now; mobile is later).
- Demo path: Detect "Try the example link" (87% high risk), Shield "Demo: simulate blackmailer" then "Approve & copy" four times, Evidence "Generate report" then "Print / Save as PDF".
- Runs locally with Node (`npm start`, port 3001). Offline scripted replies when no API key; Claude API when a key is set.
- The case stays in the browser (localStorage).

## Capabilities and Constraints

- App UI is entirely in English. Pitch slides in English, speaker notes in Darija.
- No scraping of social platforms: Detect uses the link plus optional details the user adds; the example link uses demo data.
- Shield never sends anything by itself: each reply is approved by the user and copied to the clipboard.
- Internal ids keep old names (panel-radar, /api/fa5); not user-visible.

## Brand Commitments

- Name: **Sentra**. Tools: **Detect · Shield · Evidence** (user-chosen).
- Logo: "AI shield", a glossy 3D royal-blue shield with a magenta AI sparkle (`logo/`). User-chosen.
- Colors: the user rejected slate + teal and wants the hackathon poster's colors: royal blue, magenta/pink, deep navy, cream.
- Must look professional and premium, not playful or "baseline".

## Evidence on Hand

- HCP 2019 national survey: about 1.5 million Moroccan women affected by online violence (used in the pitch).
- No users, testimonials, partners or pilots yet. ATEC and Nissae Souss are hackathon organizers named as hoped-for pilots, not confirmed partners: never present them as partners.

## Product Principles

1. The person in danger stays in control: nothing is sent or shared without her approval.
2. Calm under pressure: every screen should lower panic and say what to do next.
3. Evidence first: anything the blackmailer reveals is captured, timestamped and kept.
4. Never attack back: Sentra talks and documents; it does not hack.

## Accessibility & Inclusion

Readable from the back of a room on a projector: large type, strong contrast. Users may be distressed minors, so wording stays plain and non-judgmental.
