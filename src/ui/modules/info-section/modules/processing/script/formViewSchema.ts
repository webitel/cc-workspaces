const COMMON_VIEW_FIELDS = [
	'label',
	'hint',
	'initialValue',
];

interface FormViewSchema {
	component: string;
	fields: string[];
}

const FORM_VIEW_SCHEMAS: Record<string, FormViewSchema> = {
	'wt-input': {
		component: 'form-input-text',
		fields: [],
	},
	'wt-select': {
		component: 'form-select',
		fields: [
			'options',
			'multiple',
		],
	},
	'wt-datetimepicker': {
		component: 'form-datetimepicker',
		fields: [],
	},
	'form-i-frame': {
		component: 'form-i-frame',
		fields: [
			'height',
		],
	},
	'form-text': {
		component: 'form-text',
		fields: [
			'color',
			'collapsible',
			'enableCopying',
		],
	},
	'form-file': {
		component: 'form-file',
		fields: [
			'readonly',
			'collapsible',
			'entityId',
			'channel',
		],
	},
	'form-table': {
		component: 'form-table',
		fields: [
			'table',
			'filters',
			'fields',
			'actions',
		],
	},
	'form-select-from-object': {
		component: 'form-select-from-object',
		fields: [
			'object',
			'multiple',
		],
	},
	'form-select-service': {
		component: 'form-select-service',
		fields: [
			'table',
		],
	},
	'form-select-case-status': {
		component: 'form-case-status-select',
		fields: [
			'options',
		],
	},
	'rich-text-editor': {
		component: 'rich-text-editor',
		fields: [
			'output',
			'height',
		],
	},
};

const getSchema = (component: string): FormViewSchema | undefined =>
	Object.hasOwn(FORM_VIEW_SCHEMAS, component)
		? FORM_VIEW_SCHEMAS[component]
		: undefined;

export const getFormComponent = (view: {
	component: string;
}): string | undefined => getSchema(view.component)?.component;

export const pickViewProps = (
	view: Record<string, unknown> & {
		component: string;
	},
): Record<string, unknown> => {
	const schema = getSchema(view.component);
	if (!schema) return {};

	return Object.fromEntries(
		[
			...COMMON_VIEW_FIELDS,
			...schema.fields,
		]
			.filter((field) => Object.hasOwn(view, field))
			.map((field) => [
				field,
				view[field],
			]),
	);
};
