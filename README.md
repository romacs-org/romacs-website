# romacs.org

Run `python3 -m http.server 8742 --bind 127.0.0.1 --directory public`.
Cloudflare Pages serves `public/` without a build step. Its `_redirects` file
sends the installer request to the release branch. The Python preview
server does not process redirects.

The icon and social card come from
[Romacs](https://github.com/romacs-org/romacs) at c9881773e.
The three Latin web fonts come from
Fontsource, with their OFL licenses alongside them.


## Deployment

Every push to `main` runs `CHECK_RELEASE=1 node --test` in GitHub Actions. If the tests pass,
Wrangler uploads `public/` to the existing `romacs` Cloudflare Pages project.
The `production` environment allows only the `main` branch. It holds the
`CLOUDFLARE_ACCOUNT_ID` variable and the `CLOUDFLARE_API_TOKEN` secret.
The token needs Pages Write on the Cloudflare account.

## Checking discovery endpoints

Run `npx --yes wrangler@4.173.1 pages dev public --port 8788`, then
`PAGES_ORIGIN=http://127.0.0.1:8788 node --test discovery.test.mjs`.
After deployment, repeat with `PAGES_ORIGIN=https://romacs.org`.
The top-level `public/404.html` prevents Pages from returning the homepage
for missing files.

The HTTP check identifies itself as RomacsSiteCheck. Cloudflare Pages can
[reject default library user agents](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/)
before the request reaches the site. Check real crawler access separately
in the relevant search console.

## Extensions

Edit `public/extensions/catalog.json` to add a first-party or community project.
Use its stable repository name as the ID and include the upstream source,
archive, requirements, clone command, working directory, setup notes, install
commands and launch instructions. Each install command runs from the checkout.
Link to individual entries with `/extensions/#romacs-doom`, for example.

The homepage and catalog register two read-only WebMCP tools in supporting browsers.
`list_romacs_extensions` matches all terms in an optional `query`. Pass an exact `id` to
`get_romacs_extension`. Other clients can GET `/extensions/catalog.json`.
These interfaces return instructions and never install software.
Run `node --test` from the repository root.

## Startup animation

The WebGL 2 shader in `public/landing.frag` adapts Romacs’s
`landing_mark.wgsl` from v0.3.0. The homepage follows the editor’s
2.8-second spiral entrance, sapphire wave and progressive gold edging.
The catalog assembles in 1.4 seconds. Both use the editor’s yaw, pitch
and light timings and the site blue for the light ribbons. The wordmark
is the original outline with its viewBox trimmed to the lettering.

`field.png` stores the distance to the two window-icon.svg outlines in RG
(high byte first, ±0.35 object units) and the crescent mask in B. The
shader samples adjacent distances for edge normals. Keep the texture
lossless. The fallback `still.webp` is the finished mark at yaw −7°,
pitch 4° and light phase zero. It also serves reduced-motion browsers.

## Agent guide and source pins

Each page links to `/llms.txt` and has a canonical URL in `public/sitemap.xml`.
Keep the static summaries in `public/extensions/index.html` in sync with
the catalog. They remain readable without JavaScript or if the fetch fails.

For a new stable release, update `romacsVersion` in the catalog,
`softwareVersion` in the homepage JSON-LD and the tagged links in the guide.
Run `node --test` offline or `CHECK_RELEASE=1 node --test` with GitHub CLI
to also check the latest release and documentation paths before deployment.
The installer tracks the latest stable release.

Each extension has its own `minimumRomacsVersion`. The optional `version`
value comes from its Lisp package header. A null value means upstream
does not specify it. `owner` is the repository owner. Only name a separate
`maintainer` when upstream identifies one.

To update an extension, check its public revision, license, dependencies,
entry commands and verification steps. Use that same full commit ID for
`revision`, the ZIP, README and clone instructions. The pin covers the
extension source. External downloads such as Freedoom have their own versions.
`commands` lists public Lisp entry points and `mcpTools` lists tools the
extension itself registers. The website’s WebMCP tools are separate.
