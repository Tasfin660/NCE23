'use client'

import { Moon, Sun } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { useTheme } from 'next-themes'

import { useHydrated } from '@/lib/use-hydrated'

export function ThemeToggle() {
	const hydrated = useHydrated()
	const { resolvedTheme, setTheme } = useTheme()

	const isDark = hydrated && resolvedTheme === 'dark'

	return (
		<Button
			isIconOnly
			aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
			size="sm"
			variant="ghost"
			onPress={() => setTheme(isDark ? 'light' : 'dark')}>
			{isDark ? (
				<Sun aria-hidden className="size-4" />
			) : (
				<Moon aria-hidden className="size-4" />
			)}
		</Button>
	)
}
