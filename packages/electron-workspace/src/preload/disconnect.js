const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('webitelDesktop', {
	lang: ipcRenderer.sendSync('get-lang'),
	reconnect: () => {
		ipcRenderer.send('reload-page');
		ipcRenderer.send('hide-disconnect-popup');
	},
});
