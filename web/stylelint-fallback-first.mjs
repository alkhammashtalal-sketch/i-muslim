// A stylelint rule of the app's own (add-on 0072-add151 §2): a declaration whose value Android 10's WebView 74 or
// Safari 15 cannot read is dropped there whole, so it must come after a plain declaration of the same property in the
// same rule, which those engines keep (a modern engine keeps the last one it reads). The features doiuse
// (stylelint-no-unsupported-browser-features) does not flag, or flags even where the fallback is there:
//  - color-mix() (Chrome 111, Safari 16.2),
//  - the container units cqi/cqw/cqh/cqb/cqmin/cqmax (Chrome 105, Safari 16),
//  - the viewport units dvh/svh/lvh and their w/i/b/min/max forms (Chrome 108, Safari 15.4).
// web/stylelint.config.mjs turns it on; web/vite.config.ts keeps such fallbacks in the minified CSS (cssTarget).
import stylelint from 'stylelint'

const name = 'muslim/fallback-first'
const NEEDS = /(?:^|[^\w-])color-mix\(|\d(?:cq(?:i|w|h|b|min|max)|[dsl]v(?:h|w|i|b|min|max))\b/
const messages = stylelint.utils.ruleMessages(name, {
  missing: (prop, value) => `"${prop}: ${value}" needs a plain "${prop}" before it in the same rule, for WebView 74 and Safari 15`,
})

const rule = (on) => (root, result) => {
  if (!on) return
  root.walkDecls((decl) => {
    if (decl.prop.startsWith('--') || !NEEDS.test(decl.value)) return
    let plain = false
    for (let n = decl.prev(); n; n = n.prev()) {
      if (n.type === 'decl' && n.prop === decl.prop && !NEEDS.test(n.value)) {
        plain = true
        break
      }
    }
    if (!plain) stylelint.utils.report({ result, ruleName: name, message: messages.missing(decl.prop, decl.value), node: decl, word: decl.value })
  })
}
rule.ruleName = name
rule.messages = messages

export default stylelint.createPlugin(name, rule)
