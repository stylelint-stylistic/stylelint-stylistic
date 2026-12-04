import rulesPlugins from "./plugin.ts"

export default rulesPlugins

export { configs, type Preset } from "./configs/index.ts"
export {
	type CommonSecondary,
	defineStylistic,
	defineStylisticOverride,
	type Exact,
	type GlobalOptions,
	type Namespace,
	type RuleName,
	type RulesInput,
	type StylisticOverride,
	type StylisticRules,
	type SyntaxName,
} from "./defineStylistic/index.ts"
