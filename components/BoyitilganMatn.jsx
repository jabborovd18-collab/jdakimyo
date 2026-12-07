// components/BoyitilganMatn.jsx
//
// JDA KIMYO — MIXED MARKDOWN & KATEX FORMULALAR RENDERERI
// Matn ichidagi $...$ va $$...$$ hamda avtomatik kimyo formulalarini xavfsiz render qiladi.

"use client";

import React, { useMemo } from "react";
import katex from "katex";
import "katex/contrib/mhchem";
import "katex/dist/katex.min.css";
import LatexBoyMatn from "@/components/LatexBoyMatn.jsx";
import { kimyoMatnniLatexga } from "@/lib/kimyo-matn-format.js";

const KATEX_XAVFSIZ_OPS = {
  throwOnError: false,
  output: "htmlAndMathml",
  trust: false,
  maxExpand: 200,
  maxSize: 50,
};

export default function BoyitilganMatn({ matn = "", className = "", autoKimyo = true }) {
  const renderedElements = useMemo(() => {
    if (!matn || typeof matn !== "string") return null;
    const tayyorMatn = autoKimyo ? kimyoMatnniLatexga(matn) : matn;

    const qatorlar = tayyorMatn.split("\n");

    return qatorlar.map((qator, qIdx) => {
      const qatorTrimmed = qator.trim();

      if (!qatorTrimmed) {
        return <div key={qIdx} className="h-2" />;
      }

      if (qatorTrimmed.startsWith("$$") && qatorTrimmed.endsWith("$$")) {
        const raw = qatorTrimmed.slice(2, -2).trim();
        try {
          const html = katex.renderToString(raw, {
            ...KATEX_XAVFSIZ_OPS,
            displayMode: true,
          });
          return (
            <div
              key={qIdx}
              className="my-2 p-3 rounded-xl bg-[var(--ilova-surface-soft,var(--v3-fon,rgba(15,23,42,0.55)))] border border-[var(--ilova-border,var(--v3-chiziq,rgba(148,163,184,0.22)))] max-w-full overflow-x-auto text-center font-semibold text-slate-100"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <div key={qIdx} className="my-1.5 p-2 font-mono text-xs overflow-x-auto">
              {raw}
            </div>
          );
        }
      }

      return (
        <p key={qIdx} className="leading-relaxed break-words">
          <InlineBoySegments matn={qator} />
        </p>
      );
    });
  }, [matn, autoKimyo]);

  return <div className={`boyitilgan-matn space-y-1 ${className}`}>{renderedElements}</div>;
}

function InlineBoySegments({ matn = "" }) {
  const qismlar = String(matn).split(/(\*\*[^*\n]+\*\*|\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
  return qismlar.map((qism, pIdx) => {
    if (!qism) return null;

    if (qism.startsWith("**") && qism.endsWith("**") && qism.length > 4) {
      return (
        <strong key={pIdx} className="font-bold text-[var(--ilova-text,var(--v3-matn,#f1f5f9))]">
          <InlineBoySegments matn={qism.slice(2, -2)} />
        </strong>
      );
    }

    if (qism.startsWith("$$") && qism.endsWith("$$")) {
      const raw = qism.slice(2, -2).trim();
      try {
        const html = katex.renderToString(raw, {
          ...KATEX_XAVFSIZ_OPS,
          displayMode: true,
        });
        return (
          <span
            key={pIdx}
            className="block my-2 p-2.5 rounded-xl bg-[var(--ilova-surface-soft,var(--v3-fon,rgba(15,23,42,0.55)))] border border-[var(--ilova-border,var(--v3-chiziq,rgba(148,163,184,0.22)))] max-w-full overflow-x-auto text-center font-semibold text-slate-100"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return <code key={pIdx} className="font-mono">{raw}</code>;
      }
    }

    if (qism.startsWith("$") && qism.endsWith("$")) {
      const raw = qism.slice(1, -1).trim();
      try {
        const html = katex.renderToString(raw, {
          ...KATEX_XAVFSIZ_OPS,
          displayMode: false,
        });
        return (
          <span
            key={pIdx}
            className="inline-block max-w-full overflow-x-auto align-baseline px-0.5 text-inherit"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return <span key={pIdx}>{raw}</span>;
      }
    }

    return <LatexBoyMatn key={pIdx} matn={qism} />;
  });
}
