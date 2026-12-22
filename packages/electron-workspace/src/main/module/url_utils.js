const EXTERNAL_PROTOCOLS = [
	'http:',
	'https:',
	'mailto:',
	'tel:',
];

// shell.openExternal hands any other scheme (smb:, file:) to the OS; http: stays for on-prem
function isExternalUrl(value) {
	try {
		const { protocol } = new URL(value);

		return EXTERNAL_PROTOCOLS.includes(protocol);
	} catch {
		return false;
	}
}

function isWebUrl(value) {
	return /^https?:/i.test(value);
}

const SETTINGS_PATH = '/settings';

function isSameOriginSettingsUrl(value, workspaceUrl) {
	try {
		const target = new URL(value);
		const workspace = new URL(workspaceUrl);

		return (
			target.origin === workspace.origin &&
			(target.pathname === SETTINGS_PATH ||
				target.pathname.startsWith(`${SETTINGS_PATH}/`))
		);
	} catch {
		return false;
	}
}

function isSameOrigin(value, baseUrl) {
	try {
		return new URL(value).origin === new URL(baseUrl).origin;
	} catch {
		return false;
	}
}

module.exports = {
	isExternalUrl,
	isWebUrl,
	isSameOriginSettingsUrl,
	isSameOrigin,
};
