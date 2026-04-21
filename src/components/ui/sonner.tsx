'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner, ToasterProps } from 'sonner'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: 'group toast shadow-md font-sans',
          title: 'text-sm font-medium',
          description: 'text-xs text-muted-foreground',
          closeButton:
            '!bg-popover !text-foreground !border-border',
          error: '[&>[data-icon]]:text-red-500 !border-red-500/60',
          success: '[&>[data-icon]]:text-green-500 !border-green-500/60',
          warning: '[&>[data-icon]]:text-yellow-500 !border-yellow-500/60',
          info: '[&>[data-icon]]:text-blue-500 !border-blue-500/60',
        },
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
