import { mount, shallowMount } from '@vue/test-utils';
import { createPinia } from 'pinia';

import ContactLookupItem from '../contact-lookup-item.vue';

const getMountPlugins = () => [
	createPinia(),
];

describe('ContactLookupItem', () => {
	it('renders a component', () => {
		const item = {
			name: {},
			phones: {
				data: [],
			},
			id: 'vi',
		};
		const wrapper = shallowMount(ContactLookupItem, {
			props: {
				item,
			},
			global: {
				plugins: getMountPlugins(),
			},
		});
		expect(wrapper.exists()).toBe(true);
	});

	it('correctly emits call event with phone number when there is only one phone', () => {
		const phone = {
			number: 'vi ',
		};
		const item = {
			name: {},
			phones: {
				data: [
					phone,
				],
			},
			id: 'vi',
		};

		const wrapper = mount(ContactLookupItem, {
			shallow: true,
			props: {
				item,
			},
			global: {
				stubs: {
					LookupItem: false,
					LookupItemWrapper: false,
					WtButton: false,
				},
				plugins: getMountPlugins(),
			},
		});

		wrapper
			.findComponent({
				name: 'WtButton',
			})
			.vm.$emit('click');

		expect(wrapper.emitted().call[0][0]).toEqual({
			number: phone.number,
			contactId: item.id,
		});
	});

	it('emits call event with selected phone from communication item', async () => {
		const phone = {
			number: 'vi ',
		};
		const item = {
			name: {},
			phones: {
				data: [
					phone,
					phone,
				],
			},
			id: 'vi',
		};

		const wrapper = mount(ContactLookupItem, {
			shallow: true,
			props: {
				item,
			},
			global: {
				stubs: {
					LookupItem: false,
					LookupItemWrapper: false,
					WtButton: false,
					ContactCommunicationItem: false,
					WtExpandTransition: false,
					TransitionExpand: false,
				},
				plugins: getMountPlugins(),
			},
		});

		wrapper
			.findComponent({
				name: 'WtButton',
			})
			.vm.$emit('click');
		await wrapper.vm.$nextTick(); // render communication items
		wrapper
			.findComponent({
				name: 'ContactCommunicationItem',
			})
			.vm.$emit('call', phone);
		expect(wrapper.emitted().call[0][0]).toEqual({
			number: phone.number,
			contactId: item.id,
		});
	});

	it('falls back to primary phone when call() gets no explicit number', async () => {
		const item = {
			name: {},
			phones: {
				data: [
					{
						number: '111',
						primary: true,
					},
					{
						number: '222',
						primary: false,
					},
				],
			},
			id: 'contact-1',
		};
		const wrapper = mount(ContactLookupItem, {
			shallow: true,
			props: {
				item,
			},
			global: {
				stubs: {
					LookupItem: false,
					LookupItemWrapper: false,
					WtButton: false,
				},
				plugins: getMountPlugins(),
			},
		});
		wrapper.vm.call();
		await wrapper.vm.$nextTick();
		expect(wrapper.emitted().call[0][0]).toEqual({
			number: '111',
			contactId: 'contact-1',
		});
	});

	it('shows loader only on the called phone and disables the other phones', async () => {
		const item = {
			name: {},
			phones: {
				data: [
					{
						id: 'p1',
						number: '111',
						primary: true,
					},
					{
						id: 'p2',
						number: '222',
					},
				],
			},
			id: 'contact-1',
		};
		const wrapper = mount(ContactLookupItem, {
			shallow: true,
			props: {
				item,
			},
			global: {
				stubs: {
					LookupItem: false,
					LookupItemWrapper: false,
					WtButton: false,
					ContactCommunicationItem: false,
					WtExpandTransition: false,
					TransitionExpand: false,
				},
				plugins: getMountPlugins(),
			},
		});

		wrapper
			.findComponent({
				name: 'WtButton',
			})
			.vm.$emit('click');
		await wrapper.vm.$nextTick();
		const [first] = wrapper.findAllComponents({
			name: 'ContactCommunicationItem',
		});
		first.vm.$emit('call', item.phones.data[0]);
		await wrapper.setProps({
			loading: true,
		});

		const [called, other] = wrapper.findAllComponents({
			name: 'ContactCommunicationItem',
		});
		expect(called.props('loading')).toBe(true);
		expect(called.props('disabled')).toBe(false);
		expect(other.props('loading')).toBe(false);
		expect(other.props('disabled')).toBe(true);
		expect(
			wrapper
				.findComponent({
					name: 'WtButton',
				})
				.props('loading'),
		).toBe(false);
	});
});
