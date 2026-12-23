import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { useStore } from 'vuex';
import { JobState, type Task } from 'webitel-sdk';

import { useUserinfoStore } from '../../../../ui/modules/userinfo/userinfoStore';
import { getAllClientConversations } from '../../chat/scripts/getClientConversations';

const LOGOUT_MARKER_KEY = 'wt-logout-at';

export const useLeaveGuardStore = defineStore('features/leaveGuard', () => {
	const vuexStore = useStore();
	const userinfoStore = useUserinfoStore();

	const isLeaving = ref(false);

	const isOnline = computed(
		() => vuexStore.getters['features/status/IS_AGENT_ONLINE'],
	);

	const hasActiveTask = computed(
		() =>
			vuexStore.state.features.call.callList.length > 0 ||
			vuexStore.state.features.job.jobList.length > 0 ||
			vuexStore.getters['features/chat/active/ALL_CHAT_LIST'].length > 0,
	);

	const isInPostProcessing = (task?: Task | null) =>
		task?.state === JobState.Processing;

	const hasPostProcessing = computed(
		() =>
			vuexStore.state.features.call.callList.some((call) =>
				isInPostProcessing(call.task),
			) ||
			vuexStore.state.features.job.jobList.some(isInPostProcessing) ||
			getAllClientConversations(vuexStore.state).some((chat) =>
				isInPostProcessing(chat.task),
			),
	);

	const shouldConfirmLeave = computed(
		() =>
			!isLeaving.value &&
			(isOnline.value || hasActiveTask.value || hasPostProcessing.value),
	);

	const handleLeaveAttempt = (event: BeforeUnloadEvent) => {
		if (!shouldConfirmLeave.value) return;
		event.preventDefault();
	};

	const logout = async () => {
		isLeaving.value = true;
		const logoutMarker = localStorage.getItem(LOGOUT_MARKER_KEY);
		try {
			await userinfoStore.logoutUser();
		} catch (err) {
			isLeaving.value =
				localStorage.getItem(LOGOUT_MARKER_KEY) !== logoutMarker;
			throw err;
		}
	};

	window.addEventListener('storage', ({ key, newValue }: StorageEvent) => {
		if (key !== LOGOUT_MARKER_KEY || !newValue) return;
		isLeaving.value = true;
		window.location.reload();
	});

	return {
		isLeaving,
		isOnline,
		hasActiveTask,
		hasPostProcessing,
		shouldConfirmLeave,
		handleLeaveAttempt,
		logout,
	};
});
