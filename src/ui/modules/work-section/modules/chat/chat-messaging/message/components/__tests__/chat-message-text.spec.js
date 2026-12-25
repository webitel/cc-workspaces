import { shallowMount } from '@vue/test-utils';
import dompurify from 'dompurify';

import ChatMessageText from '../chat-message-text.vue';

let text = {};

describe('ChatMessageText component', () => {
	beforeEach(() => {
		text = '';
	});

	it('renders a component', () => {
		const wrapper = shallowMount(ChatMessageText, {
			props: {
				text,
			},
		});
		expect(wrapper.exists()).toBe(true);
	});
	it('correctly computes message text', () => {
		const text = 'jest';

		const wrapper = shallowMount(ChatMessageText, {
			props: {
				text,
			},
		});
		expect(wrapper.vm.text).toBe(text);
	});
});

describe('ChatMessageText link schemes', () => {
	const render = (text) =>
		shallowMount(ChatMessageText, {
			props: {
				text,
			},
		}).html();

	it('leaves a non-web link as plain text', () => {
		const url = 'smb://attacker.test/share';
		const html = render(`look at ${url} please`);

		expect(html).not.toContain('<a');
		expect(html).toContain(url);
	});

	it('still links a web url', () => {
		expect(render('look at https://example.test/page please')).toContain('<a');
	});
});

describe('ChatMessageText markup', () => {
	const render = (text) =>
		shallowMount(ChatMessageText, {
			props: {
				text,
			},
		});

	it('keeps tags from the message as text', () => {
		const wrapper = render('<img src=x onerror=run()>');

		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.text()).toContain('<img src=x onerror=run()>');
	});

	it('drops direction controls', () => {
		const wrapper = render('see \u202Eexample\u2066.test');

		expect(wrapper.html()).not.toContain('\u202E');
		expect(wrapper.html()).not.toContain('\u2066');
	});

	it('allows only links and line breaks in the output', () => {
		const sanitize = vi.spyOn(dompurify, 'sanitize');

		render('https://example.test/page');

		expect(sanitize).toHaveBeenCalledWith(
			expect.stringContaining('rel="noopener noreferrer"'),
			{
				ALLOWED_TAGS: [
					'a',
					'br',
				],
				ALLOWED_ATTR: [
					'href',
					'target',
					'rel',
					'class',
				],
			},
		);
		sanitize.mockRestore();
	});
});
