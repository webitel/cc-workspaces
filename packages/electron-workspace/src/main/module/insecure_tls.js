// off by default: a self-signed certificate belongs in the OS trust store
function applyInsecureTlsSwitches(conf, commandLine) {
	if (conf.insecure !== true) return;

	commandLine.appendSwitch('ignore-certificate-errors', 'true');
	commandLine.appendSwitch('allow-insecure-localhost', 'true');
}

function isInsecureTlsChanged(current, next) {
	return (current.insecure === true) !== (next.insecure === true);
}

module.exports = {
	applyInsecureTlsSwitches,
	isInsecureTlsChanged,
};
