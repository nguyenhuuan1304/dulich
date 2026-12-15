import { vi } from 'date-fns/locale';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const DEFAULT_START_MONTH = new Date(2000, 0);
const DEFAULT_END_MONTH = new Date(2040, 11);

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'dropdown',
  startMonth = DEFAULT_START_MONTH,
  endMonth = DEFAULT_END_MONTH,
  locale = vi,
  formatters,
  ...props
}) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      captionLayout={captionLayout}
      startMonth={startMonth}
      endMonth={endMonth}
      locale={locale}
      formatters={{
        formatMonthDropdown: (date) => `Tháng ${date.getMonth() + 1}`,
        ...formatters,
      }}
      className={cn('p-3', className)}
      classNames={{
        root: 'w-fit',
        months: 'relative flex flex-col gap-4 sm:flex-row',
        month: 'flex w-full flex-col gap-3',
        month_caption:
          'relative flex h-8 items-center justify-center px-9',
        caption_label: cn(
          'inline-flex items-center gap-1 text-xs font-semibold capitalize text-foreground',
          captionLayout !== 'label' &&
            'pointer-events-none h-7 rounded-md px-2 select-none',
        ),
        dropdowns: 'flex h-8 items-center justify-center gap-1.5',
        dropdown_root:
          'relative inline-flex items-center rounded-md border border-input bg-white shadow-2xs transition-colors hover:bg-secondary/60 has-[select:focus-visible]:border-ring has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-ring/20',
        dropdown:
          'absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0',
        months_dropdown: '',
        years_dropdown: '',
        nav: 'pointer-events-none absolute inset-x-0 top-0 z-10 flex h-8 items-center justify-between',
        button_previous: cn(
          buttonVariants({ variant: 'outline' }),
          'pointer-events-auto h-7 w-7 bg-white p-0 opacity-85 hover:opacity-100',
        ),
        button_next: cn(
          buttonVariants({ variant: 'outline' }),
          'pointer-events-auto h-7 w-7 bg-white p-0 opacity-85 hover:opacity-100',
        ),
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday:
          'w-8 rounded-md text-[11px] font-semibold text-muted-foreground text-center',
        weeks: 'mt-1 flex flex-col gap-1',
        week: 'flex w-full',
        day: 'relative h-8 w-8 p-0 text-center text-xs focus-within:relative focus-within:z-20',
        day_button: cn(
          buttonVariants({ variant: 'ghost' }),
          'h-8 w-8 p-0 font-normal aria-selected:opacity-100',
        ),
        selected:
          '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground [&>button]:font-semibold',
        today:
          '[&>button]:bg-accent [&>button]:text-accent-foreground [&>button]:font-semibold',
        outside:
          'text-muted-foreground/50 [&>button]:text-muted-foreground/50',
        disabled: 'text-muted-foreground opacity-40',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className: iconClass }) => {
          if (orientation === 'left') {
            return <ChevronLeft className={cn('h-4 w-4', iconClass)} />;
          }
          if (orientation === 'right') {
            return <ChevronRight className={cn('h-4 w-4', iconClass)} />;
          }
          if (orientation === 'up') {
            return <ChevronUp className={cn('h-3.5 w-3.5', iconClass)} />;
          }
          return <ChevronDown className={cn('h-3.5 w-3.5', iconClass)} />;
        },
      }}
      {...props}
    />
  );
}
Calendar.displayName = 'Calendar';

export { Calendar };
