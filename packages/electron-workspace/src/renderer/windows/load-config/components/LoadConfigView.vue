<template>
	<div class="load-config-view">
		<img
			class="load-config-image"
			:src="iconApp"
			alt=""
			width="24"
			height="24"
		/>
		<p class="load-config-text">
			{{ t('uploadConfigurationText') }}
		</p>
		<wt-button @click="uploadFile">
			{{ t('UploadFile') }}
		</wt-button>
	</div>
</template>

<script
	setup
	lang="ts"
>
import iconApp from '@img/app-icon.svg';
import { onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { getDesktopBridge } from '../../../shared/bridge';

const { t } = useI18n();

const bridge = getDesktopBridge<{
	openConfigFile: () => void;
	onError: (handler: (error: string) => void) => () => void;
}>();

let stopListening: (() => void) | undefined;

function uploadFile() {
	bridge?.openConfigFile();
}

function showError(err: string) {
	alert(err);
	console.error(err);
}

onMounted(() => {
	stopListening = bridge?.onError(showError);
});
onUnmounted(() => stopListening?.());
</script>

<style scoped>
@import url("https://fonts.googleapis.com/css?family=Montserrat:300,400,500,600,700,800,900|Ubuntu:300,400,500,600,700,800,900");

.load-config-view {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 10px;
	padding: 10px;
}

.load-config-image {
	width: 24px;
	height: 24px;
}

.load-config-text {
	font-family: Montserrat;
	font-style: normal;
	text-align: center;
	white-space: pre-line;
	font-weight: 400;
	font-size: 14px;
	line-height: 18px;
}
</style>
