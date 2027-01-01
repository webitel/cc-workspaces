import { shallowMount } from '@vue/test-utils';

import CallViewVariables from '../CallViewVariables.vue';

const render = (value) =>
	shallowMount(CallViewVariables, {
		props: {
			variables: {
				note: value,
			},
		},
	});

describe('CallViewVariables markdown', () => {
	it.each([
		'![x](//example.test/x)',
		'![x](https://example.test/x.png)',
	])('renders no image for %s', (value) => {
		expect(render(value).find('img').exists()).toBe(false);
	});

	it('links only absolute web, mail and phone urls', () => {
		expect(render('[x](//example.test/x)').find('a').exists()).toBe(false);
		expect(render('https://example.test').find('a').exists()).toBe(true);
	});
});
