import type { Declaration, Root } from "postcss"
import type { PostcssResult } from "stylelint"

import type { Syntax } from "../../syntaxes/index.ts"
import { colonIndexInBetween } from "../colonIndexInBetween/index.ts"
import { declarationColonSource } from "../declarationColonSource/index.ts"
import { declarationValueAsSpelled } from "../declarationValueAsSpelled/index.ts"
import { declarationValueIndex } from "../declarationValueIndex/index.ts"
import { findEscapeSpans } from "../findCommentSpans/index.ts"
import { maskEscapes } from "../maskEscapes/index.ts"
import { report } from "../report/index.ts"
import { runInFront } from "../runInFront/index.ts"

/** Checks the whitespace at one index. */
export type LocationChecker = (args: {
	source: string,
	index: number,
	lineCheckStr: string,
	err: (message: string) => void,
}) => void

/**
 * Checks the whitespace beside the colon of every declaration.
 * @param opts - The options.
 */
export function declarationColonSpaceChecker (opts: {
	root: Root,
	locationChecker: LocationChecker,
	fix?: ((decl: Declaration, index: number, run: string) => void),
	isChecked?: ((decl: Declaration) => boolean),
	isFixable?: ((decl: Declaration, index: number, source: string, runString: string) => boolean),
	result: PostcssResult,
	syntax: Syntax,
	checkedRuleName: string,
}): void {
	let { fix } = opts

	opts.root.walkDecls((decl) => {
		if (!opts.syntax.isStandardDeclaration(decl)) return

		// Another plugin's declaration has no `raws.between`
		if (!decl.raws.between) return

		// The rule's own filter
		if (opts.isChecked && !opts.isChecked(decl)) return

		let source = declarationColonSource(opts.syntax, decl, opts.result)
		// The run is read over the copy with its escapes masked, where an escaped space is a character of the property and no run, and the fix in front of the colon cuts that run.
		// Without a backslash there are no escapes to scan for
		let runString = source.includes(`\\`) ? maskEscapes(source, findEscapeSpans(source, opts.syntax.inlineComments(decl, opts.result)), true) : source

		// The first colon of `raws.between` outside a comment, string or parentheses
		let indexInBetween = colonIndexInBetween(opts.syntax, decl, opts.result)

		if (indexInBetween === -1) return

		// Counted from the start of the declaration
		let startIndex = declarationValueIndex(decl) - decl.raws.between.length + indexInBetween
		let problemIndex = decl.prop.toString().length + 1

		opts.locationChecker({
			source: runString,
			index: startIndex,
			// `decl.value` drops comments, and a break inside one with them
			lineCheckStr: declarationValueAsSpelled(opts.syntax, decl, opts.result),
			err: (message) => {
				let isFixable = fix && (!opts.isFixable || opts.isFixable(decl, startIndex, source, runString))

				report({
					message,
					node: decl,
					index: problemIndex,
					endIndex: problemIndex,
					result: opts.result,
					ruleName: opts.checkedRuleName,
					...(fix && isFixable && { fix: (): void => fix(decl, startIndex, runInFront(runString, startIndex)) }),
				})
			},
		})
	})
}
