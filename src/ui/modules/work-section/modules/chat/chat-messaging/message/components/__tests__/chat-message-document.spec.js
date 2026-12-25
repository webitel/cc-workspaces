import { shallowMount } from '@vue/test-utils';

import ChatMessageDocument from '../chat-message-document.vue';

let file = {};
let type = '';

describe('ChatMessageDocument component', () => {
	beforeEach(() => {
		file = {};
		type = '';
	});

	it('renders a component', () => {
		const wrapper = shallowMount(ChatMessageDocument, {
			props: {
				file,
				type,
			},
		});
		expect(wrapper.exists()).toBe(true);
	});

	it('correctly computes message document', () => {
		file = {
			id: '123',
		};
		type = '';

		const wrapper = shallowMount(ChatMessageDocument, {
			props: {
				file,
				type,
			},
		});
		expect(wrapper.vm.document).toEqual(file);
	});

	it('file download function creates "a" element', () => {
		file = {
			id: '123',
			url: 'example.com',
			name: 'jest',
		};
		type = 'file/pdf';

		const link = {
			click: vi.fn(),
		};

		const wrapper = shallowMount(ChatMessageDocument, {
			props: {
				file,
				type,
			},
		});
		vi.spyOn(document, 'createElement').mockImplementation(() => link);
		wrapper.vm.downloadDocument();
		expect(link.click).toHaveBeenCalled();
		expect(link.href).toBe(file.url);
		expect(link.download).toBe(file.name);
	});
});

describe('ChatMessageDocument download url', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('does not download a data url', () => {
		const wrapper = shallowMount(ChatMessageDocument, {
			props: {
				file: {
					url: 'data:text/html,hello',
					name: 'jest',
				},
				type: 'file/pdf',
			},
		});
		const createElement = vi.spyOn(document, 'createElement');

		wrapper.vm.downloadDocument();

		expect(createElement).not.toHaveBeenCalled();
	});

	it('shows the file name without direction controls', () => {
		const wrapper = shallowMount(ChatMessageDocument, {
			props: {
				file: {
					url: 'https://example.test/file',
					name: 'report\u202Efdp.txt',
				},
				type: 'file/pdf',
			},
		});

		expect(wrapper.text()).toContain('reportfdp.txt');
		expect(wrapper.text()).not.toContain('\u202E');
	});
});
