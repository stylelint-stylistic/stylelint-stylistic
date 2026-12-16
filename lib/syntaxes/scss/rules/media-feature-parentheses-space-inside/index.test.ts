import { createRule } from "../../../../rules/media-feature-parentheses-space-inside/index.ts"
import { scss } from "../../index.ts"

let { ruleName, messages } = createRule(scss)

let testRule = createTestRule({ ruleName })

testRule({
	ruleName,
	config: [`always`],
	customSyntax: `postcss-scss`,

	accept: [
		{
			description: `a parenthesis written in the text of an end-of-line comment, which closes the feature to the value parser, so neither space this option asks for is written into that text`,
			code: `@media (a: 1px // c) and (b: 2px\n2px) { a { b: c; } }`,
		},
		{
			description: `a feature closed only inside an end-of-line comment that swallows the rest of the line, brace and block included, which the parser takes out of the params, so the feature is unclosed to the value parser and passed over whole`,
			code: `@media (a: 1 // c) { a { b: c; } }`,
		},
	],

	reject: [
		{
			description: `such a feature standing beside one the file does spell, whose parentheses are spaced out while the text of the comment is left as it stands`,
			code: `@media (a: 1) and (b: 2 // c) and (d: 3\n4) { a { b: c; } }`,
			fixed: `@media ( a: 1 ) and (b: 2 // c) and (d: 3\n4) { a { b: c; } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 12,
					message: messages.expectedClosing,
				},
			],
		},
		{
			// Writing a space behind the `(` of a bare address right before a quotation mark switches how the `postcss-scss` tokenizer reads the address token and leaves the file unparsable, so the opening space is refused and only the closing one is reported
			description: `an opening parenthesis of a bare address holding a string, whose space the rule refuses to write because it would switch how the tokenizer reads the address`,
			code: `@media (a: url ("x" "),b" )) { b { c: d } }`,
			fixed: `@media ( a: url ("x" "),b" ) ) { b { c: d } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 27,
					message: messages.expectedClosing,
				},
			],
		},
	],
})

testRule({
	ruleName,
	config: [`never`],
	customSyntax: `postcss-scss`,

	accept: [
		{
			description: `a call standing inside such a feature, whose own parentheses stand outside the comment: the call is the price of turning the feature away, and its spacing goes unreported with it`,
			code: `@media (a: b( 1 // c )\n) ) { a { b: c; } }`,
		},
		{
			description: `the same parenthesis with the whitespace this option refuses standing inside the comment's text, which is left where the file spells it`,
			code: `@media ( a: 1px // c ) and (b: 2px\n2px) { a { b: c; } }`,
		},
	],

	reject: [
		{
			description: `a feature the value parser closed on a parenthesis of a comment's text, whose whitespace the option refuses standing in that text too, beside a feature the file does spell: only the second is reported, and the comment is left as it stands`,
			code: `@media ( a: 1 ) and (b: 2 // c ) and (d: 3\n4) { a { b: c; } }`,
			fixed: `@media (a: 1) and (b: 2 // c ) and (d: 3\n4) { a { b: c; } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 14,
					message: messages.rejectedClosing,
				},
			],
		},
	],
})

testRule({
	ruleName,
	config: [`always-single-line`],
	customSyntax: `postcss-scss`,

	accept: [
		{
			// Sass closes an inline comment on a form feed, which ends the line to it, so the feature is broken over lines as it is behind a line feed
			description: `a feature a form feed inside an inline comment breaks, the parenthesis right behind the comment`,
			code: `@media (a: 1px// keep me\f) { a { b: c; } }`,
		},
	],

	reject: [
		{
			// Writing a space behind the `(` of a bare address right before a quotation mark switches how the `postcss-scss` tokenizer reads the address token and leaves the file unparsable, so the opening space is refused and only the closing one is reported
			description: `an opening parenthesis of a bare address holding a string, whose space the rule refuses to write because it would switch how the tokenizer reads the address`,
			code: `@media (a: url ("x" "),b" )) { b { c: d } }`,
			fixed: `@media ( a: url ("x" "),b" ) ) { b { c: d } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 27,
					message: messages.expectedClosingSingleLine,
				},
			],
		},
	],
})

testRule({
	ruleName,
	config: [`never-single-line`],
	customSyntax: `postcss-scss`,

	accept: [
		{
			// Sass closes an inline comment on a form feed, which ends the line to it, so the feature is broken over lines as it is behind a line feed
			description: `a feature a form feed inside an inline comment breaks, the spaces beside its parentheses left as written`,
			code: `@media ( a: 1px// keep me\f ) { a { b: c; } }`,
		},
	],
})
