import react from '@vitejs/plugin-react'
import { paraglideVitePlugin } from '@inlang/paraglide-js'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

// https://vitejs.dev/config/
export default defineConfig(async () => ({
	plugins: [
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/paraglide',
			emitTsDeclarations: true,
			strategy: ['localStorage', 'globalVariable', 'baseLocale'],
		}),
		react(),
		tailwindcss(),
		svgr({
			// allow import it as regular react component
			svgrOptions: { exportType: 'named', ref: true, svgo: false, titleProp: true },
			include: '**/*.svg',
		}),
	],

	// The modified version is built with VIBE_NO_UPDATER set: it never updates itself, so the
	// update settings are hidden too.
	define: {
		'import.meta.env.VIBE_NO_UPDATER': JSON.stringify(process.env.VIBE_NO_UPDATER ?? ''),
	},

	resolve: {
		alias: {
			'~': '/src',
		},
	},
	clearScreen: false,
	server: {
		port: 1420,
		strictPort: true,
		watch: {
			ignored: ['**/src-tauri/**'],
		},
	},
}))
