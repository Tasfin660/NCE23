"use client";

import { Button, Label, ListBox, Modal, Select } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { createFolder, createResource, renameFolder, updateResource } from "@/app/admin/actions/content";
import type { AdminResource } from "@/lib/admin-queries";

import { useAction } from "./feedback";
import { AdminTextAreaField, AdminTextField } from "./fields";

function FormModal({
	isOpen,
	onOpenChange,
	title,
	formId,
	submitLabel,
	children,
	pending,
}: {
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	formId: string;
	submitLabel: string;
	children: React.ReactNode;
	pending: boolean;
}) {
	return (
		<Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
			<Modal.Container>
				<Modal.Dialog>
					<Modal.CloseTrigger />
					<Modal.Header>
						<Modal.Heading>{title}</Modal.Heading>
					</Modal.Header>
					<Modal.Body>{children}</Modal.Body>
					<Modal.Footer>
						<Button slot="close" variant="secondary">
							Cancel
						</Button>
						<Button form={formId} isPending={pending} type="submit">
							{submitLabel}
						</Button>
					</Modal.Footer>
				</Modal.Dialog>
			</Modal.Container>
		</Modal.Backdrop>
	);
}

export function FolderFormDialog({
	courseId,
	parentId,
	folder,
	isOpen,
	onOpenChange,
}: {
	courseId: string;
	parentId: string | null;
	folder: { id?: string; name?: string } | null;
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const router = useRouter();
	const { run, pending, errors } = useAction();
	const editing = Boolean(folder?.id);

	async function handleSubmit(form: FormData) {
		form.set("courseId", courseId);
		if (parentId) form.set("parentId", parentId);
		const ok = await run(editing ? renameFolder : createFolder, form, {
			successMessage: editing ? "Folder renamed" : "Folder created",
		});
		if (ok) {
			onOpenChange(false);
			router.refresh();
		}
	}

	return (
		<FormModal
			formId="folder-form"
			isOpen={isOpen}
			onOpenChange={onOpenChange}
			pending={pending}
			submitLabel={editing ? "Save" : "Create folder"}
			title={editing ? "Rename folder" : "New folder"}
		>
			<form action={handleSubmit} className="flex flex-col gap-4" id="folder-form">
				{folder?.id ? <input name="id" type="hidden" value={folder.id} /> : null}
				<AdminTextField
					defaultValue={folder?.name ?? ""}
					description={
						editing
							? undefined
							: parentId
								? "Created inside the folder you are viewing."
								: "Created at the top level of this course."
					}
					error={errors.name}
					label="Folder name"
					name="name"
					placeholder="Lecture slides"
					required
				/>
			</form>
		</FormModal>
	);
}

export function ResourceFormDialog({
	courseId,
	folderId,
	resource,
	isOpen,
	onOpenChange,
}: {
	courseId: string;
	folderId: string | null;
	resource?: AdminResource;
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const router = useRouter();
	const { run, pending, errors } = useAction();
	const editing = Boolean(resource?.id);
	const [kind, setKind] = useState<"file" | "link">(resource?.kind ?? "file");
	const [section, setSection] = useState<"general" | "a" | "b">(resource?.section ?? "general");

	async function handleSubmit(form: FormData) {
		form.set("courseId", courseId);
		form.set("kind", kind);
		form.set("section", section === "general" ? "" : section);
		if (folderId) form.set("folderId", folderId);
		const ok = await run(editing ? updateResource : createResource, form, {
			successMessage: editing ? "Resource updated" : "Resource added",
		});
		if (ok) {
			onOpenChange(false);
			router.refresh();
		}
	}

	return (
		<FormModal
			formId="resource-form"
			isOpen={isOpen}
			onOpenChange={onOpenChange}
			pending={pending}
			submitLabel={editing ? "Save changes" : "Add resource"}
			title={editing ? "Edit resource" : "Add resource"}
		>
			<form action={handleSubmit} className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto pr-1" id="resource-form">
				{resource?.id ? <input name="id" type="hidden" value={resource.id} /> : null}

				<AdminTextField
					defaultValue={resource?.title ?? ""}
					error={errors.title}
					label="Title"
					name="title"
					placeholder="Lecture 05 — Phase diagrams"
					required
				/>

				<div className="flex flex-col gap-1.5">
					<Label>Type</Label>
					<div className="flex gap-2">
						<Button
							size="sm"
							variant={kind === "file" ? "secondary" : "ghost"}
							onPress={() => setKind("file")}
						>
							File (MEGA)
						</Button>
						<Button
							size="sm"
							variant={kind === "link" ? "secondary" : "ghost"}
							onPress={() => setKind("link")}
						>
							External link
						</Button>
					</div>
				</div>

				<AdminTextField
					defaultValue={resource?.url ?? ""}
					error={errors.url}
					label={kind === "file" ? "MEGA URL" : "URL"}
					name="url"
					placeholder="https://mega.nz/file/..."
					required
					type="url"
				/>

				<AdminTextField
					defaultValue={resource?.fileType ?? ""}
					description={kind === "file" ? "Shown as metadata, e.g. PDF, Slides, Notes." : "Optional label, e.g. Video."}
					error={errors.fileType}
					label="File type"
					name="fileType"
					placeholder="PDF"
				/>

				<Select
					fullWidth
					onSelectionChange={(key) => {
						if (key === "general" || key === "a" || key === "b") setSection(key);
					}}
					selectedKey={section}
				>
					<Label>Section</Label>
					<Select.Trigger>
						<Select.Value />
						<Select.Indicator />
					</Select.Trigger>
					<Select.Popover>
						<ListBox>
							<ListBox.Item id="general" textValue="General">
								General (both sections)
								<ListBox.ItemIndicator />
							</ListBox.Item>
							<ListBox.Item id="a" textValue="Section A">
								Section A
								<ListBox.ItemIndicator />
							</ListBox.Item>
							<ListBox.Item id="b" textValue="Section B">
								Section B
								<ListBox.ItemIndicator />
							</ListBox.Item>
						</ListBox>
					</Select.Popover>
				</Select>

				<AdminTextAreaField
					defaultValue={resource?.description ?? ""}
					error={errors.description}
					label="Description"
					name="description"
					placeholder="Optional notes about this resource"
				/>

				<p className="text-muted text-xs">
					{kind === "file"
						? "Upload the file to MEGA first, then paste its share link here."
						: "Opens in a new tab for visitors."}
				</p>
			</form>
		</FormModal>
	);
}
