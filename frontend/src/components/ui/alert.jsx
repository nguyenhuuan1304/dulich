import { cva } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5',
  {
    variants: {
      variant: {
        default: 'bg-slate-50/80 border-border text-muted-foreground',
        destructive: 'bg-red-50 border-red-200 text-red-700 font-medium',
        success: 'bg-emerald-50 border-emerald-200 text-emerald-800 font-medium',
        info: 'bg-sky-50 border-sky-200 text-sky-800',
        warning: 'bg-amber-50 border-amber-200 text-amber-800',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

const Alert = React.forwardRef(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
));
Alert.displayName = 'Alert';

export { Alert };
