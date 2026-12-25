const CALL_ACTIONS = [
	'answer',
	'reject',
	'hold',
	'mute',
];

const isCallAction = (value) => CALL_ACTIONS.includes(value);

module.exports = {
	isCallAction,
};
