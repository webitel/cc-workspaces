const { contextBridge, ipcRenderer } = require('electron');

const subscribe = (channel, handler) => {
	const listener = (_event, data) => handler(data);
	ipcRenderer.on(channel, listener);
	return () => {
		ipcRenderer.removeListener(channel, listener);
	};
};

contextBridge.exposeInMainWorld('webitelDesktop', {
	lang: ipcRenderer.sendSync('get-lang'),
	sendCallAction: (action) => ipcRenderer.send('call-action', action),
	collapseWindow: () => ipcRenderer.send('collaps-window'),
	toggleDevTools: () => ipcRenderer.send('open-close-DevTools'),
	onShowCall: (handler) => subscribe('show-call', handler),
	onDestroyNotification: (handler) =>
		subscribe('destroy-notification', () => handler()),
});
