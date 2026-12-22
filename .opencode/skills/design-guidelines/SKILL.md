---
name: Design Guidelines
description: Apply the project's design intent, interaction and motion principles, accessibility constraints, landing-page mode, and review criteria when building or reviewing web or mobile interfaces. Concrete values come from the project's `.superdesign/` design system; do not invent them in this skill.
---

# Design Guidelines

Use these guidelines when designing, implementing, or reviewing web and mobile UI. They define intent and review criteria, not fixed values. Treat the rules as defaults: deviate only for a documented platform or accessibility constraint, and explain the trade-off.

## Values come from the project design system

Concrete design values belong in the project's design system under `.superdesign/`, primarily `.superdesign/design-system.md` and its token files. That includes durations, easing curves, scale factors, spacing, type sizes, colours, radii, shadows, target sizes, breakpoints, and counts.

When the project is scaffolded or a design system is created, Superdesign decides these values. If a value is missing, create or extend the design system in `.superdesign/` with Superdesign before implementing. Do not hardcode a local value or invent a new scale in a component.

Accessibility and platform requirements constrain the design system. If a value conflicts with them, fix the design system.

## How to use this skill

1. Classify the work: motion, interaction, layout and typography, colour, accessibility, or review.
2. Read the relevant `.superdesign/` design-system sections before writing UI. Use the project's tokens for every concrete value.
3. Check hard constraints first: `prefers-reduced-motion`, flash safety, input latency, target size, and layout stability.
4. When guidelines conflict, prefer accessibility and platform convention, then the more specific rule.
5. In a review, cite the rule, principle, or check number in your response and name the concrete fix. Never render citations, rule numbers, or source links in the product UI.

## Rules that must be followed in Design

1. Motion must have a purpose: explain a change, show cause, or direct attention.
2. Use the project's motion tokens for duration, easing, stagger, and distance scaling.
3. Match the motion's energy to the product's personality and the surface's mode.
4. Give visible feedback immediately after input.
5. Make exits shorter than entrances.
6. Bring the new state in as the old state leaves.
7. Stage one primary motion at a time; don't make elements compete for attention.
8. Make animations interruptible: new input should retarget the motion, not wait for it to finish.
9. Don't animate keyboard-driven or high-frequency actions.
10. Use origin-aware transitions: enter from the trigger, leave toward it; don't fade into the centre.
11. Don't use elastic overshoot or spring bounds for everyday UI; reserve exaggeration for rare moments.
12. Track drags directly under the pointer and hand off to momentum on release.
13. Scale duration with distance and size using the design system's motion scale.
14. Reuse one motion language: the design system's curves and duration tokens everywhere.
15. Never block input or reading while motion plays.
16. Respect `prefers-reduced-motion` with a reduced-motion fallback defined by the design system.
17. Never flash at a rate that risks photosensitive seizures.
18. Use the project's colour, type, spacing, radius, shadow, and elevation tokens; do not invent local values.
19. Use the project's target-size tokens; every interactive target must meet accessibility and platform minimums.
20. Use the project's layout, breakpoint, and safe-area rules; don't introduce local breakpoints.
21. Keep related targets close without crowding, using the design system's spacing tokens.
22. Use the project's border, icon, and colour treatment tokens for surfaces and controls.
23. Match icon stroke weight to adjacent type weight using the project's icon tokens.
24. In dark mode, use the project's surface and elevation tokens for depth.
25. Use the project's viewport and image treatment rules.
26. If a design value is missing, stop and extend `.superdesign/` with Superdesign; don't guess.

## Design Terms

| Term | Definition |
| --- | --- |
| Kerning | Adjusting space between individual letter pairs so text looks evenly spaced. |
| Optical centre | The point slightly above a shape's true centre where content appears visually centred. |
| Tabular numbers | Monospaced digits that keep columns of numbers aligned. |
| Layout shift | Content moving unexpectedly after render because space wasn't reserved. |
| Tracking | Uniform spacing added between all letters in a run of text. |
| Optimistic update | Showing the expected result immediately, before the server confirms it. |
| x-height | The height of lowercase letters without ascenders or descenders. |
| Touch target | The tappable area around a control, sized to the project's platform target token. |
| Leading | The vertical space between lines of text. |
| Origin-aware animation | Motion that starts at the element's logical origin, such as its trigger, instead of the screen centre. |
| Widow | A short word or line fragment stranded at the end of a paragraph or column. |
| Safe area | The part of the screen not covered by notches, rounded corners, or system UI. |
| Stagger | Delaying each item in a sequence slightly to create a cascade. |
| Line length | The number of characters per line, tuned for comfortable reading. |
| Affordance | A visual or behavioural cue that suggests how an element can be used. |
| Combo box | A text input paired with a list of suggested or selectable options. |
| Interruptible animation | Motion that can be redirected by new input before it finishes. |
| Progressive disclosure | Revealing secondary detail only when the user needs it. |
| Shared element transition | Animating an element between views so it reads as one continuous object. |

## Principles of UX & Animation

Each principle is translated into web and mobile UI practice, including where it breaks. Rule numbers refer to the section above.

1. **Squash and stretch** — Use deformation only where a control should feel physical: press states, drag handles, and rubber-banding at a boundary. Preserve volume, so a stretch also gets thinner. Never deform cards, text, or images; distorted content reads as a rendering bug. Keep it subtler in dense or enterprise UI than in playful consumer apps.

2. **Anticipation (wind-up)** — Use a small preparatory cue only when the interface initiates the action: a notification leaning in, a drag handle lifting with shadow, or a high-stakes element drawing focus. Do not add a wind-up before a menu, sheet, or page the user just requested; it reads as latency. Pair it with immediate feedback.

3. **Staging the focus** — Animate one primary thing per interaction. Dim or freeze the background when a modal or sheet opens, spotlight the element that changed, and let secondary changes cut or move as one group. On mobile, avoid animating navigation, content, and a toast at the same time; competing motions cancel each other out.

4. **Pose to pose** — Design the key states first, then let the system interpolate. Use transitions for simple state changes and keyframes only when the path or sequence matters, such as arcs, loops, or multi-step onboarding. Make sure every intermediate state resolves cleanly if the user interrupts.

5. **Follow through** — Let secondary elements settle after the main element stops: a panel arrives, then its contents fade or slide in with the design system's stagger. Use small offsets and stagger, not elastic overshoot, for everyday UI. Bouncing containers that hold text feels broken; reserve visible overshoot for rare, playful moments.

6. **Slow in, slow out** — Use the design system's easing tokens and match the curve and duration to distance and size. One default duration for both a hover state and a full-screen transition will feel wrong at one end or the other. Use the design system's easing choice for loops, progress, and motion tied directly to a gesture.

7. **Moving in arcs** — Use a subtle arc when an object travels across two dimensions, such as a card expanding from a grid into a detail view. Keep single-axis motion straight: sheets rise, drawers slide, and rows expand. An arc on a panel that should feel precise reads as imprecise.

8. **Secondary action** — Add one supporting motion that reinforces the main action without competing: a chevron rotating as an accordion opens, an icon morphing with a state change, or a progress pulse during a save. If the secondary motion pulls the eye away, cut it. On mobile, haptics can serve the same supporting role.

9. **Snappy timing** — Use the design system's micro-interaction and transition durations. Start feedback within the design system's feedback window. Make exits shorter than entrances. High-frequency actions such as typing, tab switches, and command menus should be instant. Do not apply one duration to every element size.

10. **Exaggerated feedback** — Reserve exaggeration for rare, emotionally loaded moments: a completed purchase, the end of onboarding, or a first success. A celebratory animation can work there; the same motion on a repeatedly used control becomes an obstacle. Keep a reduced-motion fallback and never flash at a seizure-risk rate.

11. **Solid drawing in 3D** — Keep spatial logic consistent. A modal grows from its trigger and shrinks back to it; a panel that enters from the right leaves to the right; shadows and elevation agree on a light source. On mobile, respect safe areas and platform depth cues: sheets come from the bottom, and back navigation reverses the forward motion. Avoid impossible geometry or transforms that contradict where things live off-screen.

12. **Overall appeal** — Aim for coherence rather than cuteness: a small, documented set of durations and curves from the design system used everywhere makes a product feel designed. Attractive, polished UI is perceived as more usable, but that aesthetic-usability effect only masks minor problems. Appeal should come from consistency, timing, and brand fit, not from adding more motion.

13. **Fitts' law** — Put primary actions close to where the pointer or thumb already is, and make them large. On mobile, place the main CTA in the bottom thumb zone and the submit button next to the last field; avoid top-right save buttons on long forms. On desktop, screen edges and corners are effectively infinite targets for a mouse, but that advantage does not apply to touch. Keep related targets close without crowding them.

14. **Bigger hit areas** — Meet the project's target-size tokens and the applicable accessibility and platform minimums. Extend the hit area beyond the visible icon with padding or a pseudo-element, space adjacent targets per the design system, and make the whole icon-plus-label clickable.

15. **Hick's law** — Decision time grows with the number and complexity of choices. Reduce options, highlight a recommended default, add search for long lists, and break complex tasks into steps. On mobile, do not dump every action into one bottom sheet; group or defer them. Do not simplify to the point of abstraction, and keep essential options discoverable.

16. **Miller's law** — Working memory is limited, so chunk content into meaningful groups instead of treating a fixed number as a hard cap. Keep top-level navigation to the design system's navigation limit, group form fields into sections, and never require users to remember a value from a previous screen. On mobile, chunk OTP digits and split long forms into steps.

17. **Doherty threshold** — Keep interactions responsive and give visible feedback immediately. Use optimistic updates, skeletons, and progress indicators so waiting feels shorter. On the web this covers search-as-you-type, route changes, and button states; on mobile it covers tab switches, pull-to-refresh, and offline queues. Treat the design system's timing ceiling as a ceiling, not a target, and avoid artificial delays unless testing shows they build trust.

18. **Postel's law** — Be liberal in what you accept and conservative in what you send. Accept phone numbers, dates, card numbers, and names in the formats people actually type; normalize before validating, trim whitespace, support paste and autofill, and explain what you changed. Keep stored data and output consistent. Do not silently reinterpret ambiguous or destructive input, and keep security validation strict.

19. **Jakob's law** — Users bring expectations from other products. Follow familiar patterns: logo top-left, search and account top-right, cart where people expect it; on mobile, use tab bars, back gestures, pull-to-refresh, and platform share sheets. Innovate only when the gain is clear, and offer a familiar fallback. Conventions can be wrong, so test rather than copying blindly.

20. **Frequency of use** — The more often an action happens, the less animation it should have. Typing, scrolling, tab switches, command menus, and keyboard shortcuts should be instant; reserve richer motion for rare moments such as onboarding, a first success, or a completed purchase. Motion novelty fades after repeated exposure, so judge animations after repeated use, not the first.

## Landing Page Mode

Use this mode when the surface is a campaign landing page rather than a product UI. The optimization target flips: product UI optimizes for repeated use, efficiency, and predictability; a landing page optimizes for a visit, persuasion, and conversion. The principles still apply, but their weights change. **Expression and persuasion outrank product-UI restraint; accessibility, honesty, and performance outrank both.**

### What inverts

| Product UI default | Landing page move |
| --- | --- |
| Minimize cognitive load for repeat tasks. | Lead with a clear promise and a primary action; remove navigation, sidebars, and competing links. |
| Keep motion quiet and infrequent. | Use expressive hero, scroll, and product motion to direct attention to the offer and proof. An initial exposure can carry more novelty than a daily-use product (Principle 20). |
| Match the product shell. | Build a campaign-specific visual world; keep the brand recognizable but do not reuse product chrome. |
| Use progressive disclosure for complexity. | Front-load the value proposition above the fold; use the rest of the page to handle objections and detail. |
| Optimize for return visits and efficiency. | Optimize the opening moments and the visit that leads to conversion. |
| Show feature completeness. | Lead with outcomes, then support them with features, proof, and risk reversal. |
| Offer multiple paths. | Keep the primary CTA prominent; make secondary actions visually subordinate. |
| Prefer quiet, neutral surfaces. | Use the design system's expressive type, contrast, colour, and imagery; reserve an accent for the CTA. |
| Reuse familiar internal patterns. | Use familiar conversion patterns, but give the campaign a distinctive creative idea. |
| Limit motion because the user sees it daily. | Allow richer motion, provided it stays fast, purposeful, and reduced-motion safe. |

### What still applies

Accessibility is not the opposite of persuasion. Keep accessible contrast, logical keyboard order, visible focus, persistent labels, target sizes that meet the platform and accessibility minimums, and a reduced-motion fallback. Do not autoplay sound, trap focus, or let cookie bars and sticky headers hide the focused control or the CTA.

Reduced motion is a hard floor, not a ceiling on expression. Design a reduced-motion variant that still communicates the offer; do not drop the campaign idea, and do not ship motion that ignores the preference.

Honesty is a hard limit. No fake scarcity, fake countdowns, hidden fees, confirmshaming, pre-checked consent, invented testimonials, or claims the product cannot support. These may win a click and lose the customer, and they may be illegal.

Performance is conversion. Use the project's image pipeline, compress images, lazy-load below-the-fold media, and keep the hero fast. A beautiful page that loads slowly is a bad landing page.

Clarity still wins. A clever line that does not explain the offer is worse than a plain line that does.

### Page structure

A reliable conversion page usually follows this order:

1. **Hero** — a message-matched headline, a subhead that says who it is for and what they get, a product or outcome visual, a primary CTA, and a proof point.
2. **Problem** — name the pain in the visitor's words; show that the page understands the situation.
3. **Solution and benefits** — a few outcome-led blocks, not a feature dump.
4. **Proof** — logos, testimonials, numbers, case studies, or reviews placed next to the claims they support.
5. **Objections** — pricing, setup effort, security, compatibility, contract terms, and FAQ.
6. **Final CTA** — repeat the primary action with a reason to act now and a risk reversal such as a trial, guarantee, or cancel-anytime note.
7. **Thank-you page** — deliver the promised resource, set expectations, and offer a relevant next step.

Match the page type to the ask. A lead-generation page trades a useful resource for contact details; a click-through page sends visitors to a product or checkout; a pitch page asks for a trial or download; a sales page asks for a purchase. The page type determines the form length, proof, and CTA.

For a simple offer, the CTA belongs above the fold. For a complex or high-consideration offer, make the first screen a mini landing page: promise, visual, proof, and a CTA, then educate before asking again. Avoid a false bottom; let the next section peek into view so visitors know there is more.

### Visual and motion direction

- Use a strong hierarchy: a headline, a supporting line, a primary CTA, and a visual focus. Principle 3 still governs the scene; on a landing page the focus is the conversion.
- Use the design system's type, spacing, colour, and accent tokens. If everything is emphasized, nothing is.
- Show the product or the outcome. Avoid generic stock photography and decoration that does not support the promise.
- Motion should direct attention to the offer, the CTA, or the proof. A hero entrance, a scroll reveal, a product demo, or a subtle marquee can work; do not animate every section.
- Keep the hero's initial render fast. Do not block the hero on a heavy video, autoplay media, or a large animation bundle.
- On mobile, keep the CTA visible and tappable, reduce decorative motion, and test on a real device.
- Avoid false bottoms and horizontal scroll traps; make the next action obvious.

### Copy and conversion

- **Message match:** the headline should repeat the promise of the ad, email, or link that brought the visitor.
- **Audience and offer:** a dedicated page per campaign beats sending traffic to a homepage.
- **Benefit first:** say what the visitor gets; support it with features, not the reverse.
- **Action-led CTA copy:** specific action wording beats generic labels.
- **Short forms:** ask only for what is needed now; explain why each field is needed and link the privacy notice.
- **Reduce friction:** remove navigation, sidebars, and secondary CTAs; keep the path to conversion obvious.
- **Proof near claims:** a testimonial or number next to the claim it supports is stronger than a logo wall at the bottom.

### Measure and test

Define the conversion before designing. Establish a baseline by traffic source and device. Use a short comprehension test to check whether the promise is understood, initial-click tests to check where attention goes, session recordings and heatmaps to find hesitation, and controlled experiments with an adequate sample to confirm changes. Track conversion and engagement metrics by source and device. Benchmarks vary by industry and traffic source; compare the page with its own baseline before chasing an external average.

Do not copy a landing page because it looks successful. Copy the reasoning, then test it with your audience.

### Before shipping

- [ ] A specific audience, offer, and primary CTA; navigation and competing links removed.
- [ ] Headline matches the ad or email promise and states the outcome.
- [ ] Value proposition, CTA, and a proof point are visible above the fold on mobile and desktop.
- [ ] Social proof sits next to the claims it supports.
- [ ] Form asks only for what is needed; labels persist; privacy is linked.
- [ ] CTA is prominent and tappable; secondary actions are subordinate.
- [ ] Hero loads fast; images are compressed; no autoplay sound or blocking animation.
- [ ] Focus, contrast, target sizes, and reduced motion pass accessibility checks.
- [ ] Urgency and scarcity are real and verifiable; no dark patterns.
- [ ] Conversion tracking works by source and device; a baseline and test plan exist.

## Design System Checks

1. Every concrete value comes from `.superdesign/` tokens, not from a local literal or a new scale.
2. Nested geometry derives from the design system's radius and spacing tokens.
3. Colour, borders, gradients, icons, elevation, viewport, and image treatments follow the design system.
4. Dark mode uses the design system's surface and elevation mapping.
5. Motion uses the design system's easing, duration, stagger, and distance-scaling tokens.
6. Target sizes and spacing between targets meet the design system and platform minimums.
7. If a needed token is missing, extend `.superdesign/` with Superdesign before implementing.
8. Record any approved deviation in `.superdesign/`, including why the design system value was not used.

## Sources

Reference only — never render these links or citations in the product UI.

- [Laws of UX](https://lawsofux.com/) — Fitts's, Hick's, Miller's, Doherty, Jakob's, and Postel's laws.
- [Fitts's Law and Its Applications in UX](https://www.nngroup.com/articles/fitts-law/) — Nielsen Norman Group.
- [Touch Targets on Touchscreens](https://www.nngroup.com/articles/touch-target-size/) — Nielsen Norman Group.
- [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) — Nielsen Norman Group.
- [The Aesthetic-Usability Effect](https://www.nngroup.com/articles/aesthetic-usability-effect/) — Nielsen Norman Group.
- [Timing Guidelines for Exposing Hidden Content](https://www.nngroup.com/articles/timing-exposing-content/) — Nielsen Norman Group.
- [UI Animation — How to Apply Disney's 12 Principles to UI Design](https://ixdf.org/literature/article/ui-animation-how-to-apply-disney-s-12-principles-of-animation-to-ui-design) — Interaction Design Foundation.
- [The 12 Principles of Animation, Applied to Interfaces](https://movin.design/blog/twelve-principles-of-animation-for-interfaces/) — movin.design.
- [Understanding SC 2.5.8: Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) — W3C.
- [Great Animations](https://emilkowal.ski/ui/great-animations) — Emil Kowalski.
- [Motion](https://carbondesignsystem.com/elements/motion/overview/) — IBM Carbon.
- [Invisible Details of Interaction Design](https://rauno.me/craft/interaction-design) — Rauno Freire.
