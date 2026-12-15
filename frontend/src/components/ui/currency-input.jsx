import * as React from 'react';
import { Input } from '@/components/ui/input';
import { formatCurrencyInput, parseCurrencyInput } from '@/lib/currency';
import { cn } from '@/lib/utils';

/**
 * CurrencyInput built on shadcn Input + formatCurrencyInput utils.
 * - format = false (default): keeps plain digits ("50000")
 * - format = true: formats with dot separators ("50.000") while emitting raw digits to onValueChange
 */
const CurrencyInput = React.forwardRef(
  (
    {
      value,
      onValueChange,
      onChange,
      format = false,
      suffix,
      min,
      className,
      ...props
    },
    ref,
  ) => {
    const displayValue = formatCurrencyInput(value, format);

    const handleChange = (e) => {
      const raw = parseCurrencyInput(e.target.value);
      if (min !== undefined && raw !== '' && Number(raw) < Number(min)) {
        e.target.setCustomValidity(`Giá trị tối thiểu là ${formatCurrencyInput(min, format)}.`);
      } else {
        e.target.setCustomValidity('');
      }
      onValueChange?.(raw);
      onChange?.(e);
    };

    if (!suffix) {
      return (
        <Input
          ref={ref}
          type="text"
          inputMode="numeric"
          value={displayValue}
          onChange={handleChange}
          className={cn('tabular-nums', className)}
          {...props}
        />
      );
    }

    return (
      <div className="relative">
        <Input
          ref={ref}
          type="text"
          inputMode="numeric"
          value={displayValue}
          onChange={handleChange}
          className={cn('pr-12 tabular-nums', className)}
          {...props}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-muted-foreground">
          {suffix}
        </span>
      </div>
    );
  },
);
CurrencyInput.displayName = 'CurrencyInput';

export { CurrencyInput };
