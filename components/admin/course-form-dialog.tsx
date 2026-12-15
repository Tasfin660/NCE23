'use client'

import { Button, Label, ListBox, Modal, Select } from '@heroui/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { createCourse, updateCourse } from '@/app/admin/actions/content'
import { useAction } from './feedback'
import { AdminTextField } from './fields'

export type CourseFormValues = {
	id?: string
	code: string
	name: string
	category: 'theory' | 'lab'
}

export function CourseFormDialog({
	isOpen,
	onOpenChange,
	initial
}: {
	isOpen: boolean
	onOpenChange: (open: boolean) => void
	initial?: CourseFormValues
}) {
	const router = useRouter()
	const { run, pending, errors } = useAction()
	const [category, setCategory] = useState<'theory' | 'lab'>(
		initial?.category ?? 'theory'
	)
	const editing = Boolean(initial?.id)

	async function handleSubmit(form: FormData) {
		form.set('category', category)
		const ok = await run(editing ? updateCourse : createCourse, form, {
			successMessage: editing ? 'Course updated' : 'Course created'
		})
		if (ok) {
			onOpenChange(false)
			router.refresh()
		}
	}

	return (
		<Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
			<Modal.Container>
				<Modal.Dialog>
					<Modal.CloseTrigger />
					<Modal.Header>
						<Modal.Heading>
							{editing ? 'Edit course' : 'New course'}
						</Modal.Heading>
					</Modal.Header>
					<Modal.Body>
						<form
							action={handleSubmit}
							className="flex flex-col gap-4"
							id="course-form">
							{initial?.id ? (
								<input name="id" type="hidden" value={initial.id} />
							) : null}
							<AdminTextField
								defaultValue={initial?.code ?? ''}
								error={errors.code}
								label="Course code"
								name="code"
								required
							/>
							<AdminTextField
								defaultValue={initial?.name ?? ''}
								error={errors.name}
								label="Course name"
								name="name"
								required
							/>
							<Select
								fullWidth
								variant="secondary"
								onSelectionChange={(key) => {
									if (key === 'theory' || key === 'lab') setCategory(key)
								}}
								selectedKey={category}>
								<Label>Category</Label>
								<Select.Trigger>
									<Select.Value />
									<Select.Indicator />
								</Select.Trigger>
								<Select.Popover className="border">
									<ListBox>
										<ListBox.Item id="theory" textValue="Theory">
											Theory
											<ListBox.ItemIndicator />
										</ListBox.Item>
										<ListBox.Item id="lab" textValue="Lab">
											Lab
											<ListBox.ItemIndicator />
										</ListBox.Item>
									</ListBox>
								</Select.Popover>
							</Select>
							{errors.category ? (
								<p className="text-danger text-xs">{errors.category}</p>
							) : null}
						</form>
					</Modal.Body>
					<Modal.Footer>
						<Button slot="close" variant="secondary">
							Cancel
						</Button>
						<Button form="course-form" isPending={pending} type="submit">
							{editing ? 'Save changes' : 'Create course'}
						</Button>
					</Modal.Footer>
				</Modal.Dialog>
			</Modal.Container>
		</Modal.Backdrop>
	)
}
