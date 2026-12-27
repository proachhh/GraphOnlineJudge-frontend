import katex from 'katex'

export function processMathContent (text) {
  if (!text) return text
  // 去除 \r 回车符，避免渲染时产生多余换行
  text = text.replace(/\r/g, '')
  // 合并连续的 <br> 标签
  text = text.replace(/(<br\s*\/?>\s*){3,}/g, '<br><br>')
  const placeholders = []
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (match, inner) => {
    placeholders.push(inner)
    return '@@LPH' + (placeholders.length - 1) + '@@'
  })
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (m, g1) => '$$' + g1 + '$$')
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (m, g1) => '$' + g1 + '$')
  text = text.replace(/(^|[^$@])\$(?!\$)([^$\n]+?)\$(?!\$|$|[0-9])/g, (m, g1, g2) => g1 + '$' + g2 + '$')

  // 提取已有 $$...$$ 和 $...$ 公式到占位符，防止 ranges 逻辑重复包裹导致 $$ 块级渲染
  const mathDelimPlaceholders = []
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (match) => {
    mathDelimPlaceholders.push(match)
    return '@@MDP' + (mathDelimPlaceholders.length - 1) + '@@'
  })
  text = text.replace(/\$(?!\$)([^$\n]+?)\$(?!\$)/g, (match) => {
    mathDelimPlaceholders.push(match)
    return '@@MDP' + (mathDelimPlaceholders.length - 1) + '@@'
  })

  const tagPlaceholders = []
  text = text.replace(/(<[^>]+>)/g, (match) => {
    tagPlaceholders.push(match)
    return '@@TAG' + (tagPlaceholders.length - 1) + '@@'
  })

  const knownCmds = 'times|cdot|frac|sum|int|sqrt|leq|geq|le|ge|alpha|beta|gamma|delta|pi|sigma|omega|lambda|mu|pm|to|rightarrow|Rightarrow|leftarrow|Leftarrow|leftrightarrow|Leftrightarrow|forall|exists|in|notin|subset|subseteq|supset|supseteq|cup|cap|infty|partial|nabla|approx|equiv|neq|propto|sim|dots|ldots|cdots|vdots|ddots|angle|triangle|oplus|otimes|odot|circ|text|mathbf|mathit|mathrm|dfrac|tfrac|binom|bmod|pmod|overline|underline|overrightarrow|overleftarrow|hat|tilde|bar|vec|dot|ddot|not|neg|land|lor|vdash|models|mid|parallel|perp|ast|star|diamond|bullet|div|mod|wedge|vee|bigcirc|bigtriangleup|bigtriangledown|triangleright|triangleleft|sqcap|sqcup|doublecup|doublecap|displaystyle|textstyle|lim|max|min|sup|inf|limsup|liminf|arg|deg|dim|hom|ker|Pr|det|gcd|lcm|log|ln|lg|exp|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|coth'
  const cmdRe = new RegExp('\\\\(' + knownCmds + ')(?![a-zA-Z])', 'g')
  const mathChars = /^[a-zA-Z0-9_\{\}\^\\,\s\.\-\+\=\<\>\|\(\)\[\]\/\'\*]+$/
  const ranges = []
  let m
  while ((m = cmdRe.exec(text)) !== null) {
    let start = m.index
    let end = m.index + m[0].length
    while (start > 0 && mathChars.test(text[start - 1]) && text.substring(start - 4, start) !== '@@LP') start--
    while (end < text.length && mathChars.test(text[end]) && text.substring(end, end + 3) !== '@@') end++
    let merged = false
    for (let i = ranges.length - 1; i >= 0; i--) {
      const r = ranges[i]
      if (start <= r.end && end >= r.start) {
        r.start = Math.min(r.start, start)
        r.end = Math.max(r.end, end)
        merged = true
        break
      }
    }
    if (!merged) ranges.push({ start, end })
  }

  if (ranges.length > 0) {
    ranges.sort((a, b) => a.start - b.start)
    let rst = ''
    let pos = 0
    for (const r of ranges) {
      if (r.start > pos) rst += text.substring(pos, r.start)
      const fragment = text.substring(r.start, r.end).trim()
      if (fragment) rst += '$' + fragment + '$'
      pos = r.end
    }
    if (pos < text.length) rst += text.substring(pos)
    text = rst
  }

  text = text.replace(/@@TAG(\d+)@@/g, (m, idx) => tagPlaceholders[parseInt(idx)])
  text = text.replace(/@@MDP(\d+)@@/g, (m, idx) => mathDelimPlaceholders[parseInt(idx)])
  text = text.replace(/@@LPH(\d+)@@/g, (m, idx) => '$$' + placeholders[parseInt(idx)] + '$$')
  // Vue3 迁移: 在字符串层直接渲染 katex(替代 DOM 后处理 auto-render),
  // 避免挂载后替换 DOM 节点破坏 Vue3 patchBlockChildren 的 container/anchor 推导导致 insertBefore null 崩溃
  const renderMath = (tex, displayMode) => {
    try {
      return katex.renderToString(tex, { displayMode, throwOnError: false })
    } catch (e) {
      return null
    }
  }
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (m, inner) => renderMath(inner, true) || m)
  text = text.replace(/\$(?!\$)([^$\n]+?)\$(?!\$)/g, (m, inner) => renderMath(inner, false) || m)
  return text
}
