import type { ChildNode } from "postcss"
import stylelint from "stylelint"

import { EVERY_LINE_BREAK, LEADING_CSS_WHITESPACE, LINE_BREAK } from "../../regexps.ts"
import { css } from "../../syntaxes/css/index.ts"
import { blockString } from "../../utils/blockString/index.ts"
import { commentEmptyLineBeforeAsked } from "../../utils/commentEmptyLineBeforeAsked/index.ts"
import { defineMessages, defineRule, type RuleScope } from "../../utils/defineRule/index.ts"
import { getLineBreak } from "../../utils/getLineBreak/index.ts"
import { getRuleDocUrl } from "../../utils/getRuleDocUrl/index.ts"
import { isInlineStyleAttribute } from "../../utils/isInlineStyleAttribute/index.ts"
import { isLastNodeWithoutSemicolon } from "../../utils/isLastNodeWithoutSemicolon/index.ts"
import { nextNonCommentNode } from "../../utils/nextNonCommentNode/index.ts"
import { nodeBehindEndOfLineComments } from "../../utils/nodeBehindEndOfLineComments/index.ts"
import { nodeString } from "../../utils/nodeString/index.ts"
import { report } from "../../utils/report/index.ts"
import type { RuleCheck } from "../../utils/ruleCheck/index.ts"
import { runInFrontOf } from "../../utils/runInFrontOf/index.ts"
import { releasesAKeptSemicolon, straySemicolonsTakenBefore, withoutTaken, writtenAsLeftBefore } from "../../utils/straySemicolonsTaken/index.ts"
import { isComment } from "../../utils/typeGuards/index.ts"
import { isAtRule, isRule } from "../../utils/typeGuards/index.ts"
import { whitespaceChecker } from "../../utils/whitespaceChecker/index.ts"

let { utils: { validateOptions } } = stylelint

let shortName = `declaration-block-semicolon-newline-after`

const MESSAGES = defineMessages({
	expectedAfter: () => `Expected newline after ";"`,
	expectedAfterMultiLine: () => `Expected newline after ";" in a multi-line declaration block`,
	rejectedAfterMultiLine: () => `Unexpected newline after ";" in a multi-line declaration block`,
})

export let meta = {
	url: getRuleDocUrl(shortName),
	fixable: true,
}

/** `always` a newline after the semicolon; `always-multi-line` asks it, and `never-multi-line` refuses whitespace there, in a multi-line rule only. */
export type PrimaryOption = `always` | `always-multi-line` | `never-multi-line`

/**
 * Requires a newline or disallows whitespace after the semicolons of declaration blocks.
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
			possible: [`always`, `always-multi-line`, `never-multi-line`],
		})

		if (!validOptions) return

		root.walkDecls((decl) => {
			let parentRule = decl.parent

			if (!parentRule) throw new Error(`A parent node must be present`)

			if (!isAtRule(parentRule) && !isRule(parentRule) && !isInlineStyleAttribute(parentRule)) return

			if (isLastNodeWithoutSemicolon(decl)) return

			// Under `postcss-less` a semicolon of a `//` comment's text closed the declaration; the one Less closes it on, if any, stands past the comment's break, where the rule does not look
			if (syntax.closingSemicolonIsCommentText(decl, result)) return

			// A semicolon the parser kept in the text of a `//` comment, which Less reads as code, ends the declaration there, and the run behind it on the line is checked as the run behind any semicolon
			let commentSemicolon = syntax.trailingCommentSemicolon(decl, result)

			if (commentSemicolon !== null && primary.startsWith(`always`)) {
				let text = nodeString(decl, result)
				let opensOnBreak = LINE_BREAK.test(text.charAt(commentSemicolon + 1))
				let multiLine = LINE_BREAK.test(blockString(parentRule, result))

				if (!opensOnBreak && (primary === `always` || multiLine)) {
					let index = commentSemicolon + 1

					report({
						message: primary === `always` ? messages.expectedAfter() : messages.expectedAfterMultiLine(),
						node: decl,
						index,
						endIndex: index,
						result,
						ruleName,
						fix: (): void => {
							let value = syntax.read(decl)
							let valueIndex = commentSemicolon - decl.prop.length - (decl.raws.between ?? ``).length

							if (valueIndex < 0 || valueIndex >= value.length) return

							syntax.write(decl, value.slice(0, valueIndex + 1) + getLineBreak(root, result) + value.slice(valueIndex + 1))
						},
					})
				}

				return
			}

			let nextNode = decl.next()

			if (!nextNode) return

			// Allow an end-of-line comment; under the `always` options the run in front of any other comment is the run behind the semicolon, judged and written as a node's, whatever follows the comment, while `never-multi-line` reads past every comment, since the whitespace in front of the node behind them is what that option reports
			let nodeToCheck = primary.startsWith(`always`) ? nodeBehindEndOfLineComments(nextNode, result) : nextNonCommentNode(nextNode)

			if (!nodeToCheck) return

			let problemIndex = nodeString(decl, result).length + 1
			let previousNode = nodeToCheck.prev() as ChildNode
			// Under `never-multi-line` the fix takes the whitespace in front of the checked node, and the break opening it may close an inline comment, so the block is left alone; the `always` options keep the break. The semicolon is handed in with the declaration, since the write lands behind it; behind a comment node there is none
			let isFixable = primary.startsWith(`always`) || !syntax.writesIntoInlineComment(previousNode, result, previousNode === decl ? `;` : ``)

			// A free semicolon of the checked node's run `no-extra-semicolons` takes out in the same run is read as gone, so that the run is judged as it will stand whichever side of that rule this one is listed
			let taken = straySemicolonsTakenBefore(nodeToCheck, result)

			let standing = runInFrontOf(nodeToCheck)

			/**
			 * Writes the run as the rule leaves it.
			 * @param run - The run.
			 * @returns The written run.
			 */
			function writeRun (run: string): string {
				let leading = (run.match(LEADING_CSS_WHITESPACE) as RegExpMatchArray)[0]
				let rest = run.slice(leading.length)

				if (primary.startsWith(`always`)) {
					// Trim up to the break already there, and add one only where none is; a node carrying no raw is written the run PostCSS would have printed in front of it, trimmed or opened as the option asks
					let index = leading.search(LINE_BREAK)

					let base = (index >= 0 ? leading.slice(index) : getLineBreak(root, result) + leading) + rest

					if (isComment(nodeToCheck as never) && primary.startsWith(`always`) && commentEmptyLineBeforeAsked(nodeToCheck as never, result)) {
						let lineBreak = getLineBreak(root, result)
						base = LINE_BREAK.test(base) ? base.replace(LINE_BREAK, (match) => lineBreak + match) : lineBreak.repeat(2) + base
					}

					return base
				}

				return rest
			}

			/**
			 * Asks whether the write would release a kept semicolon.
			 * @returns True where it would.
			 */
			function checkReleases (): boolean {
				if (!nodeToCheck) return false

				let originalWithoutTaken = withoutTaken(standing, taken)
				let writtenWithoutTaken = writeRun(originalWithoutTaken)
				let originalBreaks = (originalWithoutTaken.match(LEADING_CSS_WHITESPACE)?.[0].match(EVERY_LINE_BREAK) ?? []).length
				let writtenBreaks = (writtenWithoutTaken.match(LEADING_CSS_WHITESPACE)?.[0].match(EVERY_LINE_BREAK) ?? []).length
				let delta = writtenBreaks - originalBreaks

				if (delta === 0) return false

				let edits = [{ offset: nodeToCheck.source?.start?.offset === undefined ? 0 : nodeToCheck.source.start.offset - standing.length, line: (nodeToCheck.source?.start?.line ?? 1) - (standing.match(EVERY_LINE_BREAK) ?? []).length, delta }]

				return releasesAKeptSemicolon(root, result, edits)
			}

			let releases = checkReleases()

			checker.afterOneOnly({
				source: withoutTaken(runInFrontOf(nodeToCheck), taken) + nodeString(nodeToCheck, result),
				index: -1,
				lineCheckStr: blockString(parentRule, result),
				err: (m) => {
					report({
						message: m,
						node: decl,
						index: problemIndex,
						endIndex: problemIndex,
						result,
						ruleName,
						...(isFixable && !releases && {
							fix: (): void => {
								// A free semicolon may stand in this raw with the whitespace around it, and the check reads one it keeps as the character behind the run, so the write spells the leading run alone; one the neighbor takes out stays for it to take, the run written as it leaves it where it still takes it
								nodeToCheck.raws.before = writtenAsLeftBefore(nodeToCheck, writeRun, result)
							},
						}),
					})
				},
			})
		})
	}
}

export let createRule = defineRule({ shortName, meta, messages: MESSAGES, rule })

export let { ruleName, messages } = createRule(css)
