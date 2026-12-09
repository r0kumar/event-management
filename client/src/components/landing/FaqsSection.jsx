import { useState } from 'react';

/**
 * Plain-text interactive FAQ accordion.
 */
export function FaqsSection({ section }) {
  const items = section.content?.items || [];
  const [openIdx, setOpenIdx] = useState(0);

  if (items.length === 0) {
    return <p className="text-sm opacity-70">No FAQs added yet.</p>;
  }

  return (
    <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200/80 bg-white/60">
      {items.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx} className="p-4">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold"
            >
              <span>{faq.question}</span>
              <span className="text-base opacity-60">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && (
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed opacity-80">
                {faq.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
