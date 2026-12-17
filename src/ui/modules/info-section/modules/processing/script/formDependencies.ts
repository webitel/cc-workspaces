export interface FormBodyElement {
	id: string;
	value: unknown;
	view: {
		component: string;
		dependsOn?: string;
		parentValue?: string;
		[key: string]: unknown;
	};
}

export type DependencyKeys = Record<string, string>;

const SELECT = 'wt-select';

const toPrimitive = (value: unknown): unknown => {
	if (value && typeof value === 'object') {
		const record = value as Record<string, unknown>;
		return record.value ?? record.id;
	}
	return value;
};

export const getSelectedValues = (value: unknown): string[] => {
	const list = Array.isArray(value)
		? value
		: [
				value,
			];
	return list
		.map(toPrimitive)
		.filter((item) => item != null && item !== '')
		.map(String);
};

const toKey = (value: unknown): string =>
	JSON.stringify(getSelectedValues(value).sort());

const findById = (formBody: FormBodyElement[], id?: string) =>
	id ? formBody.find((field) => field.id === id) : undefined;

export const getDependents = (
	formBody: FormBodyElement[],
	parentId: string,
): FormBodyElement[] =>
	formBody.filter((field) => field.view.dependsOn === parentId);

export const getDescendants = (
	formBody: FormBodyElement[],
	parentId: string,
	seen = new Set<string>([
		parentId,
	]),
): FormBodyElement[] =>
	getDependents(formBody, parentId).flatMap((child) => {
		if (seen.has(child.id)) return [];
		seen.add(child.id);
		return [
			child,
			...getDescendants(formBody, child.id, seen),
		];
	});

const clearValue = (field: FormBodyElement) => {
	field.value = '';
};

const isOptionChild = (field: FormBodyElement) =>
	field.view.component === SELECT &&
	!!field.view.dependsOn &&
	!!field.view.parentValue;

export const isFieldShown = (
	formBody: FormBodyElement[],
	field: FormBodyElement,
	seen = new Set<string>(),
): boolean => {
	if (!isOptionChild(field)) return true;
	const parent = findById(formBody, field.view.dependsOn);
	if (!parent || seen.has(field.id)) return true;
	seen.add(field.id);
	return (
		isFieldShown(formBody, parent, seen) &&
		getSelectedValues(parent.value).includes(String(field.view.parentValue))
	);
};

export const clearHiddenFields = (formBody: FormBodyElement[]) => {
	formBody
		.filter((field) => !isFieldShown(formBody, field))
		.forEach(clearValue);
};

export const clearChangedDependents = (
	formBody: FormBodyElement[],
	keys: DependencyKeys,
) => {
	const roots = formBody.filter(
		(field) => !findById(formBody, field.view.dependsOn),
	);
	const seen = new Set<string>();
	const sync = (parent: FormBodyElement) => {
		if (seen.has(parent.id)) return;
		seen.add(parent.id);
		const key = toKey(parent.value);
		getDependents(formBody, parent.id).forEach((child) => {
			if (child.id in keys && keys[child.id] !== key) clearValue(child);
			keys[child.id] = key;
			sync(child);
		});
	};
	roots.forEach(sync);
};
