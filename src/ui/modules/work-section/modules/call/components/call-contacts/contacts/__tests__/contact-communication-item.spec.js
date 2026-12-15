import { mount, shallowMount } from '@vue/test-utils';

import ContactCommunicationItem from '../contact-communication-item.vue';

describe('ContactCommunicationItem', () => {
	it('renders a component', () => {
		const phone = {
			number: 'vi',
		};
		const wrapper = shallowMount(ContactCommunicationItem, {
			props: {
				phone,
			},
		});
		expect(wrapper.exists()).toBe(true);
	});

	it('correctly emits call event with phone number', () => {
		const phone = {
			number: 'vi',
		};
		const wrapper = mount(ContactCommunicationItem, {
			shallow: true,
			props: {
				phone,
			},
			global: {
				stubs: {
					WtButton: false,
				},
			},
		});
		wrapper
			.findComponent({
				name: 'WtButton',
			})
			.vm.$emit('click');
		expect(wrapper.emitted().call[0][0]).toEqual(phone);
	});

	it('passes loading and disabled to the call button', () => {
		const wrapper = mount(ContactCommunicationItem, {
			shallow: true,
			props: {
				phone: {
					number: 'vi',
				},
				loading: true,
				disabled: true,
			},
			global: {
				stubs: {
					WtButton: false,
				},
			},
		});
		const button = wrapper.findComponent({
			name: 'WtButton',
		});
		expect(button.props('loading')).toBe(true);
		expect(button.props('disabled')).toBe(true);
	});
});
