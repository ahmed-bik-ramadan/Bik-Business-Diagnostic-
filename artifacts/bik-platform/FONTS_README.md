# BIK owner fonts

Place each licensed WOFF2 below in `public/assets/fonts/`, then rebuild. The build
registers the local face if the file exists. Empty slots do not send font requests.
Current Alexandria, IBM Plex Sans Arabic, Noto Sans Arabic and Source Serif 4
fallbacks remain in their existing roles.

| Role | Owner family | Filename |
|---|---|---|
| Heading | فلسطين | `palestine.woff2` |
| Subheading | عام الجمل/عام الإبل | `aam-al-jamal.woff2` |
| Body | روشن | `roshan.woff2` |
| Button | البُردَة | `al-burda.woff2` |
| English serif | Owner serif | `owner-serif.woff2` |

After building, run `pnpm --filter @workspace/bik-platform run check:fonts`.
It opens the built CSS with Chromium and reports both file presence and the
font that rendered each role's sample.
