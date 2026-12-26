import React from 'react';
import { ChevronDown } from 'lucide-react';

export interface ChartSelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  active?: boolean;
  selectSize?: 'sm' | 'md';
  wrapperClassName?: string;
  chevronClassName?: string;
}

export const ChartSelect = React.forwardRef<HTMLSelectElement, ChartSelectProps>(
  function ChartSelect(
    {
      active = false,
      selectSize = 'md',
      wrapperClassName,
      chevronClassName,
      className,
      children,
      ...rest
    },
    ref
  ) {
    const sizeClasses =
      selectSize === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

    const stateClasses = active
      ? 'border-[#09384E] ring-1 ring-[#09384E] bg-[#E3F0F0]/70 font-bold text-[#09384E]'
      : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] font-semibold hover:border-[#1B576E]';

    const selectClassName = [
      'w-full appearance-none rounded-xl border pr-9 transition-colors cursor-pointer focus-visible:outline-none focus-visible:border-[#09384E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 disabled:cursor-not-allowed disabled:opacity-60',
      stateClasses,
      sizeClasses,
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <span
        className={['relative block', wrapperClassName].filter(Boolean).join(' ')}
      >
        <select ref={ref} className={selectClassName} {...rest}>
          {children}
        </select>
        <ChevronDown
          className={[
            'pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C6B2C]',
            chevronClassName,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        />
      </span>
    );
  }
);

ChartSelect.displayName = 'ChartSelect';

export default ChartSelect;
