export default function ({ id, type }) {
	const token = localStorage.getItem('access-token');
	if (!token) return '';

	let link = `${import.meta.env.VITE_API_URL}/storage/file/${encodeURIComponent(id)}/download?access_token=${encodeURIComponent(token)}`;

	const source = type?.match(/source=[^;]+/)?.[0];
	if (source && /^source=[A-Za-z0-9_-]+$/.test(source)) {
		link = `${link}&${source}`;
	}

	return link;
}
