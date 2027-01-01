import getFileUrl from '../getFileUrl';

describe('getFileUrl', () => {
	afterEach(() => {
		localStorage.removeItem('access-token');
	});

	it('builds no url without a token', () => {
		expect(
			getFileUrl({
				id: '1',
			}),
		).toBe('');
	});

	it('encodes the id and the token', () => {
		localStorage.setItem('access-token', 'a&b');

		const url = getFileUrl({
			id: '1?x=2',
		});

		expect(url).toContain(
			'/storage/file/1%3Fx%3D2/download?access_token=a%26b',
		);
	});

	it('appends a plain source only', () => {
		localStorage.setItem('access-token', 'token');

		expect(
			getFileUrl({
				id: '1',
				type: 'audio/mp3; source=chat',
			}),
		).toContain('&source=chat');
		expect(
			getFileUrl({
				id: '1',
				type: 'x; source=chat&access_token=other',
			}),
		).not.toContain('source=');
	});
});
