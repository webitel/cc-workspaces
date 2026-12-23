<template>
  <div>
    <wt-label
      v-if="label"
      :hint="hint"
    >{{ label }}
    </wt-label>
    <iframe
      :src="source"
      :style="{ height }"
      allowfullscreen
      class="processing-form-i-frame__iframe"
    ></iframe>
  </div>
</template>

<script>
import { isSafeUrlScheme } from '@webitel/ui-sdk/scripts';

import ProcessingFormComponentMixin from '../../mixins/processingFormComponentMixin';

export default {
	name: 'ProcessingFormIFrame',
	mixins: [
		ProcessingFormComponentMixin,
	],
	props: {
		height: {
			type: String,
			default: '100px',
		},
	},
	computed: {
		source() {
			return isSafeUrlScheme(this.initialValue) ? this.initialValue : undefined;
		},
	},
};
</script>

<style lang="scss" scoped>
.processing-form-i-frame__iframe {
  width: 100%;
}
</style>
