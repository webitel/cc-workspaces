<template>
  <div
    v-if="document"
    class="chat-message-document"
    :class="{ 'chat-message-document--right': agent }"
    @click="downloadDocument"
  >
    <div class="chat-message-document__icon-wrapper">
      <wt-icon
        class="chat-message-document__icon"
        icon="attach"
      />
    </div>
    <div class="chat-message-document__info-wrapper">
      <a class="chat-message-document__name typo-subtitle-2" :title="documentName">
        {{ documentName }}
      </a>
      <div class="chat-message-document__size typo-caption">
        {{ documentSize }}
      </div>
    </div>
  </div>
</template>

<script>
import { isSafeUrlScheme } from '@webitel/ui-sdk/scripts';
import prettifyFileSize from '@webitel/ui-sdk/src/scripts/prettifyFileSize';

import { stripBidiControls } from '../../../../../../../../app/scripts/stripBidiControls';
import chatMessageFileMixin from '../../../mixins/chatMessageFileMixin.js';

export default {
	name: 'ChatMessageDocument',
	mixins: [
		chatMessageFileMixin,
	],
	props: {
		agent: {
			type: Boolean,
			default: false,
		},
	},
	computed: {
		documentName() {
			return stripBidiControls(this.document?.name);
		},
		documentSize() {
			if (!this.document) return '';
			return prettifyFileSize(this.document.size);
		},
	},
	methods: {
		downloadDocument() {
			if (!isSafeUrlScheme(this.document.url)) return;
			const a = document.createElement('a');
			a.href = this.document.url;
			a.target = '_blank';
			a.rel = 'noopener noreferrer';
			a.download = this.documentName;
			a.click();
		},
	},
};
</script>

<style lang="scss" scoped>
@use '@webitel/ui-sdk/src/css/main' as *;

.chat-message-document {
  display: flex;
  align-items: flex-start;
  cursor: pointer;
  padding: var(--spacing-xs);
  background: var(--p-primary-highlight-color);
  border-radius: var(--border-radius);

  &__icon-wrapper {
    display: flex;
    justify-content: center;
    margin-right: var(--spacing-xs);
    padding: var(--spacing-2xs);
  }

  &__info-wrapper {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-width: 0;
  }

  &__name {
    cursor: pointer;
    overflow-wrap: break-word;
    color: var(--text-main-color);
  }

  &__size {
    color: var(--text-main-color);
  }

  &--right {
    flex-direction: row-reverse;
    background: var(--p-secondary-hover-color);

    .chat-message-document__icon-wrapper {
      margin-right: 0;
      margin-left: var(--spacing-xs);
    }
  }
}
</style>
