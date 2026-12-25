import isElectron from 'is-electron';
import prependHttp from 'prepend-http';

import { isWebUrl } from './isWebUrl';

const openLinkFromVariable = (task) => {
	if (!task.variables?.link) return false;
	if (isElectron()) return false;
	const link = prependHttp(task.variables.link);
	if (!isWebUrl(link)) return false;
	return setTimeout(
		() => window.open(link, '_blank', 'noopener'),
		task.variables.link_open_timeout_sec * 1000 || 0,
	);
};

export default openLinkFromVariable;
