# RepoStars landing redesign

## A star chart at twilight

Both the deployed home and local main hide the product behind a dashed 450px panel. Bring a working comparison into the first screen. Frame it with a panoramic mountain valley, a star field and a rising shooting star. The trajectory echoes a growth curve. Keep the middle of the sky quiet for the search task.

- Use tight, bold Geist Sans for the wordmark and headline, an italic serif accent on “history”, and tabular figures for the chart. Retain the chart fonts.
- Light mode uses ice, lilac and warm peach at the horizon. Dark mode shifts to midnight, violet and rose. Keep the plot on its own solid surface. Use the actual theme palette for the series.
- Draw the scene with deterministic SVG and CSS. No generated images, external illustrations or photo downloads.

## Page sequence

1. A compact masthead keeps the home link, GitHub star count and appearance toggle visible.
2. Lead with “GitHub star history”, one sentence about comparing public projects and the existing owner/repo or GitHub URL input. Give the primary action a clear label and put one-tap repository examples beside the form. Keep errors close to the input.
3. Float a live Next.js and Tailwind CSS comparison over the valley. Use sampled GitHub history on a shared timeline, visible totals and a theme selector. Let people open both in the full workspace with the chosen theme. Provide a direct README Markdown copy action for the first repo and explain PNG and link sharing. If data is unavailable, keep the search and example link usable.
4. Close with a small attribution and data source. No long marketing scroll.
5. On entry into a comparison, replace the whole hero with the compact workspace title. Keep all existing controls, insights and URL semantics. Return to the illustrated page when the last repo is removed. Preserve metadata, image routes and the chart implementation.

## Interaction and delivery

- Use a brief line reveal and restrained star motion. Respect reduced motion, avoid continuous rendering and keep input available immediately.
- On phones, recompose the sky, wrap the headline, keep a 16px input, shorten button text and stack plot controls. Reduce timeline ticks. Test 390px and narrower for overflow.
- Keep visible keyboard focus, labeled inputs and controls, text totals, accessible loading/error feedback and decorative art outside the accessibility tree. Test both color schemes.
- Target under 30 KB compressed for new illustration and preview code/data, no new runtime packages and no layout shift on data arrival. Cache example data, sample before serialization and defer the heavy chart workspace and shaders until needed.
- Verify lint, tests and a production build. Capture before/after, both modes at 1440 and 390, and a two-repo workspace. Exercise the form, theme handoff, export, embed and removal in Chromium.

## Revision following visual review

The approved direction changed during review. Replace the SVG landscape with paired Nano Banana 3 alpine skies from the Image Gen Coordinator. Use the native 1344 × 672 and 864 × 1152 sources, each compressed below 120 KB as WebP. The browser selects one high-priority image for its viewport. Keep a dark sky behind white copy in both modes and change the input, chart and surrounding surface with the site appearance.

Use the real interactive chart for Ollama and LangChain. Their histories cross in late 2024. Load the plot near the viewport, preserve Bklit device and motion checks, and include a replay button. Use the workspace theme for the preview. An explicit theme in the URL takes precedence over appearance. Skip the example data entirely on chart links and keep the workspace header sticky.
