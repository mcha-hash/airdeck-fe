'use client'

import { useEffect } from 'react'
import { useTheme } from 'next-themes'
import { Toaster as Sonner, ToasterProps } from 'sonner'
import { installToastHistoryCapture } from '@/lib/toast-history'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  // 앱 전역 토스트 캡처 1회 설치 (헤더 벨 팝오버 히스토리용).
  useEffect(() => {
    installToastHistoryCapture()
  }, [])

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
          // 상태색은 시맨틱 토큰 사용 — 토큰이 .dark 에서 재정의되므로 dark: variant 불필요.
          // border 의 ! 는 sonner 기본 --normal-border 를 덮기 위해 유지.
          error: '[&>[data-icon]]:text-destructive !border-destructive/60',
          success: '[&>[data-icon]]:text-success !border-success/60',
          warning: '[&>[data-icon]]:text-warning !border-warning/60',
          info: '[&>[data-icon]]:text-info !border-info/60',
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
