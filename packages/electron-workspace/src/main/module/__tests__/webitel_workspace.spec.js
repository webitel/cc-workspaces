import { EventEmitter } from 'node:events';
import Module, { createRequire } from 'node:module';
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';

const ORIGIN = 'https://example.test';
const WORKSPACE = `${ORIGIN}/workspace/`;
const LOGIN_PAGE = `${ORIGIN}/app/auth/`;
const SSO_START = `${ORIGIN}/api/login/xAdu3fgb5q89?redirect_uri=${encodeURIComponent(LOGIN_PAGE)}`;

const windows = [];
const loadPage = vi.fn(() => Promise.resolve());

class FakeBrowserWindow extends EventEmitter {
	destroyed = false;
	maximize = vi.fn();
	show = vi.fn();
	focus = vi.fn();
	hide = vi.fn();
	loadFile = vi.fn();

	constructor(options) {
		super();
		this.options = options;
		this.webContents = Object.assign(new EventEmitter(), {
			setWindowOpenHandler: vi.fn(),
			getURL: () => WORKSPACE,
			send: vi.fn(),
			loadURL: vi.fn(loadPage),
		});
		windows.push(this);
	}

	loadURL(url) {
		return this.webContents.loadURL(url);
	}

	isDestroyed() {
		return this.destroyed;
	}

	destroy() {
		this.destroyed = true;
		this.emit('closed');
	}

	go(event, url) {
		const details = {
			url,
			isMainFrame: true,
			preventDefault: vi.fn(),
		};
		this.webContents.emit(event, details, url);
		return details.preventDefault;
	}
}

const electron = {
	app: {
		getAppPath: () => '/app',
		relaunch: vi.fn(),
		exit: vi.fn(),
	},
	BrowserWindow: FakeBrowserWindow,
	shell: {
		openExternal: vi.fn(),
	},
};

const originalLoad = Module._load;
let Workspace;

beforeAll(() => {
	Module._load = function load(request, ...args) {
		if (request === 'electron') return electron;
		return originalLoad.call(this, request, ...args);
	};
	Workspace = createRequire(import.meta.url)('../webitel_workspace');
});

afterAll(() => {
	Module._load = originalLoad;
});

describe('Workspace', () => {
	let workspace;
	let mainWindow;

	beforeEach(() => {
		windows.length = 0;
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		workspace = new Workspace();
		workspace.createWindow(WORKSPACE);
		[mainWindow] = windows;
		mainWindow.go('did-navigate', WORKSPACE);
	});

	const startSso = () => {
		mainWindow.go('will-navigate', SSO_START);
		return windows.at(-1);
	};

	it('runs SSO in a separate window and returns to the main one', async () => {
		const ssoWindow = startSso();

		expect(ssoWindow).not.toBe(mainWindow);
		expect(ssoWindow.options.parent).toBe(mainWindow);

		ssoWindow.go('will-redirect', `${LOGIN_PAGE}?error=denied`);
		await vi.waitFor(() =>
			expect(mainWindow.webContents.loadURL).toHaveBeenLastCalledWith(
				`${LOGIN_PAGE}?error=denied`,
			),
		);
		expect(ssoWindow.destroyed).toBe(true);
	});

	it.each([
		[
			'ERR_ABORTED',
			0,
		],
		[
			'ERR_CONNECTION_REFUSED',
			1,
		],
	])('on %s after SSO shows the error page %i times', async (code, times) => {
		const ssoWindow = startSso();
		mainWindow.webContents.loadURL.mockRejectedValueOnce(
			Object.assign(new Error(code), {
				code,
			}),
		);

		ssoWindow.go('will-redirect', LOGIN_PAGE);
		await vi.waitFor(() =>
			expect(mainWindow.webContents.loadURL).toHaveBeenLastCalledWith(
				LOGIN_PAGE,
			),
		);
		await new Promise((resolve) => setImmediate(resolve));

		expect(mainWindow.loadFile).toHaveBeenCalledTimes(times);
	});

	it('drops the unfinished SSO when the user logs in from the main window', async () => {
		mainWindow.go('did-navigate', LOGIN_PAGE);
		const ssoWindow = startSso();
		const loadsBefore = mainWindow.webContents.loadURL.mock.calls.length;

		mainWindow.go('did-navigate', WORKSPACE);
		expect(ssoWindow.destroyed).toBe(true);

		ssoWindow.go('will-redirect', `${LOGIN_PAGE}?error=denied`);
		await new Promise((resolve) => setImmediate(resolve));

		expect(mainWindow.webContents.loadURL).toHaveBeenCalledTimes(loadsBefore);
	});

	it('ignores an SSO return that was already on its way when the user logged in', async () => {
		mainWindow.go('did-navigate', LOGIN_PAGE);
		const ssoWindow = startSso();
		const loadsBefore = mainWindow.webContents.loadURL.mock.calls.length;

		ssoWindow.go('will-redirect', LOGIN_PAGE);
		mainWindow.go('did-navigate', WORKSPACE);
		await new Promise((resolve) => setImmediate(resolve));

		expect(mainWindow.webContents.loadURL).toHaveBeenCalledTimes(loadsBefore);
	});

	it('shows the error page when the first load fails', async () => {
		loadPage.mockRejectedValueOnce(new Error('ERR_CONNECTION_REFUSED'));

		new Workspace().createWindow(WORKSPACE);
		const failedWindow = windows.at(-1);

		await vi.waitFor(() =>
			expect(failedWindow.loadFile).toHaveBeenCalledExactlyOnceWith(
				expect.stringContaining('err-message'),
			),
		);
		expect(mainWindow.loadFile).not.toHaveBeenCalled();
	});

	it('accepts the redirect of a server set through updateWindow', async () => {
		workspace.updateWindow({
			URL: 'http://new.example.test/workspace/',
		});

		expect(mainWindow.webContents.loadURL).toHaveBeenLastCalledWith(
			'http://new.example.test/workspace/',
		);
		expect(
			mainWindow.go('will-redirect', 'https://new.example.test/workspace/'),
		).not.toHaveBeenCalled();
		await vi.waitFor(() => expect(electron.app.exit).toHaveBeenCalledWith(0));
	});

	it('closes the SSO window when the main one is hidden to the tray', () => {
		const ssoWindow = startSso();

		mainWindow.emit('close', {
			preventDefault: vi.fn(),
		});

		expect(mainWindow.hide).toHaveBeenCalled();
		expect(ssoWindow.destroyed).toBe(true);
	});

	it('closes the SSO window together with the main one', () => {
		const ssoWindow = startSso();

		mainWindow.destroy();

		expect(ssoWindow.destroyed).toBe(true);
	});

	it('moves to a new server and drops the unfinished SSO', async () => {
		const ssoWindow = startSso();
		const server = 'https://new.example.test/workspace/';

		const load = workspace.loadServer(server);
		mainWindow.go('did-navigate', server);
		await load;

		expect(ssoWindow.destroyed).toBe(true);
		expect(
			mainWindow.go('will-navigate', 'https://new.example.test/app/auth/'),
		).not.toHaveBeenCalled();
		expect(mainWindow.go('will-navigate', LOGIN_PAGE)).toHaveBeenCalled();
	});
});
