import type { Declaration, Document, Node, Root } from "postcss"
import type { AtRule } from "postcss-less"
import type { PostcssResult } from "stylelint"

import { isInlineComment } from "../../../preprocessor/isInlineComment/index.ts"
import { printedText } from "../../../preprocessor/printedText/index.ts"
import { inlineCommentReading } from "../../../preprocessor/readsInlineComments/index.ts"
import { LEADING_SPACES_AND_TABS, WHITESPACE_OR_NOTHING } from "../../../regexps.ts"
import { blankComments } from "../../../utils/blankComments/index.ts"
import { findCommentSpans } from "../../../utils/findCommentSpans/index.ts"
import { hasBlock } from "../../../utils/hasBlock/index.ts"
import { isCustomProperty } from "../../../utils/isCustomProperty/index.ts"
import { nodeString } from "../../../utils/nodeString/index.ts"
import { nodeSyntax } from "../../../utils/nodeSyntax/index.ts"
import { isAtRule, isComment, isDeclaration, isSyntax } from "../../../utils/typeGuards/index.ts"
import { readsTheComment } from "../closingSemicolonIsCommentText/index.ts"
import { isLessDetachedRulesetCall } from "../isLessDetachedRulesetCall/index.ts"

/** The verdict of {@link readsAsLess}, per syntax. */
let lessSyntaxes: WeakMap<object, boolean> = new WeakMap()

/** A Less variable declaration, which `postcss-less` alone marks. */
const LESS_PROBE = `a { @v: pink; }`

/**
 * Asks whether a syntax reads Less, by parsing a probe: a custom syntax has no name to go by.
 *
 * `postcss-less` alone marks the probe's at-rule `variable`, the mark `isStandardSyntaxAtRule` reads Less by. A host language and a syntax that throws are not Less; a host's Less blocks say so on their own roots.
 * @param syntax - The PostCSS syntax the file was parsed with.
 * @returns True where it reads Less.
 */
function readsAsLess (syntax: unknown): boolean {
	if (!isSyntax(syntax)) return false

	let known = lessSyntaxes.get(syntax)

	if (known !== undefined) return known

	let verdict = false

	try {
		let probe: Root | Document = syntax.parse(LESS_PROBE, { from: undefined })

		probe.walkAtRules((atRule) => {
			verdict = Boolean(`variable` in atRule && atRule.variable)

			// The probe holds one at-rule
			return false
		})
	}
	catch {
		// Not Less
	}

	lessSyntaxes.set(syntax, verdict)

	return verdict
}

/**
 * Asks whether Less reads a node `postcss-less` returned as an at-rule as one.
 *
 * Two of the three other things filed under that type are told by shape: a mixin call, marked `mixin`, and a detached ruleset call, {@link isLessDetachedRulesetCall}. The third, a variable declaration `@v: pink`, is answered as an at-rule, since telling it apart takes Less's expression grammar; `never` loses its fix behind such a variable.
 * @param atRule - The node.
 * @returns True where Less reads an at-rule.
 */
function isLessAtRule (atRule: AtRule): boolean {
	if (atRule.mixin) return false

	return !isLessDetachedRulesetCall(atRule)
}

/**
 * Asks whether Less finds no value behind a declaration's colon, which leaves the semicolon the only thing closing it.
 *
 * Nothing but whitespace and comments is no value, so Less refuses `a { color: }` and refuses it just as readily with a comment standing behind the colon. The two kinds of property part on the important flag alone: Less reads a custom property's value permissively and the flag stands there as a value, so `a { --x: !important }` compiles, while `a { color: !important }` is refused along with the rest. A comment survives for neither. `postcss-less` files the flag in `raws.important` for both, so the property says which of the two readings holds.
 * @param decl - The declaration.
 * @param result - The result, whose syntax says what opens a comment.
 * @returns True where nothing Less reads as a value stands behind the colon.
 */
function spellsNoValue (decl: Declaration, result: PostcssResult): boolean {
	if (decl.important && isCustomProperty(decl.prop)) return false

	let value = printedText(decl)

	return WHITESPACE_OR_NOTHING.test(blankComments(value, findCommentSpans(value, inlineCommentReading(decl, result))))
}

/**
 * Asks whether a `//` comment stands among the comments behind a node.
 * @param node - The node.
 * @returns True where one does.
 */
function isFollowedByAnInlineComment (node: Node): boolean {
	for (let next = node.next(); next; next = next.next()) if (isComment(next) && isInlineComment(next)) return true

	return false
}

/**
 * Asks whether the syntax refuses to part with the semicolon behind a node.
 *
 * CSS and Sass make a block's trailing semicolon optional behind every node, which `never` of `declaration-block-trailing-semicolon` rests on; Less reads every blockless at-rule to its semicolon and refuses `a { @extend .b }` without one. A plain declaration's value is read the same way Less reads any other expression, through a grammar this plugin does not carry, so whether the value in front of the semicolon still compiles once it is gone is not a question asked here at all — the semicolon stays behind every plain declaration, the same safe answer a Less at-rule already gets, rather than a guess a written value could turn out wrong. A custom property's value is read permissively enough that only {@link spellsNoValue} still costs it the semicolon, and a `//` comment behind it: without the semicolon Less reads the comment into the value behind an `!important` (`--x: 1 !important // c` compiles to `--x: 1 !important // c;`), and `postcss-less` reads a semicolon the comment's text holds as the value's own. A `//` comment behind a mixin call or a detached ruleset call keeps the semicolon too: Less compiles the call alike without it, but `postcss-less` then files the comment into the call's parameters, where a write moving it in would leave a tree the next parse does not build. {@link isLessAtRule} says which nodes are at-rules to Less; a disagreement costs a warning its fix, never a file Less refuses.
 *
 * An embedded stylesheet is asked under its own block's syntax.
 * @param node - The node whose trailing semicolon is asked about.
 * @param result - The result, holding the syntax.
 * @returns True where the semicolon stays.
 */
export function requiresTrailingSemicolon (node: Node, result: PostcssResult): boolean {
	// A block's own closing brace ends the node, whatever stands in front of it
	if (hasBlock(node)) return false

	let asked = isDeclaration(node)
		? !isCustomProperty(node.prop) || spellsNoValue(node, result) || isFollowedByAnInlineComment(node)
		: isAtRule(node) && (isLessAtRule(node) || isFollowedByAnInlineComment(node))

	if (!asked) return false

	return readsAsLess(nodeSyntax(node, result))
}

/**
 * Finds the first semicolon Less reads as code in a `//` comment behind the node's value, which ends the node there though the parser kept it in the text.
 *
 * Less skips such a comment only where it reads a value with its entities; behind a custom property whose value its comment-and-entity loop cannot consume whole, a variable or another at-rule, it reads on with a reader that knows no `//`, so the first semicolon behind the comment's opening ends the node. A node whose comment Less does skip holds no such semicolon.
 * @param node - The node.
 * @param result - The result, whose syntax says what opens a comment.
 * @returns The index in the node's print, or null.
 */
export function trailingCommentSemicolon (node: Node, result: PostcssResult): number | null {
	if (!(isAtRule(node) || isDeclaration(node))) return null
	if (readsTheComment(node, result)) return null

	let text = nodeString(node, result)

	for (let span of findCommentSpans(text, inlineCommentReading(node, result))) {
		if (!span.isInline) continue

		let semicolon = text.indexOf(`;`, span.start)

		if (semicolon !== -1 && semicolon < span.end) return semicolon

		let gap = text.slice(span.end)
		let spaces = (gap.match(LEADING_SPACES_AND_TABS)?.[0] ?? ``).length

		if (gap[spaces] === `;`) return span.end + spaces
	}

	return null
}
