// temporary: verifies the coverage report from reusable-workflows@v2 (do not merge)
import basicSsl from '@vitejs/plugin-basic-ssl';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { VitePWA } from 'vite-plugin-pwa';
import vueDevtools from 'vite-plugin-vue-devtools';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { vite as vidstack } from 'vidstack/plugins';

export default ({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const isStagingEnv = env.VITE_STAGING_ENV === 'true';
	const { version: appVersion } = JSON.parse(
		readFileSync(resolve(__dirname, 'package.json'), 'utf-8'),
	);

	return defineConfig({
		base: '/workspace',
		define: {
			__APP_VERSION__: JSON.stringify(appVersion),
		},
		build: {
			sourcemap: isStagingEnv,
			minify: !isStagingEnv, // Disable minification for readable debugging
		},
		server: {
			// host: true,  // uncomment me to enable localhost access by IP (including from other devices in the network)
		},
		css: {
			preprocessorOptions: {
				scss: {
					api: 'modern',
				},
			},
		},
		resolve: {
			alias: {
				vue: '@vue/compat',
				'lodash/fp': 'lodash-es',
				lodash: 'lodash-es',
				'@': resolve(__dirname, 'src'),
			},
			dedupe: [
				'@vue/compat',
				'vidstack',
			],
		},
		optimizeDeps: {
			entries: [
				'index.html',
			], // avoid vite deps scanning for packages/electron-workspace
			include: [
				'clipboard-copy',
				'deep-equal',
				'deepmerge',
			],
		},
		plugins: [
			// basicSsl(),
			vue({
				template: {
					compilerOptions: {
						compatConfig: {
							MODE: 2,
							// avoid Vue2 compat v-model warnings
							COMPONENT_V_MODEL: false,
							// avoid warnings when using boolean attributes
							ATTR_FALSE_VALUE: false,
						},
						isCustomElement: (tag) => tag.startsWith('media-'),
					},
				},
			}),
			vueDevtools(),
			vidstack(),
			// https://www.npmjs.com/package/vite-plugin-node-polyfills
			nodePolyfills({
				// are needed for csv-parse
				include: [
					'buffer',
					'stream',
				],
				globals: {
					Buffer: true, // can also be 'build', 'dev', or false
				},
			}),
			// https://webitel.atlassian.net/browse/WTEL-4240
			VitePWA({
				registerType: 'autoUpdate',
				strategies: 'injectManifest',
				base: mode === 'development' ? 'workspace' : undefined,
				srcDir: 'src/app/serviceworker',
				filename: 'sw.js',
				injectRegister: 'inline',
				injectManifest: {
					enableWorkboxModulesLogs: false,
					maximumFileSizeToCacheInBytes: 100 * 1024 * 1024, // 100mb instead of 2mb
					// injectionPoint: undefined, // https://webitel.atlassian.net/browse/WTEL-5434
				},
				// workbox: {
				//   disableDevLogs: true,
				//   maximumFileSizeToCacheInBytes: 100 * 1024 * 1024, // 100mb instead of 2mb
				//   // maximumFileSizeToCacheInBytes: 13, // 100mb instead of 2mb
				// },
				devOptions: {
					enabled: true,
					type: 'module',
				},
				manifest: {
					icons: [
						{
							src: '/workspace/pwa-192x192.png',
							sizes: '144x144',
							type: 'image/png',
							purpose: 'any',
						},
						{
							src: '/workspace/pwa-192x192.png',
							sizes: '192x192',
							type: 'image/png',
							purpose: 'any',
						},
						{
							src: '/workspace/pwa-512x512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'any',
						},
						{
							src: '/workspace/pwa-maskable-192x192.png',
							sizes: '192x192',
							type: 'image/png',
							purpose: 'maskable',
						},
						{
							src: '/workspace/pwa-maskable-512x512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'maskable',
						},
					],
				},
			}),
		],
		test: {
			globals: true,
			coverage: {
				// without `include` Vitest only reports files imported by tests,
				// so untested files would be invisible instead of 0%
				include: [
					'src/**/*.{js,ts,vue}',
				],
				exclude: [
					'**/*.d.ts',
					'**/*.{test,spec,config}.*',
					'**/{__tests__,tests,test,e2e,gen,gen-wire,locale}/**',
				],
			},
			alias: {
				/**
				 * override the default alias vue -> vue/compat for dev and prod,
				 * which is creating 2 vue instances while running tests :(
				 */
				vue: 'vue',
				lodash: 'lodash-es',
			},
			server: {
				deps: {
					inline: [
						/@webitel\/.*/,
					],
				},
			},
			environment: 'happy-dom',
			setupFiles: [
				'./tests/config/config.js',
			],
		},
	});
};
