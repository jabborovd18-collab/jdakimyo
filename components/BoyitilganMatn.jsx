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

export default function BoyitilganMatn({
  matn = "",
  className = "",
  autoKimyo = true,
  inline = false,
}) {
  const renderedElements = useMemo(() => {
    if (!matn || typeof matn !== "string") return null;
    const tayyorMatn = autoKimyo ? kimyoMatnniLatexga(matn) : matn;

    if (inline) {
      return <InlineBoySegments matn={tayyorMatn.replace(/\n+/g, " ")} />;
    }

    // Ko'p qatorli $$...$$ display bloklarini avval butun holda ajratib olamiz
    const bloklar = tayyorMatn.split(/(\$\$[\s\S]+?\$\$)/g);
    const elementlar = [];
    let keyIdx = 0;

    for (const blok of bloklar) {
      if (!blok) continue;
      const blokTrimmed = blok.trim();
      if (blokTrimmed.startsWith("$$") && blokTrimmed.endsWith("$$") && blokTrimmed.length > 4) {
        const raw = blokTrimmed.slice(2, -2).trim();
        if (raw) {
          try {
            const html = katex.renderToString(raw, {
              ...KATEX_XAVFSIZ_OPS,
              displayMode: true,
            });
            elementlar.push(
              <div
                key={keyIdx++}
                className="my-2 p-3 rounded-xl bg-[var(--ilova-surface-soft,var(--v3-fon,rgba(15,23,42,0.55)))] border border-[var(--ilova-border,var(--v3-chiziq,rgba(148,163,184,0.22)))] max-w-full overflow-x-auto text-center font-semibold text-[var(--ilova-text,var(--v3-matn,#f1f5f9))]"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            elementlar.push(
              <div key={keyIdx++} className="my-1.5 p-2 font-mono text-xs overflow-x-auto">
                {raw}
              </div>
            );
          }
        }
        continue;
      }

      const qatorlar = blok.split("\n");
      for (const qator of qatorlar) {
        const qatorTrimmed = qator.trim();
        if (!qatorTrimmed) {
          elementlar.push(<div key={keyIdx++} className="h-2" />);
          continue;
        }
        elementlar.push(
          <p key={keyIdx++} className="leading-relaxed break-words">
            <InlineBoySegments matn={qator} />
          </p>
        );
      }
    }

    return elementlar;
  }, [matn, autoKimyo, inline]);

  if (inline) {
    return <span className={`boyitilgan-matn-inline ${className}`}>{renderedElements}</span>;
  }

  return <div className={`boyitilgan-matn space-y-1 ${className}`}>{renderedElements}</div>;
}

// iOS Safari < 16.4 lookbehind regex literallarini (SyntaxError) qabul qilmagani uchun
// **...**, $$...$$ va inline $...$ ni lookbehindsiz xavfsiz tokenizator bilan ajratamiz.
function inlineBolaklargaAjrat(str) {
  const s = String(str || "");
  const out = [];
  let i = 0;
  let matnBosh = 0;

  const qoshMatn = (oxir) => {
    if (oxir > matnBosh) out.push(s.slice(matnBosh, oxir));
  };

  while (i < s.length) {
    // 1) **qalin**
    if (s[i] === "*" && s[i + 1] === "*") {
      const yop = s.indexOf("**", i + 2);
      if (yop > i + 2 && !s.slice(i + 2, yop).includes("\n")) {
        qoshMatn(i);
        out.push(s.slice(i, yop + 2));
        i = yop + 2;
        matnBosh = i;
        continue;
      }
    }

    // 2) $$...$$ display math
    if (s[i] === "$" && s[i + 1] === "$") {
      const yop = s.indexOf("$$", i + 2);
      if (yop > i + 2) {
        qoshMatn(i);
        out.push(s.slice(i, yop + 2));
        i = yop + 2;
        matnBosh = i;
        continue;
      }
    }

    // 3) $...$ inline math (valyuta: 500$ dan 1000$ gacha formula deb o'qilmasin)
    if (s[i] === "$" && s[i + 1] !== "$") {
      const oldingi = i > 0 ? s[i - 1] : "";
      const keyingi = s[i + 1] || "";
      if (!/\d/.test(oldingi) && keyingi && !/\s/.test(keyingi)) {
        let j = i + 1;
        let topildi = -1;
        while (j < s.length && s[j] !== "\n") {
          if (s[j] === "$") {
            const ichiOxiri = s[j - 1] || "";
            const tashqari = s[j + 1] || "";
            if (!/\s/.test(ichiOxiri) && !/\d/.test(tashqari)) {
              topildi = j;
              break;
            }
          }
          j += 1;
        }
        if (topildi > i + 1) {
          qoshMatn(i);
          out.push(s.slice(i, topildi + 1));
          i = topildi + 1;
          matnBosh = i;
          continue;
        }
      }
    }

    i += 1;
  }

  qoshMatn(s.length);
  return out;
}

function InlineBoySegments({ matn = "" }) {
  const qismlar = inlineBolaklargaAjrat(matn);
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
            className="block my-2 p-2.5 rounded-xl bg-[var(--ilova-surface-soft,var(--v3-fon,rgba(15,23,42,0.55)))] border border-[var(--ilova-border,var(--v3-chiziq,rgba(148,163,184,0.22)))] max-w-full overflow-x-auto text-center font-semibold text-[var(--ilova-text,var(--v3-matn,#f1f5f9))]"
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
        const uzunIfoda = raw.length > 52;
        return (
          <span
            key={pIdx}
            className={
              uzunIfoda
                ? "inline-block max-w-full overflow-x-auto align-middle px-0.5 text-inherit"
                : "inline align-baseline px-0.5 text-inherit"
            }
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
