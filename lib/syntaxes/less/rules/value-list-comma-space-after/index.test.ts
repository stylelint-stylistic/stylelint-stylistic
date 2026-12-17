import { createRule } from "../../../../rules/value-list-comma-space-after/index.ts"
import { less } from "../../index.ts"

let { ruleName, messages } = createRule(less)

let testRule = createTestRule({ ruleName })

testRule({
	ruleName,
	config: [`always`],
	customSyntax: `postcss-less`,

	reject: [
		{
			description: `a comma in a value with an escaped slash before another slash`,
			code: `a { b: c\\/ / d 1px,2px; }`,
			fixed: `a { b: c\\/ / d 1px, 2px; }`,
			line: 1,
			column: 19,
			message: messages.expectedAfter(),
		},
	],
})
