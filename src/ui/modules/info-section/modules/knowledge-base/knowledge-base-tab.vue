<template>
  <article class="knowledge-base wt-scrollbar">
    <iframe
      v-if="knowledgeSource"
      class="knowledge-base__iframe"
      :src="knowledgeSource"
      width="1440"
      height="900"
      allowfullscreen
    ></iframe>
    <div v-else>An error occured: there's no knowledge base source url :(</div>
  </article>
</template>

<script>
import { isSafeUrlScheme } from '@webitel/ui-sdk/scripts';
import { mapGetters } from 'vuex';

export default {
	name: 'KnowledgeBaseTab',

	computed: {
		...mapGetters('workspace', {
			taskOnWorkspace: 'TASK_ON_WORKSPACE',
		}),

		knowledgeSource() {
			const { variables } = this.taskOnWorkspace;
			const source = variables?.knowledge_base;
			return isSafeUrlScheme(source) ? source : undefined;
		},
	},
};
</script>

<style lang="scss" scoped>
@use '@webitel/ui-sdk/src/css/main' as *;

.knowledge-base {
    height: 100%;
    width: 100%;
    overflow: scroll;
  }
</style>
