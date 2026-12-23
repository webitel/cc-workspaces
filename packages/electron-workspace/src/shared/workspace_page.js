const ARGUMENT = '--workspace-url=';

const workspaceUrlArgument = (url) => `${ARGUMENT}${url}`;

const readWorkspaceUrl = (argv) =>
	argv.find((item) => item.startsWith(ARGUMENT))?.slice(ARGUMENT.length);

const isWorkspacePage = (pageUrl, workspaceUrl) => {
	try {
		const page = new URL(pageUrl);
		const workspace = new URL(workspaceUrl);
		if (
			![
				'http:',
				'https:',
			].includes(page.protocol)
		)
			return false;

		return (
			page.origin === workspace.origin ||
			(workspace.protocol === 'http:' &&
				page.protocol === 'https:' &&
				page.hostname === workspace.hostname)
		);
	} catch {
		return false;
	}
};

module.exports = {
	workspaceUrlArgument,
	readWorkspaceUrl,
	isWorkspacePage,
};
