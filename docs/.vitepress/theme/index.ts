import { highlightAll } from "microlighter"
import "microlighter/themes/github.css"
import type { Theme } from "vitepress"
// The theme without its fonts: the default one bundles Inter, and the build preloads it on every page, while the site is set in Medeo.
import DefaultTheme from "vitepress/theme-without-fonts"

import "./style.css"

import RulesTable from "./components/RulesTable.vue"

export default {
	"extends": DefaultTheme,
	enhanceApp ({ app, router }): void {
		app.component(`RulesTable`, RulesTable)

		if (typeof window === `undefined`) return

		// The build leaves every code block as plain text, and microlighter colors it here from the language class VitePress writes; the theme is named on the body, where its stylesheet reads it.
		document.body.dataset.syntaxTheme = `github`

		// The block has to be in the document, and a route change renders the new page a tick after it reports itself done, so the scan waits for the next frame.
		router.onAfterRouteChange = (): void => {
			requestAnimationFrame((): void => {
				highlightAll({ languageAliases: { diff: `git-diff` } }).catch((error: unknown) => {
					console.error(error)
				})
			})
		}
	},
} satisfies Theme
