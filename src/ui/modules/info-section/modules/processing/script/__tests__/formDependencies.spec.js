import {
	clearChangedDependents,
	clearHiddenFields,
	getDescendants,
	getSelectedValues,
	isFieldShown,
} from '../formDependencies';

const select = (id, value = '', view = {}) => ({
	id,
	value,
	view: {
		component: 'wt-select',
		...view,
	},
});

const createForm = ({
	topic = '',
	subtopic = '',
	detail = '',
	sales = '',
} = {}) => [
	select('Topic', topic),
	select('Subtopic_support', subtopic, {
		dependsOn: 'Topic',
		parentValue: 'support',
	}),
	select('Detail', detail, {
		dependsOn: 'Subtopic_support',
		parentValue: 'sub1',
	}),
	select('Subtopic_sales', sales, {
		dependsOn: 'Topic',
		parentValue: 'sales',
	}),
];

const byId = (form, id) => form.find((field) => field.id === id);

describe('formDependencies', () => {
	describe('getSelectedValues', () => {
		it('reads raw values and option objects alike', () => {
			expect(getSelectedValues('support')).toEqual([
				'support',
			]);
			expect(
				getSelectedValues({
					value: 'support',
				}),
			).toEqual([
				'support',
			]);
			expect(
				getSelectedValues([
					{
						value: 1,
					},
					'two',
				]),
			).toEqual([
				'1',
				'two',
			]);
		});

		it('treats empty values as nothing selected', () => {
			expect(getSelectedValues('')).toEqual([]);
			expect(getSelectedValues(null)).toEqual([]);
		});
	});

	describe('getDescendants', () => {
		it('returns all levels below the parent', () => {
			const ids = getDescendants(createForm(), 'Topic').map(({ id }) => id);
			expect(ids).toEqual([
				'Subtopic_support',
				'Detail',
				'Subtopic_sales',
			]);
		});

		it('stops on a schema cycle', () => {
			const form = [
				select('A', '', {
					dependsOn: 'B',
				}),
				select('B', '', {
					dependsOn: 'A',
				}),
			];
			expect(getDescendants(form, 'A').map(({ id }) => id)).toEqual([
				'B',
			]);
		});
	});

	describe('isFieldShown', () => {
		it('hides option children until the parent holds their value', () => {
			const form = createForm();
			expect(isFieldShown(form, byId(form, 'Topic'))).toBe(true);
			expect(isFieldShown(form, byId(form, 'Subtopic_support'))).toBe(false);
		});

		it('shows only the child of the selected option', () => {
			const form = createForm({
				topic: {
					value: 'support',
				},
			});
			expect(isFieldShown(form, byId(form, 'Subtopic_support'))).toBe(true);
			expect(isFieldShown(form, byId(form, 'Subtopic_sales'))).toBe(false);
		});

		it('hides a grandchild while its parent is hidden', () => {
			const form = createForm({
				topic: 'sales',
				subtopic: 'sub1',
			});
			expect(isFieldShown(form, byId(form, 'Detail'))).toBe(false);
		});

		it('shows a child whose parent is not on the form', () => {
			const form = [
				select('Orphan', '', {
					dependsOn: 'Missing',
					parentValue: 'x',
				}),
			];
			expect(isFieldShown(form, form[0])).toBe(true);
		});

		it('shows a select without parentValue', () => {
			const form = [
				select('Topic'),
				select('Child', '', {
					dependsOn: 'Topic',
				}),
			];
			expect(isFieldShown(form, form[1])).toBe(true);
		});
	});

	describe('clearHiddenFields', () => {
		it('empties hidden children and keeps shown ones', () => {
			const form = createForm({
				topic: 'support',
				subtopic: 'sub2',
				detail: 'd1',
				sales: 'sub3',
			});
			clearHiddenFields(form);
			expect(form.map(({ value }) => value)).toEqual([
				'support',
				'sub2',
				'',
				'',
			]);
		});
	});

	describe('clearChangedDependents', () => {
		it('keeps values on the first sync', () => {
			const form = createForm({
				topic: 'support',
				subtopic: 'sub1',
				detail: 'd1',
			});
			clearChangedDependents(form, {});
			expect(form.map(({ value }) => value)).toEqual([
				'support',
				'sub1',
				'd1',
				'',
			]);
		});

		it('clears all levels below a changed parent', () => {
			const form = createForm({
				topic: 'support',
				subtopic: 'sub1',
				detail: 'd1',
			});
			const keys = {};
			clearChangedDependents(form, keys);

			byId(form, 'Topic').value = 'sales';
			clearChangedDependents(form, keys);

			expect(byId(form, 'Subtopic_support').value).toBe('');
			expect(byId(form, 'Detail').value).toBe('');
		});

		it('does not clear when a raw value turns into its option', () => {
			const form = createForm({
				topic: 'support',
				subtopic: 'sub1',
			});
			const keys = {};
			clearChangedDependents(form, keys);

			byId(form, 'Topic').value = {
				value: 'support',
			};
			clearChangedDependents(form, keys);

			expect(byId(form, 'Subtopic_support').value).toBe('sub1');
		});
	});

	describe('multiple selects', () => {
		const supportAndSales = [
			{
				value: 'sales',
			},
			{
				value: 'support',
			},
		];

		it('shows a child for each selected parent option', () => {
			const form = createForm({
				topic: supportAndSales,
			});
			expect(isFieldShown(form, byId(form, 'Subtopic_support'))).toBe(true);
			expect(isFieldShown(form, byId(form, 'Subtopic_sales'))).toBe(true);
		});

		it('does not clear when the same options are picked in another order', () => {
			const form = createForm({
				topic: supportAndSales,
				subtopic: 'sub1',
			});
			const keys = {};
			clearChangedDependents(form, keys);

			byId(form, 'Topic').value = [
				...supportAndSales,
			].reverse();
			clearChangedDependents(form, keys);

			expect(byId(form, 'Subtopic_support').value).toBe('sub1');
		});
	});
});
