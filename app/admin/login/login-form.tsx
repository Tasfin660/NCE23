'use client'

import {
	Alert,
	Button,
	FieldError,
	Input,
	Label,
	TextField
} from '@heroui/react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState, type FormEvent } from 'react'

export function LoginForm() {
	const router = useRouter()
	const searchParams = useSearchParams()
	const callbackUrl = searchParams.get('callbackUrl') ?? '/admin'

	const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const [error, setError] = useState<string | null>(null)
	const [pending, setPending] = useState(false)

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		setPending(true)
		setError(null)

		const result = await signIn('credentials', {
			email,
			password,
			redirect: false
		})

		if (result?.error) {
			setError('Invalid email or password.')
			setPending(false)
			return
		}

		router.replace(callbackUrl)
		router.refresh()
	}

	return (
		<form
			className="flex w-full flex-col gap-5"
			noValidate
			onSubmit={handleSubmit}>
			{error ? (
				<Alert status="danger">
					<Alert.Indicator />
					<Alert.Content>
						<Alert.Title>{error}</Alert.Title>
					</Alert.Content>
				</Alert>
			) : null}

			<TextField
				fullWidth
				isRequired
				variant="secondary"
				name="email"
				type="email"
				value={email}
				onChange={setEmail}>
				<Label>Email</Label>
				<Input autoComplete="username" placeholder="admin@example.com" />
				<FieldError>Enter your administrator email.</FieldError>
			</TextField>

			<TextField
				fullWidth
				isRequired
				variant="secondary"
				name="password"
				type="password"
				value={password}
				onChange={setPassword}>
				<Label>Password</Label>
				<Input autoComplete="current-password" placeholder="••••••••" />
				<FieldError>Enter your password.</FieldError>
			</TextField>

			<Button fullWidth isPending={pending} type="submit">
				Sign in
			</Button>
		</form>
	)
}
