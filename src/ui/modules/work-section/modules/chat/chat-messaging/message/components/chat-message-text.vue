<template>
  <p
    v-if="text"
    class="chat-message-text typo-body-1"
    :class="{
      'chat-message-text--right': agent,
     }"
  >
    <span v-html="text" />
    <span
      v-if="withTimestampSpacer"
      class="chat-message-text__timestamp-spacer"
      aria-hidden="true"
    />
  </p>
</template>

<script setup lang="ts">
import Autolinker from 'autolinker';
import dompurify from 'dompurify';
import { computed } from 'vue';

import { isWebUrl } from '../../../../../../../../app/scripts/isWebUrl';
import { stripBidiControls } from '../../../../../../../../app/scripts/stripBidiControls';

interface IChatMessageTextProps {
	text: string;
	agent?: boolean;
	withTimestampSpacer?: boolean;
}

const props = withDefaults(defineProps<IChatMessageTextProps>(), {
	agent: false,
	withTimestampSpacer: false,
});

const text = computed(() => {
	if (!props.text) return '';
	// ATTENTION: not all libs are suitable for this case, because we want to preserve "<" signs
	// https://my.webitel.com/browse/DEV-2848
	const linked = Autolinker.link(stripBidiControls(props.text), {
		newWindow: true,
		decodePercentEncoding: false,
		sanitizeHtml: true, // DONT FORGET TO SANITIZE, OR USE DOM PURIFY
		className: 'chat-message-text__link',
		replaceFn: (match) => {
			if (match.getType() !== 'url') return true;

			// Autolinker blocks only javascript: and vbscript:
			return isWebUrl(match.getAnchorHref());
		},
	});

	return dompurify.sanitize(linked, {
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
	});
});
</script>

<style lang="scss" scoped>
@use '@webitel/ui-sdk/src/css/main' as *;

.chat-message-text {
  // reset links inside text
  :deep(.chat-message-text__link) {
    color: revert;
    text-decoration: revert;
    unicode-bidi: isolate;
    direction: ltr;
  }

  &--right {
    background: var(--p-secondary-hover-color);
    color: var(--secondary-on-color);
    place-self: flex-end;
  }

  /* @author @Oleksandr Palonnyi */
  /* https://webitel.atlassian.net/browse/WTEL-9588?focusedCommentId=763440 */
  /* [WTEL-9588](https://webitel.atlassian.net/browse/WTEL-9588) */
  :deep(.chat-message-text__timestamp-spacer) {
    display: inline-block;
    width: var(--chat-message-timestamp-spacer-width);
    height: var(--chat-message-timestamp-spacer-height);
    vertical-align: bottom;
  }
}

</style>
