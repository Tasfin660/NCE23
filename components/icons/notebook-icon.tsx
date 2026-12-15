export default function NotebookIcon(props: React.SVGProps<SVGSVGElement>) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			aria-hidden="true"
			fill="currentColor"
			viewBox="0 0 48 48"
			width="1em"
			height="1em"
			{...props}>
			<path d="M0 0h48v48H0z" fill="none" />
			<defs>
				<mask id="SVGvIAeWcvK">
					<g fill="none" strokeLinejoin="round" strokeWidth="4">
						<path
							fill="#fff"
							stroke="#fff"
							d="M8 6a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v36a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z"
						/>
						<path
							stroke="#000"
							strokeLinecap="round"
							d="M16 4v40m8-32h8m-8 8h8"
						/>
						<path stroke="#fff" strokeLinecap="round" d="M10 4h12M10 44h12" />
					</g>
				</mask>
			</defs>
			<path fill="currentColor" d="M0 0h48v48H0z" mask="url(#SVGvIAeWcvK)" />
		</svg>
	)
}
