const { isExternalUrl } = require('./url_utils');

function limitExternalProtocols(session) {
	session.setPermissionRequestHandler(
		(webContents, permission, callback, details) => {
			callback(
				permission !== 'openExternal' || isExternalUrl(details.externalURL),
			);
		},
	);
}

module.exports = {
	limitExternalProtocols,
};
