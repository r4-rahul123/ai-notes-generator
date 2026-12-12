export interface PrepareMarkdownOptions {
  /**
   * Forces all math delimiters (including `$$...$$` and `\[...\]`) to render
   * as inline `$...$` expressions. Ideal for short inline containers such as
   * MCQ buttons, question headers, and table cells.
   */
  inlineOnly?: boolean;
}

const BARE_LATEX_CMD_RE =
  /\\(?:frac|dfrac|tfrac|sqrt|sum|prod|int|oint|lim|partial|nabla|cdot|times|div|pm|mp|leq|geq|neq|approx|equiv|sim|simeq|propto|rightarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|xrightarrow|langle|rangle|hbar|ell|infty|forall|exists|in|notin|subset|subseteq|cup|cap|vec|hat|bar|tilde|dot|ddot|overline|underline|text|mathrm|mathbf|mathbb|mathcal|mathfrak|left|right|binom|alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega)\b/;

export function prepareMarkdown(
  text: string,
  options: PrepareMarkdownOptions = {}
): string {
  if (!text) return "";
  let clean = text;
  const inlineOnly = Boolean(options.inlineOnly);

  // 2. Unescape \$ -> $
  clean = clean.replace(/\\\$/g, "$");

  // Helper to safely format math content by replacing | with \vert
  // to prevent remark-gfm from misinterpreting them as markdown tables.
  // Also fixes KaTeX parse errors for unbraced macro superscripts (e.g. ^\dagger -> ^{\dagger})
  const safeMath = (math: string) => {
    // Replace | and \| with \vert to prevent table breaks and fix KaTeX double-backslash newline errors.
    let m = math.replace(/\\?\|/g, "\\vert ");
    // Normalize double-escaped macros the AI sometimes mixes into otherwise
    // single-escaped formulas (e.g. "\\hbar" -> "\hbar"). A literal "\\"
    // immediately followed by letters is always an escaping artifact — a real
    // KaTeX linebreak "\\" is followed by whitespace or "[...]", never letters.
    m = m.replace(/\\\\([a-zA-Z]+)/g, "\\$1");
    // Only auto-brace UNBRACED macro superscripts/subscripts.
    // e.g.  ^\dagger -> ^{\dagger}   but  ^{\dagger} stays unchanged.
    // The negative lookahead (?!\{) prevents double-wrapping already-braced macros.
    m = m.replace(/(\^|_)\\([a-zA-Z]+)(?!\{)/g, "$1{\\$2}");
    // Collapse newlines — remark-math cannot parse "$$...$$" spans containing
    // line breaks, and a broken span swallows the rest of the paragraph.
    m = m.replace(/\s*\n\s*/g, " ");
    return m;
  };

  // 3. Handle double-escaped \\( \\) and \\[ \\] from JSON (well-formed pairs only;
  //    anything mismatched falls through to the repair pass below)
  clean = clean.replace(/\\\\([[(])([\s\S]*?)\\\\([\])])/g, (_, open, content, close) => {
    if (open === "[" && close === "]") {
      return inlineOnly
        ? `$${safeMath(content).trim()}$`
        : `\n\n$$${safeMath(content).trim()}$$\n\n`;
    }
    if (open === "(" && close === ")") return `$${safeMath(content).trim()}$`;
    return _;
  });

  // 4. Repair + normalize ALL remaining math delimiters with a stack-based pass.
  //    LLMs sometimes emit MISMATCHED delimiters (e.g. "\\(\\lambda_i$ for ..." — opened
  //    with \\( but closed with $). The old lazy regexes then paired the first \\( with a
  //    LATER \\), swallowing prose into math spans and leaving raw LaTeX on the page.
  //    This pass pairs every opener with the very next closer and:
  //      - matched pairs  -> normalized to $...$ / $$...$$ (safeMath applied)
  //      - mismatched pair -> repaired the same way, but ONLY if the content
  //        actually looks like LaTeX (protects prose, prices like "$5 and $10")
  //      - orphan openers -> escaped in place WITHOUT swallowing later openers
  clean = repairMathDelimiters(clean, safeMath, inlineOnly);

  // 5. Backtick-wrapped LaTeX on its own line -> display math (or inline in inlineOnly)
  clean = clean.replace(
    /(^|\n)([ \t]*)`([^`\n]*?\\[a-zA-Z]+[^`\n]*?)`([ \t]*)(?=\n|$)/g,
    (_, leadNl: string, leadWs: string, p1: string, trailWs: string) =>
      inlineOnly
        ? `${leadNl}${leadWs}$${safeMath(p1).trim()}$${trailWs}`
        : `\n\n$$${safeMath(p1).trim()}$$\n\n`
  );

  // 6. Inline backtick-wrapped LaTeX -> inline math
  clean = clean.replace(/`([^`\n]*?\\[a-zA-Z]+[^`\n]*?)`/g, (_, p1) => `$${safeMath(p1).trim()}$`);

  // 6.5. Wrap bare \begin{env}...\end{env} blocks OUTSIDE existing math blocks so
  //       we never double-wrap formulas like `$$S = \begin{pmatrix}...\end{pmatrix}$$`.
  const mathEnvPattern =
    "align|aligned|equation|gather|gathered|" +
    "array|matrix|pmatrix|bmatrix|vmatrix|Vmatrix|" +
    "cases|multline|split|eqnarray";
  const envOutOfMathRe = new RegExp(
    `(\\$\\$[\\s\\S]*?\\$\\$|\\$(?:\\\\.|[^$\\n])+?\\$)|(\\\\begin\\{(?:${mathEnvPattern})[*]?\\}[\\s\\S]*?\\\\end\\{(?:${mathEnvPattern})[*]?\\})`,
    "g"
  );
  clean = clean.replace(envOutOfMathRe, (full, existingMath, bareEnv) => {
    if (existingMath) return existingMath;
    return inlineOnly
      ? `$${safeMath(bareEnv.trim())}$`
      : `\n\n$$${safeMath(bareEnv.trim())}$$\n\n`;
  });

  // 6.8. Wrap bare (un-delimited) LaTeX outside existing code/math spans — e.g.
  //       MCQ options like `S_{c/o} = \frac{V_{max,c} \cdot K_{m,o}}{...}` emitted
  //       without `$...$` delimiters by the LLM.
  clean = wrapBareLatex(clean, safeMath);

  // 7. Fix squished table rows which remark-gfm hates
  clean = clean.replace(/\|\s*\|\s*([:-]+)/g, "|\n| $1");
  clean = clean.replace(/\|\s*\|\s*([^\s|])/g, "|\n| $1");

  // 8. Format squished bullet points (literal • characters) into proper markdown lists
  // Some AI generations output a single paragraph with • instead of proper markdown lists.
  clean = clean.replace(/(?:^|\s)•\s+/g, "\n\n- ");

  return clean;
}

/**
 * Strips known LaTeX commands, braced args, variable symbols, and math operators
 * to check whether a string is a pure math formula vs. a prose sentence.
 */
function hasSignificantProse(s: string): boolean {
  let remainder = s.replace(/\\[a-zA-Z]+/g, " ");
  // Strip nested braced arguments (up to 3 levels deep)
  for (let i = 0; i < 3; i++) {
    remainder = remainder.replace(/\{[^{}]*\}/g, " ");
  }
  // Remove short math identifiers/subscripts like S_c, V_max, 2-PG, operators
  remainder = remainder.replace(/\b[A-Za-z0-9]{1,3}(?:_[A-Za-z0-9]+)?\b/g, " ");
  const proseWords = remainder.match(/\b[A-Za-z]{4,}\b/g);
  return Boolean(proseWords && proseWords.length >= 2);
}

/**
 * Finds and wraps bare LaTeX equations outside code blocks, inline code, and existing math.
 */
function wrapBareLatex(text: string, safeMath: (m: string) => string): string {
  if (!BARE_LATEX_CMD_RE.test(text)) return text;

  const protectedSegmentRe =
    /(```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\n])+?\$|\\\$)/g;

  return text
    .split(protectedSegmentRe)
    .map((part, idx) => {
      // Odd indices are captured protected segments (code / math / escaped \$)
      if (idx % 2 === 1 || !part || !BARE_LATEX_CMD_RE.test(part)) return part;

      // Single-line pure formula segment (preserve Markdown list/heading prefix outside $)
      const trimmed = part.trim();
      if (trimmed && !/\n/.test(trimmed)) {
        const prefixMatch = trimmed.match(/^((?:[-*+]|\d+\.|#{1,6})\s+)(.+)$/);
        const mdPrefix = prefixMatch ? prefixMatch[1] : "";
        const expr = (prefixMatch ? prefixMatch[2] : trimmed).trim();
        if (expr && !hasSignificantProse(expr)) {
          const leading = part.slice(0, part.indexOf(trimmed));
          const trailing = part.slice(part.indexOf(trimmed) + trimmed.length);
          return `${leading}${mdPrefix}$${safeMath(expr)}$${trailing}`;
        }
      }

      // Mixed prose + bare LaTeX line-by-line wrapping of contiguous math expressions
      const bareExprRe =
        /(?:(?:\\[a-zA-Z]+(?:\s*\{[^{}]*\})*\s+)?[A-Za-z0-9_^{}().,[\]]+\s*=\s*)?(?:\\[a-zA-Z]+(?:\s*\{[^{}]*(?:\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}[^{}]*)*\})*(?:\s+[A-Za-z]{1,2}[A-Za-z0-9_^{}]*)?|(?=[A-Za-z0-9_^{}]*(?:[_^{}]|\\[a-zA-Z]+))[A-Za-z0-9_^{}().,[\]\\]+)(?:\s*(?:[=<>+\-*/^_]|\\[a-zA-Z]+(?:\s*\{[^{}]*(?:\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}[^{}]*)*\})*)\s*(?:\\[a-zA-Z]+(?:\s*\{[^{}]*(?:\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}[^{}]*)*\})*(?:\s+[A-Za-z]{1,2}[A-Za-z0-9_^{}]*)?|[A-Za-z0-9_^{}().,[\]\\]+))*/g;

      return part.replace(bareExprRe, (match) => {
        if (!BARE_LATEX_CMD_RE.test(match)) return match;
        return `$${safeMath(match.trim())}$`;
      });
    })
    .join("");
}

/**
 * Heuristic: does this string look like LaTeX/math content rather than plain prose?
 * Used ONLY to decide whether a MISMATCHED delimiter pair should be repaired into
 * real math or left as literal text.
 */
function looksLikeMath(s: string): boolean {
  const t = s.trim();
  if (!t) return false;
  // If it contains markdown headers or horizontal rules, it's hallucinated prose, not a single math formula
  if (/\n#{1,6}\s/.test(t) || /\n\s*---\s*\n/.test(t) || /\n\s*\*\*\*\s*\n/.test(t)) return false;
  if (/\\[a-zA-Z]+/.test(t)) return true; // LaTeX command e.g. \lambda, \frac
  if (/[\^_{}=<>|≤≥≠≈±∑∏∫√⟨⟩]/.test(t)) return true; // math punctuation / operators
  if (!/\s/.test(t)) return true; // compact token e.g. f(x), n+1, mc^2
  if (/^[(\[]?[A-Za-z0-9']+(?:\s*,\s*[A-Za-z0-9']+)+[)\]]?$/.test(t)) return true; // math tuple/list e.g. (e, n), T, V, N
  if (/^[a-zA-Z0-9\s+\-*/().,']+$/.test(t) && /[+\-*/]/.test(t)) return true; // simple spaced expr e.g. a + b
  return false;
}

/**
 * Stack-based math delimiter repair. Scans the text once, pairing every opener
 * ($, $$, \(, \[) with the NEXT closer ($, $$, \), \]) and re-emitting each span
 * with canonical $...$ / $$...$$ delimiters. Mismatched pairs (the LLM glitch
 * that produced raw LaTeX on the page) are repaired when the enclosed content
 * looks like math; orphan openers are escaped individually and scanning rewinds
 * so later math blocks are never corrupted.
 */
function repairMathDelimiters(
  text: string,
  safeMath: (m: string) => string,
  inlineOnly = false
): string {
  const delimRe = /\$\$|\\\[|\\\]|\\\(|\\\)|\$/g;
  const isDisplayOp = (op: string) => op === "$$" || op === "\\[";
  const expectedCloser = (op: string) => (op === "\\(" ? "\\)" : op === "\\[" ? "\\]" : op);

  let out = "";
  // start of the not-yet-emitted plain-text region
  let pos = 0;
  const stack: Array<{ op: string; openerStart: number; contentStart: number }> = [];

  let m: RegExpExecArray | null;
  while ((m = delimRe.exec(text)) !== null) {
    const tok = m[0];
    const opens =
      tok === "\\[" || tok === "\\(" || ((tok === "$" || tok === "$$") && stack.length === 0);

    if (opens) {
      if (stack.length > 0) continue; // nested opener inside math -> treat as content
      out += text.slice(pos, m.index); // flush plain text before the opener
      stack.push({ op: tok, openerStart: m.index, contentStart: m.index + tok.length });
      pos = m.index + tok.length;
      continue;
    }

    // tok is a closer ($$ | \] | \) | $)
    if (stack.length === 0) continue; // orphan closer -> leave as literal text
    const frame = stack[stack.length - 1];
    const content = text.slice(frame.contentStart, m.index);
    const end = m.index + tok.length;
    const matched = tok === expectedCloser(frame.op);
    const dollar = frame.op === "$" || frame.op === "$$";

    // Inline math must not swallow paragraph breaks — a "pair" spanning a blank
    // line is almost always a pairing accident, so keep the original text instead.
    const spansParagraphs = !isDisplayOp(frame.op) && /\n\n/.test(content);
    // Content still containing delimiter tokens is a cascade artifact (e.g.
    // "$...\\) collapses. Then \\(x = 1" ) — never treat that as one formula.
    const contentHasDelims = /\$\$|\$|\\\[|\\\]|\\\(|\\\)/.test(content);
    const plausible = !spansParagraphs && !contentHasDelims && looksLikeMath(content);
    // Explicit \\( \\) / \\[ \\] pairs are honored as-is; bare $ pairs must also
    // pass the math-likeness check so prices/prose ($5 and $10) stay prose.
    const accept = matched ? (!dollar || plausible) : plausible;

    if (accept) {
      const inner = safeMath(content).trim();
      out += isDisplayOp(frame.op) && !inlineOnly ? `\n\n$$${inner}$$\n\n` : `$${inner}$`;
      stack.pop();
      pos = end;
    } else {
      // If a lone opener spilled across paragraph breaks or swallowed later
      // delimiters ("4$ ... \n\n$$S=...$$"), escape ONLY this opener and rewind
      // so the later formula is preserved cleanly. For paired inline prose
      // ("$5 and $10"), escape BOTH tokens so the closer cannot pair onward.
      stack.pop();
      if (spansParagraphs || contentHasDelims) {
        out += dollar ? "\\" + frame.op : frame.op;
        pos = frame.contentStart;
        delimRe.lastIndex = frame.contentStart;
      } else {
        out +=
          (dollar ? "\\" + frame.op : frame.op) +
          repairMathDelimiters(content, safeMath, inlineOnly) +
          (tok === "$" || tok === "$$" ? "\\" + tok : tok);
        pos = end;
      }
    }
  }

  if (stack.length > 0) {
    // Unclosed opener: escape it so remark-math doesn't swallow the rest of the text.
    let remainder = text.slice(stack[0].openerStart);
    const op = stack[0].op;
    if (op === "$$" || op === "$") {
      remainder = "\\" + remainder;
    }
    return out + remainder;
  }
  return out + text.slice(pos);
}
