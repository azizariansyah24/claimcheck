## Project name

ClaimCheck

## Tagline (elevator pitch)

Paste a viral claim before you share it — ClaimCheck shows the manipulation
signals in its wording, explains every point with evidence, and turns it
into a verification checklist. 100% on-device, no LLM, no tracking.

## Inspiration

The most-shared misinformation in Indonesia (and everywhere) does not arrive
as an article — it arrives as a forwarded WhatsApp/TikTok/X message:
"VIRAL!!! Share before it's deleted, doctors are shocked, 100% guaranteed,
they don't want you to know." Fact-checkers do vital work, but checking
takes time and the share button is instant. We wanted the missing first
step: a tool that makes a person *pause* by showing, transparently, *why*
a message is engineered to be shared before it is thought about — in the
language the message actually arrives in (Indonesian first, English too),
on the phone it arrives on, without sending the text anywhere.

## What it does

- Paste any claim (or tap one of 5 built-in examples) and get a **0–100
  language-risk score** with a plain-language verdict: pause / be careful /
  cross-check / few signals.
- **8 risk signals**, each with points, an explanation, and the exact
  matched phrases as evidence: sensational/clickbait wording, share-bait &
  urgency, numbers without a source, absolute/miracle promises, anonymous
  attribution & conspiracy framing, emotional/hostile loading, shouting
  formatting (ALL-CAPS ratio, `!!!`, emoji pile-ups), and missing checkable
  context (which only amplifies other signals — a plain announcement is
  not punished for having no source).
- **Good signals subtract points**: a *named* source (BMKG, BPS, Reuters,
  a journal, a ministry — the bare word "source" deliberately does not
  count, that is the anonymous trick), a link/DOI, a specific date, and
  measured/hedged language. A legitimate sourced disaster warning is
  tested to stay below "high".
- **Evidence is highlighted in the original text** (HTML-escaped first, so
  a pasted `<script>` can never execute).
- A **tailored verification checklist** is generated from the content:
  health claims → check the health ministry/WHO; investment claims →
  check regulator licensing; disaster claims → official agency info only;
  numbers → check official data, not a screenshot; share-bait → do not
  share yet. Checkboxes track progress.
- **History in localStorage only** (max 20, deletable), copyable summary,
  full **Indonesian/English UI toggle**, dark mode, mobile-responsive,
  keyboard/ARIA accessible, and a judge-friendly demo deep-link
  (`?demo=1` / `?demo=en`).
- **Honesty is a feature, on the page, not in fine print**: "ClaimCheck is
  a transparent local language heuristic — not an LLM, not a final
  fact-checker, and it never accesses the internet. A high score means the
  wording uses many manipulation patterns, not that the claim is
  definitely false."

## How we built it

Vanilla HTML/CSS/JavaScript, zero dependencies, zero build step, zero
network calls — it runs from `file://` or any static host. The analyzer
(`analyzer.js`) is a transparent rule-based NLP engine (bilingual
Indonesian/English lexicons + structural signals like caps ratio,
unsourced-number detection, and named-source attribution), written as a
UMD module so the *exact same code* that runs in the browser is unit-tested
in Node. Scoring weights are visible in one file and every point is
explained with its evidence, so a user (or judge) can disagree with the
machine — that explainability is the point. If signal points exceed 100,
the raw total is shown ("signal total 104, capped at 100") rather than
silently clamped.

## Challenges we ran into

- **Not punishing the innocent**: an early version penalised a neutral
  announcement for "missing context" and would have flagged legitimate
  urgent warnings. Missing context now only amplifies other signals, bare
  years are context rather than "unsourced statistics", and a sourced BMKG
  warning is a regression test.
- **The anonymous-source trick**: "trusted source says…" must score as
  risk, while "according to BMKG/BPS/Reuters…" must score as protection —
  so attribution detection is deliberately specific, never the bare word
  "source".
- **Honest AI positioning**: it would have been easy to bolt on an LLM API
  and call it an "AI fact-checker". That would be slower, cost money, leak
  private forwarded messages to a server, and hallucinate verdicts. A
  transparent on-device heuristic is the right tool for the pause-and-check
  moment — and we say exactly what it is.

## Accomplishments that we're proud of

- Example claims separate cleanly and are locked in by tests: viral
  miracle cure **100/100**, guaranteed-profit investment **81**, English
  clickbait **79**, sourced BMKG news **0**, neutral announcement **0**.
- **3 rounds of automated tests** (`node --test "tests/*.test.js"`): core function,
  edge cases/security (empty/huge input truncation at 20,000 chars, XSS
  escaping, 300-case deterministic fuzz keeping scores within 0–100), and
  a presentation/privacy contract (no `fetch`/XHR/WebSocket anywhere, no
  external resources, accessibility and responsive/dark-mode checks).
  Screenshot review during round 3 caught and fixed a real horizontal
  overflow bug on desktop and mobile.
- Works fully offline, in two languages, with no account and no data
  leaving the device — usable by exactly the family-group-chat audience
  most targeted by forwarded hoaxes.

## What we learned

Manipulation has a grammar. Share-bait, absolutes, anonymous attribution,
and unsourced precision-numbers recur across languages and topics, and
naming them with evidence changes the reader's posture from "forward" to
"verify" — without anyone having to trust a black-box verdict.

## What's next for ClaimCheck

- Browser extension / share-sheet integration so the check happens where
  the forward button is.
- Optional, clearly-labelled lookup links (fact-check search for the exact
  claim) — still no silent network calls with user text.
- More regional-language lexicons and community-reviewed signal weights.
- A small, consented, labelled dataset to evaluate the heuristic's
  precision/recall honestly against fact-checker verdicts.

## Built with

HTML, CSS, JavaScript (vanilla, no framework), Node.js `node:test` for the
test suite, localStorage. No APIs, no LLM, no external services.

## Try it

- Demo: open `index.html?demo=en` for the English example, `?demo=1` for Indonesian; or just open `index.html` from the repo — it works from `file://`, fully offline.
- Repo: https://github.com/azizariansyah24/claimcheck
- Screenshots: `screenshots/claimcheck-demo-en.png`,
  `screenshots/claimcheck-demo-id.png`, `screenshots/claimcheck-mobile-id.png`
- Tests: `node --test "tests/*.test.js"`

## Demo video script (~90 seconds)

1. **0:00–0:10 — Hook.** "This message just landed in your family group:
   *VIRAL, share before it's deleted, miracle cure, 100% guaranteed.* Your
   thumb is already on forward. ClaimCheck is the pause button."
   Open `?demo=en` (score 79, Very high) or `?demo=1` (100/100).
2. **0:10–0:35 — Explainability.** Scroll the signals: share-bait +22,
   sensational +18, absolute promises +18, anonymous attribution,
   shouting format — each with the exact phrases as evidence, highlighted
   in the original text. "Every point shows its receipts. You can disagree
   with the machine."
3. **0:35–0:50 — The honest part.** Point at the banner: "Not an LLM, not
   a fact-checker, nothing leaves the device. A high score means the
   wording is engineered — the verdict is still yours." Show the tailored
   checklist (don't share yet, find the original, check official data,
   health-authority check) and tick one box.
4. **0:50–1:10 — Not everything is a hoax.** Click "sourced news" example:
   score drops to 0 — named source, date, and measured language subtract
   points. Click "neutral announcement": also 0. "It rewards checkable
   writing instead of just punishing loud writing."
5. **1:10–1:25 — Bilingual + private.** Toggle ID/EN, show history stored
   locally only, copy the summary. "Indonesian first, English too, works
   offline from a single folder."
6. **1:25–1:30 — Close.** "ClaimCheck doesn't tell you what to believe.
   It shows you how a message is trying to make you share — before you do."
