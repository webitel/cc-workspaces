import { shallowMount } from '@vue/test-utils';
import { createStore } from 'vuex';

import KnowledgeBaseTab from '../knowledge-base-tab.vue';

const mountTab = (knowledge_base) =>
	shallowMount(KnowledgeBaseTab, {
		global: {
			plugins: [
				createStore({
					modules: {
						workspace: {
							namespaced: true,
							getters: {
								TASK_ON_WORKSPACE: () => ({
									variables: {
										knowledge_base,
									},
								}),
							},
						},
					},
				}),
			],
		},
	});

describe('KnowledgeBaseTab source', () => {
	it('shows a web url', () => {
		const frame = mountTab('https://example.test').find('iframe');

		expect(frame.attributes('src')).toBe('https://example.test');
	});

	it('does not render a frame for another scheme', () => {
		expect(mountTab('javascript:run()').find('iframe').exists()).toBe(false);
	});
});
