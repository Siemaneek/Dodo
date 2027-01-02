// Wyszukiwanie, filtry i sortowanie w panelu („Mody” oraz „Pojazdy i 3D”)
import test from 'node:test';
import assert from 'node:assert/strict';
import { modPass, sortRows, vehView, countOptions } from '../admin/js/filters.js';

const spin = { angles: [0, 90] };
const mods = [
	{ title: 'Ursus 1614', who: 'Siemanek', cat: 'Średnie ciągniki', group: 'tractor', date: '2026-02-01', downloads: 50, rating: null, on: true, vehicles: [{ spin }, {}] },
	{ title: 'Pług Łódź', who: 'Agro', cat: 'Pługi', group: 'tractor', date: '2026-03-01', downloads: 200, rating: 4, on: false, auto: true },
	{ title: 'Mapa', who: 'Agro', cat: 'Mapy', group: 'map', date: '', downloads: 100, rating: 5, on: true },
];
const find = f => mods.filter(x => modPass(x, f)).map(x => x.title);
const order = k => sortRows(mods, k).map(x => x.title);

test('mody: szukanie bez polskich znaków, także po twórcy', () => {
	assert.deepEqual(find({ q: 'plug lodz' }), ['Pług Łódź']);
	assert.deepEqual(find({ q: 'agro' }), ['Pług Łódź', 'Mapa']);
});
test('mody: filtry łączą się', () => {
	assert.deepEqual(find({}), ['Ursus 1614', 'Pług Łódź', 'Mapa']);
	assert.deepEqual(find({ cat: 'g:tractor' }), ['Ursus 1614', 'Pług Łódź']);
	assert.deepEqual(find({ cat: 'g:tractor', who: 'Agro' }), ['Pług Łódź']);
	assert.deepEqual(find({ state: 'off' }), ['Pług Łódź']);
	assert.deepEqual(find({ state: 'auto' }), ['Pług Łódź']);
	assert.deepEqual(find({ d3: 'spin' }), ['Ursus 1614']);
	assert.deepEqual(find({ d3: 'nospin' }), ['Ursus 1614']);
	assert.deepEqual(find({ d3: 'noveh' }), ['Pług Łódź', 'Mapa']);
});
test('mody: sortowanie nie rusza oryginału, a braki są na końcu', () => {
	const before = [...mods];
	assert.deepEqual(order('new'), ['Pług Łódź', 'Ursus 1614', 'Mapa']);
	assert.deepEqual(order('old'), ['Ursus 1614', 'Pług Łódź', 'Mapa']);
	assert.deepEqual(order('downloads'), ['Pług Łódź', 'Mapa', 'Ursus 1614']);
	assert.deepEqual(order('rating'), ['Mapa', 'Pług Łódź', 'Ursus 1614']);
	assert.deepEqual(order(''), before.map(x => x.title));
	assert.deepEqual(mods, before);
});

const V = (brand, name, power, o = {}) => ({ brand, name, power, category: 'tractorsM', thumb: 'x', ...o });
const fleet = [
	{ id: '1', title: 'Seria Ursus', who: 'Siemanek', zip: 'FS25_ursus.zip', date: '2026-01-01', vehicles: [V('Ursus', '1234', 120, { spin }), V('Ursus', '1634', 160, { hidden: true })] },
	{ id: '2', title: 'SDF', who: 'Agro', date: '2026-05-01', vehicles: [V('SAME', 'Iron', 200, { configs: [{ name: 'Nostalgia', spin }] }), V('None', 'Blok', null, { category: 'weights', thumb: null })] },
	{ id: '3', title: 'Pusty', who: 'Agro', vehicles: [] },
];
const see = f => vehView(fleet, f).map(m => `${m.id}:${m.list.map(v => v.name).join('+')}`);

test('pojazdy: bez filtrów wszystko, z filtrem tylko pasujące', () => {
	assert.deepEqual(see({}), ['1:1234+1634', '2:Iron+Blok', '3:']);
	assert.deepEqual(see({ q: 'seria' }), ['1:1234+1634']);
	assert.deepEqual(see({ q: 'ursus 1634' }), ['1:1634']);
	assert.deepEqual(see({ q: 'nostalgia' }), ['2:Iron']);
	assert.deepEqual(see({ brand: 'Bez marki' }), ['2:Blok']);
	assert.deepEqual(see({ cat: 'Obciążniki' }), ['2:Blok']);
	assert.deepEqual(see({ d3: 'yes' }), ['1:1234', '2:Iron']);
	assert.deepEqual(see({ d3: 'no', who: 'Siemanek' }), ['1:1634']);
	assert.deepEqual(see({ state: 'off' }), ['1:1634']);
	assert.deepEqual(see({ state: 'noicon' }), ['2:Blok']);
});
test('pojazdy: sortowanie modów i pojazdów w środku', () => {
	assert.deepEqual(see({ sort: 'new' }), ['2:Iron+Blok', '1:1234+1634', '3:']);
	assert.deepEqual(see({ sort: 'power' }), ['2:Iron+Blok', '1:1634+1234', '3:']);
	assert.deepEqual(see({ sort: 'powerAsc' }), ['1:1234+1634', '2:Iron+Blok', '3:']);
	assert.deepEqual(fleet[0].vehicles.map(v => v.name), ['1234', '1634']);
});
test('opcje z liczbą pozycji', () => assert.deepEqual(countOptions(['B', 'A', 'B', '']), [['A', 'A (1)'], ['B', 'B (2)']]));
