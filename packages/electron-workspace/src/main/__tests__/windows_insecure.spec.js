import Module from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const URL_VALUE = 'https://example.webitel.com/workspace/';

const createWindowClass = () =>
	class {
		window = null;
		createWindow = vi.fn();
		hide = vi.fn();
	};

describe('WebitelWindows restartWorkspace', () => {
	let app;
	let writeConfig;
	let win;

	const openWorkspace = (loadURL) => {
		win.workspace.loadServer = loadURL;
		win.workspace.window = {
			loadURL,
			webContents: {
				send: vi.fn(),
			},
		};
	};

	beforeEach(async () => {
		app = {
			relaunch: vi.fn(),
			exit: vi.fn(),
		};
		writeConfig = vi.fn();

		const stubs = {
			electron: {
				app,
			},
			'../shared/localStore': class {},
			'../shared/config': {
				config: () => ({
					URL: URL_VALUE,
				}),
			},
			'./module/webitel_config': class {
				writeConfig = writeConfig;
			},
			'./module/webitel_workspace': createWindowClass(),
			'./module/webitel_load_config': createWindowClass(),
			'./module/webitel_call_notification': createWindowClass(),
			'./module/webitel_disconnect_notification': createWindowClass(),
			'./module/window_utils': {
				isAlive: Boolean,
			},
		};
		const load = Module._load;
		vi.spyOn(Module, '_load').mockImplementation((request, ...rest) =>
			Object.hasOwn(stubs, request) ? stubs[request] : load(request, ...rest),
		);
		vi.resetModules();
		const { default: WebitelWindows } = await import('../windows');
		win = new WebitelWindows();
	});

	afterEach(() => vi.restoreAllMocks());

	it.each([
		true,
		false,
	])('saves the config and restarts when insecure changes (workspace open: %s)', (isOpen) => {
		const loadURL = vi.fn();
		if (isOpen) openWorkspace(loadURL);

		win.restartWorkspace({
			URL: URL_VALUE,
			insecure: true,
		});

		expect(writeConfig).toHaveBeenCalledOnce();
		expect(app.relaunch).toHaveBeenCalledOnce();
		expect(app.exit).toHaveBeenCalledWith(0);
		expect(writeConfig.mock.invocationCallOrder[0]).toBeLessThan(
			app.relaunch.mock.invocationCallOrder[0],
		);
		expect(loadURL).not.toHaveBeenCalled();
		expect(win.workspace.createWindow).not.toHaveBeenCalled();
	});

	it('loads the url before saving when insecure stays the same', async () => {
		let finishLoading;
		openWorkspace(
			vi.fn(
				() =>
					new Promise((resolve) => {
						finishLoading = resolve;
					}),
			),
		);

		win.restartWorkspace({
			URL: URL_VALUE,
		});

		expect(win.workspace.window.loadURL).toHaveBeenCalledWith(URL_VALUE);
		expect(writeConfig).not.toHaveBeenCalled();

		finishLoading();
		await vi.waitFor(() => expect(app.exit).toHaveBeenCalledWith(0));
		expect(writeConfig).toHaveBeenCalledOnce();
	});

	it('opens the workspace without a restart on first run when insecure stays the same', () => {
		win.restartWorkspace({
			URL: URL_VALUE,
		});

		expect(writeConfig).toHaveBeenCalledOnce();
		expect(win.workspace.createWindow).toHaveBeenCalledOnce();
		expect(app.relaunch).not.toHaveBeenCalled();
	});

	it('saves nothing for an invalid url when the workspace is open', async () => {
		openWorkspace(vi.fn().mockRejectedValue(new Error('ERR_INVALID_URL')));

		win.restartWorkspace({
			URL: 'not a url',
			insecure: true,
		});

		await vi.waitFor(() =>
			expect(win.workspace.window.webContents.send).toHaveBeenCalled(),
		);
		expect(writeConfig).not.toHaveBeenCalled();
		expect(app.relaunch).not.toHaveBeenCalled();
	});

	it('saves nothing for an invalid url on first run', () => {
		const send = vi.fn();
		win.loadConfig.window = {
			webContents: {
				send,
			},
		};

		win.restartWorkspace({
			URL: 'not a url',
			insecure: true,
		});

		expect(send).toHaveBeenCalledWith('from-main', 'URL Is Not Valid');
		expect(writeConfig).not.toHaveBeenCalled();
		expect(app.relaunch).not.toHaveBeenCalled();
	});
});
