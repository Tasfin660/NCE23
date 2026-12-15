import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: 'NCE Resource Hub',
		short_name: 'NCE23',
		description:
			'Course materials for the Department of Nanomaterials and Ceramic Engineering, BUET.',
		start_url: '/',
		display: 'standalone',
		background_color: '#ffffff',
		theme_color: '#ffffff',
		icons: [
			{
				src: '/app-icons/icon-192.png',
				sizes: '192x192',
				type: 'image/png'
			},
			{
				src: '/app-icons/icon-512.png',
				sizes: '512x512',
				type: 'image/png'
			},
			{
				src: '/app-icons/icon-512-maskable.png',
				sizes: '512x512',
				type: 'image/png',
				purpose: 'maskable'
			}
		]
	}
}
