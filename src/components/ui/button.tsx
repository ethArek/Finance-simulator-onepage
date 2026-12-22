import type { ComponentProps } from 'react'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/utils/cn'
const buttonVariants = cva(
  'btn inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      variant: {
        default: 'primary',
        outline: 'outline-button',
        ghost: 'ghost',
        destructive: 'destructive',
      },
      size: { default: 'px-4', icon: 'min-w-[44px] min-h-[44px] shrink-0' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />
}
export function IconButton({
  label,
  children,
  ...rest
}: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Button size="icon" variant="ghost" title={label} aria-label={label} {...rest}>
      {children}
    </Button>
  )
}
