import type { AtRule } from "postcss"
import valueParser, { type FunctionNode } from "postcss-value-parser"
import stylelint from "stylelint"

import { MEDIA_AT_RULE, SPACE_OR_TAB } from "../../regexps.ts"
import { css } from "../../syntaxes/css/index.ts"
import type { InlineCommentReading, Syntax } from "../../syntaxes/index.ts"
import { applyEditsFromEnd, type Edit } from "../../utils/applyEditsFromEnd/index.ts"
import { atRuleParamIndex } from "../../utils/atRuleParamIndex/index.ts"
import { closesAnInlineComment } from "../../utils/closesAnInlineComment/index.ts"
import { defineMessages, defineRule, type RuleScope } from "../../utils/defineRule/index.ts"
import { findCommentSpanAt, findCommentSpanHolding, type CommentSpan } from "../../utils/findCommentSpans/index.ts"
import { getRuleDocUrl } from "../../utils/getRuleDocUrl/index.ts"
import { hideParenthesesInUrlStrings } from "../../utils/hideParenthesesInUrlStrings/index.ts"
import { hideQuotesInComments } from "../../utils/hideQuotesInComments/index.ts"
import { isSingleLineString } from "../../utils/isSingleLineString/index.ts"
import { opensAnAddress } from "../../utils/opensAnAddress/index.ts"
import { quotesItsAddress } from "../../utils/quotesItsAddress/index.ts"
import { report } from "../../utils/report/index.ts"
import { editsRereadAnAddress } from "../../utils/rereadsAnAddress/index.ts"
import type { RuleCheck } from "../../utils/ruleCheck/index.ts"
import { splitSpaceNodesAtWords } from "../../utils/splitSpaceNodesAtWords/index.ts"
import { type WriteCandidate, writesKeepingAddresses } from "../../utils/writesKeepingAddresses/index.ts"

let { utils: { validateOptions } } = stylelint

let shortName = `media-feature-parentheses-space-inside`

const MESSAGES = defineMessages({
	expectedOpening: `Expected single space after "("`,
	rejectedOpening: `Unexpected whitespace after "("`,
	expectedClosing: `Expected single space before ")"`,
	rejectedClosing: `Unexpected whitespace before ")"`,
	expectedOpeningSingleLine: `Expected single space after "(" in a single-line media feature`,
	rejectedOpeningSingleLine: `Unexpected whitespace after "(" in a single-line media feature`,
	expectedClosingSingleLine: `Expected single space before ")" in a single-line media feature`,
	rejectedClosingSingleLine: `Unexpected whitespace before ")" in a single-line media feature`,
})

export let meta = {
	url: getRuleDocUrl(shortName),
	fixable: true,
}

/**
 * The edit writing the whitespace behind the `(` of a media feature or of a call in its value, counted in the params.
 * @param node - The media feature or the call.
 * @param text - The whitespace.
 * @returns The edit.
 */
function openingEdit (node: FunctionNode, text: string): Edit {
	let start = node.sourceIndex + node.value.length + 1

	return { start, end: start + node.before.length, text }
}

/**
 * Where a media feature's `)` stands in the params; the fix writes in front of it, the warning a character in front. From the node's end, not its printed length, since `/*\/` prints as `/**\/`; an unclosed feature, whose end is no `)`, never gets here.
 * @param node - The media feature.
 * @returns The index of the `)`.
 */
function closingParenthesisIndex (node: FunctionNode): number {
	return node.sourceEndIndex - 1
}

/**
 * The edit writing the whitespace in front of a media feature's `)`.
 * @param node - The media feature.
 * @param text - The whitespace.
 * @returns The edit.
 */
function closingEdit (node: FunctionNode, text: string): Edit {
	let end = closingParenthesisIndex(node)

	return { start: end - node.after.length, end, text }
}

/**
 * Asks whether a media feature or a call in one is written on one line, reading the pair as the file spells it, nested pairs included.
 * @param params - The at-rule's parameters.
 * @param node - The media feature or the call.
 * @param comments - The params' comment spans, both kinds.
 * @returns True where no line break and no inline comment the syntax closes stand inside.
 */
function isSingleLinePair (params: string, node: FunctionNode, comments: CommentSpan[]): boolean {
	return isSingleLineString(params.slice(node.sourceIndex, node.sourceEndIndex)) && !closesAnInlineComment(node, comments)
}

/** A problem of one pair: what to say, where, and the edit the fix writes. */
type Problem = WriteCandidate & { message: string }

/**
 * The problems of the `never` forms on one pair.
 * @param syntax - The syntax the rule is built over.
 * @param node - The media feature or the call.
 * @param singleLine - Whether the option is a `-single-line` form, whose messages say so.
 * @param params - The at-rule's parameters.
 * @param reading - The `//` comment reading.
 * @param indexBoost - Where the parameters start in the at-rule.
 * @param messages - The rule's messages.
 * @returns The problems, the opening one first.
 */
function neverProblems (syntax: Syntax, node: FunctionNode, singleLine: boolean, params: string, reading: InlineCommentReading, indexBoost: number, messages: typeof MESSAGES): Problem[] {
	let problems: Problem[] = []
	let openingIndex = node.sourceIndex + node.value.length + 1
	let closingIndex = closingParenthesisIndex(node) - 1

	if (SPACE_OR_TAB.test(node.before)) problems.push({ message: singleLine ? messages.rejectedOpeningSingleLine : messages.rejectedOpening, index: openingIndex + indexBoost, edits: [openingEdit(node, ``)] })

	// The fix would take the `)` into a `//` comment
	if (SPACE_OR_TAB.test(node.after)) problems.push({ message: singleLine ? messages.rejectedClosingSingleLine : messages.rejectedClosing, index: closingIndex + indexBoost, edits: syntax.endsWithInlineComment(params.slice(0, node.sourceEndIndex - 1 - node.after.length), reading) ? undefined : [closingEdit(node, ``)] })

	return problems
}

/**
 * The problems of `always-single-line` on one pair, which asks each side for exactly one space.
 * @param node - The media feature or the call.
 * @param params - The at-rule's parameters.
 * @param atRule - The at-rule, which the address guard reads.
 * @param reading - The `//` comment reading.
 * @param enclosesOneRun - Whether the pair holds nothing, its run answering for both sides.
 * @param indexBoost - Where the parameters start in the at-rule.
 * @param messages - The rule's messages.
 * @returns The problems, the opening one first.
 */
function alwaysSingleLineProblems (node: FunctionNode, params: string, atRule: AtRule, reading: InlineCommentReading, enclosesOneRun: boolean, indexBoost: number, messages: typeof MESSAGES): Problem[] {
	let problems: Problem[] = []
	let openingIndex = node.sourceIndex + node.value.length + 1
	let closingIndex = closingParenthesisIndex(node) - 1
	let opening = openingEdit(node, ` `)

	// The guard of `always`, asked only where the write adds a space in front of a quotation mark; a run rewritten from another whitespace keeps one there
	if (
		node.before !== ` `
		&& (node.before !== ``
			|| !(
				params[openingIndex] === `"`
				|| params[openingIndex] === `'`
			)
			|| !editsRereadAnAddress(params, [opening], reading, atRule))
	) {
		problems.push({ message: messages.expectedOpeningSingleLine, index: openingIndex + indexBoost, edits: [opening] })
	}

	if (node.after !== ` ` && !enclosesOneRun) problems.push({ message: messages.expectedClosingSingleLine, index: closingIndex + indexBoost, edits: [closingEdit(node, ` `)] })

	return problems
}

/** `always` a single space inside the parentheses, `never` no whitespace; the `-single-line` forms in a single-line media feature only. */
export type PrimaryOption = `always` | `never` | `always-single-line` | `never-single-line`

/**
 * Requires a single space or disallows whitespace inside the parentheses of media features.
 * @param scope - What the namespace hands the rule.
 * @param scope.ruleName - The configured name.
 * @param scope.messages - The messages, closing with that name.
 * @param scope.syntax - The syntax the rule is built over.
 * @param primary - The primary option.
 * @returns The check.
 */
function rule ({ ruleName, messages, syntax }: RuleScope<typeof MESSAGES>, primary: PrimaryOption): RuleCheck {
	return (root, result) => {
		let validOptions = validateOptions(result, ruleName, {
			actual: primary,
			possible: [`always`, `never`, `always-single-line`, `never-single-line`],
		})

		if (!validOptions) return

		root.walkAtRules(MEDIA_AT_RULE, (atRule) => {
			let params = syntax.read(atRule)
			let indexBoost = atRuleParamIndex(atRule)
			// In CSS `myurl(//a)` is code
			let reading = syntax.inlineComments(atRule, result)
			// The value parser would open a feature on a `(` in a `//` comment or behind `/*/`
			let comments = syntax.commentSpans(params, atRule, result)

			// Reported once the walk is done: a write into a call's parentheses can switch which word a later `(` pops, and so whether it opens an address's token, which is asked of every write the run gives together
			let problems: Problem[] = []

			// Edits at positions, since the value parser prints `/*/` as `/**/`; no two name one span, since a pair holding nothing has an empty `after` and an unclosed feature is passed over
			let edits: Edit[] = []

			// Quotes in comments are masked
			let parsedParams = valueParser(hideParenthesesInUrlStrings(hideQuotesInComments(params, comments), comments, reading))

			// The value parser calls a control character such as a vertical tab whitespace where the tokenizer calls it a word, and both fixes rewrite a whole side
			splitSpaceNodesAtWords(parsedParams.nodes)

			parsedParams.walk((node, at, siblings) => {
				// A comment's `(` is its own; an unclosed comment holds the rest of the query, so the walk goes on inside
				if (findCommentSpanHolding(node, comments)) return

				// The whitespace behind a bare address's `(` is what parts the parenthesis from the address, which is what a tokenizer reads one token by: taking it away hands a string's `)` the end of the address and makes text of a comment. Passed over, and the walk goes no further in, as it does in both `function-parentheses-*-inside` rules. A quoted address's parentheses are the call's own and are checked like any call's, the write behind the `(` asked once the walk is done whether it switches how the tokenizer reads them.
				if (opensAnAddress(node, at, siblings) && !quotesItsAddress(node)) return false

				if (node.type === `function`) {
					// A feature the file never closes holds the rest of the params, since PostCSS reads an at-rule's params past every brace while a `(` is open, and its `after` is empty whatever stands there; a fix at its end wrote a space at the end of the file every run. The whole feature goes, as it does in both `function-parentheses-*-inside` rules, and the walk goes on inside, where a closed call ends on a `)` of its own.
					if (node.unclosed) return

					// The `)` the parser closed the feature on may be one the file writes inside a comment: it knows nothing of a `//` comment and closes a `/*\/` one on its own star, so either kind can hand it a parenthesis of a comment's text and the fixes then write inside that text. The whole feature goes, the parenthesis the file does spell being one the parser never returned.
					if (findCommentSpanAt(node.sourceEndIndex - 1, comments)) return

					// The feature is a call with an empty name to the value parser, so a count past the name lands behind the parenthesis of either
					let openingIndex = node.sourceIndex + node.value.length + 1
					let closingIndex = closingParenthesisIndex(node) - 1
					// A pair holding no node encloses one run of the tokenizer's whitespace, `splitSpaceNodesAtWords` having carried any other control character into a node, and the value parser hands that run back whole as `before` and never as `after`: the closing question is the opening one, and asking it again reported a half the opening fix had settled and wrote another space every run. Under `never` no guard is wanted, since an empty `after` is whitespace to nobody.
					let enclosesOneRun = node.nodes.length === 0
					// A `-single-line` option asks nothing of a pair broken over lines or holding an inline comment the syntax closes there: the walk goes on inside, where a nested pair may still be single-line
					if (primary.endsWith(`-single-line`) && !isSingleLinePair(params, node, comments)) return
					// Under either option, the walk reads every call of the params, and a name the compilers read as no address is one the tokenizer can still take a url token by: the run behind the `(` holds the character deciding that, and a run holding a break, which `never` empties whole, can make parentheses one plain token that pushes none of the words inside, so every write is asked once the walk is done whether it switches the reading, and one that does is refused and its warning stands
					if (primary === `never` || primary === `never-single-line`) {
						problems.push(...neverProblems(syntax, node, primary === `never-single-line`, params, reading, indexBoost, messages))
					}
					else if (primary === `always`) {
						let opening = openingEdit(node, ` `)
						// Writing a space behind `(` right before a quotation mark switches how the `postcss-scss` tokenizer reads the address token and can leave the file unparsable; the write is refused when `editsRereadAnAddress` says so
						if (
							node.before === ``
							&& (!(
								params[openingIndex] === `"`
								|| params[openingIndex] === `'`
							)
							|| !editsRereadAnAddress(params, [opening], reading, atRule))
						) {
							problems.push({ message: messages.expectedOpening, index: openingIndex + indexBoost, edits: [opening] })
						}

						if (node.after === `` && !enclosesOneRun) problems.push({ message: messages.expectedClosing, index: closingIndex + indexBoost, edits: [closingEdit(node, ` `)] })
					}
					else if (primary === `always-single-line`) {
						problems.push(...alwaysSingleLineProblems(node, params, atRule, reading, enclosesOneRun, indexBoost, messages))
					}
				}
			})

			if (problems.length > 0) {
				let given = writesKeepingAddresses(params, problems, reading, atRule, result, ruleName)

				for (let [problemIndex, { message, index, edits: write }] of problems.entries()) {
					let fix = write && given[problemIndex] ? (): void => { edits.push(...write) } : undefined

					report({ message, node: atRule, index, endIndex: index, result, ruleName, ...(fix && { fix }) })
				}

				if (edits.length > 0) syntax.write(atRule, applyEditsFromEnd(params, edits))
			}
		})
	}
}

export let createRule = defineRule({ shortName, meta, messages: MESSAGES, rule })

export let { ruleName, messages } = createRule(css)
