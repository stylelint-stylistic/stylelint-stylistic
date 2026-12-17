import stylelint from "stylelint"
import { expect, it } from "vitest"

import { pick } from "../../../vitest.helpers.ts"
import plugins from "../../index.ts"

import { messages, ruleName } from "./index.ts"

// A space no editor trims from the end of a line.
const S = ` `

let testRule = createTestRule({ ruleName })

testRule({
	ruleName,
	config: [`always`],

	accept: [
		{
			description: `a space inside each parenthesis of a single feature`,
			code: `@media ( max-width: 300px ) {}`,
		},
		{
			description: `the same query under a mixed-case at-rule name`,
			code: `@mEdIa ( max-width: 300px ) {}`,
		},
		{
			description: `the same query under an upper-case at-rule name`,
			code: `@MEDIA ( max-width: 300px ) {}`,
		},
		{
			description: `spaces inside the parentheses of both features of a query list`,
			code: `@media screen and ( color ), projection and ( color ) {}`,
		},
		{
			description: `spaces inside the parentheses of two features joined by and`,
			code: `@media ( grid ) and ( max-width: 15em ) {}`,
		},
		{
			description: `a comment standing where the value would be, the spaces still in place`,
			code: `@media ( max-width: /*comment*/ ) {}`,
		},
		{
			description: `one space inside a feature holding nothing else, which is the whole run the parentheses enclose and answers for both halves of the option`,
			code: `@media ( ) { a { b: c; } }`,
		},
		{
			description: `a parenthesis written in the text of a comment opened by a solidus, a star and a solidus, which closes the feature to the parser, so neither space this option asks for is written into that text`,
			code: `@media (a: 1 /*/ ) */ ) { a { b: c; } }`,
		},
		{
			description: `a vertical tab between single spaces inside a feature, which the tokenizer reads as what the feature holds, so each parenthesis already has its space`,
			code: `@media ( \v ) { a { b: c; } }`,
		},
		{
			description: `a feature the file never closes, which holds the rest of the file to the parser and ends on no parenthesis, so it is passed over whole and nothing is written at the end of the file`,
			code: `@media (a: 1 { a { b: c; } }`,
		},
		{
			description: `an unclosed call inside such a feature, which is a second node ending on no parenthesis`,
			code: `@media (min-width: calc(1px { a { b: c; } }`,
		},
	],

	reject: [
		{
			description: `a bare address holding a pair of parentheses closed on the first by the tokenizer and the grammar, the second the call's, whatever follows`,
			code: `@media (a: fn(url(a(b)) x)) { c { d: e } }`,
			fixed: `@media ( a: fn( url(a(b) ) x )) { c { d: e } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 25,
					message: messages.expectedClosing,
				},
				{
					line: 1,
					column: 15,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 22,
					message: messages.expectedClosing,
				},
			],
		},
		{
			// A feature's parentheses are a call with an empty name to the value parser, so a count landing behind the feature's parenthesis landed inside a call's name
			description: `a call in a feature's value with no space behind its parenthesis, reported behind the parenthesis`,
			code: `@media (a: foo(b)) { d { e: f } }`,
			fixed: `@media ( a: foo( b ) ) { d { e: f } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 17,
					message: messages.expectedClosing,
				},
				{
					line: 1,
					column: 16,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 16,
					message: messages.expectedClosing,
				},
			],
		},
		{
			description: `a call in a feature's value whose name a hexadecimal escape welds to the word in front of it, holding a bare address with a quotation mark, where the space behind its parenthesis would hand the parentheses to code and leave a string nothing closes`,
			code: `@media ( a: \\61 url(b"c.png) ) { d { e: f } }`,
			fixed: `@media ( a: \\61 url(b"c.png ) ) { d { e: f } }`,
			warnings: [
				{
					line: 1,
					column: 21,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 27,
					message: messages.expectedClosing,
				},
			],
		},
		{
			description: `the same call holding a parenthesis nothing closes, where the space would open a group the params run past every brace with, and the at-rule would swallow its own block`,
			code: `@media ( a: \\61 url(b(c.png) ) { d { e: f } }`,
			fixed: `@media ( a: \\61 url(b(c.png ) ) { d { e: f } }`,
			warnings: [
				{
					line: 1,
					column: 21,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 27,
					message: messages.expectedClosing,
				},
			],
		},
		{
			description: `an address inside a feature, whose name a backslash and a break divide from what stands in front`,
			code: `@media (a: \\\nurl(b.png)) { e { f: 1px } }`,
			fixed: `@media ( a: \\\nurl(b.png) ) { e { f: 1px } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 2,
					column: 10,
					message: messages.expectedClosing,
				},
			],
		},
		{
			// The value parser closes the address on the comment's parenthesis, and the whitespace behind the opening one makes the comment a comment to the tokenizer
			description: `a feature holding an address with a comment with a closing parenthesis, whose closing parenthesis stands against the address's`,
			code: `@media (c: url( $a /* ) */)) {}`,
			fixed: `@media ( c: url( $a /* ) */) ) {}`,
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
		{
			description: `such a feature standing beside one the file does spell, whose parentheses are spaced out while the text of the comment is left as it stands`,
			code: `@media (a: 1) and (b: 2 /*/ ) */ ) { a { b: c; } }`,
			fixed: `@media ( a: 1 ) and (b: 2 /*/ ) */ ) { a { b: c; } }`,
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
			description: `no space after the opening parenthesis`,
			code: `@media (max-width: 300px ) {}`,
			fixed: `@media ( max-width: 300px ) {}`,
			line: 1,
			column: 9,
			message: messages.expectedOpening,
		},
		{
			description: `no space after the opening parenthesis, under a mixed-case at-rule name`,
			code: `@mEdIa (max-width: 300px ) {}`,
			fixed: `@mEdIa ( max-width: 300px ) {}`,
			line: 1,
			column: 9,
			message: messages.expectedOpening,
		},
		{
			description: `no space after the opening parenthesis of a feature whose value is a comment`,
			code: `@MEDIA (max-width: /*comment*/ ) {}`,
			fixed: `@MEDIA ( max-width: /*comment*/ ) {}`,
			line: 1,
			column: 9,
			message: messages.expectedOpening,
		},
		{
			description: `no space after the opening parenthesis, under an upper-case at-rule name`,
			code: `@MEDIA (max-width: 300px ) {}`,
			fixed: `@MEDIA ( max-width: 300px ) {}`,
			line: 1,
			column: 9,
			message: messages.expectedOpening,
		},
		{
			description: `no space before the closing parenthesis`,
			code: `@media ( max-width: 300px) {}`,
			fixed: `@media ( max-width: 300px ) {}`,
			line: 1,
			column: 25,
			message: messages.expectedClosing,
		},
		{
			description: `no space before the closing parenthesis of a feature whose value is a comment`,
			code: `@media ( max-width: /*comment*/) {}`,
			fixed: `@media ( max-width: /*comment*/ ) {}`,
			line: 1,
			column: 31,
			message: messages.expectedClosing,
		},
		{
			description: `no space after the opening parenthesis of the first feature of a query list`,
			code: `@media screen and (color ), projection and ( color ) {}`,
			fixed: `@media screen and ( color ), projection and ( color ) {}`,
			line: 1,
			column: 20,
			message: messages.expectedOpening,
		},
		{
			description: `no space before the closing parenthesis of the first feature of a query list`,
			code: `@media screen and ( color), projection and ( color ) {}`,
			fixed: `@media screen and ( color ), projection and ( color ) {}`,
			line: 1,
			column: 25,
			message: messages.expectedClosing,
		},
		{
			description: `no space after the opening parenthesis of the second feature of a query list`,
			code: `@media screen and ( color ), projection and (color ) {}`,
			fixed: `@media screen and ( color ), projection and ( color ) {}`,
			line: 1,
			column: 46,
			message: messages.expectedOpening,
		},
		{
			description: `no space before the closing parenthesis of the second feature of a query list`,
			code: `@media screen and ( color ), projection and ( color) {}`,
			fixed: `@media screen and ( color ), projection and ( color ) {}`,
			line: 1,
			column: 51,
			message: messages.expectedClosing,
		},
		{
			description: `no space after the opening parenthesis of the second of two features joined by and`,
			code: `@media ( grid ) and (max-width: 15em ) {}`,
			fixed: `@media ( grid ) and ( max-width: 15em ) {}`,
			line: 1,
			column: 22,
			message: messages.expectedOpening,
		},
		{
			description: `a comment holding a parenthesis between two quotation marks it closes around them: the string those marks open reaches past nothing, so the mask leaves them where they stand and the parenthesis stays the comment's`,
			code: `@media ( b: 2 /*/ "(" */ ) and (c: d) { a { c: d; } }`,
			fixed: `@media ( b: 2 /*/ "(" */ ) and ( c: d ) { a { c: d; } }`,
			warnings: [
				{
					line: 1,
					column: 33,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 36,
					message: messages.expectedClosing,
				},
			],
		},
		{
			description: `a feature holding nothing at all, whose one run is what both halves of the option are about`,
			code: `@media () { a { b: c; } }`,
			fixed: `@media ( ) { a { b: c; } }`,
			line: 1,
			column: 9,
			endLine: 1,
			endColumn: 10,
			message: messages.expectedOpening,
		},
		{
			description: `a call holding nothing at all standing as a feature's value, read the same way as the feature itself`,
			code: `@media (min-width: calc()) { a { b: c; } }`,
			fixed: `@media ( min-width: calc( ) ) { a { b: c; } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 25,
					message: messages.expectedClosing,
				},
				{
					line: 1,
					column: 25,
					message: messages.expectedOpening,
				},
			],
		},
		{
			description: `vertical tabs abutting both parentheses of a feature, which the tokenizer reads as characters of the feature, so each space is written between a parenthesis and a tab`,
			code: `@media (\va\v) { a { b: c; } }`,
			fixed: `@media ( \va\v ) { a { b: c; } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 11,
					message: messages.expectedClosing,
				},
			],
		},
		{
			// The run behind the `(` of an address is what parts the parenthesis from what it holds, and a tokenizer reads the two spellings by different rules, so this option writes no space there
			description: `a feature holding an address whose own parentheses hold no whitespace, spaced out around the address while the address is left as it stands`,
			code: `@media (c: url(a b)) { a { b: 1px } }`,
			fixed: `@media ( c: url(a b) ) { a { b: 1px } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpening,
				},
				{
					line: 1,
					column: 19,
					message: messages.expectedClosing,
				},
			],
		},
		{
			description: `a feature the file does spell beside one it never closes, whose parentheses are spaced out while the unclosed one is left as it stands`,
			code: `@media (a: 1) and (b: 2 { a { b: c; } }`,
			fixed: `@media ( a: 1 ) and (b: 2 { a { b: c; } }`,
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
			// Parentheses behind a percent sign closing a number open no call to the media rules, so the colon the address's token holds would leave its arguments for the feature
			description: `an address inside parentheses behind a percent sign closing a number, holding a group and then a colon`,
			code: `@media ( a: 1%( \\61 url(a(b)c:d ) ) ) {}`,
			fixed: `@media ( a: 1%( \\61 url(a(b )c:d ) ) ) {}`,
			warnings: [
				{
					line: 1,
					column: 25,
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

	accept: [
		{
			description: `no space inside either parenthesis`,
			code: `@media (max-width: 300px) {}`,
		},
		{
			description: `the same query under a mixed-case at-rule name`,
			code: `@mEdIa (max-width: 300px) {}`,
		},
		{
			description: `the same query under an upper-case at-rule name`,
			code: `@MEDIA (max-width: 300px) {}`,
		},
		{
			description: `a comment standing where the value would be, with no spaces around it`,
			code: `@MEDIA (max-width: /*comment*/) {}`,
		},
		{
			description: `a query list with no spaces inside any parenthesis`,
			code: `@media screen and (color), projection and (color) {}`,
		},
		{
			description: `two features joined by and, with no spaces inside their parentheses`,
			code: `@media (grid) and (max-width: 15em) {}`,
		},
		{
			description: `a comment leaving a quotation mark open in front of a parenthesis it also holds: taking the mark away hands the parser that parenthesis, and the feature it closes is one the file never spells, so the whole of it is passed over and the space in front of the parenthesis the file does spell goes unreported with it`,
			code: `@media ( b: 2 /*/ " ) */ ) and (c: d) { a { b: c; } }`,
		},
		{
			description: `a parenthesis written in the text of a comment opened by a solidus, a star and a solidus, which closes the feature to the parser`,
			code: `@media (a: 1 /*/ ) */ ) { a { b: c; } }`,
		},
		{
			// The address is named by the spelling the file carries, so an escape inside the name is one a reader of the address resolves
			description: `a feature holding an address whose name is written with a hexadecimal escape, its whitespace left as it stands`,
			code: `@media (c: \\75 rl( a b )) { a { b: 1px } }`,
		},
		{
			description: `a space behind the parenthesis of a feature the file never closes, which ends on no parenthesis and is passed over whole`,
			code: `@media ( a: 1 { a { b: c; } }`,
		},
	],

	reject: [
		{
			description: `a bare address holding a pair of parentheses closed on the first by the tokenizer and the grammar, the second the call's, whatever follows`,
			code: `@media ( a: fn(url(a(b)) x) ) { c { d: e } }`,
			fixed: `@media (a: fn(url(a(b)) x) ) { c { d: e } }`,
			line: 1,
			column: 9,
			message: messages.rejectedOpening,
		},
		{
			description: `a call in a feature's value with a space behind its parenthesis, reported on that space`,
			code: `@media (a: f( b )) { d { e: f } }`,
			fixed: `@media (a: f(b)) { d { e: f } }`,
			warnings: [
				{
					line: 1,
					column: 14,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 16,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			// A string opening the parentheses makes them a call's to every tokenizer, so they are closed up as any call's
			description: `a spaced quoted address with a spaced call among its arguments`,
			code: `@media (c: url( "x", f( 1 ) )) {}`,
			fixed: `@media (c: url("x", f(1))) {}`,
			warnings: [
				{
					line: 1,
					column: 16,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 28,
					message: messages.rejectedClosing,
				},
				{
					line: 1,
					column: 24,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 26,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			description: `such a feature standing beside one the file does spell, whose whitespace is taken away while the text of the comment is left as it stands`,
			code: `@media ( a: 1 ) and (b: 2 /*/ ) */ ) { a { b: c; } }`,
			fixed: `@media (a: 1) and (b: 2 /*/ ) */ ) { a { b: c; } }`,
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
		{
			description: `two spaces after the opening parenthesis`,
			code: `@media (  min-width: 700px) {}`,
			fixed: `@media (min-width: 700px) {}`,
			line: 1,
			column: 9,
			message: messages.rejectedOpening,
		},
		{
			description: `two spaces before the closing parenthesis`,
			code: `@media (min-width: 700px  ) {}`,
			fixed: `@media (min-width: 700px) {}`,
			line: 1,
			column: 26,
			message: messages.rejectedClosing,
		},
		{
			description: `a tab and a space after the opening parenthesis`,
			code: `@media (\t  min-width: 700px) {}`,
			fixed: `@media (min-width: 700px) {}`,
			line: 1,
			column: 9,
			message: messages.rejectedOpening,
		},
		{
			description: `a tab before the closing parenthesis`,
			code: `@media (min-width: 700px\t) {}`,
			fixed: `@media (min-width: 700px) {}`,
			line: 1,
			column: 25,
			message: messages.rejectedClosing,
		},
		{
			description: `a space before the closing parenthesis`,
			code: `@media (max-width: 300px ) {}`,
			fixed: `@media (max-width: 300px) {}`,
			line: 1,
			column: 25,
			message: messages.rejectedClosing,
		},
		{
			description: `a space before the closing parenthesis, under a mixed-case at-rule name`,
			code: `@mEdIa (max-width: 300px ) {}`,
			fixed: `@mEdIa (max-width: 300px) {}`,
			line: 1,
			column: 25,
			message: messages.rejectedClosing,
		},
		{
			description: `a space before the closing parenthesis of a feature whose value is a comment`,
			code: `@MEDIA (max-width: /*comment*/ ) {}`,
			fixed: `@MEDIA (max-width: /*comment*/) {}`,
			line: 1,
			column: 31,
			message: messages.rejectedClosing,
		},
		{
			description: `a space before the closing parenthesis, under an upper-case at-rule name`,
			code: `@MEDIA (max-width: 300px ) {}`,
			fixed: `@MEDIA (max-width: 300px) {}`,
			line: 1,
			column: 25,
			message: messages.rejectedClosing,
		},
		{
			description: `a space after the opening parenthesis`,
			code: `@media ( max-width: 300px) {}`,
			fixed: `@media (max-width: 300px) {}`,
			line: 1,
			column: 9,
			message: messages.rejectedOpening,
		},
		{
			description: `a space after the opening parenthesis of a feature whose value is a comment`,
			code: `@media ( max-width: /*comment*/) {}`,
			fixed: `@media (max-width: /*comment*/) {}`,
			line: 1,
			column: 9,
			message: messages.rejectedOpening,
		},
		{
			description: `a space before the closing parenthesis of the first feature of a query list`,
			code: `@media screen and (color ), projection and (color) {}`,
			fixed: `@media screen and (color), projection and (color) {}`,
			line: 1,
			column: 25,
			message: messages.rejectedClosing,
		},
		{
			description: `a space after the opening parenthesis of the first feature of a query list`,
			code: `@media screen and ( color), projection and (color) {}`,
			fixed: `@media screen and (color), projection and (color) {}`,
			line: 1,
			column: 20,
			message: messages.rejectedOpening,
		},
		{
			description: `a space before the closing parenthesis of the second feature of a query list`,
			code: `@media screen and (color), projection and (color ) {}`,
			fixed: `@media screen and (color), projection and (color) {}`,
			line: 1,
			column: 49,
			message: messages.rejectedClosing,
		},
		{
			description: `a space after the opening parenthesis of the second feature of a query list`,
			code: `@media screen and (color), projection and ( color) {}`,
			fixed: `@media screen and (color), projection and (color) {}`,
			line: 1,
			column: 44,
			message: messages.rejectedOpening,
		},
		{
			description: `a space before the closing parenthesis of the second of two features joined by and`,
			code: `@media (grid) and (max-width: 15em ) {}`,
			fixed: `@media (grid) and (max-width: 15em) {}`,
			line: 1,
			column: 35,
			message: messages.rejectedClosing,
		},
		{
			description: `a bare address inside a call the plugin knows nothing of: plain CSS spells no comment with a double slash, so the feature behind it is read`,
			code: `@media (myurl(//a)) and ( min-width:1px ) { c {} }`,
			fixed: `@media (myurl(//a)) and (min-width:1px) { c {} }`,
			warnings: [
				{
					line: 1,
					column: 26,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 40,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			description: `a feature standing behind a comment the value parser does not give back as it read it`,
			code: `@media (min-width:1px) and x/*/*a*/( max-width:2px ) { a { b: c; } }`,
			fixed: `@media (min-width:1px) and x/*/*a*/(max-width:2px) { a { b: c; } }`,
			warnings: [
				{
					line: 1,
					column: 37,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 51,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			description: `a feature standing beside a comment opening with a solidus, a star and a solidus, whose text spells a feature of its own that the value parser hands back as one`,
			code: `@media ( a: 1 ) /*/ ( b: 2 ) */ and (c: 3) { a { b: c; } }`,
			fixed: `@media (a: 1) /*/ ( b: 2 ) */ and (c: 3) { a { b: c; } }`,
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
		{
			description: `a feature in front of a comment holding one quotation mark, and a feature of the same spelling inside a string behind that comment: the mark the comment holds opens no string, so the string the file spells is one, and its text is no feature`,
			code: `@media ( b: 2 ) /*/ " */ and (c: "( b: 2 )") { a { c: d; } }`,
			fixed: `@media (b: 2) /*/ " */ and (c: "( b: 2 )") { a { c: d; } }`,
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
		{
			description: `the whitespace in front of the closing parenthesis of a feature holding a comment opening with a solidus, a star and a solidus, reported at the character in front of the parenthesis as it is for the twin holding a comment of that width the value parser gives back as it read it, rather than a column further on`,
			code: `@media (a: 1 /*/ c */ ) { a { b: c; } }`,
			fixed: `@media (a: 1 /*/ c */) { a { b: c; } }`,
			line: 1,
			column: 22,
			message: messages.rejectedClosing,
		},
		{
			description: `spaces around vertical tabs inside a feature, which the tokenizer reads as characters of the feature, so the spaces go and the tabs stay`,
			code: `@media ( \va\v ) { a { b: c; } }`,
			fixed: `@media (\va\v) { a { b: c; } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 13,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			// The same run is what makes a comment inside an address a comment rather than characters of the address
			description: `the same feature holding an address with a comment in place of the string`,
			code: `@media ( c: url( a /* c */ ) ) { a { b: 1px } }`,
			fixed: `@media (c: url( a /* c */ )) { a { b: 1px } }`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.rejectedOpening,
				},
				{
					line: 1,
					column: 29,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			description: `a feature the file does spell beside one it never closes, whose whitespace goes while the unclosed one is left as it stands`,
			code: `@media ( a: 1 ) and ( b: 2 { a { b: c; } }`,
			fixed: `@media (a: 1) and ( b: 2 { a { b: c; } }`,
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
		{
			// The parameters take the rest of the file behind the square bracket nothing closes, and the colon of the nested block they take is read by no parser and by no rule inside a call's arguments either way
			description: `an address behind a square bracket nothing closes, holding a group`,
			code: `@media (c: [c\\]url( a(b)c.png)) { a { b: 1px; } }`,
			fixed: `@media (c: [c\\]url(a(b)c.png)) { a { b: 1px; } }`,
			line: 1,
			column: 20,
			message: messages.rejectedOpening,
		},
		{
			// The parentheses in front of the group are those a word over the name pops, and the comma the token lets out of them stands in parentheses no name opens either way, where the list rules read it
			description: `parentheses a word over the name of an address leaves to the address, holding a group and then a comma`,
			code: `@media a url x(y)( a(b)c,d) {}`,
			fixed: `@media a url x(y)(a(b)c,d) {}`,
			line: 1,
			column: 19,
			message: messages.rejectedOpening,
		},
		{
			// Emptying the run takes out the break, which makes the call's parentheses one token again, so the next parenthesis pops the name and the address's token closes on the inner group's parenthesis, ending the params at the semicolon
			description: `a call standing between the word url and parentheses holding a group and then a semicolon, with a space and a break in front of its closing parenthesis`,
			code: `@media a url x(y \n)(a(b)c;d) {}`,
			fixed: `@media a url x(y \n)(a(b)c;d) {}`,
			line: 1,
			column: 18,
			message: messages.rejectedClosing,
		},
		{
			// Pins the refusal where the token would let the colon out of the address's arguments into the feature, where the media feature colon rules read it
			description: `an address in a feature holding a group and then a colon`,
			code: `@media (a: \\61 url( a(b)c:d)) {}`,
			fixed: `@media (a: \\61 url( a(b)c:d)) {}`,
			line: 1,
			column: 20,
			message: messages.rejectedOpening,
		},
		{
			// Parentheses behind a number, a lone hyphen or a percent sign a run closes on open no call to the media rules, so the colon the token lets out stands in the feature
			description: `the same address inside parentheses behind a number, whose colon the token would let out into the feature`,
			code: `@media (a: 1(\\61 url( a(b)c:d))) {}`,
			fixed: `@media (a: 1(\\61 url( a(b)c:d))) {}`,
			line: 1,
			column: 22,
			message: messages.rejectedOpening,
		},
		{
			description: `the same address inside parentheses behind a lone hyphen`,
			code: `@media (a: -(\\61 url( a(b)c:d))) {}`,
			fixed: `@media (a: -(\\61 url( a(b)c:d))) {}`,
			line: 1,
			column: 22,
			message: messages.rejectedOpening,
		},
		{
			description: `the same address inside parentheses behind a percent sign closing a number`,
			code: `@media (a: 1%(\\61 url( a(b)c:d))) {}`,
			fixed: `@media (a: 1%(\\61 url( a(b)c:d))) {}`,
			line: 1,
			column: 23,
			message: messages.rejectedOpening,
		},
		{
			// A letter behind a digit opens a call to style-search but not to the media rules, which read the run as a number
			description: `the same address inside parentheses behind a number with a letter`,
			code: `@media (a: 1a(\\61 url( a(b)c:d))) {}`,
			fixed: `@media (a: 1a(\\61 url( a(b)c:d))) {}`,
			line: 1,
			column: 23,
			message: messages.rejectedOpening,
		},
	],
})

testRule({
	ruleName,
	config: [`never-single-line`],

	accept: [
		{
			description: `a single-line feature with no whitespace inside`,
			code: `@media (max-width: 300px) {}`,
		},
		{
			description: `a query broken over lines, whose outer pair is passed over and whose inner pairs are already tight`,
			code: `
				@media (
				    (width >= 768px)
				    and (width <= 1440px)
				) {}
			`,
		},
		{
			description: `the same query with spaces beside the outer pair's breaks, which a multiline pair leaves as written`,
			code: `
				@media (${S}
				    (width >= 768px)
				    and (width <= 1440px)
				 ) {}
			`,
		},
		{
			description: `a feature holding a multiline comment`,
			code: `@media (a: 1 /* x\ny */) {}`,
		},
		{
			description: `a query broken with a Windows pair`,
			code: `@media (\r\n  (width: 1px)\r\n) {}`,
		},
		{
			description: `a feature holding nothing`,
			code: `@media () {}`,
		},
	],

	reject: [
		{
			description: `a space inside each parenthesis`,
			code: `@media ( max-width: 300px ) {}`,
			fixed: `@media (max-width: 300px) {}`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.rejectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 26,
					message: messages.rejectedClosingSingleLine,
				},
			],
		},
		{
			description: `a space behind the opening parenthesis alone`,
			code: `@media ( max-width: 300px) {}`,
			fixed: `@media (max-width: 300px) {}`,
			line: 1,
			column: 9,
			message: messages.rejectedOpeningSingleLine,
		},
		{
			description: `a space in front of the closing parenthesis alone`,
			code: `@media (max-width: 300px ) {}`,
			fixed: `@media (max-width: 300px) {}`,
			line: 1,
			column: 25,
			message: messages.rejectedClosingSingleLine,
		},
		{
			description: `two spaces behind the opening parenthesis and a tab in front of the closing one`,
			code: `@media (  max-width: 300px\t) {}`,
			fixed: `@media (max-width: 300px) {}`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.rejectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 27,
					message: messages.rejectedClosingSingleLine,
				},
			],
		},
		{
			description: `the one run of a pair holding nothing`,
			code: `@media ( ) {}`,
			fixed: `@media () {}`,
			line: 1,
			column: 9,
			message: messages.rejectedOpeningSingleLine,
		},
		{
			description: `a single-line inner pair inside a multiline outer one, whose breaks the fix keeps`,
			code: `
				@media (
				    ( width: 1px )
				) {}
			`,
			fixed: `
				@media (
				    (width: 1px)
				) {}
			`,
			warnings: [
				{
					line: 2,
					column: 6,
					message: messages.rejectedOpeningSingleLine,
				},
				{
					line: 2,
					column: 17,
					message: messages.rejectedClosingSingleLine,
				},
			],
		},
		{
			description: `a call inside a single-line feature`,
			code: `@media (a: calc( 1px )) {}`,
			fixed: `@media (a: calc(1px)) {}`,
			warnings: [
				{
					line: 1,
					column: 17,
					message: messages.rejectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 21,
					message: messages.rejectedClosingSingleLine,
				},
			],
		},
	],
})

testRule({
	ruleName,
	config: [`always-single-line`],

	accept: [
		{
			description: `a space inside each parenthesis`,
			code: `@media ( max-width: 300px ) {}`,
		},
		{
			description: `a query broken over lines, whose inner pairs are already spaced`,
			code: `
				@media (
				  ( width: 768px )
				  and ( width: 1440px )
				) {}
			`,
		},
		{
			description: `a feature holding nothing but one space`,
			code: `@media ( ) {}`,
		},
		{
			description: `a feature holding a multiline comment`,
			code: `@media (a: 1 /* x\ny */) {}`,
		},
		{
			description: `a query broken with a Windows pair, whose inner pair is spaced`,
			code: `@media (\r\n  ( width: 1px )\r\n) {}`,
		},
	],

	reject: [
		{
			description: `no space inside either parenthesis`,
			code: `@media (max-width: 300px) {}`,
			fixed: `@media ( max-width: 300px ) {}`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 24,
					message: messages.expectedClosingSingleLine,
				},
			],
		},
		{
			description: `no space behind the opening parenthesis`,
			code: `@media (max-width: 300px ) {}`,
			fixed: `@media ( max-width: 300px ) {}`,
			line: 1,
			column: 9,
			message: messages.expectedOpeningSingleLine,
		},
		{
			description: `no space in front of the closing parenthesis`,
			code: `@media ( max-width: 300px) {}`,
			fixed: `@media ( max-width: 300px ) {}`,
			line: 1,
			column: 25,
			message: messages.expectedClosingSingleLine,
		},
		{
			description: `two spaces behind the opening parenthesis and a tab in front of the closing one`,
			code: `@media (  max-width: 300px\t) {}`,
			fixed: `@media ( max-width: 300px ) {}`,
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
		{
			description: `a pair holding nothing`,
			code: `@media () {}`,
			fixed: `@media ( ) {}`,
			line: 1,
			column: 9,
			message: messages.expectedOpeningSingleLine,
		},
		{
			description: `a single-line inner pair inside a multiline outer one, whose breaks the fix keeps`,
			code: `
				@media (
				  (width: 1px)
				) {}
			`,
			fixed: `
				@media (
				  ( width: 1px )
				) {}
			`,
			warnings: [
				{
					line: 2,
					column: 4,
					message: messages.expectedOpeningSingleLine,
				},
				{
					line: 2,
					column: 13,
					message: messages.expectedClosingSingleLine,
				},
			],
		},
		{
			description: `a call inside a feature, both pairs short of their spaces`,
			code: `@media (a: calc(1px)) {}`,
			fixed: `@media ( a: calc( 1px ) ) {}`,
			warnings: [
				{
					line: 1,
					column: 9,
					message: messages.expectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 20,
					message: messages.expectedClosingSingleLine,
				},
				{
					line: 1,
					column: 17,
					message: messages.expectedOpeningSingleLine,
				},
				{
					line: 1,
					column: 19,
					message: messages.expectedClosingSingleLine,
				},
			],
		},
	],
})

// Each write alone leaves an argument of the other call on the stack for the next parenthesis to pop, and the two together leave the word url there, which a reject case cannot say since the warning left moves
it(`closes up only the first of two calls between the word url and parentheses holding a group and then a semicolon, each with a space and a break in front of its closing parenthesis, since closing up both would leave the next parenthesis popping the word url`, async () => {
	let config = { plugins, rules: { [ruleName]: `never` } }
	let fixed = await stylelint.lint({ code: `@media a url x(y \n) x(y \n)(a(b)c;d) {}`, config, fix: true })
	let again = await stylelint.lint({ code: fixed.code ?? ``, config })

	expect({ fixed: fixed.code, left: pick(again.results).warnings.map((warning) => `${warning.line}:${warning.column}`) }).toEqual({ fixed: `@media a url x(y) x(y \n)(a(b)c;d) {}`, left: [`1:23`] })
})
