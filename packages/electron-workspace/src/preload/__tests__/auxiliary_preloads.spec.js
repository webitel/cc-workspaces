import Module, { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nodeRequire = createRequire(import.meta.url);

describe('auxiliary window preloads', () => {
	let listeners;
	let ipcRenderer;
	let contextBridge;
	let requested;

	const loadBridge = (name) => {
		const file = nodeRequire.resolve(`../${name}.js`);
		delete nodeRequire.cache[file];
		requested = [];
		nodeRequire(file);
		expect(contextBridge.exposeInMainWorld).toHaveBeenCalledTimes(1);
		const [key, api] = contextBridge.exposeInMainWorld.mock.calls[0];
		expect(key).toBe('webitelDesktop');
		return api;
	};

	const receive = (channel, data) => {
		for (const listener of listeners[channel] ?? []) {
			listener(
				{
					sender: ipcRenderer,
				},
				data,
			);
		}
	};

	beforeEach(() => {
		listeners = {};
		ipcRenderer = {
			send: vi.fn(),
			sendSync: vi.fn((channel) => (channel === 'get-lang' ? 'uk' : undefined)),
			on: vi.fn((channel, listener) => {
				listeners[channel] = [
					...(listeners[channel] ?? []),
					listener,
				];
			}),
			removeListener: vi.fn((channel, listener) => {
				listeners[channel] = listeners[channel].filter(
					(item) => item !== listener,
				);
			}),
		};
		contextBridge = {
			exposeInMainWorld: vi.fn(),
		};
		requested = [];

		const load = Module._load;
		vi.spyOn(Module, '_load').mockImplementation((request, parent, ...rest) => {
			if (parent?.filename?.includes('/preload/')) requested.push(request);
			if (request === 'electron')
				return {
					contextBridge,
					ipcRenderer,
				};
			return load(request, parent, ...rest);
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it.each([
		[
			'call',
			[
				'collapseWindow',
				'lang',
				'onDestroyNotification',
				'onShowCall',
				'sendCallAction',
				'toggleDevTools',
			],
		],
		[
			'disconnect',
			[
				'lang',
				'reconnect',
			],
		],
		[
			'load-config',
			[
				'lang',
				'onError',
				'openConfigFile',
			],
		],
	])(
		'%s exposes only its own methods and needs only electron',
		(name, keys) => {
			const api = loadBridge(name);

			expect(Object.keys(api).sort()).toEqual(keys);
			expect(api.lang).toBe('uk');
			expect(requested.filter((item) => !item.endsWith(`${name}.js`))).toEqual([
				'electron',
			]);
		},
	);

	it('call sends each command on its own channel', () => {
		const api = loadBridge('call');

		api.sendCallAction('answer');
		api.collapseWindow();
		api.toggleDevTools();

		expect(ipcRenderer.send.mock.calls).toEqual([
			[
				'call-action',
				'answer',
			],
			[
				'collaps-window',
			],
			[
				'open-close-DevTools',
			],
		]);
	});

	it('call passes the call data without the ipc event until unsubscribed', () => {
		const api = loadBridge('call');
		const onShow = vi.fn();
		const onDestroy = vi.fn();
		const stopShow = api.onShowCall(onShow);
		const stopDestroy = api.onDestroyNotification(onDestroy);
		const call = {
			id: '1',
		};

		receive('show-call', call);
		receive('destroy-notification');
		stopShow();
		stopDestroy();
		receive('show-call', call);
		receive('destroy-notification');

		expect(onShow.mock.calls).toEqual([
			[
				call,
			],
		]);
		expect(onDestroy.mock.calls).toEqual([
			[],
		]);
	});

	it('disconnect reloads the workspace and hides the popup', () => {
		loadBridge('disconnect').reconnect();

		expect(ipcRenderer.send.mock.calls).toEqual([
			[
				'reload-page',
			],
			[
				'hide-disconnect-popup',
			],
		]);
	});

	it('load-config opens the file dialog and passes errors as text', () => {
		const api = loadBridge('load-config');
		const onError = vi.fn();
		const stop = api.onError(onError);

		api.openConfigFile();
		receive('from-main', new Error('File Is Not Valid'));
		stop();
		receive('from-main', 'ignored');

		expect(ipcRenderer.send.mock.calls).toEqual([
			[
				'file-open',
			],
		]);
		expect(onError.mock.calls).toEqual([
			[
				'Error: File Is Not Valid',
			],
		]);
	});
});
