const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('webitelDesktop', {
	lang: ipcRenderer.sendSync('get-lang'),
	openConfigFile: () => ipcRenderer.send('file-open'),
	onError: (handler) => {
		const listener = (_event, error = '') => handler(String(error));
		ipcRenderer.on('from-main', listener);
		return () => {
			ipcRenderer.removeListener('from-main', listener);
		};
	},
});
