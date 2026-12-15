import { cn } from '@/lib/utils';

export function BrandLogo({ size = 40, className }) {
  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200/80',
        className,
      )}
    >
      <img
        src="/images/logo.png"
        alt="My Quy Nhơn Tourist"
        className="h-full w-full object-contain"
      />
    </div>
  );
}
