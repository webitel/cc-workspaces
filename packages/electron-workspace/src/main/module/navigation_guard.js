const { isExternalUrl, isSameOrigin, isWebUrl } = require('./url_utils');

const SSO_START_PATH = /\/login\/[^/]+\/?$/;

function isSsoStartUrl(value, workspaceUrl) {
	if (!isSameOrigin(value, workspaceUrl)) return false;

	const { pathname, searchParams } = new URL(value);

	return (
		SSO_START_PATH.test(pathname) &&
		isSameOrigin(searchParams.get('redirect_uri'), workspaceUrl)
	);
}

function guardMainFrameNavigation(webContents, { onSsoStart, onExternal }) {
	let workspaceUrl = null;
	let serverLoad = null;

	const block = (details) => {
		details.preventDefault();
		console.warn('[workspace] blocked navigation to', details.url);
	};

	webContents.on('will-navigate', (details) => {
		if (!details.isMainFrame) return;

		if (isSsoStartUrl(details.url, workspaceUrl)) {
			details.preventDefault();
			onSsoStart(details.url);
			return;
		}

		if (isSameOrigin(details.url, workspaceUrl)) return;

		block(details);
		if (workspaceUrl && isExternalUrl(details.url)) onExternal(details.url);
	});

	webContents.on('will-redirect', (details) => {
		if (!details.isMainFrame) return;
		if (serverLoad && isWebUrl(details.url)) return;
		if (!isSameOrigin(details.url, workspaceUrl)) block(details);
	});

	webContents.on('did-navigate', (_event, url) => {
		workspaceUrl = isWebUrl(url) ? url : null;
		serverLoad = null;
	});

	return {
		loadServer(url) {
			const load = webContents.loadURL(url);
			serverLoad = load;

			return load.finally(() => {
				if (serverLoad === load) serverLoad = null;
			});
		},
	};
}

module.exports = {
	guardMainFrameNavigation,
	isSsoStartUrl,
};
