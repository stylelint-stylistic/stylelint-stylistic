import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import browserslist from "browserslist"
import browserslistToEsbuild from "browserslist-to-esbuild"
import { browserslistToTargets } from "lightningcss"
import type { Plugin } from "vite"
import { type DefaultTheme, defineConfig } from "vitepress"

import { namespaces } from "../../lib/syntaxes/index.ts"

import { readRules } from "./readRules.ts"

/** The root of the repository, which is the root the site is built from: every README of a rule and of a namespace stays where it lies, and `rewritePath` names the page it is served as. */
const ROOT = fileURLToPath(new URL(`../../`, import.meta.url))

/** The browser queries of `.browserslistrc`, which Vite passes to neither of its CSS tools on its own. */
const QUERIES = browserslist.loadConfig({ file: ROOT }) ?? []

/** Those queries as lightningcss reads them: what it keeps as written and what it lowers. */
const CSS_TARGETS = browserslistToTargets(browserslist(QUERIES))

/** Those queries as Vite reads them for the scripts, and for the CSS minifier through `build.cssTarget`. */
const JS_TARGETS = browserslistToEsbuild(QUERIES)

/** The site itself, which a card has to name in full. */
const SITE = `https://stylelint-stylistic.github.io/`

/** The repository on GitHub, where every page of the site is edited. */
const REPOSITORY = `https://github.com/stylelint-stylistic/stylelint-stylistic`

/** Where each Markdown file of the repository is served, by its path from the root: the README of a rule under `rules/`, the README of a namespace under `syntaxes/`, the guides of `docs/` at the root of the site, and the two documents of the repository under their own names. */
const REWRITES: [RegExp, string][] = [
	[/^lib\/rules\/([^/]+)\/README\.md$/u, `rules/$1.md`],
	[/^lib\/syntaxes\/([^/]+)\/README\.md$/u, `syntaxes/$1.md`],
	[/^docs\/(.+)$/u, `$1`],
	[/^CHANGELOG\.md$/u, `changelog.md`],
	[/^CONTRIBUTING\.md$/u, `contributing.md`],
]

/** A link to a Markdown file of the repository, written relative to the file it stands in: no scheme, no leading slash, no bare anchor; the path and the anchor apart. */
const RELATIVE_MARKDOWN_LINK = /^(?![a-z]+:|\/|#)([^#]+\.md)(#.*)?$/u

/** The Latin upright faces of Medeo Sans and Medeo Mono as the build names them, the files of the site's fonts every page needs. */
const MEDEO_LATIN = /Medeo(?:Sans|Mono)Variable\.latin\.[\w-]+\.woff2$/u

/** A font's preload as `transformHead` writes it, on a line of its own. */
const FONT_PRELOAD = /\n {4}<link rel="preload" [^>]*as="font"[^>]*>/gu

/** A stylesheet VitePress links as a preload too, which a stylesheet in the head gains nothing from: the browser finds it early and fetches it first anyway. */
const STYLESHEET_PRELOAD = /<link rel="preload stylesheet"([^>]*?) as="style"/gu

/** A `.dark` block of custom properties in the built CSS: no `.dark` class is ever written, so nothing matches it, and the site's own `light-dark()` tokens already carry the dark values. */
const DARK_TOKENS = /\.dark\{--[^}]*\}/gu

/** A `:root` block of the default theme's solid colors, named by its first token: the site's stylesheet defines every one of them itself, so the theme's light values never win. */
const THEME_COLORS = /:root\{--vp-c-(?:white|gray-1|bg:#|border:#|text-1:#)[^}]*\}/gu

/** The theme's recoloring of the warning colors for graded containers, which the site does not render and whose orange palette its tokens do not define. */
const GRADED_COLORS = /:root:where\(:has\(\.vp-graded-containers\)\)\{[^}]*\}/gu

/** A rule for the token spans of the highlighter the build no longer uses: microlighter colors ranges, and writes no span. */
const SHIKI_SPANS = /(?:\.dark |html:not\(\.dark\) )\.shiki span\{[^}]*\}|\.shiki span\{[^}]*\}/gu

/** The stand-in for the default theme's overflow engine of the navbar. */
const NO_NAV_OVERFLOW = fileURLToPath(new URL(`theme/no-nav-overflow.ts`, import.meta.url))

/**
 * Escapes the code of a fence, which microlighter highlights in the browser: it reads the text of the block, so the build hands the code over as text, where the default highlighter would write Shiki's token markup instead.
 * @param code - The code a fence holds.
 * @returns The code as HTML text.
 */
function escapeCode (code: string): string {
	return code
		.replaceAll(`&`, `&amp;`)
		.replaceAll(`<`, `&lt;`)
		.replaceAll(`>`, `&gt;`)
		.replaceAll(`"`, `&quot;`)
}

/**
 * Drops the default theme's own color blocks and its rules for the spans of the old highlighter from the built CSS: the site's stylesheet already defines every token they name, and no span is ever written. A block the minifier spells differently is simply left as it stands. A stylesheet the transform never layered is wrapped in the same layer here, so no unlayered default outranks the layered rules it defaults.
 * @returns A plugin that trims each stylesheet as the bundle is written.
 */
function stripThemeColors (): Plugin {
	return {
		name: `strip-theme-colors`,
		enforce: `post`,
		generateBundle (_options, bundle): void {
			for (let chunk of Object.values(bundle)) {
				if (chunk.type !== `asset` || !chunk.fileName.endsWith(`.css`)) continue

				let css = String(chunk.source)
					.replaceAll(DARK_TOKENS, ``)
					.replaceAll(THEME_COLORS, ``)
					.replaceAll(GRADED_COLORS, ``)
					.replaceAll(SHIKI_SPANS, ``)

				chunk.source = css.startsWith(`@layer vendor`) ? css : `@layer vendor{${css}}`
			}
		},
	}
}

/** A stylesheet of a dependency or of the default theme, by the path Vite loads it under: its own files are the ones that stay unlayered. */
const FOREIGN_CSS = /[\\/]node_modules[\\/].*(?:\.css(?:$|\?)|type=style)/u

/**
 * Wraps every stylesheet that is not written in this repository in a single layer, so the site's own rules win over them whatever their specificity: a scoped style of the theme outranks a plain class of ours, but no layered rule outranks an unlayered one. `@import` cannot stand inside a layer, so a file's leading imports stay above it and what they pull in is not layered. The theme's icons stylesheet is the one exception: VitePress emits a second icons stylesheet of its own after the bundle, unlayered and with an empty glyph as its default, which would outrank every layered glyph — left unlayered, the glyphs win on specificity as they did before.
 * @returns A plugin that layers each foreign stylesheet before the CSS pipeline reads it.
 */
function layerForeignCss (): Plugin {
	return {
		name: `layer-foreign-css`,
		enforce: `pre`,
		transform (code, id): string | undefined {
			if (!FOREIGN_CSS.test(id) || (/[\\/]icons\.css(?:$|\?)/u).test(id)) return undefined

			let imports: string[] = []
			let rest: string[] = []
			let importing = true

			for (let line of code.split(`\n`)) {
				let trimmed = line.trim()

				if (importing && (trimmed === `` || trimmed.startsWith(`@import`))) {
					imports.push(line)
				}
				else {
					importing = false
					rest.push(line)
				}
			}

			return [...imports, `@layer vendor {`, ...rest, `}`].join(`\n`)
		},
	}
}

let { version } = JSON.parse(readFileSync(`${ROOT}package.json`, `utf8`)) as { version: string }

/**
 * Names the page a Markdown file of the repository is served as.
 * @param page - The file's path from the root of the repository.
 * @returns The page's path from the root of the site.
 */
function rewritePath (page: string): string {
	for (let [pattern, replacement] of REWRITES) {
		if (pattern.test(page)) return page.replace(pattern, replacement)
	}

	return page
}

/**
 * Reads the groups of the hand-written rule list, so that the rules in the sidebar follow the file the registry test guards.
 * @returns One sidebar group per heading of the list, holding one item per rule named under it.
 */
function readRuleGroups (): DefaultTheme.SidebarItem[] {
	let groups: DefaultTheme.SidebarItem[] = []

	for (let { name, group } of readRules()) {
		let last = groups.at(-1)

		if (last?.text !== group) {
			last = { text: group, collapsed: true, items: [] }

			groups.push(last)
		}

		last.items?.push({ text: name, link: `/rules/${name}` })
	}

	return groups
}

let syntaxItems: DefaultTheme.SidebarItem[] = namespaces.flatMap((syntax) => (syntax.namespace === undefined ? [] : [{ text: syntax.namespace, link: `/syntaxes/${syntax.namespace}` }]))

let userGuide: DefaultTheme.SidebarItem[] = [
	{ text: `Why?`, link: `/user-guide/why` },
	{ text: `Getting started`, link: `/user-guide/getting-started` },
	{ text: `Configs`, link: `/user-guide/configs` },
	{ text: `Rules`, link: `/user-guide/rules`, collapsed: true, items: readRuleGroups() },
	{ text: `Custom syntaxes`, link: `/user-guide/custom-syntaxes`, collapsed: true, items: syntaxItems },
	{ text: `Typed configuration`, link: `/user-guide/typed-configuration` },
	{ text: `Conflicting settings`, link: `/user-guide/conflicting-settings` },
]

let migrationGuide: DefaultTheme.SidebarItem[] = [{ text: `Migrating to 6.0.0`, link: `/migration-guide/to-6.0.0` }]

let contribute: DefaultTheme.SidebarItem[] = [
	{ text: `sponsorship`, link: `https://pay.payora.money/l/stylelint-stylistic` },
	{ text: `Contributing`, link: `/contributing` },
]

let developerGuide: DefaultTheme.SidebarItem[] = [{ text: `Writing rules`, link: `/developer-guide/rules` }]

let maintainerGuide: DefaultTheme.SidebarItem[] = [
	{ text: `Issues`, link: `/maintainer-guide/issues` },
	{ text: `Pull requests`, link: `/maintainer-guide/pull-requests` },
	{ text: `Releases`, link: `/maintainer-guide/releases` },
]

/** The guides by the reader they are written for: whoever uses the plugin, whoever wants to help, whoever writes a rule, and whoever maintains the repository. */
let guides: DefaultTheme.SidebarItem[] = [
	{ text: `User guide`, items: userGuide },
	{ text: `Migration guide`, items: migrationGuide },
	{ text: `Contribute`, items: contribute },
	{ text: `Developer guide`, items: developerGuide },
	{ text: `Maintainer guide`, items: maintainerGuide },
]

export default defineConfig({
	title: `Stylelint Stylistic`,
	description: `Formatting and Linting in one go, with fully customizable rules`,

	// A browser takes the SVG icon where it reads one, the `.ico` where it does not, and iOS takes the PNG.
	head: [
		[`meta`, { name: `viewport`, content: `width=device-width` }],
		[`meta`, { name: `color-scheme`, content: `light dark` }],
		[`link`, { rel: `icon`, type: `image/svg+xml`, href: `/favicon.svg` }],
		[`link`, { rel: `alternate icon`, href: `/favicon.ico`, sizes: `32x32` }],
		[`link`, { rel: `manifest`, href: `/manifest.webmanifest` }],

		// The card a chat or a feed shows in place of the address; `docs/og/index.html` is what `og.png` is rendered from.
		[`meta`, { property: `og:type`, content: `website` }],
		[`meta`, { property: `og:url`, content: SITE }],
		[`meta`, { property: `og:title`, content: `Stylelint Stylistic` }],
		[`meta`, { property: `og:description`, content: `Formatting and Linting in one go, with fully customizable rules` }],
		[`meta`, { property: `og:image`, content: `${SITE}og.png` }],
		[`meta`, { name: `twitter:card`, content: `summary_large_image` }],
	],
	// VitePress preloads a font only for the default theme's Inter, which `theme/index.ts` leaves out, so the Latin faces of Medeo Sans and Medeo Mono are preloaded here: the ones every page opens with. VitePress writes the head after its stylesheets and scripts, so `transformHtml` lifts these above them.
	transformHead: ({ assets }) => assets.filter((file) => MEDEO_LATIN.test(file)).map((font) => [`link`, { rel: `preload`, href: font, as: `font`, type: `font/woff2`, crossorigin: `` }]),
	transformHtml: (html) => {
		let first = [
			`<meta name="viewport" content="width=device-width">`,
			`<meta name="color-scheme" content="light dark">`,
		]
		let content = html
		for (let tag of first) content = content.replace(`\n    ${tag}`, ``)
		let fonts = content.match(FONT_PRELOAD)?.join(``) ?? ``
		content = content.replaceAll(FONT_PRELOAD, ``)
		content = content.replace(/\n {4}<link rel="preload stylesheet"/u, `${fonts}$&`)
		content = content.replaceAll(STYLESHEET_PRELOAD, `<link rel="stylesheet"$1`)
		return content.replace(`<meta charset="utf-8">`, `$&\n    ${first.join(`\n    `)}`)
	},

	// No switch: the scheme follows the system alone, which is `theme/style.css`'s to answer, and VitePress writes neither the `dark` class nor the script that restores a choice.
	appearance: false,
	base: `/`,
	srcDir: `..`,
	srcExclude: [
		`node_modules/**`,
		`tmp/**`,
		`dist/**`,
		`.agents/local/**`,
		`lib/**/*.test.*`,
		`scripts/**`,
		`types/**`,
		`AGENTS*.md`,
		`CLAUDE*.md`,
		`LICENSE.md`,
		`README.md`,
	],
	rewrites: rewritePath,
	cleanUrls: true,
	lastUpdated: true,
	ignoreDeadLinks: false,

	// A rule's page is titled by the rule's name, which is code; the class is what `theme/style.css` sets that title in the mono face by.
	transformPageData (pageData) {
		if (pageData.filePath.startsWith(`lib/rules/`)) pageData.frontmatter.pageClass = `rule-page`
	},
	markdown: {
		// A `highlight` of our own is what keeps Shiki out of the build: without it VitePress highlights every fence itself and writes token spans, which microlighter neither needs nor reads.
		highlight: escapeCode,
		config (md) {
			let renderLink = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self): string => self.renderToken(tokens, idx, options))
			let renderCode = md.renderer.rules.code_inline ?? ((tokens, idx, options, _env, self): string => self.renderToken(tokens, idx, options))

			// A relative link to a Markdown file is written for GitHub, where the file lies in the repository, and VitePress resolves it as written, without asking `rewrites` where the file is served; so the link is resolved against the source file (`env.realPath`, where `env.path` is already the rewritten one) and translated to the page before VitePress reads it
			md.renderer.rules.link_open = (tokens, idx, options, env, self): string => {
				let token = tokens[idx]
				let target = RELATIVE_MARKDOWN_LINK.exec(token?.attrGet(`href`) ?? ``)
				let file = target?.[1]

				if (token && file !== undefined && typeof env.realPath === `string`) {
					let source = path.relative(ROOT, path.resolve(path.dirname(env.realPath), file))

					token.attrSet(`href`, `/${rewritePath(source)}${target?.[2] ?? ``}`)
				}

				return renderLink(tokens, idx, options, env, self)
			}

			// VitePress wraps a fenced block in `v-pre` and an inline code span in nothing, so a `{{` inside one — the changelog spells one — is read by Vue as an interpolation
			md.renderer.rules.code_inline = (tokens, idx, options, env, self): string => {
				tokens[idx]?.attrSet(`v-pre`, ``)

				return renderCode(tokens, idx, options, env, self)
			}
		},
	},
	// The public directory is resolved against `srcDir`, which here is the root of the repository, so the site's own one has to be named.
	vite: {
		publicDir: `docs/public`,
		plugins: [stripThemeColors(), layerForeignCss()],
		// microlighter loads a grammar by a dynamic import, and Vite leaves those in `node_modules` alone by default: the site would build with no grammar in it, and no code block would be colored. Expanding them costs one on-demand chunk per language.
		build: {
			dynamicImportVarsOptions: { exclude: [] },
			// The CSS minifier is lightningcss, and it reads its targets from `cssTarget`, which falls back to `target`: the same browsers as `.browserslistrc`, in esbuild's spelling.
			target: JS_TARGETS,
			cssMinify: `lightningcss`,
		},
		css: {
			// The transformer gets the targets directly, in lightningcss's own spelling, so `light-dark()` survives for a browser that reads it and is lowered only for one that does not.
			transformer: `lightningcss`,
			lightningcss: { targets: CSS_TARGETS },
		},
		// The bar folds its units into a `⋯` menu as it runs short of room, which for a single icon trades it for another one; the theme's engine for it is replaced, and the burger alone folds the bar on a narrow screen.
		resolve: { alias: [{ find: /^\.\.\/composables\/nav-overflow$/u, replacement: NO_NAV_OVERFLOW }] },
	},
	themeConfig: {
		logo: `/logo.svg`,
		nav: [
			{ text: `Guide`, items: guides.map(({ text, items }) => ({ text, items: items as DefaultTheme.NavItemWithLink[] })) },
			{ text: `Rules`, link: `/user-guide/rules` },
			{ text: `Changelog`, link: `/changelog` },
			{ text: `v${version}`, link: `${REPOSITORY}/releases` },
		],
		// One sidebar on every page, so that each part of the site is a click away; a rule's group and the rule open under `Rules` as their page is visited
		sidebar: guides,
		outline: `deep`,
		editLink: {
			pattern: `${REPOSITORY}/edit/main/:path`,
			text: `Edit this page on GitHub`,
		},
		search: { provider: `local` },
		socialLinks: [{ icon: `github`, link: REPOSITORY }],
		footer: { message: `Released under the MIT License.` },
	},
})
