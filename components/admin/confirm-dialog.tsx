'use client'

import { TriangleExclamation } from '@gravity-ui/icons'
import { Button, Modal } from '@heroui/react'

/**
 * Explicit confirmation for destructive operations. The `consequences` copy is
 * required so cascade deletions are always described before the admin commits.
 */
export function ConfirmDialog({
	isOpen,
	onOpenChange,
	title,
	consequences,
	confirmLabel = 'Delete',
	onConfirm,
	pending = false
}: {
	isOpen: boolean
	onOpenChange: (open: boolean) => void
	title: string
	consequences: string
	confirmLabel?: string
	onConfirm: () => void
	pending?: boolean
}) {
	return (
		<Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
			<Modal.Container>
				<Modal.Dialog>
					<Modal.CloseTrigger />
					<Modal.Header>
						<Modal.Icon className="bg-danger-soft text-danger">
							<TriangleExclamation aria-hidden className="size-5" />
						</Modal.Icon>
						<Modal.Heading>{title}</Modal.Heading>
					</Modal.Header>
					<Modal.Body>
						<p className="text-muted text-sm">{consequences}</p>
					</Modal.Body>
					<Modal.Footer>
						<Button slot="close" variant="secondary">
							Cancel
						</Button>
						<Button isPending={pending} variant="danger" onPress={onConfirm}>
							{confirmLabel}
						</Button>
					</Modal.Footer>
				</Modal.Dialog>
			</Modal.Container>
		</Modal.Backdrop>
	)
}
