const { isAlive } = require('./window_utils');
const { isWebUrl } = require('./url_utils');

const ISOLATED_WEB_PREFERENCES = {
	nodeIntegration: false,
	contextIsolation: true,
	sandbox: true,
};

function isSamePage(value, pageUrl) {
	try {
		const target = new URL(value);
		const page = new URL(pageUrl);

		return target.origin === page.origin && target.pathname === page.pathname;
	} catch {
		return false;
	}
}

class SsoWindow {
	window = null;

	constructor(BrowserWindow, options = {}) {
		this.BrowserWindow = BrowserWindow;
		this.options = options;
	}

	open(startUrl, { parent, onComplete }) {
		this.close();

		const redirectUri = new URL(startUrl).searchParams.get('redirect_uri');
		const ssoWindow = new this.BrowserWindow({
			width: 1000,
			height: 760,
			autoHideMenuBar: true,
			title: 'Webitel',
			...this.options,
			parent,
			webPreferences: ISOLATED_WEB_PREFERENCES,
		});
		this.window = ssoWindow;

		ssoWindow.on('closed', () => {
			if (this.window === ssoWindow) this.window = null;
		});

		ssoWindow.webContents.setWindowOpenHandler(({ url }) =>
			isWebUrl(url)
				? {
						action: 'allow',
						overrideBrowserWindowOptions: {
							autoHideMenuBar: true,
							webPreferences: ISOLATED_WEB_PREFERENCES,
						},
					}
				: {
						action: 'deny',
					},
		);

		const completeOnReturn = (details) => {
			if (!details.isMainFrame || !isSamePage(details.url, redirectUri)) return;

			const { url } = details;
			details.preventDefault();
			setImmediate(() => {
				if (this.window !== ssoWindow) return;
				this.close();
				onComplete(url);
			});
		};
		ssoWindow.webContents.on('will-redirect', completeOnReturn);
		ssoWindow.webContents.on('will-navigate', completeOnReturn);

		ssoWindow.loadURL(startUrl).catch((err) => {
			if (err.code === 'ERR_ABORTED') return;
			console.warn('[sso] failed to load', err.code);
		});
	}

	close() {
		const ssoWindow = this.window;
		this.window = null;
		if (isAlive(ssoWindow)) ssoWindow.destroy();
	}
}

module.exports = SsoWindow;
