<template>
  <div class="link-table-content">
    <ul>
      <li v-for="(link, index) in links"
          :key="index"
      >
        <a :href="toHref(link)"
           target="_blank"
           rel="noopener"
           class="link-table-content__link"
        >
          {{ link }}
        </a>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { isSafeUrlScheme } from '@webitel/ui-sdk/scripts';
import { computed } from 'vue';

interface Props {
	value?: string | string[];
}

const props = withDefaults(defineProps<Props>(), {
	value: '',
});

const links = computed(() =>
	Array.isArray(props.value)
		? props.value
		: [
				props.value,
			],
);

const toHref = (link: string) => (isSafeUrlScheme(link) ? link : undefined);
</script>

<style scoped>
.link-table-content__link {
  color: var(--link-color);
}
</style>
