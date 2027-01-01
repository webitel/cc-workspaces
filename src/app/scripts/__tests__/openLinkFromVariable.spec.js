import openLinkFromVariable from '../openLinkFromVariable';

vi.mock('is-electron', () => ({
	default: () => false,
}));

describe('openLinkFromVariable', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.spyOn(window, 'open').mockImplementation(() => null);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	const open = (link) => {
		openLinkFromVariable({
			variables: {
				link,
			},
		});
		vi.runAllTimers();
	};

	it('opens a web link without an opener', () => {
		open('example.test/page');

		expect(window.open).toHaveBeenCalledWith(
			'https://example.test/page',
			'_blank',
			'noopener',
		);
	});

	it.each([
		'javascript:run()',
		'smb://example.test/share',
	])('does not open %s', (link) => {
		open(link);

		expect(window.open).not.toHaveBeenCalled();
	});
});
