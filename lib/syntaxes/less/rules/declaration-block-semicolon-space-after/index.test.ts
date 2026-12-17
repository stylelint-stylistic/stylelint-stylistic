import { createRule } from "../../../../rules/declaration-block-semicolon-space-after/index.ts"
import { less } from "../../index.ts"

let { ruleName, messages } = createRule(less)

let testRule = createTestRule({ ruleName })

testRule({
	ruleName,
	config: [`never`],
	customSyntax: `postcss-less`,

	reject: [
		{
			// The declaration ends with the comment, so the semicolon on the line under it is a stray one of code, followed by a break and the indentation of the declaration behind it
			description: `a declaration a semicolon of the text of its inline comment closed, the semicolon Less closes it on standing on a line of its own`,
			code: `
				a {
					color: pink // ;
					;
					top: 0;
				}
			`,
			fixed: `
				a {
					color: pink // ;
					;top: 0;
				}
			`,
			line: 3,
			column: 3,
			endLine: 3,
			endColumn: 4,
			message: messages.rejectedAfter(),
		},
	],
})
