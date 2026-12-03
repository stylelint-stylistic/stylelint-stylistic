import type { Config } from "stylelint"

import { defineStylistic, type Exact, type GlobalOptions, type RuleName, type RulesInput, type SyntaxName } from "../defineStylistic/index.ts"
import { configurationError } from "../utils/configurationError/index.ts"

/** The package, as a configuration names it in `plugins`; a string rather than the plugin itself, since the plugin's entry exports this module and Stylelint resolves the name from the directory of the configuration, which is inside the package. */
const PLUGIN = `@stylistic/stylelint-plugin`

/** The core rule that judges the spelling of a `@charset`, which the rules of the plugin pass over; a CSS file holding one gets a warning asking for the rule where the configuration leaves it off. */
const CHARSET_RULE = `at-charset-rule-no-invalid`

/** The recommended settings by short name, written once and projected under the core's names and under every namespace, so every option here is one each namespace takes. */
const RECOMMENDED_RULES = {
	"aspect-ratio-notation": `ratio`,
	"at-rule-name-case": `lower`,
	"at-rule-name-space-after": `always`,
	"at-rule-semicolon-newline-after": `always`,
	"at-rule-semicolon-space-before": `never`,
	"block-closing-brace-empty-line-before": `never`,
	"block-closing-brace-newline-after": `always`,
	"block-closing-brace-newline-before": `always`,
	"block-closing-brace-space-before": `always-single-line`,
	"block-opening-brace-newline-after": `always`,
	"block-opening-brace-space-after": `always-single-line`,
	"block-opening-brace-space-before": `always`,
	"color-hex-case": `lower`,
	"declaration-bang-space-after": `never`,
	"declaration-bang-space-before": `always`,
	"declaration-block-semicolon-newline-after": `always`,
	"declaration-block-semicolon-newline-before": `never-multi-line`,
	"declaration-block-semicolon-space-after": `always-single-line`,
	"declaration-block-semicolon-space-before": `never`,
	"declaration-block-single-line-max-declarations": 0,
	"declaration-block-trailing-semicolon": `always`,
	"declaration-colon-newline-after": `always-multi-line`,
	"declaration-colon-space-after": `always-single-line`,
	"declaration-colon-space-before": `never`,
	"function-comma-newline-after": `always-multi-line`,
	"function-comma-newline-before": `never-multi-line`,
	"function-comma-space-after": `always-single-line`,
	"function-comma-space-before": `never`,
	"function-max-empty-lines": 0,
	"function-parentheses-newline-inside": `always-multi-line`,
	"function-parentheses-space-inside": `never-single-line`,
	"function-whitespace-after": `always`,
	"indentation": `tab`,
	"linebreaks": `unix`,
	"max-empty-lines": 2,
	"media-feature-colon-space-after": `always`,
	"media-feature-colon-space-before": `never`,
	"media-feature-name-case": `lower`,
	"media-feature-parentheses-space-inside": `never`,
	"media-feature-range-operator-space-after": `always`,
	"media-feature-range-operator-space-before": `always`,
	"media-feature-slash-space-after": `always`,
	"media-feature-slash-space-before": `always`,
	"media-query-list-comma-newline-after": `always-multi-line`,
	"media-query-list-comma-newline-before": `never-multi-line`,
	"media-query-list-comma-space-after": `always-single-line`,
	"media-query-list-comma-space-before": `never-single-line`,
	"named-grid-areas-alignment": [true, { gap: 2, alignQuotes: true, alignColumns: true }],
	"no-empty-first-line": true,
	"no-eol-whitespace": true,
	"no-extra-semicolons": true,
	"no-missing-end-of-source-newline": true,
	"no-multiple-whitespaces": true,
	"number-leading-zero": `always`,
	"number-no-trailing-zeros": true,
	"property-case": `lower`,
	"selector-attribute-brackets-space-inside": `never`,
	"selector-attribute-operator-space-after": `never`,
	"selector-attribute-operator-space-before": `never`,
	"selector-combinator-space-after": `always`,
	"selector-combinator-space-before": `always`,
	"selector-descendant-combinator-no-non-space": true,
	"selector-list-comma-newline-after": `always`,
	"selector-list-comma-newline-before": `never-multi-line`,
	"selector-list-comma-space-after": `always-single-line`,
	"selector-list-comma-space-before": `never`,
	"selector-max-empty-lines": 0,
	"selector-pseudo-class-case": `lower`,
	"selector-pseudo-class-parentheses-space-inside": `never`,
	"selector-pseudo-element-case": `lower`,
	"string-quotes": `double`,
	"unicode-bom": `never`,
	"unit-case": `lower`,
	"value-list-comma-newline-after": `always-multi-line`,
	"value-list-comma-newline-before": `never-multi-line`,
	"value-list-comma-space-after": `always-single-line`,
	"value-list-comma-space-before": `never`,
	"value-list-max-empty-lines": 0,
	"value-slash-space-after": `always`,
	"value-slash-space-before": `always`,
} satisfies RulesInput

/** The rules the preset leaves unset, each with its reason. Every rule of the registry stands either here or in the table, which the type holds: a new rule without a decision fails the build. */
const EXCLUDED_RULES: Record<Exclude<RuleName, keyof typeof RECOMMENDED_RULES>, string> = {
	"at-rule-name-newline-after": `the twin of \`at-rule-name-space-after\`, which the preset sets to \`always\`: every option of this rule would conflict with it or repeat it`,
	"block-closing-brace-space-after": `the twin of \`block-closing-brace-newline-after\`, which the preset sets to \`always\`: a line break stands behind every closing brace, so no run is left for a space rule to speak of`,
	"block-opening-brace-newline-before": `the twin of \`block-opening-brace-space-before\`, which the preset sets to \`always\`: every option of this rule would conflict with it or repeat it`,
	"max-line-length": `breaking code over lines by their width is a formatter's way rather than a stylistic convention, and a modern stylesheet grows long lines out of custom properties as a matter of course`,
	"value-slash-newline-after": `the twin of \`value-slash-space-after\`, which the preset sets to \`always\`: every option of this rule would conflict with it`,
	"value-slash-newline-before": `the twin of \`value-slash-space-before\`, which the preset sets to \`always\`: every option of this rule would conflict with it`,
}

/** The severity the preset writes into every rule it sets, which `defaultSeverity` cannot scope to this plugin alone. */
const PRESET_GLOBALS = { severity: `error` } as const satisfies GlobalOptions

/** The syntaxes the preset projects the table under, each over the files of its extension; a project that writes another syntax names it through `defineStylisticOverride`. */
const PRESET_SYNTAXES = { scss: `**/*.scss`, less: `**/*.less` } as const

/** A preset as `extends` takes it, carrying `customize` to override rules across every namespace at once. The method is non-enumerable, so Stylelint reads the configuration and never the method. */
export type Preset = Config & {
	customize: <const R extends RulesInput = Record<never, never>>(options: { rules?: R & Exact<NoInfer<R>>, severity?: GlobalOptions[`severity`], disableFix?: GlobalOptions[`disableFix`] }) => Preset,
}

/**
 * Projects the table under the core's names and every syntax's namespace, with the charset rule beside the core's and one `overrides` entry per syntax.
 * @param table - The settings by short name.
 * @param globals - The options written into every rule of the preset.
 * @returns The Stylelint configuration object.
 */
function build (table: RulesInput, globals: GlobalOptions): Config {
	let overrides = Object.entries(PRESET_SYNTAXES).map(([syntax, files]) => ({
		files,
		rules: defineStylistic({ syntax: syntax as SyntaxName, rules: table }, globals),
	}))

	return {
		plugins: [PLUGIN],
		rules: { [CHARSET_RULE]: true, ...defineStylistic({ rules: table }, globals) },
		overrides,
	}
}

/**
 * Builds a preset and hangs `customize` on it, the method closing over the table and the globals so a chained call overrides the rules and the options of the call before it.
 * @param table - The settings by short name.
 * @param globals - The options written into every rule of the preset.
 * @returns The preset, with `customize`.
 */
function preset (table: RulesInput, globals: GlobalOptions): Preset {
	let config = build(table, globals)

	Object.defineProperty(config, `customize`, {
		value: (options: {
			rules?: RulesInput,
			severity?: GlobalOptions[`severity`],
			disableFix?: GlobalOptions[`disableFix`],
		} = {}) => {
			let unknown = Object.keys(options).filter((key) => key !== `rules` && key !== `severity` && key !== `disableFix`)

			if (unknown.length > 0) throw configurationError(`customize() takes only "rules", "severity" and "disableFix"; ${unknown.map((key) => `"${key}"`).join(`, `)} ${unknown.length === 1 ? `is` : `are`} not one of them. Set any other Stylelint field, "languageOptions" or "referenceFiles" among them, in the configuration beside "extends".`)

			return preset(
				{
					...table,
					...options.rules,
				},
				{
					...globals,
					...(options.severity !== undefined && { severity: options.severity }),
					...(options.disableFix !== undefined && { disableFix: options.disableFix }),
				},
			)
		},
	})

	return config as Preset
}

let recommended = preset(RECOMMENDED_RULES, PRESET_GLOBALS)

/** The presets of the plugin, and the table the recommended one is built out of, for a configuration that projects it under another namespace or changes a setting under every name at once. */
export let configs = { recommended, recommendedRules: RECOMMENDED_RULES }

export { CHARSET_RULE, EXCLUDED_RULES }
