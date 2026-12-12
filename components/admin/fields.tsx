"use client";

import { Description, FieldError, Input, Label, TextArea, TextField } from "@heroui/react";

export function AdminTextField({
	name,
	label,
	defaultValue = "",
	required = false,
	type = "text",
	placeholder,
	description,
	error,
	autoComplete,
}: {
	name: string;
	label: string;
	defaultValue?: string;
	required?: boolean;
	type?: string;
	placeholder?: string;
	description?: string;
	error?: string;
	autoComplete?: string;
}) {
	return (
		<TextField
			fullWidth
			isInvalid={Boolean(error)}
			isRequired={required}
			name={name}
			type={type}
		>
			<Label>{label}</Label>
			<Input
				autoComplete={autoComplete}
				defaultValue={defaultValue}
				placeholder={placeholder}
			/>
			{error ? <FieldError>{error}</FieldError> : description ? <Description>{description}</Description> : null}
		</TextField>
	);
}

export function AdminTextAreaField({
	name,
	label,
	defaultValue = "",
	rows = 3,
	placeholder,
	error,
	description,
}: {
	name: string;
	label: string;
	defaultValue?: string;
	rows?: number;
	placeholder?: string;
	error?: string;
	description?: string;
}) {
	return (
		<TextField fullWidth isInvalid={Boolean(error)} name={name}>
			<Label>{label}</Label>
			<TextArea defaultValue={defaultValue} placeholder={placeholder} rows={rows} />
			{error ? <FieldError>{error}</FieldError> : description ? <Description>{description}</Description> : null}
		</TextField>
	);
}
