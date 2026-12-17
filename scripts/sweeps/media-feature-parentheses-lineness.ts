/**
 * A media feature's parentheses under every spelling of the runs inside them, at every depth a pair can stand in, holding every kind of node, under the four options of one rule.
 *
 * The `-single-line` options judge each pair by its own slice, so the axes cross what decides that slice: the run behind the `(`, the run in front of the `)`, what the pair holds (a break deep inside makes every pair around it multiline), and where the pair stands (nested in a multiline pair, beside a feature, in a query list, or as a call in a feature's value). The controls are `always` and `never`, which read every pair whatever its lineness.
 */

import { keysOf, multiply } from "../harness/matrix.ts"

import type { Sweep } from "./run.ts"

/** Every spelling of a run beside a parenthesis: nothing, one space, two, a tab, a break, a break with the indentation behind it, a Windows pair, a bare carriage return and a form feed, the last two no break to the single-line options. */
const RUNS: Record<string, string> = {
	empty: ``,
	space: ` `,
	twoSpaces: `  `,
	tab: `\t`,
	lineFeed: `\n`,
	breakThenSpaces: `\n  `,
	windowsPair: `\r\n`,
	carriageReturn: `\r`,
	formFeed: `\f`,
}

/** What the pair holds: a value, a nested pair on one line and one over lines, a comment on one line and one over lines, an inline comment on one line, one closed by a break and one closed by a form feed, and nothing. */
const HOLDS: Record<string, string> = {
	value: `a: 1`,
	nestedSingleLine: `(b: 2)`,
	nestedMultiLine: `(b: 2\n)`,
	comment: `/* c */`,
	commentOverLines: `/* c\nd */`,
	inlineComment: `// c`,
	inlineCommentOverBreak: `// c\n`,
	inlineCommentOverFormFeed: `// c\f`,
	nothing: ``,
}

/** Where the pair stands: alone, beside a feature, in a query list, inside a multiline pair, as the outer of a nested pair, and as a call in a feature's value. */
const PLACES: Record<string, (open: string, close: string, holds: string) => string> = {
	alone: (open, close, holds) => `@media (${open}${holds}${close}) { a { b: c; } }\n`,
	besideFeature: (open, close, holds) => `@media (a: 1) and (${open}${holds}${close}) { a { b: c; } }\n`,
	inQueryList: (open, close, holds) => `@media (a: 1), (${open}${holds}${close}) { a { b: c; } }\n`,
	insideMultiline: (open, close, holds) => `@media (\n  (${open}${holds}${close})\n) { a { b: c; } }\n`,
	outer: (open, close, holds) => `@media (${open}(${holds})${close}) { a { b: c; } }\n`,
	callInValue: (open, close, holds) => `@media (a: fn(${open}${holds}${close})) { a { b: c; } }\n`,
}

const name: Sweep[`name`] = `media-feature-parentheses-lineness`

const corpus: Sweep[`corpus`] = multiply({ place: keysOf(PLACES), open: keysOf(RUNS), close: keysOf(RUNS), holds: keysOf(HOLDS) }, ({ place, open, close, holds }) => {
	let wrap = PLACES[place ?? ``]
	let behind = RUNS[open ?? ``]
	let front = RUNS[close ?? ``]
	let held = HOLDS[holds ?? ``]

	if (!wrap || behind === undefined || front === undefined || held === undefined) throw new Error(`Every axis names a value`)

	return wrap(behind, front, held)
})

/** The rule under all four options: the two controls, which read every pair, and the two single-line forms, which read only a pair written on one line. */
const configs: Sweep[`configs`] = [`always`, `never`, `always-single-line`, `never-single-line`].map((primary) => ({ rule: `media-feature-parentheses-space-inside`, primary }))

export { configs, corpus, name }
