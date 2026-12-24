import stylelint from "stylelint"

import { LEADING_CSS_WHITESPACE, LEADING_WHITESPACE_WITHOUT_BREAK, LINE_BREAK, OPENS_WITH_BLOCK_COMMENT, OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE, TRAILING_CSS_WHITESPACE, TRAILING_WHITESPACE_WITHOUT_BREAK, WHITESPACE_OR_NOTHING } from "../../regexps.ts"
import { css } from "../../syntaxes/css/index.ts"
import { closedBySemicolon, runHandedToTheBlock, semicolonTakenAway } from "../../utils/closedBySemicolon/index.ts"
import { closingBraceRunWrites } from "../../utils/closingBraceRunWrites/index.ts"
import { colonIndexInBetween } from "../../utils/colonIndexInBetween/index.ts"
import { declarationColonSource } from "../../utils/declarationColonSource/index.ts"
import { declarationValueAsSpelled } from "../../utils/declarationValueAsSpelled/index.ts"
import { declarationValueIndex } from "../../utils/declarationValueIndex/index.ts"
import { defineMessages, defineRule, type RuleScope } from "../../utils/defineRule/index.ts"
import { getLineBreak } from "../../utils/getLineBreak/index.ts"
import { getRuleDocUrl } from "../../utils/getRuleDocUrl/index.ts"
import { isCustomProperty } from "../../utils/isCustomProperty/index.ts"
import { moveDeclarationValueHeadIntoBetween } from "../../utils/moveDeclarationValueHeadIntoBetween/index.ts"
import { report } from "../../utils/report/index.ts"
import type { RuleCheck } from "../../utils/ruleCheck/index.ts"
import { runPastDeclaration, runPastDeclarationEndsTheStylesheet, writeRunPastDeclaration } from "../../utils/runPastDeclaration/index.ts"
import { isAtRule, isRule } from "../../utils/typeGuards/index.ts"
import { assertString } from "../../utils/validateTypes/index.ts"
import { whitespaceBeforeSemicolon } from "../../utils/whitespaceBeforeSemicolon/index.ts"
import { whitespaceChecker } from "../../utils/whitespaceChecker/index.ts"
import { sharesRunWithBrace, sharesRunWithSemicolon, writesSharedRun } from "../../utils/writesSharedRun/index.ts"

let { utils: { validateOptions } } = stylelint

let shortName = `declaration-colon-newline-after`

const MESSAGES = defineMessages({
	expectedAfter: () => `Expected newline after ":"`,
	expectedAfterMultiLine: () => `Expected newline after ":" with a multi-line declaration`,
})

export let meta = {
	url: getRuleDocUrl(shortName),
	fixable: true,
}

/** `always` a newline after the colon, `always-multi-line` where the value is multi-line only. */
export type PrimaryOption = `always` | `always-multi-line`

/**
 * Requires a newline after the colon of declarations.
 * @param scope - What the namespace hands the rule.
 * @param scope.ruleName - The configured name.
 * @param scope.messages - The messages, closing with that name.
 * @param scope.syntax - The syntax the rule is built over.
 * @param primary - The primary option.
 * @returns The check.
 */
function rule ({ ruleName, messages, syntax }: RuleScope<typeof MESSAGES>, primary: PrimaryOption): RuleCheck {
	let checker = whitespaceChecker(`newline`, primary, messages)

	return (root, result) => {
		let validOptions = validateOptions(result, ruleName, {
			actual: primary,
			possible: [`always`, `always-multi-line`],
		})

		if (!validOptions) return

		root.walkDecls((decl) => {
			if (!syntax.isStandardDeclaration(decl)) return

			// A declaration another plugin's fix built has no `raws.between`; PostCSS prints `: ` for it while `declarationValueIndex` counts `:`
			if (!decl.raws.between) return

			// A break behind the last top-level declaration's colon would end the stylesheet on a whitespace line
			if (runPastDeclarationEndsTheStylesheet(syntax, decl, result)) return

			// The declaration through its value, with the run past it
			let source = declarationColonSource(syntax, decl, result)

			// The colon is the first the parser read as one in `raws.between`: not one in the value, an escaped `\:` in the property, or one in a comment, where a break under `postcss-scss` closes an inline comment early
			let indexInBetween = colonIndexInBetween(syntax, decl, result)

			if (indexInBetween === -1) return

			let colonIndex = declarationValueIndex(decl) - decl.raws.between.length + indexInBetween

			// An unclosed comment, which every syntax refuses, falls back to the colon
			let commentEnd = OPENS_WITH_BLOCK_COMMENT.test(source.slice(colonIndex + 1)) ? closingSlashOfTheComment(source, colonIndex) : -1
			let indexToCheck = commentEnd === -1 ? colonIndex : commentEnd

			// A break behind the comment can satisfy the check only if another rule won't replace it
			let canWriteBehindComment = commentEnd !== -1 && writesSharedRun(syntax, decl, result, ruleName)
			// Without a semicolon PostCSS reads the closing comment of a wordless plain property with no flag as a sibling on the next parse
			let commentLeavesTheDeclaration = commentEnd !== -1 && !decl.important && !isCustomProperty(decl.prop) && WHITESPACE_OR_NOTHING.test(decl.value) && !closedBySemicolon(decl, result)
			// If another rule controls the whitespace behind the comment or the comment becomes a sibling, the fix puts the break in front of the comment
			let writesInFrontOfTheComment = commentEnd !== -1 && (!canWriteBehindComment || commentLeavesTheDeclaration)
			// Lineness is read from the value as spelled, since `decl.value` drops comments and the breaks in them
			let value = declarationValueAsSpelled(syntax, decl, result)

			checker.afterOneOnly({
				source: writesInFrontOfTheComment ? withoutTheRunBehind(source, indexToCheck) : source,
				index: indexToCheck,
				lineCheckStr: writesInFrontOfTheComment ? withoutTheRunBehind(value, closingSlashOfTheComment(value, 0)) : value,
				err: (m) => {
					// A whitespace-only run behind the colon is the run in front of the semicolon too, and the semicolon rules settle who writes it
					let isFixable = commentEnd === -1 ? writesSharedRun(syntax, decl, result, ruleName) : canWriteBehindComment

					// Where `declaration-block-semicolon-newline-before` asks the shared run for a break, the fix writes the bare break the neighbor would, so either order ends on one file
					let needsBareBreakBeforeSemicolon = isFixable && sharesRunWithSemicolon(syntax, decl, result, ruleName) && LINE_BREAK.test(whitespaceBeforeSemicolon(syntax, decl, result))
					// A custom property closing the block without a semicolon keeps the run in front of the closing brace in its value, where the brace rules read and write it: the break goes there, spelled as `block-closing-brace-newline-before` spells it, rather than into `raws.between`, which that rule does not read, so the pair rests on one file in either order. A plain property's run left the declaration for the block's `raws.after`, which the fix writes instead
					let writesTheBracesRun = isFixable && sharesRunWithBrace(syntax, decl, result, ruleName)
					// The run `declaration-block-trailing-semicolon: never` takes away with the semicolon is none of the declaration's, and a break standing in it is none of the colon's
					let semicolonTaken = semicolonTakenAway(decl, result)
					let closed = closedBySemicolon(decl, result)

					/** Trims the shared run to the bare break the neighbor asks for; a bare carriage return and a form feed go too, since the neighbor replaces the whole run. */
					function trimSharedRun (): void {
						if (!needsBareBreakBeforeSemicolon) return

						// The run `declaration-block-trailing-semicolon` hands to the block stands behind the semicolon, out of the shared run
						let printedValue = syntax.read(decl)
						let handed = runHandedToTheBlock(decl, result)

						syntax.write(decl, printedValue.slice(0, printedValue.length - handed.length).replace(TRAILING_WHITESPACE_WITHOUT_BREAK, ``) + handed)

						if (syntax.read(decl) === `` && decl.raws.between) decl.raws.between = decl.raws.between.replace(TRAILING_WHITESPACE_WITHOUT_BREAK, ``)
					}

					report({
						message: m,
						node: decl,
						index: indexToCheck,
						endIndex: indexToCheck,
						result,
						ruleName,
						...((isFixable || writesInFrontOfTheComment) && {
							fix (): void {
								if (writesInFrontOfTheComment) {
									assertString(decl.raws.between)

									// The break takes the place of the run in front of the comment, wherever the parser filed it, or `indentation` would indent the comment's line and keep the run until the next parse
									let behindColon = decl.raws.between.slice(indexInBetween + 1).replace(LEADING_WHITESPACE_WITHOUT_BREAK, ``)

									decl.raws.between = decl.raws.between.slice(0, indexInBetween + 1) + getLineBreak(root, result) + behindColon

									if (behindColon === ``) syntax.write(decl, syntax.read(decl).replace(LEADING_WHITESPACE_WITHOUT_BREAK, ``))

									return
								}

								// Behind an empty value the run is in the next node's raw; a break written into `between` instead would be added every run
								let runPast = runPastDeclaration(syntax, decl, result)

								if (runPast !== undefined) {
									// Trim to an existing break, or add one
									writeRunPastDeclaration(decl, OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE.test(runPast) ? runPast.replace(LEADING_WHITESPACE_WITHOUT_BREAK, ``) : getLineBreak(root, result) + runPast)

									return
								}

								let between = decl.raws.between

								assertString(between)

								// The break lands in `between`, or at the head of the value where `between` holds no whitespace
								let betweenStart = declarationValueIndex(decl) - between.length
								let sliceIndex = indexToCheck - betweenStart + 1
								let headLength = sliceIndex - between.length

								if (headLength < 0) {
									let betweenBefore = between.slice(0, sliceIndex)
									let betweenAfter = between.slice(sliceIndex)

									// Trim to an existing break, or add one
									decl.raws.between = OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE.test(betweenAfter) ? betweenBefore + betweenAfter.replace(LEADING_WHITESPACE_WITHOUT_BREAK, ``) : betweenBefore + getLineBreak(root, result) + betweenAfter

									trimSharedRun()

									return
								}

								// Only the text in front of the break moves; the run behind it stays in the value for the semicolon rules
								moveDeclarationValueHeadIntoBetween(syntax, decl, headLength)

								// A break opening the run `declaration-block-trailing-semicolon` hands to the block, or takes away with the semicolon, is none behind the colon
								let valueAfter = syntax.read(decl)
								let kept = semicolonTaken ? valueAfter.replace(TRAILING_CSS_WHITESPACE, ``) : valueAfter.slice(0, valueAfter.length - runHandedToTheBlock(decl, result).length)
								let { parent } = decl

								if (OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE.test(kept)) syntax.write(decl, valueAfter.replace(LEADING_WHITESPACE_WITHOUT_BREAK, ``))
								// Where nothing is left behind the comment once the semicolon is gone, the run goes on in the block's final raw, which the brace rules read: a break opening it is the colon's, and one written goes there, spelled as `block-closing-brace-newline-before` spells it. Not behind a flag, which prints in front of that raw
								else if (kept === `` && !decl.important && parent && (isRule(parent) || isAtRule(parent)) && typeof parent.raws.after === `string` && !closed) {
									if (!OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE.test(parent.raws.after)) parent.raws.after = closingBraceRunWrites(() => getLineBreak(root, result)).newline(`always`, parent.raws.after)
								}
								else if (writesTheBracesRun && !semicolonTaken) syntax.write(decl, closingBraceRunWrites(() => getLineBreak(root, result)).newline(`always`, valueAfter))
								else decl.raws.between += getLineBreak(root, result)

								trimSharedRun()
							},
						}),
					})
				},
			})
		})
	}
}

/**
 * Finds the closing slash of the first block comment at or behind an index, the search for its end starting behind its opening, since `/*\/` would otherwise close on its own star.
 * @param text - The text holding the comment.
 * @param from - Where the search starts.
 * @returns The index of the closing slash, or -1 where the comment is not closed.
 */
function closingSlashOfTheComment (text: string, from: number): number {
	let end = text.indexOf(`*/`, text.indexOf(`/*`, from) + 2)

	return end === -1 ? -1 : end + 1
}

/**
 * Drops the whitespace behind a comment's closing slash.
 * @param text - The text holding the comment.
 * @param index - The index of the comment's closing slash.
 * @returns The text without the run.
 */
function withoutTheRunBehind (text: string, index: number): string {
	return text.slice(0, index + 1) + text.slice(index + 1).replace(LEADING_CSS_WHITESPACE, ``)
}

export let createRule = defineRule({ shortName, meta, messages: MESSAGES, rule })

export let { ruleName, messages } = createRule(css)
