import { shallowMount } from '@vue/test-utils';

import ProcessingFormIFrame from '../processing-form-i-frame.vue';

const getSource = (initialValue) =>
	shallowMount(ProcessingFormIFrame, {
		props: {
			initialValue,
		},
	})
		.find('iframe')
		.attributes('src');

describe('ProcessingFormIFrame source', () => {
	it('keeps a web url', () => {
		expect(getSource('https://example.test/page')).toBe(
			'https://example.test/page',
		);
	});

	it.each([
		'javascript:run()',
		'data:text/html,hello',
		'smb://example.test/share',
	])('leaves %s out', (url) => {
		expect(getSource(url)).toBeUndefined();
	});
});
