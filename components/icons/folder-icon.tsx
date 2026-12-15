export default function FolderIcon(props: React.SVGProps<SVGSVGElement>) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			aria-hidden="true"
			fill="currentColor"
			viewBox="0 0 24 24"
			width="1em"
			height="1em"
			{...props}>
			<path d="M0 0h24v24H0z" fill="none" />
			<path
				fill="currentColor"
				d="M12.414 5H19a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h5c.265 0 .52.105.707.293Z"
			/>
		</svg>
	)
}
