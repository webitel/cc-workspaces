import { shallowMount } from '@vue/test-utils';

import LinkTableContent from '../link-table-content.vue';

describe('LinkTableContent', () => {
	it('links web urls and shows the rest as text', () => {
		const links = shallowMount(LinkTableContent, {
			props: {
				value: [
					'https://example.test',
					'javascript:run()',
				],
			},
		}).findAll('a');

		expect(links[0].attributes('href')).toBe('https://example.test');
		expect(links[1].attributes('href')).toBeUndefined();
		expect(links[1].text()).toBe('javascript:run()');
	});
});
