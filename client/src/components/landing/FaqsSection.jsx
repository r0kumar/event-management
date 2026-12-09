import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Plain-text interactive FAQ accordion.
 */
export function FaqsSection({ section }) {
  const items = section.content?.items || [];
  const [openIdx, setOpenIdx] = useState(0);

  if (items.length === 0) {
    return <p className="text-body opacity-70">No FAQs added yet.</p>;
  }

  return (
    <div className="divide-y divide-[color:var(--ev-border)] rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] shadow-card">
      {items.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx} className="p-4">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 text-left text-subhead font-semibold"
            >
              <span>{faq.question}</span>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
              )}
            </button>
            {isOpen && (
              <p className="mt-2 whitespace-pre-line text-body leading-relaxed opacity-80">
                {faq.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
