const path = require('path');

const isolatedWebPreferences = (preload) => ({
	contextIsolation: true,
	nodeIntegration: false,
	sandbox: true,
	preload: path.join(__dirname, `../preload/${preload}.js`),
});

module.exports = {
	isolatedWebPreferences,
};
