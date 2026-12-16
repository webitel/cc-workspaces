<template>
  <div
    class="contact-communications-item"
    :class="`contact-communications-item--size-${size}`"
  >
    <div class="contact-communications-item__before">
      <wt-icon
        v-if="phone.primary"
        :size="size"
        icon="tick"
        color="success"
      />
    </div>
    <div class="contact-communications-item__main">
      <span class="contact-communications-item__title typo-body-2">{{ phone.number }}</span>
    </div>
    <div class="contact-communications-item__after">
      <wt-button
        variant="outlined"
        icon="call"
        color="success"
        :size="size"
        :loading="loading"
        :disabled="disabled"
        rounded
        @click="emit('call', phone)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ContactsPhoneNumber } from '@webitel/api-services/gen/models';
import { ComponentSize } from '@webitel/ui-sdk/enums';

const props = withDefaults(
	defineProps<{
		size?: ComponentSize;
		phone: ContactsPhoneNumber;
		loading?: boolean;
		disabled?: boolean;
	}>(),
	{
		size: ComponentSize.MD,
		loading: false,
		disabled: false,
	},
);

const emit = defineEmits<{
	call: [
		phone: ContactsPhoneNumber,
	];
}>();
</script>

<style lang="scss" scoped>
@use '@webitel/ui-sdk/src/css/main' as *;

.contact-communications-item {
  display: grid;
  align-items: center;
  gap: var(--spacing-xs);
  margin-inline: var(--spacing-xs);
  padding: var(--spacing-xs);
  border: 1px solid transparent;
  border-radius: var(--border-radius);
  transition: var(--transition);

  &--size {
    &-sm {
      grid-template-columns: var(--icon-sm-size) 1fr auto;
    }
    &-md {
      grid-template-columns: var(--icon-md-size) 1fr auto;
    }
  }

  &:hover {
    border-color: var(--primary-color);
  }

  &__title {
    overflow-wrap: anywhere;
  }
}

.contact-communications-item__before,
.contact-communications-item__after {
  line-height: 0;
}
</style>
