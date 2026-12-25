import { shallowMount } from '@vue/test-utils';
import { createStore } from 'vuex';

import TheProcessingForm from '../the-processing-form.vue';

const mountForm = (view) =>
	shallowMount(TheProcessingForm, {
		props: {
			task: {
				attempt: {
					id: 1,
					form: {
						body: [
							{
								id: 'field',
								value: '',
								view,
							},
						],
						actions: [],
					},
				},
			},
		},
		global: {
			renderStubDefaultSlot: true,
			stubs: {
				ProcessingWrapper: {
					template: '<div><slot name="form" /></div>',
					methods: {},
				},
			},
			plugins: [
				createStore({
					modules: {
						workspace: {
							namespaced: true,
							getters: {
								IS_CALL_WORKSPACE: () => false,
							},
						},
						ui: {
							namespaced: true,
							modules: {
								now: {
									namespaced: true,
									state: {
										now: 0,
									},
								},
							},
						},
					},
				}),
			],
		},
	});

describe('TheProcessingForm view fields', () => {
	it('passes only the declared view fields to the component', () => {
		const html = mountForm({
			component: 'form-select-case-status',
			options: [],
			token: 'marker-token',
			serviceId: 'marker-service',
			onerror: 'run()',
			innerHTML: '<b>marker</b>',
		}).html();

		expect(html).toContain('form-case-status-select-stub');
		expect(html).not.toContain('marker');
		expect(html).not.toContain('onerror');
	});

	it.each([
		'img',
		'iframe',
		'constructor',
	])('does not render the unknown component %s', (component) => {
		const wrapper = mountForm({
			component,
			src: 'x',
			onerror: 'run()',
		});

		expect(wrapper.find(component).exists()).toBe(false);
		expect(wrapper.html()).not.toContain('onerror');
	});
});
