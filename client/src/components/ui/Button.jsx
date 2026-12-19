import { forwardRef } from 'react';
import { cn } from '../../lib/utils';

// shadcn/ui-style button: one component, variants and sizes via props.
const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-hover shadow-[0_1px_2px_rgb(16_16_24/0.12),inset_0_1px_0_rgb(255_255_255/0.14)]',
  secondary: 'bg-panel text-fg border border-line shadow-card hover:bg-raised hover:border-line-strong',
  ghost: 'text-muted hover:text-fg hover:bg-hover',
  danger: 'bg-panel text-danger border border-danger/30 shadow-card hover:bg-danger/8 hover:border-danger/50',
};

const SIZES = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-8 px-3 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
  icon: 'h-8 w-8',
};

const Button = forwardRef(function Button({ variant = 'secondary', size = 'md', className, ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-md font-medium active:scale-[0.97]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  );
});

export default Button;
