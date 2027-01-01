const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const { isAlive } = require('./window_utils');
const {
	isExternalUrl,
	isSameOrigin,
	isSameOriginSettingsUrl,
} = require('./url_utils');
const { guardMainFrameNavigation } = require('./navigation_guard');
const SsoWindow = require('./sso_window');

const SETTINGS_WINDOW_OPTIONS = {
	autoHideMenuBar: true,
	icon: path.join(app.getAppPath(), 'img/app-icon.png'),
	webPreferences: {
		nodeIntegration: false,
		contextIsolation: true,
		sandbox: true,
		preload: undefined,
	},
};

function restrictToOrigin(child, originUrl) {
	const openOutside = (url) => {
		if (isExternalUrl(url)) shell.openExternal(url);
	};

	child.webContents.setWindowOpenHandler(({ url }) => {
		openOutside(url);
		return {
			action: 'deny',
		};
	});

	child.webContents.on('will-navigate', (event, url) => {
		if (isSameOrigin(url, originUrl)) return;
		event.preventDefault();
		openOutside(url);
	});
}

class Workspace {
	window = null;
	navigationGuard = null;
	ssoWindow = new SsoWindow(BrowserWindow, {
		icon: path.join(app.getAppPath(), 'img/app-icon.png'),
	});

	createWindow(URL) {
		if (isAlive(this.window)) return;
		// the ref can hold a destroyed window whose 'closed' event never fired
		// (app.exit / OS teardown) — drop it so recreation proceeds
		this.window = null;
		this.window = new BrowserWindow({
			minWidth: 900,
			minHeight: 600,
			autoHideMenuBar: true,
			title: 'Webitel',
			name: 'workspace',
			icon: path.join(app.getAppPath(), 'img/app-icon.png'),
			webPreferences: {
				contextIsolation: false, // protect against prototype pollution
				enableRemoteModule: true,
				nodeIntegration: true,
				preload: path.join(__dirname, '../preload/workspace.js'),
			},
		});

		this.window.maximize();
		this.window.show();
		this.window.focus();
		//this.window.webContents.openDevTools()

		this.window.on('page-title-updated', (evt) => {
			evt.preventDefault();
		});

		this.window.webContents.setWindowOpenHandler(({ url }) => {
			if (isSameOriginSettingsUrl(url, this.window.webContents.getURL())) {
				return {
					action: 'allow',
					overrideBrowserWindowOptions: SETTINGS_WINDOW_OPTIONS,
				};
			}

			if (isExternalUrl(url)) {
				shell.openExternal(url);
			} else {
				console.warn('[workspace] blocked external open of', url);
			}

			return {
				action: 'deny',
			};
		});

		this.window.webContents.on('did-create-window', (child) => {
			restrictToOrigin(child, this.window.webContents.getURL());
		});

		this.navigationGuard = guardMainFrameNavigation(this.window.webContents, {
			onSsoStart: (url) => this.openSso(url),
			onExternal: (url) => shell.openExternal(url),
		});

		this.window.webContents.on('did-navigate', () => this.ssoWindow.close());

		this.loadServer(URL).catch(() => this.showLoadError());

		this.window.on('close', (event) => {
			// close if windows sleep
			if (!isAlive(this.window)) return;
			if (!this.window.doDestroy) {
				this.ssoWindow.close();
				this.window.hide();
				event.preventDefault();
			}
		});

		this.window.on('closed', () => {
			this.ssoWindow.close();
			this.window = null;
		});
	}

	loadServer(url) {
		this.ssoWindow.close();
		return this.navigationGuard.loadServer(url);
	}

	openSso(startUrl) {
		this.ssoWindow.open(startUrl, {
			parent: this.window,
			onComplete: (url) => {
				if (!isAlive(this.window)) return;
				this.window.loadURL(url).catch((err) => {
					if (err.code !== 'ERR_ABORTED') this.showLoadError();
				});
			},
		});
	}

	showLoadError() {
		// window may be destroyed/replaced while the URL was loading
		if (!isAlive(this.window)) return;
		const devUrl = process.env.ELECTRON_RENDERER_URL;
		if (devUrl) {
			this.window.loadURL(`${devUrl}/windows/err-message/index.html`);
		} else {
			this.window.loadFile(
				path.join(__dirname, '../renderer/windows/err-message/index.html'),
			);
		}
	}

	changeSIP(value) {
		if (isAlive(this.window)) {
			const str = `{'ON_SITE':true,'CLI':{'debug':false,'registerWebDevice':${value}}}`;
			this.window.webContents.executeJavaScript(
				`localStorage.setItem("CONFIG", "${str}");`,
				true,
			);
		}
	}

	changeLang(lang) {
		if (isAlive(this.window)) {
			this.window.webContents.executeJavaScript(
				`localStorage.setItem("lang", "${lang}");`,
				true,
			);
			// this.reload()
		}
	}

	updateWindow(ob) {
		if (!isAlive(this.window)) return;
		this.loadServer(ob.URL)
			.then(() => {
				app.relaunch({
					args: process.argv.slice(1).concat([
						'--relaunch',
					]),
				});
				app.exit(0);
			})
			.catch((err) => {
				if (!isAlive(this.window)) return;
				this.window.webContents.send('from-main', err);
			});
	}

	sandCallAction(call) {
		if (!isAlive(this.window)) return;
		this.window.webContents.send('call-action', call);
	}

	reload() {
		if (!isAlive(this.window)) return;
		this.window.webContents.reloadIgnoringCache();
	}
}

module.exports = Workspace;
