import { shallowMount } from '@vue/test-utils';
import dompurify from 'dompurify';

import ProcessingFormText from '../processing-form-text.vue';

describe('ProcessingFormText', () => {
	it('renders a component', () => {
		const wrapper = shallowMount(ProcessingFormText);
		expect(wrapper.isVisible()).toBe(true);
	});
});

describe('ProcessingFormText markdown', () => {
	it('cleans the markup produced by markdown', () => {
		const sanitize = vi.spyOn(dompurify, 'sanitize');

		shallowMount(ProcessingFormText, {
			props: {
				initialValue: '**bold**',
			},
		});

		expect(sanitize).toHaveBeenCalledWith(
			expect.stringContaining('<strong>bold</strong>'),
			{
				ADD_ATTR: [
					'target',
				],
			},
		);
		sanitize.mockRestore();
	});
});
