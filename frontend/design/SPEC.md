# Notes to Questions landing page

The visual reference is `design-inspo-1.png` at 564 × 2360. The live page supplies the copy, destinations, and sample quiz. Compare sections at 1440 px by composition and styling.

## Reference section map

| Reference y, in pixels | Section | Notes to Questions |
| --- | --- | --- |
| 0–63 | Amber navigation | Links left, existing brand centered, Clerk controls right |
| 64–425 | Amber hero | Heading left, sample and sign-up actions right, original student illustration below with edge petals and ink marks |
| 426–557 | White figures strip | Five photos, 10–30 questions, one source excerpt per answer, retakes anytime |
| 558–826 | Cream introduction | Notes-to-transcript illustration left, existing workflow introduction right |
| 827–1227 | White feature grid | Charcoal title spanning two columns, three existing steps and one retake card |
| 1228–1569 | Charcoal section | Centered heading, outlined amber serif accent, and the existing interactive sample quiz |
| 1570–1857 | White checklist | Three actions drawn from the current sign-up copy and a phone illustration |
| No reference section | FAQ | Keep the three disclosures in individual white cards with amber toggles |
| 1858–2021 | Inset amber CTA | Original account CTA copy and destination, with a notes illustration |
| 2022–2216 | Cream store section | Omitted. Cream canvas continues behind the footer |
| 2217–2359 | Inset charcoal footer | Existing brand, a phrase from the hero, and the three existing footer links |

## Color and type

PIL samples use the most common RGB value in uninterrupted regions. For ink and the outline, use the repeated dark values around the hero heading and the outlined button. CSS variables scope these colors to the landing page.

| Role | Sample or region | CSS value |
| --- | --- | --- |
| Hero and CTA amber | Hero x 0–45, y 0–175. Repeated on CTA x 63–130, y 1996–2008 | `#F9C265` |
| Cream canvas and accent text | x 4–37, y 565–820 | `#FEF5E6` |
| Neutral charcoal | x 12–35, y 1240–1550 | `#1E1E1E` |
| Footer charcoal | x 48–97, y 2290–2332 | `#1D1D1D` |
| Card and white bands | x 375–495, y 935–973 | `#FFFFFF` |
| Pale amber ornament and tint | x 6–19, y 355–395 | `#FCD37B` |
| Warm ink and outline | Heading x 67–239, y 88–103 and button x 352, y 144 | `#271700` and `#522E00` |

The side-by-side browser crop compared Outfit, Hanken Grotesk, and Plus Jakarta Sans, plus Playfair Display Italic and Instrument Serif Italic. Outfit has the closest rounded geometry and line rhythm. Playfair Display has the fuller italic forms seen in the reference pill. Use Outfit at 500 for headings with normal tracking, and Playfair Display at 500 italic for accents. The existing Inter remains the UI font outside the landing page.

## Components

- Use a solid charcoal italic pill with cream text on amber, an amber-tint pill with a fine dark-amber outline on cream and white, and a transparent amber-outlined pill on charcoal.
- Use fully rounded CTA buttons with up-right arrows and charcoal, outline, or amber fills. Keep the sample quiz controls and sign-in routes.
- Use 18–20 px white cards, a soft offset shadow, and a fine icon over a slightly offset amber disc. Use roughly 96–120 px section padding on desktop, with smaller spacing on phones.
- Keep hero petals, rays, and ink flourishes as inline SVG. Use the existing student artwork in the hero and original note and phone diagrams below it.
- Keep the principal content within equal left and right margins. Stack the hero, illustration pairs, and cards on mobile. Preserve keyboard focus, 44 px controls, and reduced-motion behavior.
