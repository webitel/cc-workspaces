const CALL_LINK = /^wtel:(?:\/\/)?([\w+*#().-]{1,128})\/?$/i;

function parseCallLink(value) {
	const [, destination = ''] = CALL_LINK.exec(value) ?? [];

	return destination.replace(/[^0-9a-zA-Z+*#]/g, '') || null;
}

function findCallDestination(argv) {
	const link = argv.find((arg) => /^wtel:/i.test(arg));

	return link ? parseCallLink(link) : null;
}

module.exports = {
	parseCallLink,
	findCallDestination,
};
