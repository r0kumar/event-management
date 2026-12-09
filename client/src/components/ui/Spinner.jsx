import { Loader2 } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
};

/**
 * Accessible loading spinner rendered with lucide-react Loader2.
 */
export function Spinner({ size = 'md', className = '', label = 'Loading...' }) {
  return (
    <span role="status" className={`inline-flex items-center ${className}`}>
      <Loader2
        aria-hidden="true"
        className={`animate-spin text-current ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        }`}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
