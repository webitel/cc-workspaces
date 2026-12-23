const { contextBridge, ipcRenderer } = require('electron');
const sip = require('electron-sip');
const { connectWorkspace } = require('./workspace_adapter');
const { createWorkspaceBridge } = require('./workspace_bridge');
const {
	isWorkspacePage,
	readWorkspaceUrl,
} = require('../shared/workspace_page');

let conf;

ipcRenderer.invoke('get-userData-path').then((result) => {
	conf = result;
});

window.addEventListener('DOMContentLoaded', () => {
	if (isWorkspacePage(location.href, readWorkspaceUrl(process.argv))) {
		contextBridge.executeInMainWorld({
			func: connectWorkspace,
			args: [
				createWorkspaceBridge({
					ipcRenderer,
					SipClient: sip.SipClient,
					getConfig: () => conf,
				}),
			],
		});
	}
	try {
		localStorage.setItem('auto-refresh', 5000);
	} catch (e) {
		console.warn(
			'[workspace-preload] localStorage unavailable on',
			location.href,
			e,
		);
	}
	ipcRenderer.send('hide-disconnect-popup');
});

window.addEventListener(
	'keyup',
	(e) => {
		if (e.keyCode === 123) {
			ipcRenderer.send('open-close-DevTools');
		}
		if (e.keyCode === 116) {
			ipcRenderer.invoke('restart');
		}
	},
	true,
);

window.addEventListener('beforeunload', () => {
	ipcRenderer.send('destroy-notification-window');
});

ipcRenderer.on('from-main', (event, err = '') => {
	alert(err);
	console.error(err);
});
