import { format, isValid, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Calendar as CalendarIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/**
 * shadcn/ui DatePicker accepting & emitting ISO date string ('YYYY-MM-DD').
 */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Chọn ngày',
  disabled = false,
  className,
}) {
  const [open, setOpen] = useState(false);

  const selectedDate = (() => {
    if (!value) return undefined;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : undefined;
  })();

  const [displayMonth, setDisplayMonth] = useState(
    () => selectedDate || new Date(),
  );

  const handleOpenChange = (nextOpen) => {
    if (nextOpen && selectedDate) {
      setDisplayMonth(selectedDate);
    }
    setOpen(nextOpen);
  };

  const handleSelect = (date) => {
    if (!date) {
      onChange?.('');
    } else {
      onChange?.(format(date, 'yyyy-MM-dd'));
      setDisplayMonth(date);
      setOpen(false);
    }
  };

  return (
    <Popover modal={true} open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            'h-9 w-full justify-start px-3 text-left text-xs font-normal',
            !selectedDate && 'text-muted-foreground',
            className,
          )}
        >
          <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate tabular-nums">
            {selectedDate
              ? format(selectedDate, 'dd/MM/yyyy', { locale: vi })
              : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          selected={selectedDate}
          month={displayMonth}
          onMonthChange={setDisplayMonth}
          onSelect={handleSelect}
        />
      </PopoverContent>
    </Popover>
  );
}
