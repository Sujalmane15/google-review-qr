"use client";

import React from "react";
import { SupportedLanguage } from "@/types";

interface LanguageSelectorProps {
  currentLanguage: SupportedLanguage;
  onChange: (lang: SupportedLanguage) => void;
  accentColor?: string;
}

const languages: { code: SupportedLanguage; label: string; native: string }[] = [
  { code: "en", label: "English", native: "EN" },
  { code: "mr", label: "Marathi", native: "मराठी" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
];

export function LanguageSelector({
  currentLanguage,
  onChange,
  accentColor = "#16a34a",
}: LanguageSelectorProps) {
  return (
    <div className="inline-flex p-0.5 sm:p-1 bg-slate-100 rounded-xl border border-slate-200/80 touch-manipulation">
      {languages.map((lang) => {
        const isActive = currentLanguage === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => onChange(lang.code)}
            className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-xs font-bold rounded-lg transition-all min-h-[32px] sm:min-h-[36px] flex items-center justify-center ${
              isActive
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
            style={{
              color: isActive ? accentColor : undefined,
            }}
          >
            {lang.native}
          </button>
        );
      })}
    </div>
  );
}
