"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/ThemeProvider";

interface MermaidRendererProps {
  chart: string;
}

/**
 * Robust line-by-line sanitizer for AI-generated Mermaid charts:
 * - Normalizes escaped newlines and linebreaks
 * - Strips markdown backticks
 * - Strips conflicting inline AI color styles so all nodes have uniform, readable contrast
 * - Correctly wraps all node label text in quotes without creating illegal nested quotes
 * - Handles links, arrow labels (|...|), and shape definitions
 */
export function sanitizeMermaid(code: string): string {
  if (!code) return "";
  let clean = code.trim();

  // Normalize real newlines. Only treat a literal `\n` as a line break when it
  // is followed by whitespace, so LaTeX commands such as `\nabla` stay intact.
  clean = clean.replace(/\r\n/g, "\n").replace(/\\n(?=\s)/g, "\n");

  // Mermaid uses $$...$$ for KaTeX. Normalize Markdown-style math emitted by
  // older prompts so formulas in already-saved charts are typeset as well.
  clean = clean
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, formula: string) => `$$${formula.trim()}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_match, formula: string) => `$$${formula.trim()}$$`);

  // Protect | pipes inside $$ math BEFORE anything else. Mermaid's parser treats
  // | as an edge delimiter even inside quoted node labels, so bra-ket notation
  // like $$|\psi\rangle$$ breaks the whole chart. \vert renders identically.
  clean = clean.replace(/\$\$([\s\S]*?)\$\$/g, (_match, math: string) => `$$${math.replace(/\\?\|/g, "\\vert ")}$$`);

  // Strip markdown code fences
  clean = clean.replace(/^```(?:mermaid)?\s*/i, "").replace(/\s*```$/i, "").trim();

  // Process line-by-line
  const lines = clean.split("\n");
  const processed = lines.map((line) => {
    let l = line.trim();
    if (!l) return "";

    // Skip AI-injected style definitions that cause unreadable pastel fills
    if (l.startsWith("style ") || l.startsWith("classDef ") || l.startsWith("class ")) {
      return "";
    }

    if (
      l.startsWith("graph") ||
      l.startsWith("flowchart") ||
      l.startsWith("sequenceDiagram") ||
      l.startsWith("classDiagram") ||
      l.startsWith("erDiagram") ||
      l.startsWith("stateDiagram")
    ) {
      return l;
    }

    // Protect intended <br> line-break tags BEFORE the generic "<" escaping
    // below, otherwise "<br>" becomes "< br>" and renders as literal text
    // inside the node instead of a line break.
    l = l.replace(/<br\s*\/?>/gi, "\u0001BR\u0001");

    // 1. Clean and wrap Square Bracket Nodes: Node[ ... ]
    // IMPORTANT: The regex avoids matching $$ math blocks by only acting when
    // the bracket content does NOT start with $$, so KaTeX formulas are preserved.
    // Also consumes optional errant trailing quote `"?` sometimes outputted by AI.
    l = l.replace(
      /(\b[A-Za-z0-9_]+)\s*\[([^\]]*?)\]"?(?=\s*(?:-->|---|==>|-\.->|\||$))/g,
      (match, id, content) => {
        let inner = content.trim();
        if (inner.startsWith('"') && inner.endsWith('"') && inner.length >= 2) {
          inner = inner.slice(1, -1);
        }
        // Strip errant unmatched quotes the LLM sometimes leaves inside "($$...$$")"
        inner = inner.replace(/(?<=\$\$)"(?=\s*\)|\s*$)/g, "");
        // Replace remaining inner double-quotes cleanly so Mermaid never hits nested quote parse errors
        inner = inner.replace(/(?<!\\)"/g, "'").trim();
        // Replace < and > inside KaTeX with KaTeX-safe \lt and \gt macros
        inner = inner.replace(/\$\$([\s\S]*?)\$\$/g, (m: string, math: string) => {
          let safeMath = math.replace(/</g, " \\lt ").replace(/>/g, " \\gt ");
          // Fix unbraced superscripts/subscripts and double-escaped macros (e.g. A^\\dagger -> A^{\dagger})
          safeMath = safeMath.replace(/(\^|_)\\{1,2}([a-zA-Z]+)(?!\{)/g, "$1{\\$2}");
          // Also fix double-escaped macros globally in math block (e.g. \\langle -> \langle) to prevent KaTeX newline errors
          safeMath = safeMath.replace(/\\\\([a-zA-Z]+)/g, "\\$1");
          return "$$" + safeMath + "$$";
        });
        // Outside KaTeX, ensure < doesn't look like an HTML tag by adding a space (except for <br>)
        inner = inner.replace(/<(?!\/?br\b)([a-zA-Z])/gi, "< $1");
        return `${id}["${inner}"]`;
      }
    );

    // 2. Clean and wrap Round Bracket Nodes: Node( ... )
    // Consumes optional errant trailing quote `"?` sometimes outputted by AI.
    l = l.replace(
      /(\b[A-Za-z0-9_]+)\s*\(([^)]*?)\)"?(?=\s*(?:-->|---|==>|-\.->|\||$))/g,
      (match, id, content) => {
        let inner = content.trim();
        if (inner.startsWith('"') && inner.endsWith('"') && inner.length >= 2) {
          inner = inner.slice(1, -1);
        }
        inner = inner.replace(/(?<=\$\$)"(?=\s*\)|\s*$)/g, "");
        inner = inner.replace(/(?<!\\)"/g, "'").trim();
        inner = inner.replace(/\$\$([\s\S]*?)\$\$/g, (m: string, math: string) => {
          let safeMath = math.replace(/</g, " \\lt ").replace(/>/g, " \\gt ");
          safeMath = safeMath.replace(/(\^|_)\\{1,2}([a-zA-Z]+)(?!\{)/g, "$1{\\$2}");
          safeMath = safeMath.replace(/\\\\([a-zA-Z]+)/g, "\\$1");
          return "$$" + safeMath + "$$";
        });
        inner = inner.replace(/<(?!\/?br\b)([a-zA-Z])/gi, "< $1");
        return `${id}("${inner}")`;
      }
    );

    // Restore the protected line-break tags as canonical <br/>
    l = l.replace(/\u0001BR\u0001/g, "<br/>");
    return l;
  });

  return processed.filter(Boolean).join("\n");
}

export default function MermaidRenderer({ chart }: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [renderError, setRenderError] = useState(false);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    let isMounted = true;

    const renderChart = async () => {
      if (!chart) return;

      const cleanCode = sanitizeMermaid(chart);
      const isDark =
        resolvedTheme === "dark" ||
        (typeof document !== "undefined" &&
          document.documentElement.classList.contains("dark"));

      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? "dark" : "default",
          themeVariables: isDark
            ? {
                darkMode: true,
                background: "#13151C",
                primaryColor: "#1A1D27",
                primaryTextColor: "#f4f4f5",
                nodeTextColor: "#f4f4f5",
                textColor: "#f4f4f5",
                labelTextColor: "#f4f4f5",
                primaryBorderColor: "#14b8a6",
                lineColor: "#2dd4bf",
                arrowheadColor: "#2dd4bf",
                secondaryColor: "#1A1D27",
                tertiaryColor: "#0E1016",
                mainBkg: "#1A1D27",
                nodeBorder: "#14b8a6",
                clusterBkg: "#0E1016",
                clusterBorder: "#0d9488",
                titleColor: "#f4f4f5",
                edgeLabelBackground: "#0E1016",
                actorTextColor: "#f4f4f5",
                actorLineColor: "#2dd4bf",
                signalColor: "#2dd4bf",
                signalTextColor: "#f4f4f5",
              }
            : {
                darkMode: false,
                background: "#ffffff",
                primaryColor: "#f0fdfa",
                primaryTextColor: "#18181b",
                nodeTextColor: "#18181b",
                textColor: "#18181b",
                labelTextColor: "#18181b",
                primaryBorderColor: "#0f766e",
                lineColor: "#0d9488",
                arrowheadColor: "#0d9488",
                mainBkg: "#faf9f6",
                nodeBorder: "#0f766e",
                edgeLabelBackground: "#faf9f6",
              },
          securityLevel: "loose",
          forceLegacyMathML: true,
          suppressErrorRendering: true,
        });

        // Safe CSS selector ID
        const id = `mmd_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;

        // Clean up any stale temp elements
        const oldTemp = document.getElementById(`d${id}`);
        if (oldTemp) oldTemp.remove();

        const { svg } = await mermaid.render(id, cleanCode);

        if (isMounted) {
          setSvgContent(svg);
          setRenderError(false);
        }
      } catch (err) {
        console.warn("Mermaid render failed:", err);
        if (isMounted) {
          setRenderError(true);
        }
      }
    };

    renderChart();

    return () => {
      isMounted = false;
    };
  }, [chart, resolvedTheme]);

  if (renderError) {
    return (
      <div className="my-4 p-4 rounded-xl bg-stone-50 dark:bg-[#0E1016] border border-stone-200 dark:border-[#252836] text-xs font-mono text-zinc-600 dark:text-zinc-400 overflow-x-auto">
        <p className="font-bold text-zinc-700 dark:text-zinc-300 mb-1 font-sans text-xs">
          Flowchart / Concept Map (Source)
        </p>
        <pre className="whitespace-pre-wrap">{sanitizeMermaid(chart)}</pre>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="mermaid-wrapper w-full text-center overflow-x-auto my-6 p-4 sm:p-6 bg-stone-50/70 dark:bg-[#0E1016] border border-stone-200/80 dark:border-[#252836] rounded-2xl shadow-2xs [&_svg]:inline-block [&_svg]:max-w-full [&_svg]:h-auto"
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  );
}
