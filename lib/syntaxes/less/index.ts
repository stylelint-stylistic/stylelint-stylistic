import type { AtRule, Declaration, Root, Rule as PostcssRule } from "postcss"
import type { Comment } from "postcss"
import type { PostcssResult } from "stylelint"

import { isStandardPreprocessorComment } from "../../preprocessor/guards/index.ts"
import { isInlineComment } from "../../preprocessor/isInlineComment/index.ts"
import { inlineCommentReading } from "../../preprocessor/readsInlineComments/index.ts"
import { restoreRunsFoldedIntoTheText } from "../../preprocessor/restoreRunsFoldedIntoTheText/index.ts"
import { CSS_LINE_BREAK, FORM_FEED, INLINE_COMMENT_BREAK } from "../../regexps.ts"
import type { AddressAtRules } from "../../utils/findCommentSpans/index.ts"
import { isAtRule, isComment, isDeclaration, isSyntax } from "../../utils/typeGuards/index.ts"
import { css } from "../css/index.ts"
import type { Syntax } from "../index.ts"

import { addressGroupLength } from "./addressGroupLength/index.ts"
import { atRuleVariableValue } from "./atRuleVariableValue/index.ts"
import { closingSemicolonIsCommentText } from "./closingSemicolonIsCommentText/index.ts"
import { commentTextHead } from "./commentTextHead/index.ts"
import { foldCommentTextNodes } from "./foldCommentTextNodes/index.ts"
import { isStandardLessAtRule, isStandardLessDeclaration, isStandardLessProperty, isStandardLessRule, isStandardLessSelector, isStandardLessValue } from "./guards/index.ts"
import { inlineCommentCode } from "./inlineCommentCode/index.ts"
import { readsWhitespaceBehindAtRuleName } from "./readsWhitespaceBehindAtRuleName/index.ts"
import { requiresTrailingSemicolon, trailingCommentSemicolon } from "./requiresTrailingSemicolon/index.ts"
import { restoreMixinFlagRuns } from "./restoreMixinFlagRuns/index.ts"
import { syncLessVariableValue } from "./syncLessVariableValue/index.ts"
import { LESS_MIXIN_DEFINITION_HEAD } from "./regexps.ts"

/** The at-rules Less reads an address behind, a group of options or arguments allowed in front of it. `@plugin` is read in lower case alone, since Less refuses the name in any other. */
const LESS_ADDRESS_AT_RULES: AddressAtRules = { names: [{ name: `import`, anyCase: true }, { name: `plugin`, anyCase: false }], skipGroup: addressGroupLength }

/** Roots whose inline declaration comments have been restored. */
let restoredInlineComments: WeakSet<Root> = new WeakSet()

/**
 * Finds the declaration and block comments in front of an inline comment.
 * @param comment - The inline comment.
 * @returns The preceding declaration and same-line block comments.
 */
function declarationBeforeInlineComment (comment: Comment): { declaration: Declaration, comments: Comment[] } | null {
	let previous = comment.prev()
	let comments: Comment[] = []

	while (previous && isComment(previous) && !isInlineComment(previous)) {
		if (CSS_LINE_BREAK.test(previous.raws.before ?? ``)) break

		comments.push(previous)
		previous = previous.prev()
	}

	return previous && isDeclaration(previous) ? { declaration: previous, comments } : null
}

/**
 * Restores inline comments `postcss-less` 8 moved out of declaration raws.
 * @param comment - The comment node to restore.
 */
function restoreInlineDeclarationComment (comment: Comment): void {
	let preceded = declarationBeforeInlineComment(comment)
	if (!preceded) return
	let { declaration, comments } = preceded

	let start = declaration.source?.start?.offset
	let end = declaration.source?.end?.offset
	let source = declaration.source?.input.css

	// A code semicolon separates the comment from the declaration; one in the comment's own text does not.
	if (start === undefined || end === undefined || source?.slice(start, end).trimEnd().endsWith(`;`)) return

	let raw = declaration.raws.value?.raw ?? declaration.value
	let text = comments.toReversed().map((node) => `${node.raws.before ?? ``}${node.toString()}`).join(``)
	text += `${comment.raws.before ?? ``}//${comment.raws.left ?? ``}${comment.text}${comment.raws.right ?? ``}`

	declaration.raws.value = { raw: `${raw}${text}`, value: declaration.value }
	comment.remove()
	for (let node of comments) node.remove()
}

/**
 * Restores inline comments `postcss-less` 8 moved out of declaration raws.
 * @param root - The stylesheet to restore.
 */
function restoreInlineDeclarationComments (root: Root): void {
	if (restoredInlineComments.has(root)) return

	restoredInlineComments.add(root)

	root.walk((node) => {
		if (isComment(node) && isInlineComment(node)) restoreInlineDeclarationComment(node)
	})
}

/**
 * Folds a form feed and its comment text from the following raw into a Less inline comment.
 * @param comment - The comment node.
 */
function foldFormFeedCommentTail (comment: Comment): void {
	if (!isInlineComment(comment) || FORM_FEED.test(`${comment.raws.left ?? ``}${comment.text}`)) return

	let { parent } = comment
	if (!parent) return

	let next = comment.next()
	let owner = next ?? parent
	let key = next ? `before` : `after`
	let raw = owner.raws[key]

	if (typeof raw !== `string` || !FORM_FEED.test(raw.charAt(0))) return

	let lineBreak = raw.search(INLINE_COMMENT_BREAK)
	let end = lineBreak === -1 ? raw.length : lineBreak

	comment.text += raw.slice(0, end)
	owner.raws[key] = raw.slice(end)
}

/**
 * Asks whether a parser reads a Less variable declaration.
 * @param syntax - The parser.
 * @returns True for `postcss-less`.
 */
function parsesLessVariable (syntax: unknown): boolean {
	if (!isSyntax(syntax)) return false

	try {
		let root = syntax.parse(`a { @v: pink; }`, { from: undefined })
		let variable = false

		root.walkAtRules((atRule) => {
			variable = Boolean(`variable` in atRule && atRule.variable)
			return false
		})

		return variable
	}
	catch {
		return false
	}
}

/** The syntax of the `less` namespace: Less parsed with `postcss-less`. A superset of the core, plain CSS included, so a project holding both configures these rules alone for the Less files. */
export let less: Syntax = {
	...css,
	namespace: `less`,
	restore (root: Root, result: PostcssResult): void {
		restoreInlineDeclarationComments(root)
		root.walkComments(foldFormFeedCommentTail)
		restoreMixinFlagRuns(root, result)
		foldCommentTextNodes(root, result)
		restoreRunsFoldedIntoTheText(root, less)
	},
	isStandardAtRule: isStandardLessAtRule,
	isStandardRule: isStandardLessRule,
	isStandardSelector: isStandardLessSelector,
	isStandardDeclaration: isStandardLessDeclaration,
	isStandardProperty: isStandardLessProperty,
	isStandardValue: isStandardLessValue,
	isStandardComment: isStandardPreprocessorComment,
	requiresTrailingSemicolon,
	trailingCommentSemicolon,
	closingSemicolonIsCommentText,
	commentTextHead,
	inlineCommentCode,
	// `postcss-less` keeps a mixin definition's parameter list in the selector and gives the rule no `params`
	readsRuleParams: (rule: PostcssRule) => LESS_MIXIN_DEFINITION_HEAD.test(rule.selector),
	atRuleVariableValue,
	// Under its default `math` mode Less divides only inside parentheses (`@a/2` prints `4/2`), a nameless call the rules pass over, so a solidus outside is the separator it is to the core
	readsSlashAsOperator: () => false,
	// Less reads a number as digits and at most one period, so `1E5PX` is the dimension `1E` beside the dimension `5PX`. Answered for the whole namespace: the letter of an exponent is the one character this reading adds to what the fix writes, and its case is nothing to CSS either
	readsNumberWithExponent: () => false,
	// Less reads a unit as `%` or a run of ASCII letters and underscores, so `10px\#fff` is a dimension and an escaped value, `10PX-2REM` two dimensions it subtracts and `10PX9` a dimension and a number. Answered for the whole namespace, since the units it reads are substrings of the one the core reads, on the same positions, so this half of the reading costs at most a warning
	readsUnitAsIdentifier: () => false,
	// Less reads an at-rule name with an upper-case letter as something else, and refuses `@PAGE` and `@Media` alike
	readsUpperCaseAtRuleName: () => false,
	// Less refuses a file with a quotation mark inside a bare address under every spelling of the name, `Expected ')'`, so nothing is written into one
	readsQuoteInsideAddressAsString: () => false,
	// Less reads `(reference)` and its other import options between `@import` and the address, and the arguments of a `@plugin` in the same place
	addressAtRules: () => LESS_ADDRESS_AT_RULES,
	readsWhitespaceBehindAtRuleName,
	// A Less variable keeps one copy more than the core writes, the `value` its stringifier prints
	write (node: AtRule | Declaration | PostcssRule, text: string): void {
		// The mirror reads the head of the params as they stand, so it goes first
		if (isAtRule(node)) {
			syncLessVariableValue(node, text)

			if (`variable` in node && node.variable) node.params = text
		}

		css.write(node, text)
	},
	// A styled template is the styled namespace's, a file opened with no custom syntax plain CSS; the rest are told apart by a `//`: Less spells such a comment and keeps it in the text a rule reads, `postcss-scss` keeps none, a syntax spelling none reads the probe as plain CSS
	accepts (root: Root, result: PostcssResult): boolean {
		if (root.raws.styledSyntaxRangeStart !== undefined) return false

		if (result.stylelint?.config?.customSyntax === undefined) return true

		let reading = inlineCommentReading(root, result)
		let syntax = result.opts.syntax

		// Less normalizes carriage returns before parsing, so a form feed stays inside an inline comment even though `postcss-less` 8 ends it there.
		if (reading.spells && syntax && parsesLessVariable(syntax) && root.source && !(root.source as { syntax?: unknown }).syntax) {
			(root.source as { syntax?: unknown }).syntax = Object.assign(Object.create(syntax), { lessEndsOnFormFeed: false })
		}

		return !reading.spells || reading.keeps
	},
}
