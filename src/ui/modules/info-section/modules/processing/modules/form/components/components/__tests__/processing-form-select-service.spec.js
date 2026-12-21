import { flushPromises, mount } from '@vue/test-utils';
import { ServiceCatalogsAPI } from '@webitel/api-services/api';

import ProcessingFormSelectService from '../processing-form-select-service.vue';

vi.mock('@webitel/api-services/api', async (importOriginal) => ({
	...(await importOriginal()),
	ServiceCatalogsAPI: {
		getList: vi.fn(),
	},
}));

const catalogs = [
	{
		id: '1',
		name: 'Catalog',
		service: [
			{
				id: '10',
				name: 'Service',
				service: [
					{
						id: '433',
						name: 'Sub-service',
					},
				],
			},
		],
	},
];

const WtTreeStub = {
	name: 'WtTree',
	props: [
		'modelValue',
	],
	emits: [
		'update:modelValue',
	],
	template: '<div class="wt-tree-stub" />',
};

const mountField = async (value) => {
	const wrapper = mount(ProcessingFormSelectService, {
		props: {
			value,
		},
		attrs: {
			table: {
				defaultCollapsed: false,
				headerTitle: 'Pick a service',
			},
		},
		global: {
			stubs: {
				'wt-tree': WtTreeStub,
				'wt-expansion-panel': {
					template: '<div><slot name="title" /><slot /></div>',
				},
				'wt-search-bar': true,
				'wt-loader': true,
				'wt-icon': true,
				'wt-icon-btn': true,
			},
			directives: {
				tooltip: {},
			},
		},
	});
	await flushPromises();
	return wrapper;
};

const title = (wrapper) =>
	wrapper.find('.form-select-service__title span').text();
const treeValue = (wrapper) =>
	wrapper.findComponent(WtTreeStub).props('modelValue');

describe('ProcessingFormSelectService', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		ServiceCatalogsAPI.getList.mockResolvedValue({
			items: catalogs,
		});
	});

	it('emits the picked id and shows its path once the form value takes it', async () => {
		const wrapper = await mountField('');

		wrapper.findComponent(WtTreeStub).vm.$emit('update:modelValue', '433');
		expect(wrapper.emitted('input')).toEqual([
			[
				'433',
			],
		]);

		await wrapper.setProps({
			value: '433',
		});
		expect(treeValue(wrapper)).toBe('433');
		expect(title(wrapper)).toBe('Catalog / Service / Sub-service');
	});

	it('drops the previous pick when the next task brings an empty value', async () => {
		const wrapper = await mountField('');
		wrapper.findComponent(WtTreeStub).vm.$emit('update:modelValue', '433');
		await wrapper.setProps({
			value: '433',
		});

		await wrapper.setProps({
			value: '',
		});

		expect(treeValue(wrapper)).toBeNull();
		expect(title(wrapper)).toBe('Pick a service');
	});

	it('rebuilds the tree for the next attempt', async () => {
		const wrapper = await mountField('');
		await wrapper.setProps({
			attemptId: 1,
		});
		const firstTree = wrapper.findComponent(WtTreeStub).vm;

		await wrapper.setProps({
			attemptId: 2,
		});

		expect(wrapper.findComponent(WtTreeStub).vm).not.toBe(firstTree);
		expect(ServiceCatalogsAPI.getList).toHaveBeenCalledTimes(1);
	});

	it('takes the id from a seeded service record', async () => {
		const wrapper = await mountField({
			id: '433',
			name: 'Sub-service',
		});

		expect(treeValue(wrapper)).toBe('433');
	});

	it('falls back to the default title for an id the tree does not have', async () => {
		const wrapper = await mountField('');

		await wrapper.setProps({
			value: '999',
		});

		expect(treeValue(wrapper)).toBe('999');
		expect(title(wrapper)).toBe('Pick a service');
	});
});
