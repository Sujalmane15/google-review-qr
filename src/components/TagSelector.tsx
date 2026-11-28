"use client";

import React from "react";

interface TagSelectorProps {
  tags: string[];
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  accentColor?: string;
}

export function TagSelector({
  tags,
  selectedTags,
  onChange,
  accentColor = "#16a34a",
}: TagSelectorProps) {
  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onChange(selectedTags.filter((t) => t !== tag));
    } else {
      onChange([...selectedTags, tag]);
    }
  };

  if (!tags || tags.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 touch-manipulation">
      {tags.map((tag) => {
        const isSelected = selectedTags.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => toggleTag(tag)}
            className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all shadow-sm active:scale-95 border touch-manipulation min-h-[36px] flex items-center justify-center ${
              isSelected
                ? "text-white shadow-md ring-2 ring-offset-1"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
            }`}
            style={{
              backgroundColor: isSelected ? accentColor : undefined,
              borderColor: isSelected ? accentColor : undefined,
              ...(isSelected ? ({ "--tw-ring-color": accentColor } as React.CSSProperties) : {}),
            }}
          >
            <span className="mr-1">{isSelected ? "✓" : "+"}</span>
            <span>{tag}</span>
          </button>
        );
      })}
    </div>
  );
}
